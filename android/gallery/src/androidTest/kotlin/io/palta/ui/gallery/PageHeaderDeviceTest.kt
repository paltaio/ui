package io.palta.ui.gallery

import android.graphics.Color
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Gallery = "io.palta.ui.gallery"
private const val Route = "page-header"
private const val BackLabel = "Back to boxes"

/** Largest RGB channel difference between two colors. */
private fun distance(a: Int, b: Int): Int =
    max(abs(Color.red(a) - Color.red(b)), max(abs(Color.green(a) - Color.green(b)), abs(Color.blue(a) - Color.blue(b))))

@RunWith(AndroidJUnit4::class)
class PageHeaderDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)
    private val density = instrumentation.targetContext.resources.displayMetrics.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    private fun screenshot() = checkNotNull(instrumentation.uiAutomation.takeScreenshot()) { "no screenshot" }

    private fun waitUntil(timeoutMillis: Long, condition: () -> Boolean): Boolean {
        val end = SystemClock.uptimeMillis() + timeoutMillis
        while (SystemClock.uptimeMillis() < end) {
            if (condition()) return true
            SystemClock.sleep(50)
        }
        return condition()
    }

    /** The back button of the first specimen with one, the scrolled bar. */
    private fun firstBack(): UiObject2 {
        check(device.wait(Until.hasObject(By.desc(BackLabel)), 5000)) { "no back button on route $Route" }
        return device.findObjects(By.desc(BackLabel)).minBy { it.visibleBounds.top }
    }

    @Test
    fun tapJustOutsideTheBackButtonActivatesIt() {
        instrumentation.launchRoute(device, Route)
        // The drawn button is 40.dp square around the center of its node, whatever bounds the node reports.
        val bounds = firstBack().visibleBounds
        val y = bounds.centerY()
        val drawnStart = bounds.exactCenterX() - px(20f)

        device.click((drawnStart - px(7f)).roundToInt(), y)
        SystemClock.sleep(600)
        assertEquals("readout after a tap 7.dp outside back", "", instrumentation.readout(Route))

        device.click((drawnStart - px(3f)).roundToInt(), y)
        assertTrue(
            "a tap 3.dp outside back did not activate it: readout '${instrumentation.readout(Route)}'",
            waitUntil(1000) { instrumentation.readout(Route) == "back 2" },
        )
    }

    @Test
    fun tabFocusesBackWithItsRing() {
        instrumentation.launchRoute(device, Route)
        val expected = firstBack().visibleBounds
        fun focused() = By.focused(true).desc(BackLabel)
        var tabs = 0
        // UiDevice.pressKeyCode can skip the first specimen; the shell's key event lands on it.
        while (!device.hasObject(focused()) && tabs < 10) {
            device.executeShellCommand("input keyevent KEYCODE_TAB")
            device.wait(Until.hasObject(focused()), 1000)
            tabs++
        }
        val target = checkNotNull(device.findObject(focused())) { "Tab did not reach $BackLabel" }
        assertEquals("the focused back button", expected, target.visibleBounds)
        SystemClock.sleep(200)

        val shot = screenshot()
        val y = expected.centerY()
        val drawnEnd = expected.exactCenterX() + px(20f)
        val ring = shot.getPixel((drawnEnd + px(3f)).roundToInt(), y)
        val surface = shot.getPixel((expected.exactCenterX() - px(28f)).roundToInt(), y)
        assertTrue(
            "no ring 3.dp outside back: ${Integer.toHexString(ring)} on ${Integer.toHexString(surface)}",
            distance(ring, surface) > 24,
        )
        device.capture("page-header_focused")
    }

    @Test
    fun interactiveProvidersRedrawTheSurfaceWithoutJank() {
        instrumentation.launchRoute(device, Route)
        val title = checkNotNull(device.wait(Until.findObject(By.text("kitchen-frame")), 5000)) {
            "the interactive specimen is not on screen"
        }.visibleBounds
        // Below the title line and above the hairline: plain surface whatever the title shows.
        val x = px(8f)
        val y = title.centerY() + px(19f)
        fun set(label: String): Int {
            checkNotNull(device.findObject(By.text(label))) { "no $label button" }.click()
            device.waitForIdle()
            SystemClock.sleep(300)
            return screenshot().getPixel(x, y)
        }

        val base = set("0")
        device.executeShellCommand("dumpsys gfxinfo $Gallery reset")
        val quarter = set("0.25")
        val half = set("0.5")
        val full = set("1")
        val back = set("0")
        val stats = device.executeShellCommand("dumpsys gfxinfo $Gallery")

        val steps = listOf(quarter, half, full).map { distance(it, base) }
        assertTrue("surface does not move away from base step by step: $steps", steps[0] in 1 until steps[1] && steps[1] < steps[2])
        assertTrue("surface after 0 again: ${Integer.toHexString(back)}", distance(back, base) <= 2)
        val janky = Regex("""Janky frames: (\d+)""").find(stats)?.groupValues?.get(1)?.toInt()
        assertEquals("janky frames while the specimen redrew", 0, checkNotNull(janky) { "no janky frame count in:\n$stats" })
    }
}
