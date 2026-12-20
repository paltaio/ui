package io.palta.ui.gallery

import android.graphics.Color
import android.os.SystemClock
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Loading = "Loading"

/** Largest RGB channel difference between two colors. */
private fun distance(a: Int, b: Int): Int =
    max(abs(Color.red(a) - Color.red(b)), max(abs(Color.green(a) - Color.green(b)), abs(Color.blue(a) - Color.blue(b))))

@RunWith(AndroidJUnit4::class)
class ButtonDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)
    private val density = instrumentation.targetContext.resources.displayMetrics.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    private fun screenshot() = checkNotNull(instrumentation.uiAutomation.takeScreenshot()) { "no screenshot" }

    /** The clickable node of the button labeled [label]. */
    private fun button(label: String): UiObject2 {
        var node: UiObject2? = checkNotNull(device.wait(Until.findObject(By.text(label)), 5000)) { "$label is not on screen" }
        while (node != null && !node.isClickable) node = node.parent
        return checkNotNull(node) { "$label has no clickable node" }
    }

    private fun AccessibilityNodeInfo.holds(label: String): Boolean {
        if (text?.toString() == label) return true
        return (0 until childCount).any { getChild(it)?.holds(label) == true }
    }

    /** State description of the outermost clickable node that holds [label]. */
    private fun stateOf(label: String): String? {
        val pending = ArrayDeque<AccessibilityNodeInfo>()
        pending += checkNotNull(instrumentation.uiAutomation.rootInActiveWindow) { "no active window" }
        while (pending.isNotEmpty()) {
            val node = pending.removeFirst()
            if (node.isClickable && node.holds(label)) return node.stateDescription?.toString()
            for (i in 0 until node.childCount) node.getChild(i)?.let(pending::add)
        }
        throw AssertionError("no clickable node holds $label")
    }

    private fun waitUntil(timeoutMillis: Long, condition: () -> Boolean): Boolean {
        val end = SystemClock.uptimeMillis() + timeoutMillis
        while (SystemClock.uptimeMillis() < end) {
            if (condition()) return true
            SystemClock.sleep(50)
        }
        return condition()
    }

    /** Injects one touch event; with [sync] the call returns once the app has received it. */
    private fun touch(action: Int, downTime: Long, x: Float, y: Float, sync: Boolean) {
        val event = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, x, y, 0)
        event.source = InputDevice.SOURCE_TOUCHSCREEN
        check(instrumentation.uiAutomation.injectInputEvent(event, sync)) { "touch action $action was not injected" }
        event.recycle()
    }

    @Test
    fun tapJustAboveASmallButtonActivatesIt() {
        instrumentation.launchRoute(device, "button")
        // The accessibility bounds of a button under 48.dp already include its touch target, so the
        // drawn edges are found on screen.
        val bounds = button("Start").visibleBounds
        assertTrue("Start is loading before any tap", stateOf("Start") != Loading)
        val shot = screenshot()
        val x = bounds.centerX()
        // The middle of the 6.dp gap between the 16.dp icon and the label, inset 14.dp: plain plate,
        // past the corner curve, so the column runs the full 40.dp. The label's ink is close to base.
        val probeX = bounds.left + px(14f + 16f + 3f)
        val base = shot.getPixel(px(4f), bounds.centerY())
        fun drawn(y: Int) = distance(shot.getPixel(probeX, y), base) > 3
        var visualTop = bounds.centerY()
        while (visualTop > bounds.top - px(8f) && drawn(visualTop - 1)) visualTop--
        var visualBottom = bounds.centerY()
        while (visualBottom < bounds.bottom + px(8f) && drawn(visualBottom)) visualBottom++
        assertTrue(
            "Start is drawn ${visualBottom - visualTop} px tall, not 40.dp (${px(40f)} px)",
            abs(visualBottom - visualTop - px(40f)) <= 2,
        )
        assertFalse("3.dp above Start's drawn top is not the page", drawn(visualTop - px(3f)))

        device.click(x, visualTop - px(7f))
        assertFalse("a tap 7.dp above Start activated it", waitUntil(600) { stateOf("Start") == Loading })

        device.click(x, visualTop - px(3f))
        assertTrue("a tap 3.dp above Start did not activate it", waitUntil(1000) { stateOf("Start") == Loading })
    }

    @Test
    fun keyboardFocusDrawsTheRingOutsideTheButtonUntilTheNextTouch() {
        instrumentation.launchRoute(device, "button")
        fun focused() = By.focused(true).clickable(true)
        var tabs = 0
        while (!device.hasObject(focused()) && tabs < 10) {
            device.pressKeyCode(KeyEvent.KEYCODE_TAB)
            device.wait(Until.hasObject(focused()), 500)
            tabs++
        }
        val target = checkNotNull(device.findObject(focused())) { "Tab did not reach a button" }
        val bounds = target.visibleBounds
        val ringX = bounds.right + px(3f)
        val y = bounds.centerY()
        SystemClock.sleep(200)

        val shot = screenshot()
        val base = shot.getPixel(px(4f), y)
        assertTrue(
            "no ring 3.dp outside the focused button's end: ${Integer.toHexString(shot.getPixel(ringX, y))} on ${Integer.toHexString(base)}",
            distance(shot.getPixel(ringX, y), base) > 24,
        )
        device.capture("button_focused")

        // A touch puts the window back in touch mode, where the ring is not drawn.
        device.click(px(4f), y)
        device.waitForIdle()
        SystemClock.sleep(300)
        val after = screenshot()
        assertTrue(
            "ring still drawn after a touch: ${Integer.toHexString(after.getPixel(ringX, y))}",
            distance(after.getPixel(ringX, y), base) <= 6,
        )
    }

    @Test
    fun fortyMillisecondTapShowsThePressedFillThenRests() {
        instrumentation.launchRoute(device, "button")
        val bounds = button("Change source").visibleBounds
        val x = bounds.left + px(12f)
        val y = bounds.centerY()
        val rest = screenshot().getPixel(x, y)

        // Not waiting for the down to land keeps it 40 ms before the up; injecting takes time of its own.
        val down = SystemClock.uptimeMillis()
        touch(MotionEvent.ACTION_DOWN, down, bounds.exactCenterX(), bounds.exactCenterY(), sync = false)
        val remaining = 40L - (SystemClock.uptimeMillis() - down)
        if (remaining > 0) SystemClock.sleep(remaining)

        // In a scrolling column the press starts when the up arrives, so the hold runs from the up.
        // The up is delivered before the capture, and two frames pass for the pressed fill to show.
        val up = SystemClock.uptimeMillis()
        touch(MotionEvent.ACTION_UP, down, bounds.exactCenterX(), bounds.exactCenterY(), sync = true)
        SystemClock.sleep(16)
        val startedAt = SystemClock.uptimeMillis() - up
        val pressed = screenshot().getPixel(x, y)
        val finishedAt = SystemClock.uptimeMillis() - up
        val hold = ViewConfiguration.getPressedStateDuration()
        assertTrue(
            "the capture started $startedAt ms after up (finished at $finishedAt ms), past the $hold ms hold",
            startedAt < hold,
        )
        assertTrue(
            "no pressed fill in the capture taken $startedAt to $finishedAt ms after up: " +
                "${Integer.toHexString(pressed)} against ${Integer.toHexString(rest)}",
            distance(pressed, rest) >= 12,
        )

        SystemClock.sleep(600)
        val after = screenshot().getPixel(x, y)
        assertTrue("fill after the fade: ${Integer.toHexString(after)}", distance(after, rest) <= 3)
    }
}
