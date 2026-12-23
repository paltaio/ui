package io.palta.ui.gallery

import android.graphics.Color
import android.graphics.Rect
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.accessibility.AccessibilityNodeInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.semantics.Role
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

    /**
     * Scrolls the list under ([x], [fromY]) by [dp], up when positive, without long-pressing the row
     * there: [UiDevice.drag] holds past the long-press timeout before it moves. The touch rests before
     * it lifts, so nothing flings.
     */
    private fun briskDrag(x: Int, fromY: Int, dp: Float) {
        val slop = ViewConfiguration.get(instrumentation.targetContext).scaledTouchSlop
        val distance = px(abs(dp)) + slop
        val toY = if (dp > 0) fromY - distance else fromY + distance
        val downTime = SystemClock.uptimeMillis()
        fun inject(action: Int, y: Int) = instrumentation.touch(downTime, action, x.toFloat(), y.toFloat())
        inject(MotionEvent.ACTION_DOWN, fromY)
        try {
            for (step in 1..16) {
                SystemClock.sleep(8L)
                inject(MotionEvent.ACTION_MOVE, fromY + (toY - fromY) * step / 16)
            }
            repeat(10) {
                SystemClock.sleep(20L)
                inject(MotionEvent.ACTION_MOVE, toY)
            }
        } finally {
            inject(MotionEvent.ACTION_UP, toY)
        }
        device.waitForIdle()
        SystemClock.sleep(300L)
    }

    @Test
    fun statusBarIconsAreDarkOnPaperAndLightOnCarbon() {
        val bar = statusBarHeight()
        for ((appearance, darkIcons) in listOf("paper" to true, "carbon" to false)) {
            instrumentation.launchRoute(device, "boxes", "appearance" to appearance)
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
            assertTrue("boxes on $appearance: $icons status bar pixels in the icon color", icons >= 20)
            device.capture("screen_boxes_${appearance}_status-bar")
        }
    }

    @Test
    fun tapOnTheHeaderAboveAScrolledRowDoesNothing() {
        instrumentation.launchRoute(device, "boxes")
        val headerMiddle = statusBarHeight() + px(28f)
        // The first row: on a tall screen, the list ends before lower rows reach the header.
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

    /** Waits until two readings of the pair sheet's bounds 250 ms apart match. */
    private fun awaitPairSheetAtRest() {
        var last = pairSheet()?.screenBounds()
        assertTrue(
            "the pair sheet did not come to rest",
            waitUntil(5000) {
                SystemClock.sleep(250L)
                val now = pairSheet()?.screenBounds()
                (now != null && now == last).also { last = now }
            },
        )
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

            awaitPairSheetAtRest()
            val statusBar = statusBarHeight()
            device.recordScreen("screen_boxes_pair_dismiss") {
                // Read after the recording's warm-up: the sheet can still rise with the keyboard until then.
                val plane = checkNotNull(pairSheet()) { "the pair sheet closed while the keyboard was open" }.screenBounds()
                check(plane.top > statusBar + px(8f)) { "no scrim between the status bar at $statusBar and the sheet's top at ${plane.top}" }
                val scrim = (statusBar + plane.top) / 2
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

    private class Tab(val label: String, val selected: Boolean, val bounds: Rect)

    /**
     * The media route's tabs, first to last, read from the Activity's own layout: under a keyboard they
     * are hidden from accessibility services, and so from the window's node tree. Empty while the
     * selection bar has replaced them.
     */
    private fun tabs(): List<Tab> {
        val found = mutableListOf<Tab>()
        instrumentation.runOnMainSync {
            val root = composeRoot(resumedWindow().decorView) ?: return@runOnMainSync
            for (node in root.semanticsOwner.getAllSemanticsNodes(true)) {
                if (node.config.getOrNull(SemanticsProperties.Role) != Role.Tab || !node.layoutInfo.isPlaced) continue
                val b = node.boundsInWindow
                found += Tab(
                    node.config.getOrNull(SemanticsProperties.Text)?.joinToString { it.text }.orEmpty(),
                    node.config.getOrNull(SemanticsProperties.Selected) == true,
                    Rect(b.left.roundToInt(), b.top.roundToInt(), b.right.roundToInt(), b.bottom.roundToInt()),
                )
            }
        }
        return found.sortedBy { it.bounds.left }
    }

    private fun openMedia(style: String, tab: String) {
        instrumentation.launchRoute(device, "media", "navStyle" to style, "tab" to tab)
        assertEquals("tabs on media", listOf("TVs", "Content", "Schedules"), tabs().map { it.label })
    }

    /** Waits until [label] is the only selected tab and the screen's title. */
    private fun awaitTab(label: String) {
        assertTrue("$label is not the selected tab", waitUntil(2000) { tabs().filter { it.selected }.map { it.label } == listOf(label) })
        assertTrue(
            "the title is not $label",
            waitUntil(2000) { instrumentation.nodes().any { it.isHeading && it.text?.toString() == label } },
        )
    }

    private fun tapTab(label: String) {
        val bounds = tabs().single { it.label == label }.bounds
        device.click(bounds.centerX(), bounds.centerY())
        awaitTab(label)
    }

    /** The control named [label] by its text or, for an icon button, by its description. */
    private fun control(label: String): AccessibilityNodeInfo? =
        instrumentation.nodes().firstOrNull { it.text?.toString() == label || it.contentDescription?.toString() == label }

    private fun tapControl(label: String) {
        assertTrue("no $label on screen", waitUntil(2000) { control(label) != null })
        device.tap(checkNotNull(control(label)))
    }

    @Test
    fun mediaTabsSwitchTheScreenAndChangeStyleInPlace() {
        openMedia("docked", "tvs")
        awaitTab("TVs")
        tapTab("Content")
        assertTrue("no content rows on Content", device.wait(Until.hasObject(By.textContains("Lobby welcome")), 2000))
        tapTab("Schedules")
        assertTrue("content rows left on Schedules", device.wait(Until.gone(By.textContains("Lobby welcome")), 2000))
        tapTab("TVs")
        device.capture("screen_media_docked")

        tapTab("Schedules")
        val docked = tabs().first().bounds.width()
        tapControl("Floating")
        assertTrue("the tabs did not float", waitUntil(2000) { (tabs().firstOrNull()?.bounds?.width() ?: docked) < docked })
        awaitTab("Schedules")
        device.capture("screen_media_floating")
        tapControl("Docked")
        assertTrue("the tabs did not dock", waitUntil(2000) { tabs().firstOrNull()?.bounds?.width() == docked })
        awaitTab("Schedules")
    }

    @Test
    fun selectionBarReplacesTheTabsAndAssignShowsAToastAboveThem() {
        // Cells sit 8.dp into docked tabs and 6.dp into the floating dock.
        for ((style, padding) in listOf("docked" to 8f, "floating" to 6f)) {
            openMedia(style, "content")
            val rest = tabs().map { it.bounds }
            tapControl("Select")
            assertTrue("$style: no selection bar", waitUntil(2000) { control("Clear") != null && control("Assign") != null })
            assertTrue("$style: tabs stayed under the selection bar", waitUntil(2000) { tabs().isEmpty() })
            tapControl("Clear")
            assertTrue("$style: the tabs did not come back in place", waitUntil(2000) { tabs().map { it.bounds } == rest })
            assertTrue("$style: the selection bar stayed", waitUntil(2000) { control("Assign") == null })

            tapControl("Select")
            checkNotNull(device.wait(Until.findObject(By.clickable(true).hasDescendant(By.textContains("Lobby welcome"))), 2000)) {
                "$style: Lobby welcome is not on screen"
            }.click()
            assertTrue("$style: Lobby welcome was not counted", waitUntil(2000) { control("1 selected") != null })
            tapControl("Assign")
            assertTrue("$style: no toast after Assign", waitUntil(2000) { control("Assigned to living-room-tv") != null })
            // The toast's enter and the swap back to the tabs both settle well within its 3 s.
            SystemClock.sleep(900)
            val toast = checkNotNull(control("Assigned to living-room-tv")) { "$style: the toast left early" }.screenBounds()
            assertTrue("$style: the tabs did not come back", tabs().map { it.bounds } == rest)
            val top = rest.first().top - px(padding)
            assertTrue("$style: the toast ends at ${toast.bottom} px, under 16.dp above the tabs at $top px", toast.bottom <= top - px(16f) + 2)
        }
    }

    @Test
    fun touchesBesideTheFloatingDockReachTheContentRows() {
        openMedia("floating", "content")
        val cells = tabs().map { it.bounds }
        val y = cells.first().centerY()
        // Clear of the back gesture's edge and of the dock.
        val left = px(40f)
        val right = device.displayWidth - px(40f)
        check(left < cells.first().left - px(6f) && right > cells.last().right + px(6f)) { "no gutter beside the dock: $cells" }
        for ((side, x) in listOf("left" to left, "right" to right)) {
            val before = topOf("Lobby welcome")
            briskDrag(x, y, 60f)
            assertTrue("a drag in the $side gutter did not scroll the rows", topOf("Lobby welcome") <= before - px(40f))
            briskDrag(device.displayWidth / 2, (device.displayHeight * 0.6f).roundToInt(), -60f)
            assertEquals("tabs after the $side gutter drag", cells, tabs().map { it.bounds })
            assertTrue("the $side gutter drag started a selection", control("Clear") == null)
        }
        assertEquals("opened by the drags", "", instrumentation.readout("media"))
        device.click(right, y)
        assertTrue("a tap in the gutter opened no row", waitUntil(2000) { instrumentation.readout("media").isNotEmpty() })
        assertTrue("a tap in the gutter changed the tab", tabs().single { it.selected }.label == "Content")
    }

    /** Adds a text field to the media route's own window, since the route has none, and opens its keyboard. */
    private fun openKeyboardOnTheActivity() {
        instrumentation.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
            val field = EditText(activity)
            field.alpha = 0f
            activity.addContentView(field, ViewGroup.LayoutParams(px(120f), px(48f)))
            check(field.requestFocus()) { "the added field did not take focus" }
            field.post { activity.getSystemService(InputMethodManager::class.java).showSoftInput(field, 0) }
        }
        assertTrue("the keyboard did not open", waitUntil(3000) { keyboardInset() > px(100f) })
        SystemClock.sleep(600)
    }

    /** Whether accessibility services are offered the Schedules tab, on a screen titled otherwise. */
    private fun schedulesOffered(): Boolean =
        instrumentation.nodes().any { it.isVisibleToUser && it.text?.toString() == "Schedules" }

    @Test
    fun tabsStayPutUnderAKeyboardOnTheirOwnScreen() {
        for (style in listOf("docked", "floating")) {
            openMedia(style, "content")
            val rest = tabs().map { it.bounds }
            openKeyboardOnTheActivity()
            try {
                assertEquals("$style: tabs under the keyboard", rest, tabs().map { it.bounds })
                assertFalse("$style: a covered tab is offered to accessibility services", schedulesOffered())
            } finally {
                device.pressBack()
            }
            assertTrue("$style: the keyboard did not close", waitUntil(3000) { keyboardInset() == 0 })
            assertTrue("$style: the input method service still reports the keyboard shown", waitUntil(3000) { !inputShown() })
            assertTrue("$style: the uncovered tab is not offered to accessibility services", waitUntil(3000) { schedulesOffered() })
            assertEquals("$style: tabs after the keyboard", rest, tabs().map { it.bounds })
            // The keyboard's window slides out after its inset is gone and takes touches over the tabs until then.
            device.waitForIdle()
            SystemClock.sleep(300L)
            tapTab("Schedules")
        }
    }
}
