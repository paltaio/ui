package io.palta.ui.gallery

import android.os.SystemClock
import android.view.KeyEvent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "switch"

/** The first standalone switch on the route: enabled, not loading, off when the route opens. */
private const val Standalone = "Run pihole"

@RunWith(AndroidJUnit4::class)
class SwitchDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    /** The checkable node of [Standalone]: the named node itself, or the node that wraps it. */
    private fun standalone(): UiObject2 {
        var node: UiObject2? = checkNotNull(device.wait(Until.findObject(By.desc(Standalone)), 5000)) { "$Standalone is not on screen" }
        while (node != null && !node.isCheckable) node = node.parent
        return checkNotNull(node) { "$Standalone has no checkable node" }
    }

    /** True while keyboard focus is on [Standalone]'s node or on the node that wraps it. */
    private fun focused() =
        device.hasObject(By.focused(true).desc(Standalone)) ||
            device.hasObject(By.focused(true).hasDescendant(By.desc(Standalone)))

    @Test
    fun tapWithinTheTargetAboveTheTrackTogglesOnce() {
        instrumentation.launchRoute(device, Route)
        val node = standalone()
        assertFalse("$Standalone is on when the route opens", node.isChecked)
        val bounds = node.visibleBounds
        assertTrue(
            "$Standalone's checkable node is ${bounds.width()} x ${bounds.height()} px, not the 48.dp target (${px(48f)} px)",
            abs(bounds.width() - px(48f)) <= 2 && abs(bounds.height() - px(48f)) <= 2,
        )
        // The target is larger than the drawn track, so the track is found on screen. The column
        // 6.dp past the middle crosses the off track clear of the thumb.
        val x = bounds.centerX() + px(6f)
        val shot = instrumentation.screenshot()
        val plane = shot.getPixel(x, bounds.centerY() - px(20f))
        fun drawn(y: Int) = distance(shot.getPixel(x, y), plane) > 3
        var top = bounds.centerY()
        while (top > bounds.top - px(8f) && drawn(top - 1)) top--
        var bottom = bounds.centerY()
        while (bottom < bounds.bottom + px(8f) && drawn(bottom)) bottom++
        assertTrue(
            "$Standalone's track is drawn ${bottom - top} px tall, not 26.dp (${px(26f)} px)",
            abs(bottom - top - px(26f)) <= 2,
        )

        device.click(bounds.centerX(), top - px(12f))
        assertFalse("a tap 12.dp above the track toggled $Standalone", waitUntil(600) { standalone().isChecked })

        device.click(bounds.centerX(), top - px(10f))
        assertTrue("a tap 10.dp above the track did not toggle $Standalone", waitUntil(1000) { standalone().isChecked })
        SystemClock.sleep(600)
        assertTrue("$Standalone turned back off after one tap", standalone().isChecked)
    }

    @Test
    fun tabThenEnterTogglesTheSwitch() {
        instrumentation.launchRoute(device, Route)
        val before = standalone().isChecked
        var tabs = 0
        while (!focused() && tabs < 12) {
            device.pressKeyCode(KeyEvent.KEYCODE_TAB)
            device.wait(Until.hasObject(By.focused(true)), 500)
            tabs++
        }
        assertTrue("Tab did not reach $Standalone in $tabs presses", focused())

        device.pressKeyCode(KeyEvent.KEYCODE_ENTER)
        assertTrue("Enter did not toggle $Standalone", waitUntil(1000) { standalone().isChecked != before })
        SystemClock.sleep(600)
        assertEquals("$Standalone after one Enter", !before, standalone().isChecked)

        // A touch on the page margin puts the window back in touch mode for the next test.
        device.click(px(4f), standalone().visibleBounds.centerY())
        device.waitForIdle()
        SystemClock.sleep(300)
        assertEquals("$Standalone after a touch on the margin", !before, standalone().isChecked)
    }
}
