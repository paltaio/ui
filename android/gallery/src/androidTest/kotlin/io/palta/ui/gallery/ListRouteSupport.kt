package io.palta.ui.gallery

import android.app.Instrumentation
import android.content.Intent
import android.os.SystemClock
import android.view.InputDevice
import android.view.MotionEvent
import android.view.ViewConfiguration
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.junit.Assert.assertTrue

private const val Gallery = "io.palta.ui.gallery"

/** Where screen captures go on the device, for the host to pull. */
private const val Captures = "/data/local/tmp/palta-ui"

internal fun Instrumentation.launchListRoute(device: UiDevice) = launchRoute(device, "list")

/** Opens the gallery on [route] in a fresh task and waits until it can take touches. */
internal fun Instrumentation.launchRoute(device: UiDevice, route: String) {
    val intent = Intent()
        .setClassName(Gallery, "$Gallery.MainActivity")
        .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        .putExtra("route", route)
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
