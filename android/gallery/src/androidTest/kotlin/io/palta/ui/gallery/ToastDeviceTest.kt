package io.palta.ui.gallery

import android.os.SystemClock
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.UiDevice
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "toast"
private const val SavedMessage = "Output saved to Downloads"
private const val SuccessMessage = "jellyfin restarted"

private val ToneMessages = listOf(
    "success" to SuccessMessage,
    "info" to "Restarting. Back in about a minute.",
    "warning" to "Update paused while the box is busy",
    "danger" to "Could not reach living-room-tv",
    "neutral" to "Copied",
)

@RunWith(AndroidJUnit4::class)
class ToastDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    /** The toast showing [message] in any gallery window, or null. */
    private fun toast(message: String): AccessibilityNodeInfo? =
        instrumentation.galleryNodes().firstOrNull { it.text?.toString() == message }

    private fun waitToast(message: String): AccessibilityNodeInfo {
        var node: AccessibilityNodeInfo? = null
        assertTrue("$message did not show", waitUntil(3000) { toast(message).also { node = it } != null })
        return checkNotNull(node)
    }

    /** The open sheet's plane, the node that offers the dismiss action, or null. */
    private fun sheet(): AccessibilityNodeInfo? = instrumentation.galleryNodes().firstOrNull { node ->
        node.actionList.any { it.id == AccessibilityNodeInfo.AccessibilityAction.ACTION_DISMISS.id }
    }

    /** Taps the page row titled [title]; call it while no sheet covers the page. */
    private fun tapRow(title: String) = device.tap(checkNotNull(instrumentation.textNode(title)) { "no $title row" })

    private fun saveButton(): AccessibilityNodeInfo? = instrumentation.galleryNodes().firstOrNull {
        it.contentDescription?.toString() == "Save output" || it.text?.toString() == "Save output"
    }

    /** Opens the "From a sheet" sheet, lets it settle, and taps its Save output button where it rests. */
    private fun saveFromASheet() {
        tapRow("From a sheet")
        assertTrue("the sheet has no Save output button", waitUntil(3000) { saveButton() != null })
        SystemClock.sleep(700L)
        device.tap(checkNotNull(saveButton()) { "the Save output button left" })
    }

    /**
     * Fails unless [message] is on screen [after] ms from [start] (uptime). Checks sit between window
     * changes: a window that is leaving takes no touches, and the system lists no untouchable window
     * for accessibility, so frame-by-frame continuity is left to the recording.
     */
    private fun assertShownAt(message: String, start: Long, after: Long, during: String) {
        SystemClock.sleep((start + after - SystemClock.uptimeMillis()).coerceAtLeast(0L))
        assertTrue("$message is not on screen $after ms $during", toast(message) != null)
    }

    @Test
    fun everyToneIsCaptured() {
        for ((tone, message) in ToneMessages) {
            instrumentation.launchRoute(device, Route, "toast" to tone)
            waitToast(message)
            SystemClock.sleep(700L)
            device.capture("toast_$tone")
        }
    }

    @Test
    fun toastIsAPoliteLiveRegion() {
        instrumentation.launchRoute(device, Route, "toast" to "success")
        val node = waitToast(SuccessMessage)
        // The message can be exported as a child of the merged node that carries the live region.
        val polite = View.ACCESSIBILITY_LIVE_REGION_POLITE
        assertTrue(
            "toast live region ${node.liveRegion}, parent ${node.parent?.liveRegion}",
            node.liveRegion == polite || node.parent?.liveRegion == polite,
        )
    }

    @Test
    fun burstShowsTheFirstAndTheLastThreeInOrder() {
        instrumentation.launchRoute(device, Route)
        tapRow("Burst")
        val seen = mutableListOf<String>()
        val end = SystemClock.uptimeMillis() + 30_000L
        while (SystemClock.uptimeMillis() < end) {
            val shown = instrumentation.galleryNodes().mapNotNull { it.text?.toString() }
                .filter { it.startsWith("Burst ") && it.endsWith(" of 5") }
            for (text in shown) if (text !in seen) seen += text
            if (seen.size >= 4 && shown.isEmpty()) break
            SystemClock.sleep(50L)
        }
        assertEquals("burst toasts in the order shown", listOf("Burst 1 of 5", "Burst 3 of 5", "Burst 4 of 5", "Burst 5 of 5"), seen)
    }

    @Test
    fun toastFromASheetShowsInTheSheetWindow() {
        instrumentation.launchRoute(device, Route)
        saveFromASheet()
        waitToast(SavedMessage)
        SystemClock.sleep(700L)
        device.capture("toast_from-sheet")
        val plane = checkNotNull(sheet()) { "the sheet closed" }
        val node = checkNotNull(toast(SavedMessage)) { "the toast left" }
        assertEquals("window of the toast against the sheet's", plane.windowId, node.windowId)
        assertTrue("the toast node is not visible", node.isVisibleToUser)
        device.pressBack()
    }

    @Test
    fun motionAtTenfoldAnimatorScaleIsRecorded() {
        device.withAnimatorScale("10") {
            instrumentation.launchRoute(device, Route)
            // The window's own enter runs ten times slower too.
            SystemClock.sleep(3_500L)
            device.recordScreen("toast_motion") {
                tapRow("Success")
                waitToast(SuccessMessage)
                assertTrue("the toast did not leave", waitUntil(20_000L) { toast(SuccessMessage) == null })
            }
        }
    }

    @Test
    fun toastStaysUpWhileItsSheetClosesAndWhenASheetOpensOverIt() {
        instrumentation.launchRoute(device, Route)
        device.recordScreen("toast_sheet-close") {
            saveFromASheet()
            waitToast(SavedMessage)
            SystemClock.sleep(1_000L)
            device.pressBack()
            val closed = SystemClock.uptimeMillis()
            assertShownAt(SavedMessage, closed, 900L, "after its sheet started closing")
            assertTrue("the sheet did not close", sheet() == null)
            assertShownAt(SavedMessage, closed, 1_500L, "after its sheet started closing")
        }
        assertTrue("the first toast did not leave", waitUntil(10_000L) { toast(SavedMessage) == null })

        device.recordScreen("toast_sheet-open") {
            tapRow("Success")
            waitToast(SuccessMessage)
            SystemClock.sleep(500L)
            tapRow("From a sheet")
            val opened = SystemClock.uptimeMillis()
            assertTrue("the sheet did not open", waitUntil(3000) { sheet() != null })
            assertShownAt(SuccessMessage, opened, 900L, "after a sheet opened over it")
            assertShownAt(SuccessMessage, opened, 1_500L, "after a sheet opened over it")
            device.pressBack()
            assertTrue("the sheet did not close", waitUntil(3000) { sheet() == null })
        }
    }
}
