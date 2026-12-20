package io.palta.ui.gallery

import android.graphics.Color
import android.os.SystemClock
import android.view.ViewConfiguration
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import kotlin.math.abs
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class ScreenDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)
    private val resources = instrumentation.targetContext.resources
    private val density = resources.displayMetrics.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    private fun screenshot() = checkNotNull(instrumentation.uiAutomation.takeScreenshot()) { "no screenshot" }

    private fun statusBarHeight(): Int {
        val id = resources.getIdentifier("status_bar_height", "dimen", "android")
        check(id != 0) { "no status bar height on this device" }
        return resources.getDimensionPixelSize(id)
    }

    /** Top edge, in screen px, of the node showing [text]. */
    private fun topOf(text: String): Int =
        checkNotNull(device.wait(Until.findObject(By.textContains(text)), 5000)) { "$text is not on screen" }.visibleBounds.top

    /** Drags the list up by [dp] slowly enough that nothing flings, and waits for it to settle. */
    private fun slowDrag(dp: Float) {
        val x = device.displayWidth / 2
        val from = (device.displayHeight * 0.6f).roundToInt()
        val slop = ViewConfiguration.get(instrumentation.targetContext).scaledTouchSlop
        val distance = px(abs(dp)) + slop
        val to = if (dp > 0) from - distance else from + distance
        check(device.drag(x, from, x, to, 200)) { "the drag was not injected" }
        device.waitForIdle()
        SystemClock.sleep(300)
    }

    @Test
    fun slowDragsAcrossTheTitleCrossingAreRecorded() {
        for ((route, reference) in listOf("boxes" to "studio-display", "detail" to "Containers")) {
            instrumentation.launchRoute(device, route)
            val before = topOf(reference)
            device.recordScreen("screen_${route}_crossing") {
                val x = device.displayWidth / 2
                val from = (device.displayHeight * 0.6f).roundToInt()
                check(device.drag(x, from, x, from - px(160f), 400)) { "the drag was not injected" }
                device.waitForIdle()
            }
            val moved = before - topOf(reference)
            assertTrue("$route scrolled $moved px, under the ${px(120f)} px the crossing needs", moved >= px(120f))
        }
    }

    @Test
    fun statusBarIconsAreDarkOnPaperAndLightOnCarbon() {
        val bar = statusBarHeight()
        for (route in listOf("boxes", "detail")) {
            for ((appearance, darkIcons) in listOf("paper" to true, "carbon" to false)) {
                instrumentation.launchRoute(device, route, "appearance" to appearance)
                SystemClock.sleep(300)
                val shot = screenshot()
                val surface = Color.luminance(shot.getPixel(px(4f), bar + px(4f)))
                var icons = 0
                for (y in 0 until bar) {
                    for (x in 0 until shot.width) {
                        val l = Color.luminance(shot.getPixel(x, y))
                        if (if (darkIcons) l < surface - 0.4f else l > surface + 0.4f) icons++
                    }
                }
                assertTrue("$route on $appearance: $icons status bar pixels in the icon color", icons >= 20)
                device.capture("screen_${route}_${appearance}_status-bar")
            }
        }
    }

    @Test
    fun tapOnTheHeaderAboveAScrolledRowDoesNothing() {
        instrumentation.launchRoute(device, "boxes")
        val headerMiddle = statusBarHeight() + px(28f)
        // The first row: lower rows cannot reach the header before the list ends on a 873.dp screen.
        val target = checkNotNull(device.wait(Until.findObject(By.textContains("living-room-tv")), 5000)) {
            "living-room-tv is not on screen"
        }.visibleBounds.centerY()
        // A row further down stays clear of the header and shows how far the list really moved.
        val reference = "kitchen-frame"
        var predicted = target
        var drags = 0
        while (abs(predicted - headerMiddle) > px(8f) && drags++ < 4) {
            val before = topOf(reference)
            slowDrag((predicted - headerMiddle) / density)
            predicted -= before - topOf(reference)
        }
        assertTrue(
            "living-room-tv's center ended at $predicted px, the header's middle is at $headerMiddle px",
            abs(predicted - headerMiddle) <= px(12f),
        )

        device.click(device.displayWidth / 2, headerMiddle)
        SystemClock.sleep(600)
        assertFalse("the tap opened detail", device.hasObject(By.desc("route:detail")))
        assertEquals("readout after a tap on the header", "", instrumentation.readout("boxes"))
    }

    @Test
    fun compactTitleIsExposedAtRest() {
        instrumentation.launchRoute(device, "boxes")
        assertTrue(
            "the Boxes heading is not exposed to accessibility at rest",
            device.wait(Until.hasObject(By.text("Boxes")), 5000),
        )
    }
}
