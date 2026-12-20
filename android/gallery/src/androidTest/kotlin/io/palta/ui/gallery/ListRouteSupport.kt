package io.palta.ui.gallery

import android.app.Instrumentation
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.os.SystemClock
import android.view.InputDevice
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.junit.Assert.assertTrue

private const val Gallery = "io.palta.ui.gallery"

/** Where screen captures go on the device, for the host to pull. */
private const val Captures = "/data/local/tmp/palta-ui"

/** [dp] in whole pixels on the device under test. */
internal fun px(dp: Float): Int =
    (dp * InstrumentationRegistry.getInstrumentation().targetContext.resources.displayMetrics.density).roundToInt()

/** The whole screen as it shows now. */
internal fun Instrumentation.screenshot(): Bitmap = checkNotNull(uiAutomation.takeScreenshot()) { "no screenshot" }

/** Largest RGB channel difference between two colors. */
internal fun distance(a: Int, b: Int): Int =
    max(abs(Color.red(a) - Color.red(b)), max(abs(Color.green(a) - Color.green(b)), abs(Color.blue(a) - Color.blue(b))))

/** Checks [condition] every 50 ms until it holds or [timeoutMillis] pass, and returns its last result. */
internal fun waitUntil(timeoutMillis: Long, condition: () -> Boolean): Boolean {
    val end = SystemClock.uptimeMillis() + timeoutMillis
    while (SystemClock.uptimeMillis() < end) {
        if (condition()) return true
        SystemClock.sleep(50)
    }
    return condition()
}

internal fun Instrumentation.launchListRoute(device: UiDevice) = launchRoute(device, "list")

/** Opens the gallery on [route] with string [extras] in a fresh task and waits until it can take touches. */
internal fun Instrumentation.launchRoute(device: UiDevice, route: String, vararg extras: Pair<String, String>) {
    val intent = Intent()
        .setClassName(Gallery, "$Gallery.MainActivity")
        .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        .putExtra("route", route)
    for ((name, value) in extras) intent.putExtra(name, value)
    targetContext.startActivity(intent)
    check(device.wait(Until.hasObject(By.pkg(Gallery).desc("route:$route")), 5000)) { "route $route did not open" }
    device.waitForIdle()
    // The window's enter transition outlasts idle; a touch sent during it never reaches the row.
    SystemClock.sleep(400L)
}

/** Saves the screen to `Captures/<name>.png` and checks the file landed. */
internal fun UiDevice.capture(name: String) {
    val path = "$Captures/$name.png"
    executeShellCommand("mkdir -p $Captures")
    executeShellCommand("screencap -p $path")
    assertTrue("$path was not written", executeShellCommand("ls $path").trim() == path)
}

/**
 * Records the screen to `Captures/<name>.mp4` at normal speed while [during] runs, then checks the
 * file landed.
 */
internal fun UiDevice.recordScreen(name: String, during: () -> Unit) {
    val path = "$Captures/$name.mp4"
    executeShellCommand("mkdir -p $Captures")
    executeShellCommand("rm -f $path")
    val recording = thread { executeShellCommand("screenrecord --time-limit 30 $path") }
    // screenrecord needs a moment before its first frame.
    SystemClock.sleep(600L)
    try {
        during()
        SystemClock.sleep(400L)
    } finally {
        executeShellCommand("pkill -INT screenrecord")
        recording.join(10_000L)
    }
    assertTrue("$path was not written", executeShellCommand("ls $path").trim() == path)
}

/**
 * The gallery's tap readout on [route]: the state description of the route's root node, written by
 * the route when one of its controls acts. Empty until then.
 */
internal fun Instrumentation.readout(route: String): String {
    val pending = ArrayDeque<AccessibilityNodeInfo>()
    pending += checkNotNull(uiAutomation.rootInActiveWindow) { "no active window" }
    while (pending.isNotEmpty()) {
        val node = pending.removeFirst()
        if (node.contentDescription?.toString() == "route:$route") return node.stateDescription?.toString().orEmpty()
        for (i in 0 until node.childCount) node.getChild(i)?.let(pending::add)
    }
    throw AssertionError("route:$route is not on screen")
}

/** Holds a real touch at ([x], [y]) past the tap timeout, runs [whileHeld], then lifts it. */
internal fun Instrumentation.holdTouch(x: Float, y: Float, whileHeld: () -> Unit) {
    val downTime = SystemClock.uptimeMillis()
    fun inject(action: Int) {
        val event = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, x, y, 0)
        event.source = InputDevice.SOURCE_TOUCHSCREEN
        check(uiAutomation.injectInputEvent(event, true)) { "touch action $action was not injected" }
        event.recycle()
    }
    inject(MotionEvent.ACTION_DOWN)
    try {
        SystemClock.sleep(ViewConfiguration.getTapTimeout() + 250L)
        whileHeld()
    } finally {
        inject(MotionEvent.ACTION_UP)
    }
}
