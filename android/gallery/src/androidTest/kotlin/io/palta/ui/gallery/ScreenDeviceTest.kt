package io.palta.ui.gallery

import android.graphics.Color
import android.graphics.Rect
import android.os.SystemClock
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.accessibility.AccessibilityNodeInfo
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getAllSemanticsNodes
import androidx.compose.ui.semantics.getOrNull
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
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
                val shot = instrumentation.screenshot()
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

    /** The Compose root inside [view], searched depth first. */
    private fun composeRoot(view: View): ViewRootForTest? = when (view) {
        is ViewRootForTest -> view
        is ViewGroup -> (0 until view.childCount).firstNotNullOfOrNull { composeRoot(view.getChildAt(it)) }
        else -> null
    }

    private fun resumedWindow() =
        ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single().window

    /**
     * Bounds of the bottom bar's "Pair a box" button in the Activity window, read from the
     * Activity's own layout: a full-screen dialog window keeps the Activity window out of
     * [android.app.UiAutomation.getWindows] on Android 17 while it is open.
     */
    private fun barButton(): Rect? {
        var bounds: Rect? = null
        instrumentation.runOnMainSync {
            val root = composeRoot(resumedWindow().decorView) ?: return@runOnMainSync
            val node = root.semanticsOwner.getAllSemanticsNodes(true).firstOrNull { node ->
                node.config.contains(SemanticsActions.OnClick) &&
                    node.config.getOrNull(SemanticsProperties.Text)?.any { it.text == "Pair a box" } == true
            } ?: return@runOnMainSync
            val b = node.boundsInWindow
            bounds = Rect(b.left.roundToInt(), b.top.roundToInt(), b.right.roundToInt(), b.bottom.roundToInt())
        }
        return bounds
    }

    /** The Activity window's keyboard inset at the bottom, in px. */
    private fun keyboardInset(): Int {
        var bottom = 0
        instrumentation.runOnMainSync {
            bottom = resumedWindow().decorView.rootWindowInsets?.getInsets(WindowInsets.Type.ime())?.bottom ?: 0
        }
        return bottom
    }

    /** Whether the input method service reports a keyboard on screen. */
    private fun inputShown(): Boolean =
        Regex("""\bmInputShown=true\b""").containsMatchIn(device.executeShellCommand("dumpsys input_method"))

    /** The pair sheet's plane: the node with the boxes route's description that offers the dismiss action. */
    private fun pairSheet(): AccessibilityNodeInfo? = instrumentation.galleryNodes().firstOrNull { node ->
        node.contentDescription?.toString() == "route:boxes" &&
            node.actionList.any { it.id == AccessibilityNodeInfo.AccessibilityAction.ACTION_DISMISS.id }
    }

    /**
     * Reads the bar button's bounds about every frame until [done] holds and 600 ms more, or until
     * [timeoutMillis] pass first, adding each reading more than 2 px off [rest] to [moves]. Returns
     * whether [done] held.
     */
    private fun watchBar(rest: Rect, phase: String, timeoutMillis: Long, moves: MutableList<String>, done: () -> Boolean): Boolean {
        val timeout = SystemClock.uptimeMillis() + timeoutMillis
        var settled: Long? = null
        var reading = 0
        do {
            val bar = barButton()
            reading++
            if (bar == null || abs(bar.top - rest.top) > 2 || abs(bar.bottom - rest.bottom) > 2) {
                moves += "$phase reading $reading: $bar"
            }
            if (settled == null && done()) settled = SystemClock.uptimeMillis() + 600L
            SystemClock.sleep(8L)
        } while (SystemClock.uptimeMillis() < (settled ?: timeout))
        return settled != null
    }

    @Test
    fun bottomBarStaysPinnedWhenPairSheetOpensKeyboard() {
        instrumentation.launchRoute(device, "boxes")
        val rest = checkNotNull(barButton()) { "no Pair a box button on boxes" }
        val moves = mutableListOf<String>()
        device.click(rest.centerX(), rest.centerY())
        assertTrue("the pair sheet did not open", waitUntil(3000) { pairSheet() != null })
        SystemClock.sleep(600L)
        try {
            val field = checkNotNull(instrumentation.galleryNodes().firstOrNull { it.isEditable }) { "no code field in the pair sheet" }
            device.tap(field)
            assertTrue(
                "the keyboard did not open from the code field",
                watchBar(rest, "keyboard opening", 3000L, moves) { keyboardInset() > px(100f) },
            )
            assertTrue("the input method service does not report the keyboard shown", inputShown())
            device.capture("screen_boxes_pair_ime")
            device.executeShellCommand("input text 482913")
            watchBar(rest, "typing", 0L, moves) { true }

            val plane = checkNotNull(pairSheet()) { "the pair sheet closed while the keyboard was open" }.screenBounds()
            val statusBar = statusBarHeight()
            check(plane.top > statusBar + px(8f)) { "no scrim between the status bar at $statusBar and the sheet's top at ${plane.top}" }
            val scrim = (statusBar + plane.top) / 2
            device.recordScreen("screen_boxes_pair_dismiss") {
                device.click(device.displayWidth / 2, scrim)
                assertTrue(
                    "the keyboard did not close with the sheet",
                    watchBar(rest, "dismissing", 3000L, moves) { keyboardInset() == 0 },
                )
            }
            assertTrue("the pair sheet did not close", waitUntil(3000) { pairSheet() == null })
            assertTrue("the input method service still reports the keyboard shown", waitUntil(3000) { !inputShown() })
            watchBar(rest, "closed", 0L, moves) { true }
            assertTrue("the bottom bar moved while the pair sheet had the keyboard: $moves", moves.isEmpty())
        } finally {
            if (keyboardInset() > 0) device.pressBack()
        }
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
