package io.palta.ui.gallery

import android.os.SystemClock
import android.view.KeyEvent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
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

        // A touch on the page margin puts the window back in touch mode for the next test.
        device.click(px(4f), segment("Containers").visibleBounds.centerY())
        device.waitForIdle()
        SystemClock.sleep(300)
        assertTrue("Containers after a touch on the margin", segment("Containers").isChecked)
    }
}
