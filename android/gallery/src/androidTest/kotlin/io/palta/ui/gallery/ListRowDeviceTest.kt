package io.palta.ui.gallery

import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ListRowDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)
    private val density = instrumentation.targetContext.resources.displayMetrics.density

    /**
     * Scrolls the list until the node [selector] finds is on screen, clear of the top and bottom
     * fifth. [selector] builds a fresh selector on each call, because `BySelector` methods mutate it.
     */
    private fun reveal(selector: () -> BySelector): UiObject2 {
        val list = checkNotNull(device.findObject(By.scrollable(true))) { "no scrolling list on route list" }
        val height = device.displayHeight
        repeat(30) {
            val found = device.findObject(selector())
            if (found == null) {
                list.scroll(Direction.DOWN, 0.6f)
            } else {
                val bounds = found.visibleBounds
                when {
                    bounds.bottom > height * 0.8 -> list.scroll(Direction.DOWN, 0.3f)
                    bounds.top < height * 0.2 -> list.scroll(Direction.UP, 0.3f)
                    else -> return found
                }
            }
            device.waitForIdle()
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
        val selector = { By.desc("Run jellyfin") }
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
}
