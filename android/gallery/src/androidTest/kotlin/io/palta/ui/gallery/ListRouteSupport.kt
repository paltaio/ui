package io.palta.ui.gallery

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.Instrumentation
import android.app.UiAutomation
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.view.InputDevice
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.view.inputmethod.EditorInfo
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.By
import androidx.test.uiautomator.Configurator
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import java.util.regex.Pattern
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.junit.Assert.assertTrue

private const val Gallery = "io.palta.ui.gallery"

/** Where screen captures go on the device, for the host to pull. */
private const val Captures = "/data/local/tmp/palta-ui"

/** Settings saved before a test changes them, kept on the device until they are put back. */
private const val AnimatorBackup = "/data/local/tmp/palta-ui-animator.bak"
private const val RotationBackup = "/data/local/tmp/palta-ui-rotation.bak"

/** What the inputs route reports while the keyboard is open and closed. */
internal const val ImeShown = "ime shown"
internal const val ImeHidden = "ime hidden"

/** The [UiAutomation] whose service info already lists every window. */
private var windowsListed: UiAutomation? = null

/**
 * The test's [UiAutomation], connected without suppressing accessibility services so TalkBack stays
 * bound while the test reads and acts on nodes, and set to list every window on screen. UiDevice is
 * set to the same flags, since a connection with other flags replaces this one. Once connected, a
 * call stays in the test process: the service info is read and written only for a new connection.
 */
internal fun Instrumentation.automation(): UiAutomation {
    Configurator.getInstance().setUiAutomationFlags(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
    val automation = getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
    if (automation !== windowsListed) {
        val info = automation.serviceInfo
        val windows = AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
        if (info.flags and windows == 0) {
            info.flags = info.flags or windows
            automation.serviceInfo = info
        }
        windowsListed = automation
    }
    return automation
}

/** Runs [script] in `sh` as the shell user; plain shell commands from the test are not parsed by a shell. */
internal fun Instrumentation.sh(script: String): String {
    val (output, input) = automation().executeShellCommandRw("sh")
    ParcelFileDescriptor.AutoCloseOutputStream(input).use { it.write("$script\nexit\n".toByteArray()) }
    return ParcelFileDescriptor.AutoCloseInputStream(output).use { it.readBytes().decodeToString() }
}

/** [dp] in whole pixels on the device under test. */
internal fun px(dp: Float): Int =
    (dp * InstrumentationRegistry.getInstrumentation().targetContext.resources.displayMetrics.density).roundToInt()

/** The whole screen as it shows now. */
internal fun Instrumentation.screenshot(): Bitmap = checkNotNull(automation().takeScreenshot()) { "no screenshot" }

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

/**
 * Opens the gallery on [route] with string [extras] in a fresh task and waits until it can take
 * touches, with the keyboard closed and the window in touch mode.
 */
internal fun Instrumentation.launchRoute(device: UiDevice, route: String, vararg extras: Pair<String, String>) {
    val intent = Intent()
        .setClassName(Gallery, "$Gallery.MainActivity")
        .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        .putExtra("route", route)
    for ((name, value) in extras) intent.putExtra(name, value)
    targetContext.startActivity(intent)
    // A dialog opened on launch is the active window, so the route's root is looked up in every window.
    check(waitUntil(5000) { galleryNodes().any { it.contentDescription?.toString() == "route:$route" } }) {
        "route $route did not open"
    }
    device.waitForIdle()
    // The window's enter transition outlasts idle; a touch sent during it never reaches the row.
    SystemClock.sleep(400L)
    if (readout(route) == ImeShown) hideKeyboard(device, route)
    // A key event from an earlier test leaves the window in keyboard mode, where focus draws rings.
    if (!inTouchMode()) {
        device.click(px(4f), px(200f))
        device.waitForIdle()
    }
}

private fun Instrumentation.inTouchMode(): Boolean {
    var touch = true
    runOnMainSync {
        val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
        touch = activity.window.decorView.isInTouchMode
    }
    return touch
}

/** Closes the keyboard if [route] reports it open, and fails unless the route then reports it closed. */
internal fun Instrumentation.hideKeyboard(device: UiDevice, route: String) {
    if (readout(route) == ImeShown) device.pressBack()
    assertTrue("the keyboard did not close", waitUntil(3000) { readout(route) == ImeHidden })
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
 * the route when one of its controls acts. Empty until then. The root is looked up in every gallery
 * window for up to 1 s: while a full-screen dialog window covers the Activity's, the system leaves
 * the Activity window out of the window list until the dialog window is gone.
 */
internal fun Instrumentation.readout(route: String): String {
    var root: AccessibilityNodeInfo? = null
    waitUntil(1_000L) {
        galleryNodes().firstOrNull { it.contentDescription?.toString() == "route:$route" }.also { root = it } != null
    }
    return checkNotNull(root) { "route:$route is not on screen" }.stateDescription?.toString().orEmpty()
}

/** Injects one touch screen event of the gesture that went down at [downTime]. */
internal fun Instrumentation.touch(downTime: Long, action: Int, x: Float, y: Float) {
    val event = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action, x, y, 0)
    event.source = InputDevice.SOURCE_TOUCHSCREEN
    try {
        check(automation().injectInputEvent(event, true)) { "touch action $action was not injected" }
    } finally {
        event.recycle()
    }
}

/** Holds a real touch at ([x], [y]) past the tap timeout, runs [whileHeld], then lifts it. */
internal fun Instrumentation.holdTouch(x: Float, y: Float, whileHeld: () -> Unit) {
    val downTime = SystemClock.uptimeMillis()
    touch(downTime, MotionEvent.ACTION_DOWN, x, y)
    try {
        SystemClock.sleep(ViewConfiguration.getTapTimeout() + 250L)
        whileHeld()
    } finally {
        touch(downTime, MotionEvent.ACTION_UP, x, y)
    }
}

/** Every gallery window on screen with its root node. */
private fun Instrumentation.galleryWindows(): List<Pair<AccessibilityWindowInfo, AccessibilityNodeInfo>> =
    automation().windows
        .mapNotNull { window -> window.root?.takeIf { it.packageName?.toString() == Gallery }?.let { window to it } }

/**
 * The root of the gallery's largest window, so a popup or TalkBack's overlay is never read in its
 * place, and the lowest of them when a dialog window covers the same area as the Activity's; the
 * active window's root when no gallery window is listed.
 */
private fun Instrumentation.galleryRoot(): AccessibilityNodeInfo? {
    val gallery = galleryWindows().maxWithOrNull(
        compareBy<Pair<AccessibilityWindowInfo, AccessibilityNodeInfo>>(
            { (window, _) -> Rect().also(window::getBoundsInScreen).let { it.width() * it.height() } },
            { (window, _) -> -window.layer },
        ),
    )
    return gallery?.second ?: automation().rootInActiveWindow
}

/** Every node under [root], breadth first, refreshed first where the cache can be stale. */
private fun walk(root: AccessibilityNodeInfo, refreshEach: Boolean): List<AccessibilityNodeInfo> {
    val found = mutableListOf<AccessibilityNodeInfo>()
    val pending = ArrayDeque<AccessibilityNodeInfo>()
    pending += root
    while (pending.isNotEmpty()) {
        val node = pending.removeFirst()
        if (refreshEach && !node.refresh()) continue
        found += node
        for (i in 0 until node.childCount) node.getChild(i)?.let(pending::add)
    }
    return found
}

/**
 * Every node in the gallery's window as it is now, breadth first. Waits up to 2 s for a window
 * during a transition.
 */
internal fun Instrumentation.nodes(): List<AccessibilityNodeInfo> {
    // The accessibility cache can keep a node's old text after Compose swaps it.
    val refreshEach = Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
    if (!refreshEach) automation().clearCache()
    waitUntil(2000) { galleryRoot() != null }
    return walk(checkNotNull(galleryRoot()) { "no gallery window or active window" }, refreshEach)
}

/** Every node in every gallery window as it is now, an open dialog's included. */
internal fun Instrumentation.galleryNodes(): List<AccessibilityNodeInfo> {
    val refreshEach = Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
    if (!refreshEach) automation().clearCache()
    return galleryWindows().flatMap { (_, root) -> walk(root, refreshEach) }
}

/** The editable node named [hint] through its hint text, or null while it is not in the window. */
internal fun Instrumentation.editable(hint: String): AccessibilityNodeInfo? =
    nodes().firstOrNull { it.isEditable && it.hintText?.toString() == hint }

/** The node showing exactly [text], or null. */
internal fun Instrumentation.textNode(text: String): AccessibilityNodeInfo? =
    nodes().firstOrNull { it.text?.toString() == text && !it.isEditable }

/** Bounds of [node] on screen. */
internal fun AccessibilityNodeInfo.screenBounds(): Rect = Rect().also { getBoundsInScreen(it) }

/**
 * Drags a real touch at [x] from [fromY] to [toY] over about 300 ms, then holds still before
 * lifting, so the page scrolls by the drag and does not fling.
 */
private fun Instrumentation.dragBy(x: Int, fromY: Int, toY: Int) {
    val downTime = SystemClock.uptimeMillis()
    fun inject(action: Int, y: Int) = touch(downTime, action, x.toFloat(), y.toFloat())
    inject(MotionEvent.ACTION_DOWN, fromY)
    try {
        for (step in 1..20) {
            SystemClock.sleep(15L)
            inject(MotionEvent.ACTION_MOVE, fromY + (toY - fromY) * step / 20)
        }
        repeat(10) {
            SystemClock.sleep(20L)
            inject(MotionEvent.ACTION_MOVE, toY)
        }
    } finally {
        inject(MotionEvent.ACTION_UP, toY)
    }
}

/**
 * Scrolls the page in short drags until the editable node named [hint] is fully on screen in the
 * upper half, clear of where the keyboard opens, and returns it.
 */
internal fun Instrumentation.reveal(device: UiDevice, hint: String): AccessibilityNodeInfo {
    val height = device.displayHeight
    val x = device.displayWidth / 2
    repeat(16) {
        val node = editable(hint)?.takeIf { it.isVisibleToUser }
        val bounds = node?.screenBounds()
        if (node != null && bounds != null && bounds.top >= height / 10 && bounds.bottom <= height / 2) return node
        if (bounds != null && bounds.top < height / 10) {
            dragBy(x, height * 4 / 10, height * 6 / 10)
        } else {
            dragBy(x, height * 7 / 10, height * 45 / 100)
        }
        device.waitForIdle()
        SystemClock.sleep(300L)
    }
    throw AssertionError("$hint could not be scrolled into the upper half of the screen")
}

/** Taps the middle of [node]. */
internal fun UiDevice.tap(node: AccessibilityNodeInfo) {
    val bounds = node.screenBounds()
    click(bounds.centerX(), bounds.centerY())
}

/** Puts [text] on the clipboard from the gallery's own process. */
internal fun Instrumentation.setClipboard(text: String) {
    val clipboard = targetContext.getSystemService(ClipboardManager::class.java)
    runOnMainSync { clipboard.setPrimaryClip(ClipData.newPlainText("palta-ui test", text)) }
}

/** Long-presses ([x], [y]) and picks Paste from the text toolbar that opens. */
internal fun UiDevice.pasteFromToolbar(x: Int, y: Int) {
    // A drag that does not move, held past the long-press timeout.
    swipe(x, y, x, y, 200)
    val paste = wait(Until.findObject(By.text(Pattern.compile("(?i)paste"))), 3000)
    checkNotNull(paste) { "the text toolbar did not offer Paste" }.click()
    waitForIdle()
}

/**
 * The [EditorInfo] the focused view fills for a new input connection. Call it after the keyboard
 * checks: the connection it opens replaces the one the keyboard holds.
 */
internal fun Instrumentation.focusedEditorInfo(): EditorInfo {
    var info: EditorInfo? = null
    runOnMainSync {
        val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
        val focused = checkNotNull(activity.window.decorView.findFocus()) { "no focused view" }
        val out = EditorInfo()
        if (focused.onCreateInputConnection(out) != null) info = out
    }
    return checkNotNull(info) { "the focused view has no input session" }
}

/** Restores a `settings` value read before a test changed it; `null` means it was not set. */
internal fun UiDevice.restoreSetting(namespace: String, key: String, value: String) {
    if (value == "null" || value.isEmpty()) {
        // Android 17 keeps a deleted animator scale cached until the value changes once more.
        if (key == "animator_duration_scale") executeShellCommand("settings put $namespace $key 1.0")
        executeShellCommand("settings delete $namespace $key")
    } else {
        executeShellCommand("settings put $namespace $key $value")
    }
}

/** Restores every `namespace key value` line of [saved]. */
private fun UiDevice.restoreAll(saved: String) {
    for (line in saved.lines()) {
        val parts = line.split(' ', limit = 3)
        if (parts.size == 3) restoreSetting(parts[0], parts[1], parts[2])
    }
}

/**
 * Saves the `settings` values of [keys], as namespace to key, to the device file [marker], runs
 * [block], then puts them back and removes the file, whatever [block] does. A marker left by a run
 * that was killed is restored first, so the values saved are the ones from before that run.
 */
internal fun UiDevice.withSettingsSaved(marker: String, keys: List<Pair<String, String>>, block: () -> Unit) {
    val instrumentation = InstrumentationRegistry.getInstrumentation()
    restoreAll(instrumentation.sh("test -f '$marker' && cat '$marker'"))
    val saved = keys.joinToString("\n") { (namespace, key) ->
        "$namespace $key ${executeShellCommand("settings get $namespace $key").trim()}"
    }
    instrumentation.sh("cat > $marker <<'END'\n$saved\nEND")
    check(executeShellCommand("cat $marker") == "$saved\n") { "$marker was not written" }
    try {
        block()
    } finally {
        restoreAll(saved)
        executeShellCommand("rm -f $marker")
    }
}

/**
 * Runs [block] with the display frozen in landscape, then puts back portrait and the rotation
 * settings found before, whatever [block] does.
 */
internal fun UiDevice.inLandscape(block: () -> Unit) {
    val automation = InstrumentationRegistry.getInstrumentation().automation()
    val keys = listOf("system" to "user_rotation", "system" to "accelerometer_rotation")
    withSettingsSaved(RotationBackup, keys) {
        try {
            check(automation.setRotation(UiAutomation.ROTATION_FREEZE_90)) { "landscape was refused" }
            check(waitUntil(5000) { displayWidth > displayHeight }) { "the display did not turn to landscape" }
            waitForIdle()
            block()
        } finally {
            automation.setRotation(UiAutomation.ROTATION_FREEZE_0)
            waitUntil(5000) { displayWidth < displayHeight }
        }
    }
    if (executeShellCommand("settings get system accelerometer_rotation").trim() == "1") {
        automation.setRotation(UiAutomation.ROTATION_UNFREEZE)
    }
    waitForIdle()
}

/** Runs [block] with `animator_duration_scale` at [scale], then puts back the value found before. */
internal fun UiDevice.withAnimatorScale(scale: String, block: () -> Unit) =
    withSettingsSaved(AnimatorBackup, listOf("global" to "animator_duration_scale")) {
        executeShellCommand("settings put global animator_duration_scale $scale")
        block()
    }

/** The events [route] reports, oldest first: its readout split at ", ". */
internal fun Instrumentation.events(route: String): List<String> =
    readout(route).split(", ").filter { it.isNotEmpty() }

/** Fails unless the device navigates by gestures, which predictive back needs. */
internal fun UiDevice.requireGestureNavigation() {
    val mode = executeShellCommand("settings get secure navigation_mode").trim()
    check(mode == "2") { "predictive back needs gesture navigation; navigation_mode is $mode" }
}

/**
 * A back gesture from the screen's left edge at mid-height: the touch moves to [reach] of the
 * screen width over 400 ms and holds for [holdMillis]. With [cancel], it slides back to the edge
 * before lifting, which cancels the gesture; otherwise it lifts where it is, which commits it.
 */
internal fun Instrumentation.backSwipe(device: UiDevice, reach: Float, holdMillis: Long, cancel: Boolean) {
    val y = device.displayHeight / 2f
    val edge = 2f
    val far = device.displayWidth * reach
    val downTime = SystemClock.uptimeMillis()
    touch(downTime, MotionEvent.ACTION_DOWN, edge, y)
    var x = edge
    try {
        for (step in 1..20) {
            SystemClock.sleep(20L)
            x = edge + (far - edge) * step / 20
            touch(downTime, MotionEvent.ACTION_MOVE, x, y)
        }
        val end = SystemClock.uptimeMillis() + holdMillis
        while (SystemClock.uptimeMillis() < end) {
            SystemClock.sleep(20L)
            touch(downTime, MotionEvent.ACTION_MOVE, x, y)
        }
        if (cancel) {
            for (step in 1..15) {
                SystemClock.sleep(20L)
                x = far + (edge - far) * step / 15
                touch(downTime, MotionEvent.ACTION_MOVE, x, y)
            }
        }
    } finally {
        touch(downTime, MotionEvent.ACTION_UP, x, y)
    }
}

/**
 * True when the status bar's icons in [screen] are darker than the bar behind them: among the
 * bar's pixels that stand out from its median luminance by more than 60, at least 20 are darker
 * and more are darker than lighter.
 */
internal fun statusBarIconsAreDark(screen: Bitmap): Boolean {
    val resources = InstrumentationRegistry.getInstrumentation().targetContext.resources
    val id = resources.getIdentifier("status_bar_height", "dimen", "android")
    val height = if (id != 0) resources.getDimensionPixelSize(id) else px(24f)
    val luminance = IntArray(screen.width * height)
    for (y in 0 until height) {
        for (x in 0 until screen.width) {
            val c = screen.getPixel(x, y)
            luminance[y * screen.width + x] = (Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114) / 1000
        }
    }
    val median = luminance.sorted()[luminance.size / 2]
    val darker = luminance.count { it < median - 60 }
    val lighter = luminance.count { it > median + 60 }
    return darker >= 20 && darker > lighter
}
