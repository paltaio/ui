package io.palta.ui.gallery

import android.os.SystemClock
import android.view.KeyEvent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "radio-group"

@RunWith(AndroidJUnit4::class)
class RadioGroupDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    /** The checkable node of the segment labeled [label] in the first group on the page, "Box section". */
    private fun segment(label: String): UiObject2 {
        check(device.wait(Until.hasObject(By.text(label)), 5000)) { "$label is not on screen" }
        var node: UiObject2? = device.findObjects(By.text(label)).minBy { it.visibleBounds.top }
        while (node != null && !node.isCheckable) node = node.parent
        return checkNotNull(node) { "$label has no checkable node" }
    }

    /** True while keyboard focus is on the segment labeled [label] or on the node that wraps its text. */
    private fun focusedOn(label: String) =
        device.hasObject(By.focused(true).text(label)) ||
            device.hasObject(By.focused(true).hasDescendant(By.text(label)))

    @Test
    fun tapOnSystemSelectsItAndTheThumbSettlesUnderIt() {
        instrumentation.launchRoute(device, Route)
        assertTrue("Box section does not open on Status", segment("Status").isChecked)
        assertFalse("Box section opens on System", segment("System").isChecked)
        val status = segment("Status").visibleBounds
        val system = segment("System").visibleBounds
        // 6.dp into each segment: inside its 12.dp padding, clear of the label.
        val y = system.centerY()
        val statusX = status.left + px(6f)
        val systemX = system.left + px(6f)
        val before = instrumentation.screenshot()
        val thumb = before.getPixel(statusX, y)
        val track = before.getPixel(systemX, y)
        assertTrue(
            "thumb ${Integer.toHexString(thumb)} and track ${Integer.toHexString(track)} look alike",
            distance(thumb, track) > 8,
        )

        device.click(system.centerX(), y)
        assertTrue("a tap on System did not select it", waitUntil(1000) { segment("System").isChecked })
        SystemClock.sleep(800)
        val after = instrumentation.screenshot()
        assertTrue(
            "no thumb under System: ${Integer.toHexString(after.getPixel(systemX, y))}",
            distance(after.getPixel(systemX, y), thumb) <= 4,
        )
        assertTrue(
            "thumb left under Status: ${Integer.toHexString(after.getPixel(statusX, y))}",
            distance(after.getPixel(statusX, y), track) <= 4,
        )
        assertFalse("Status still selected", segment("Status").isChecked)
    }

    @Test
    fun tabThenDpadCenterSelectsASegment() {
        instrumentation.launchRoute(device, Route)
        assertFalse("Box section opens on Containers", segment("Containers").isChecked)
        var tabs = 0
        while (!focusedOn("Containers") && tabs < 12) {
            device.pressKeyCode(KeyEvent.KEYCODE_TAB)
            device.wait(Until.hasObject(By.focused(true)), 500)
            tabs++
        }
        assertTrue("Tab did not reach Containers in $tabs presses", focusedOn("Containers"))

        device.pressKeyCode(KeyEvent.KEYCODE_DPAD_CENTER)
        assertTrue("D-pad center did not select Containers", waitUntil(1000) { segment("Containers").isChecked })
    }

    /** The radio row titled [title]. Each call builds a fresh selector, because `BySelector` methods mutate it. */
    private fun option(title: String): BySelector = By.checkable(true).hasDescendant(By.textContains(title))

    private fun row(title: String): BySelector = By.clickable(true).hasDescendant(By.textContains(title))

    /** Scrolls the page down until the node [selector] finds is clear of the bottom of the screen, or the page ends. */
    private fun reveal(selector: () -> BySelector): UiObject2 {
        val page = checkNotNull(device.wait(Until.findObject(By.scrollable(true)), 1000)) { "no scrolling page on screen" }
        repeat(30) {
            val found = device.findObject(selector())
            if (found != null && found.visibleBounds.bottom < device.displayHeight * 0.85) return found
            val more = page.scroll(Direction.DOWN, if (found == null) 0.6f else 0.3f)
            // Capped, so a loading row on screen does not hold every scroll for the default 10 s.
            device.waitForIdle(1_000L)
            // A lazy page can report its end too early, so that only counts once the node is on screen.
            if (!more && found != null) device.findObject(selector())?.let { return it }
        }
        throw AssertionError("${selector()} is not on the page")
    }

    private fun awaitSelected(title: String) =
        assertTrue("$title is not selected", device.wait(Until.hasObject(option(title).checked(true)), 2000))

    @Test
    fun tapSelectsARowInASectionAndASecondTapKeepsIt() {
        instrumentation.launchRoute(device, "controls")
        val sibling = reveal { row("Play a test sound") }.visibleBounds
        val last = reveal { option("Built-in speakers") }.visibleBounds
        assertEquals("the row after the list starts where the list ends", last.bottom.toFloat(), sibling.top.toFloat(), 1f)
        awaitSelected("HDMI 1")

        repeat(2) { tap ->
            reveal { option("Optical") }.click()
            awaitSelected("Optical")
            // Long enough for a second change to show.
            SystemClock.sleep(600)
            assertTrue("Optical lost its selection after tap ${tap + 1}", device.hasObject(option("Optical").checked(true)))
            assertFalse("HDMI 1 is still selected after tap ${tap + 1}", device.hasObject(option("HDMI 1").checked(true)))
        }

        reveal { option("Surround") }.click()
        val changed = device.wait(Until.hasObject(option("Surround").checked(true)), 600)
        assertFalse("a tap selected Surround in the disabled list", changed)
        assertTrue("Stereo lost its selection", device.hasObject(option("Stereo").checked(true)))
    }

    @Test
    fun tabThenDpadCenterSelectsARowInASection() {
        instrumentation.launchRoute(device, "controls")
        val focused = { device.hasObject(option("Optical").focused(true)) }
        var tabs = 0
        while (!focused() && tabs < 40) {
            device.pressKeyCode(KeyEvent.KEYCODE_TAB)
            waitUntil(300, focused)
            tabs++
        }
        assertTrue("Tab did not reach Optical in $tabs presses", focused())
        assertFalse("Optical is selected before the key press", device.hasObject(option("Optical").checked(true)))

        device.pressKeyCode(KeyEvent.KEYCODE_DPAD_CENTER)
        awaitSelected("Optical")
    }

    @Test
    fun inputPickedInASheetShowsOnItsRowOnceTheSheetCloses() {
        instrumentation.launchRoute(device, "controls")
        reveal { row("Input source") }.click()
        val usbC = device.wait(Until.findObject(option("USB-C")), 5000)
        assertFalse("the sheet opens on USB-C", checkNotNull(usbC) { "the sheet did not open" }.isChecked)
        assertTrue("HDMI 2 is not in the sheet", device.hasObject(option("HDMI 2")))
        // The sheet's enter can outlast the first node.
        device.waitForIdle()
        SystemClock.sleep(400)
        checkNotNull(device.findObject(option("USB-C"))) { "USB-C left the sheet" }.click()
        awaitSelected("USB-C")

        device.pressBack()
        assertTrue("the sheet did not close", device.wait(Until.gone(option("USB-C")), 3000))
        assertTrue(
            "Input source does not show USB-C",
            waitUntil(3000) { device.hasObject(row("Input source").hasDescendant(By.textContains("USB-C"))) },
        )
    }
}
