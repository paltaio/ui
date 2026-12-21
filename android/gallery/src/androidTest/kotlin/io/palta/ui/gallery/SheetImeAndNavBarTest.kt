package io.palta.ui.gallery

import android.graphics.Bitmap
import android.graphics.Rect
import android.os.SystemClock
import android.view.MotionEvent
import android.view.RoundedCorner
import android.view.WindowInsets
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.UiDevice
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.sqrt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "sheet"
private const val ThreeButton = "com.android.internal.systemui.navbar.threebutton"
private const val Gestural = "com.android.internal.systemui.navbar.gestural"

@RunWith(AndroidJUnit4::class)
class SheetImeAndNavBarTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)
    private val density get() = instrumentation.targetContext.resources.displayMetrics.density

    private fun events() = instrumentation.events(Route)

    /** The sheet's plane: the node carrying the route's description that offers the dismiss action. */
    private fun plane(): AccessibilityNodeInfo? = instrumentation.galleryNodes().firstOrNull { node ->
        node.contentDescription?.toString() == "route:$Route" &&
            node.actionList.any { it.id == AccessibilityNodeInfo.AccessibilityAction.ACTION_DISMISS.id }
    }

    /** The plane's bounds once its enter has settled. */
    private fun settledPlane(): Rect {
        assertTrue("the sheet did not open: ${events()}", waitUntil(3000) { plane() != null })
        SystemClock.sleep(900L)
        return checkNotNull(plane()) { "the sheet closed while it settled" }.screenBounds()
    }

    /** The node in any gallery window showing exactly [text], or null. */
    private fun shown(text: String): AccessibilityNodeInfo? =
        instrumentation.galleryNodes().firstOrNull { it.text?.toString() == text && !it.isEditable }

    /**
     * Opens [specimen] with [extras]. The route opens bare first, so a window left in keyboard mode
     * returns to touch mode with a tap on the page rather than on the sheet's scrim.
     */
    private fun open(specimen: String, vararg extras: Pair<String, String>) {
        instrumentation.launchRoute(device, Route)
        instrumentation.launchRoute(device, Route, "open" to specimen, *extras)
    }

    /** The Activity window's inset of [type] at the bottom, in px. */
    private fun bottomInset(type: Int): Int {
        var bottom = 0
        instrumentation.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
            bottom = activity.window.decorView.rootWindowInsets?.getInsets(type)?.bottom ?: 0
        }
        return bottom
    }

    /** The docked bottom radius in dp for this display's bottom-left corner, `28` when the display reports none. */
    private fun expectedDockedRadius(): Float {
        var radius = 0
        instrumentation.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
            radius = activity.window.decorView.rootWindowInsets?.getRoundedCorner(RoundedCorner.POSITION_BOTTOM_LEFT)?.radius ?: 0
        }
        return if (radius <= 0) 28f else max(radius / density - 8f, 24f)
    }

    /**
     * The bottom-start corner radius of [plane] in dp: where the plane's fill first meets the
     * corner's diagonal in [screen], walking in from the bounds' corner.
     */
    private fun measuredRadius(screen: Bitmap, plane: Rect): Float {
        val fill = screen.getPixel(plane.left + px(10f), plane.bottom - px(40f))
        var inset = 0
        while (inset < px(60f)) {
            val onFill = (0..2).all { k ->
                distance(screen.getPixel(plane.left + inset + k, plane.bottom - 1 - inset - k), fill) <= 10
            }
            if (onFill) break
            inset++
        }
        return inset / (density * (1f - 1f / sqrt(2f)))
    }

    private fun navigationMode() = device.executeShellCommand("settings get secure navigation_mode").trim()

    @Test
    fun gestureNavigationDocksTheSheetWithTheDisplayCorners() {
        device.requireGestureNavigation()
        open("container")
        val plane = settledPlane()
        device.capture("sheet_container_gesture")
        val screen = instrumentation.screenshot()
        assertTrue("plane start ${plane.left} is not 8.dp in", abs(plane.left - px(8f)) <= 2)
        assertTrue("plane end ${plane.right} is not 8.dp in from ${screen.width}", abs(screen.width - plane.right - px(8f)) <= 2)
        assertTrue("plane bottom ${plane.bottom} is not 8.dp above ${screen.height}", abs(screen.height - plane.bottom - px(8f)) <= 2)
        val expected = expectedDockedRadius()
        assertEquals("bottom-start radius in dp", expected, measuredRadius(screen, plane), 3f)
    }

    @Test
    fun threeButtonNavigationLiftsTheSheetAboveTheBar() {
        device.requireGestureNavigation()
        try {
            device.executeShellCommand("cmd overlay enable-exclusive --category $ThreeButton")
            assertTrue("3-button navigation did not turn on", waitUntil(5000) { navigationMode() == "0" })
            SystemClock.sleep(1000L)
            open("container")
            val plane = settledPlane()
            device.capture("sheet_container_3button")
            val screen = instrumentation.screenshot()
            val bar = bottomInset(WindowInsets.Type.tappableElement())
            assertTrue("3-button navigation reports no tappable bar", bar > 0)
            assertTrue(
                "plane bottom ${plane.bottom} is not 8.dp above the bar at ${screen.height - bar}",
                abs(screen.height - bar - px(8f) - plane.bottom) <= 2,
            )
            assertEquals("bottom-start radius in dp", 28f, measuredRadius(screen, plane), 3f)
        } finally {
            device.executeShellCommand("cmd overlay enable-exclusive --category $Gestural")
            waitUntil(5000) { navigationMode() == "2" }
        }
    }

    /** The last keyboard inset the pair sheet reported, in px; 0 before any report. */
    private fun imeInset(): Int = events().lastOrNull { it.startsWith("ime ") }?.removePrefix("ime ")?.toInt() ?: 0

    private fun assertPairWhole(label: String) {
        val screen = instrumentation.screenshot()
        val keyboardTop = screen.height - imeInset()
        // The label's own node can sit under the button's; the button is the clickable one.
        val node = checkNotNull(shown("Pair")) { "no Pair button $label" }
        val pair = (node.takeIf { it.isClickable } ?: node.parent ?: node).screenBounds()
        val plane = checkNotNull(plane()) { "the sheet closed $label" }.screenBounds()
        assertTrue("Pair $pair is not whole $label", pair.height() >= px(48f) - 2 && pair.top >= plane.top && pair.bottom <= plane.bottom)
        assertTrue("Pair bottom ${pair.bottom} is under the keyboard top $keyboardTop $label", pair.bottom <= keyboardTop + 2)
    }

    @Test
    fun keyboardKeepsThePairButtonAboveItWhileItOpensAndCloses() {
        open("pair", "ime" to "true")
        try {
            assertTrue("the pair sheet reported no keyboard inset: ${events()}", waitUntil(5000) { imeInset() > 0 })
            SystemClock.sleep(600L)
            device.capture("sheet_pair_ime")
            assertPairWhole("with the keyboard open")
            repeat(10) { cycle ->
                device.pressBack()
                SystemClock.sleep(300L)
                assertTrue("the keyboard did not close on cycle $cycle", waitUntil(3000) { imeInset() == 0 })
                assertPairWhole("after closing the keyboard on cycle $cycle")
                val field = checkNotNull(instrumentation.galleryNodes().firstOrNull { it.isEditable }) { "no code field on cycle $cycle" }
                device.tap(field)
                SystemClock.sleep(300L)
                assertTrue("the keyboard did not open on cycle $cycle", waitUntil(3000) { imeInset() > 0 })
                assertPairWhole("after opening the keyboard on cycle $cycle")
            }
            assertEquals("dismiss requests while the keyboard moved", 0, events().count { it == "dismiss pair" })
        } finally {
            if (imeInset() > 0) device.pressBack()
            waitUntil(3000) { imeInset() == 0 }
        }
    }

    @Test
    fun predictiveBackShrinksSpringsBackAndThenDismisses() {
        device.requireGestureNavigation()
        open("container")
        settledPlane()
        device.recordScreen("sheet_predictive-back") {
            instrumentation.backSwipe(device, reach = 0.35f, holdMillis = 800L, cancel = true)
            SystemClock.sleep(800L)
            assertTrue("a cancelled back closed the sheet", plane() != null)
            assertEquals("dismiss requests after the cancel", 0, events().count { it == "dismiss container" })
            instrumentation.backSwipe(device, reach = 0.4f, holdMillis = 300L, cancel = false)
            assertTrue("a committed back left the sheet open", waitUntil(2000) { plane() == null })
        }
        assertEquals("dismiss requests after the commit", 1, events().count { it == "dismiss container" })
    }

    @Test
    fun dragFollowsTheHandleAndAFlickDismisses() {
        open("container")
        val rest = settledPlane()
        val x = rest.exactCenterX()
        val y = rest.top + px(12f).toFloat()
        val reach = px(100f)
        device.recordScreen("sheet_drag") {
            val downTime = SystemClock.uptimeMillis()
            instrumentation.touch(downTime, MotionEvent.ACTION_DOWN, x, y)
            var held: Rect? = null
            try {
                for (step in 1..25) {
                    SystemClock.sleep(16L)
                    instrumentation.touch(downTime, MotionEvent.ACTION_MOVE, x, y + reach * step / 25f)
                }
                repeat(10) {
                    SystemClock.sleep(20L)
                    instrumentation.touch(downTime, MotionEvent.ACTION_MOVE, x, y + reach)
                }
                held = plane()?.screenBounds()
                for (step in 1..25) {
                    SystemClock.sleep(16L)
                    instrumentation.touch(downTime, MotionEvent.ACTION_MOVE, x, y + reach - reach * step / 25f)
                }
                repeat(8) {
                    SystemClock.sleep(20L)
                    instrumentation.touch(downTime, MotionEvent.ACTION_MOVE, x, y)
                }
            } finally {
                instrumentation.touch(downTime, MotionEvent.ACTION_UP, x, y)
            }
            val moved = checkNotNull(held) { "the sheet closed during the drag" }.top - rest.top
            assertTrue("the plane moved $moved px for a 100.dp drag", moved in reach - px(16f)..reach)
            SystemClock.sleep(900L)
            val back = checkNotNull(plane()) { "the drag down and back up closed the sheet" }.screenBounds()
            assertTrue("the plane rests at ${back.top}, not ${rest.top}", abs(back.top - rest.top) <= 2)
            assertEquals("dismiss requests after the drag", 0, events().count { it == "dismiss container" })

            // 90.dp, short of the 120.dp distance rule, in 4 quick moves lifted at once: it dismisses on speed.
            val flick = SystemClock.uptimeMillis()
            instrumentation.touch(flick, MotionEvent.ACTION_DOWN, x, y)
            for (step in 1..4) {
                SystemClock.sleep(4L)
                instrumentation.touch(flick, MotionEvent.ACTION_MOVE, x, y + px(90f) * step / 4f)
            }
            instrumentation.touch(flick, MotionEvent.ACTION_UP, x, y + px(90f))
            assertTrue("a flick left the sheet open", waitUntil(2000) { plane() == null })
        }
        assertEquals("dismiss requests after the flick", 1, events().count { it == "dismiss container" })
    }
}
