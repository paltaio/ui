package io.palta.ui.gallery

import android.os.SystemClock
import android.view.MotionEvent
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.FixMethodOrder
import org.junit.Test
import org.junit.runner.RunWith
import org.junit.runners.MethodSorters

private const val Route = "overlays"
private const val RestartTitle = "Restart living-room-tv?"

// Names sort in run order, so the keyboard inset check runs first: it shows whether the dialog
// window receives window insets at all, which the other dialog checks rely on.
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
@RunWith(AndroidJUnit4::class)
class AlertDialogDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    /** The node in any gallery window showing exactly [text], or null. */
    private fun shown(text: String): AccessibilityNodeInfo? =
        instrumentation.galleryNodes().firstOrNull { it.text?.toString() == text && !it.isEditable }

    private fun waitShown(text: String): AccessibilityNodeInfo {
        var node: AccessibilityNodeInfo? = null
        assertTrue("$text did not show", waitUntil(3000) { shown(text).also { node = it } != null })
        return checkNotNull(node)
    }

    /** The last keyboard inset the dialog content reported, in px; 0 before any report. */
    private fun imeInset(): Int =
        instrumentation.events(Route).lastOrNull { it.startsWith("ime ") }?.removePrefix("ime ")?.toInt() ?: 0

    private fun tapAt(x: Float, y: Float) {
        val downTime = SystemClock.uptimeMillis()
        instrumentation.touch(downTime, MotionEvent.ACTION_DOWN, x, y)
        instrumentation.touch(downTime, MotionEvent.ACTION_UP, x, y)
    }

    @Test
    fun dialogWindowReceivesTheKeyboardInset() {
        instrumentation.launchRoute(device, Route, "open" to "rename")
        waitShown("Rename box")
        val field = checkNotNull(instrumentation.galleryNodes().firstOrNull { it.isEditable && it.hintText?.toString() == "Name" }) {
            "no Name field in the dialog"
        }
        device.tap(field)
        assertTrue("the dialog content reported no keyboard inset: ${instrumentation.events(Route)}", waitUntil(3000) { imeInset() > 0 })
        SystemClock.sleep(600L)
        device.capture("alert-dialog_ime")
        val screenHeight = instrumentation.screenshot().height
        val keyboardTop = screenHeight - imeInset()
        val planeBottom = waitShown("Save").screenBounds().bottom + px(20f)
        assertTrue("plane bottom $planeBottom is not above the keyboard top $keyboardTop", planeBottom <= keyboardTop)
    }

    @Test
    fun escapeDismissesOnce() {
        instrumentation.launchRoute(device, Route, "open" to "restart")
        waitShown(RestartTitle)
        device.executeShellCommand("input keyevent KEYCODE_ESCAPE")
        assertTrue("Escape did not dismiss: ${instrumentation.events(Route)}", waitUntil(2000) { shown(RestartTitle) == null })
        SystemClock.sleep(1000L)
        assertEquals("dismiss requests", 1, instrumentation.events(Route).count { it == "dismiss restart" })
    }

    @Test
    fun exitPassesTapsToThePage() {
        instrumentation.launchRoute(device, Route)
        // The page's rows are read before the dialog opens: a full-screen dialog window hides the
        // Activity window from accessibility while it is on screen.
        val rows = listOf("forget", "rename", "containers", "long", "from-input").mapNotNull { key ->
            instrumentation.textNode(key)?.screenBounds()?.let { key to it }
        }
        device.tap(checkNotNull(instrumentation.textNode("restart")) { "no restart row" })
        waitShown(RestartTitle)
        val cancel = waitShown("Cancel").screenBounds()
        val planeTop = waitShown(RestartTitle).screenBounds().top - px(24f)
        val planeBottom = cancel.bottom + px(20f)
        val row = checkNotNull(rows.firstOrNull { (_, bounds) -> bounds.centerY() < planeTop || bounds.centerY() > planeBottom }) {
            "no specimen row clear of the dialog"
        }

        tapAt(cancel.exactCenterX(), cancel.exactCenterY())
        val released = SystemClock.uptimeMillis()
        // 50 ms lets the 200 ms exit start and make the window untouchable, inside the 100 ms window.
        SystemClock.sleep(50L)
        tapAt(row.second.exactCenterX(), row.second.exactCenterY())
        val elapsed = SystemClock.uptimeMillis() - released
        assertTrue("the row tap came $elapsed ms after Cancel", elapsed <= 100L)
        assertTrue(
            "the tap during the exit did not reach ${row.first}: ${instrumentation.events(Route)}",
            waitUntil(2000) { "open ${row.first}" in instrumentation.events(Route) },
        )
    }

    @Test
    fun paperDialogDarkensTheStatusBarIcons() {
        instrumentation.launchRoute(device, Route, "open" to "restart", "appearance" to "paper")
        waitShown(RestartTitle)
        SystemClock.sleep(600L)
        device.capture("alert-dialog_paper-status-bar")
        assertTrue("the status bar icons over a Paper dialog are not dark", statusBarIconsAreDark(instrumentation.screenshot()))
    }

    @Test
    fun predictiveBackShrinksSpringsBackAndThenDismisses() {
        device.requireGestureNavigation()
        instrumentation.launchRoute(device, Route, "open" to "restart")
        waitShown(RestartTitle)
        device.recordScreen("alert-dialog_predictive-back") {
            instrumentation.backSwipe(device, reach = 0.35f, holdMillis = 800L, cancel = true)
            SystemClock.sleep(800L)
            assertTrue("a cancelled back closed the dialog", shown(RestartTitle) != null)
            assertEquals("dismiss requests after the cancel", 0, instrumentation.events(Route).count { it == "dismiss restart" })
            instrumentation.backSwipe(device, reach = 0.4f, holdMillis = 300L, cancel = false)
            assertTrue("a committed back left the dialog open", waitUntil(2000) { shown(RestartTitle) == null })
        }
        assertEquals("dismiss requests after the commit", 1, instrumentation.events(Route).count { it == "dismiss restart" })
    }
}
