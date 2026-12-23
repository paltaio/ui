package io.palta.ui.gallery

import android.os.SystemClock
import android.view.MotionEvent
import android.view.ViewConfiguration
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

/** The first two rows of the media route's content list, both on screen when it opens. */
private const val FirstAsset = "Lobby welcome"
private const val SecondAsset = "Summer menu"

@RunWith(AndroidJUnit4::class)
class ListRowDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)
    private val density = instrumentation.targetContext.resources.displayMetrics.density

    /**
     * Scrolls the list until the node [selector] finds is on screen, clear of the top and bottom
     * fifth, or as close to that as the end of the page lets it come. [selector] builds a fresh selector
     * on each call, because `BySelector` methods mutate it.
     */
    private fun reveal(selector: () -> BySelector): UiObject2 {
        val list = checkNotNull(device.findObject(By.scrollable(true))) { "no scrolling list on screen" }
        val height = device.displayHeight
        repeat(30) {
            val found = device.findObject(selector())
            val bounds = found?.visibleBounds
            val more = when {
                bounds == null -> list.scroll(Direction.DOWN, 0.6f)
                bounds.bottom > height * 0.8 -> list.scroll(Direction.DOWN, 0.3f)
                bounds.top < height * 0.2 -> list.scroll(Direction.UP, 0.3f)
                else -> return checkNotNull(found)
            }
            // Capped, so a page that keeps changing on screen does not hold every scroll for the default 10 s.
            device.waitForIdle(1_000L)
            if (!more && bounds != null) device.findObject(selector())?.let { return it }
        }
        throw AssertionError("${selector()} never came on screen")
    }

    /** Waits for the node to reach [checked], then holds still long enough to see a second flip. */
    private fun assertFlippedOnce(label: String, selector: () -> BySelector, checked: Boolean) {
        assertTrue("$label did not flip", device.wait(Until.hasObject(selector().checked(checked)), 2000))
        SystemClock.sleep(600)
        assertEquals("$label after one tap", checked, checkNotNull(device.findObject(selector())).isChecked)
    }

    @Test
    fun tapOnAToggleRowTitleFlipsItOnce() {
        instrumentation.launchListRoute(device)
        val selector = { By.checkable(true).hasDescendant(By.textContains("Starts at boot")) }
        val row = reveal(selector)
        val before = row.isChecked
        val bounds = row.visibleBounds
        device.click(bounds.left + (24 * density).toInt(), bounds.centerY())
        assertFlippedOnce("Starts at boot", selector, !before)
    }

    @Test
    fun tapOnASplitRowSwitchFlipsOnlyTheSwitch() {
        instrumentation.launchListRoute(device)
        val selector = { By.checkable(true).hasDescendant(By.desc("Run jellyfin")) }
        val switch = reveal(selector)
        val before = switch.isChecked
        switch.click()
        assertFlippedOnce("Run jellyfin", selector, !before)
        // A click on the row itself would write its name into the Containers footer, under the last row.
        val lastRow = reveal { By.clickable(true).hasDescendant(By.textContains("nginx")) }.visibleBounds
        assertTrue(
            "the tap on the switch also clicked the jellyfin row",
            device.findObjects(By.text("jellyfin")).none { it.visibleBounds.top >= lastRow.bottom },
        )
    }

    private fun row(title: String) = By.clickable(true).hasDescendant(By.textContains(title))

    private fun checkbox(title: String) = By.checkable(true).hasDescendant(By.textContains(title))

    private fun find(selector: BySelector): UiObject2 =
        checkNotNull(device.wait(Until.findObject(selector), 5000)) { "$selector is not on screen" }

    private fun awaitCount(label: String) =
        assertTrue("\"$label\" did not show", waitUntil(2000) { instrumentation.textNode(label) != null })

    @Test
    fun longPressOnAThumbnailRowSelectsItWithoutOpeningIt() {
        instrumentation.launchRoute(device, "media", "tab" to "content")
        val bounds = find(row(FirstAsset)).visibleBounds
        val x = bounds.exactCenterX()
        val y = bounds.exactCenterY()
        val downTime = SystemClock.uptimeMillis()
        instrumentation.touch(downTime, MotionEvent.ACTION_DOWN, x, y)
        try {
            SystemClock.sleep(ViewConfiguration.getLongPressTimeout() + 200L)
            awaitCount("1 selected")
        } finally {
            instrumentation.touch(downTime, MotionEvent.ACTION_UP, x, y)
        }
        // Long enough for a click on release to open the row or clear its checkbox.
        SystemClock.sleep(600)
        assertTrue("$FirstAsset is not checked after the release", device.hasObject(checkbox(FirstAsset).checked(true)))
        assertEquals("opened by the release", "", instrumentation.readout("media"))

        find(checkbox(SecondAsset)).click()
        awaitCount("2 selected")
        assertTrue("$SecondAsset is not checked", device.wait(Until.hasObject(checkbox(SecondAsset).checked(true)), 2000))

        val clear = instrumentation.nodes().firstOrNull {
            it.text?.toString() == "Clear" || it.contentDescription?.toString() == "Clear"
        }
        device.tap(checkNotNull(clear) { "no Clear button while selecting" })
        assertTrue("rows still have checkboxes after Clear", device.wait(Until.gone(checkbox(FirstAsset)), 2000))
        assertTrue("the count stayed after Clear", waitUntil(2000) { instrumentation.textNode("2 selected") == null })
        assertEquals("opened while selecting", "", instrumentation.readout("media"))

        find(row(FirstAsset)).click()
        assertTrue(
            "a tap after Clear did not open $FirstAsset",
            waitUntil(2000) { instrumentation.readout("media") == FirstAsset },
        )
    }

    @Test
    fun tapOnACheckboxRowFlipsItOnlyWhenEnabledAndNotLoading() {
        instrumentation.launchRoute(device, "controls")
        val enabled = { checkbox("Auto-play on boot") }
        val row = reveal(enabled)
        val before = row.isChecked
        row.click()
        assertFlippedOnce("Auto-play on boot", enabled, !before)

        for (title in listOf("Lock volume", "Sync playlist")) {
            val inert = reveal { checkbox(title) }
            val checked = inert.isChecked
            val bounds = inert.visibleBounds
            device.click(bounds.centerX(), bounds.centerY())
            val flipped = device.wait(Until.hasObject(checkbox(title).checked(!checked)), 600)
            assertFalse("$title flipped", flipped)
        }
    }
}
