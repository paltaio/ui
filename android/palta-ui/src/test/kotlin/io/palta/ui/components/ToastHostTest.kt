package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Frame = 16L
private const val SecondHostMessage = "Saved from the second host"

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class ToastHostTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private val state = ToastHostState()
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var sheetVisible by mutableStateOf(false)
    private var second by mutableStateOf(false)
    private var secondState by mutableStateOf(ToastHostState())

    private val density get() = compose.density.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    private val now get() = compose.mainClock.currentTime

    /** The page, [content] on it, and one host over the whole window; insets of a 3-button phone. */
    private fun page(content: @Composable () -> Unit = {}) {
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme(appearance) {
                    val colors = PaltaTheme.colors
                    Box(Modifier.testTag(PageTag).fillMaxSize().drawBehind { drawRect(colors.base) }) {
                        HostProbe(h)
                        content()
                        ToastHost(state, Modifier.fillMaxSize())
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.runOnIdle { dispatchNavInsets(h.host, ThreeButtonNav) }
        compose.waitForIdle()
    }

    /** Replaces whatever toast shows with [message] and lets it enter. */
    private fun show(message: String, tone: PaltaTone = PaltaTone.Success) {
        compose.runOnIdle {
            val shown = state.current != null
            state.show(message, tone, 60_000L)
            if (shown) state.dismissCurrent()
        }
        compose.waitForIdle()
        check(state.current?.text == message && state.current?.tone == tone) { "showing ${state.current?.text}, not $message" }
    }

    private fun plane(message: String): Rect = compose.onNodeWithText(message).fetchSemanticsNode().boundsInRoot

    private fun text(message: String): Rect =
        compose.onNodeWithText(message, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot

    private fun pageHeight() = compose.onNodeWithTag(PageTag).fetchSemanticsNode().size.height

    @Test
    fun planeSitsAboveTheNavigationBarAndTheKeyboard() {
        page()
        show(SuccessMessage)
        val plane = plane(SuccessMessage)
        assertNear("plane width", px(356f), plane.width.roundToInt())
        assertNear("plane start", px(28f), plane.left.roundToInt())
        assertNear("plane bottom above the bar", pageHeight() - px(48f + 28f), plane.bottom.roundToInt())

        compose.runOnIdle { dispatchNavInsets(h.host, ThreeButtonNav.copy(ime = 300.dp)) }
        compose.waitForIdle()
        assertNear("plane bottom above the keyboard", pageHeight() - px(300f + 28f), plane(SuccessMessage).bottom.roundToInt())
    }

    @Test
    fun planeClearsAScreenBottomBar() {
        val screen = ScreenHandles()
        page { BoxesScreen(screen) }
        show(SuccessMessage)
        assertNear("plane bottom above the 120.dp bar", pageHeight() - px(120f + 16f), plane(SuccessMessage).bottom.roundToInt())
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun narrowWindowKeepsTheSideMargins() {
        page()
        show(SuccessMessage)
        assertNear("plane width at 320.dp", px(264f), plane(SuccessMessage).width.roundToInt())
    }

    @Test
    fun paddingMakesRoomForTheIconOnlyWhenThereIsOne() {
        page()
        show(LongMessage, PaltaTone.Success)
        var plane = plane(LongMessage)
        assertNear("message start after the icon", (plane.left + px(16f + 20f + 10f)).roundToInt(), text(LongMessage).left.roundToInt())
        assertNear("message end", (plane.right - px(20f)).roundToInt(), text(LongMessage).right.roundToInt())

        show(LongMessage, PaltaTone.Neutral)
        plane = plane(LongMessage)
        assertNear("message start without an icon", (plane.left + px(20f)).roundToInt(), text(LongMessage).left.roundToInt())
    }

    @Test
    fun rightToLeftMirrorsTheIconAndPadding() {
        direction = LayoutDirection.Rtl
        page()
        show(LongMessage, PaltaTone.Success)
        val plane = plane(LongMessage)
        assertNear("message end after the icon", (plane.right - px(16f + 20f + 10f)).roundToInt(), text(LongMessage).right.roundToInt())
        assertNear("message start", (plane.left + px(20f)).roundToInt(), text(LongMessage).left.roundToInt())
    }

    @Test
    fun largeTextWrapsAndKeepsTheFixedCorner() {
        RuntimeEnvironment.setFontScale(2f)
        page()
        show(LongMessage)
        val rect = compose.rectIn(PageTag, compose.onNodeWithText(LongMessage))
        assertTrue("the message did not wrap: ${rect.height} px", rect.height > px(48f) * 2)
        val pixels = compose.onNodeWithTag(PageTag).pixels()
        val d = cornerDiagonal(24.dp, density)
        // Past the plane's 1.dp rim, which lines the inside of the contour.
        val inside = ceil(d + density + 1.5f).toInt()
        val outside = floor(d - 1.5f).toInt()
        val raised = tokensOf(PaltaAppearance.Carbon).colors.raised
        val inner = pixels[rect.left + inside, rect.top + inside]
        val outer = pixels[rect.left + outside, rect.top + outside]
        assertTrue("inside the 24.dp corner ${hex(inner)} is not the plane", channelDistance(inner, raised) <= 3)
        assertTrue("outside the 24.dp corner ${hex(outer)} is the plane", channelDistance(outer, raised) > 6)
    }

    private fun Pixels.countNear(area: IntRect, color: Color, tolerance: Int = 3): Int {
        var count = 0
        for (y in area.top until area.bottom) for (x in area.left until area.right) {
            if (channelDistance(this[x, y], color) <= tolerance) count++
        }
        return count
    }

    @Test
    fun iconTakesTheToneMarkAndTheMessageTheStrongInk() {
        page()
        for (look in listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)) {
            compose.runOnIdle { appearance = look }
            for ((tone, message) in ToneMessages) {
                show(message, tone)
                val tokens = tokensOf(look)
                val pixels = compose.onNodeWithTag(PageTag).pixels()
                val rect = compose.rectIn(PageTag, compose.onNodeWithText(message))
                val ink = compose.rectIn(PageTag, compose.onNodeWithText(message, useUnmergedTree = true))
                assertTrue(
                    "$look $tone message ink",
                    pixels.countNear(ink, tokens.colors.inkStrong) >= 20,
                )
                val icon = IntRect(rect.left + px(16f), rect.top, rect.left + px(36f), rect.bottom)
                if (tone == PaltaTone.Neutral) {
                    assertNear("$look neutral message start", rect.left + px(20f), ink.left)
                    // Where an icon's box would start, clear of the 24.dp corners and the rim.
                    val gap = IntRect(rect.left + px(6f), rect.center.y - px(8f), rect.left + px(19f), rect.center.y + px(8f))
                    val stray = gap.area() - pixels.countNear(gap, tokens.colors.raised, 6)
                    assertEquals("$look neutral pixels off the plane fill before the message", 0, stray)
                } else {
                    val marks = pixels.countNear(icon, expectedMark(look, tone))
                    assertTrue("$look $tone icon pixels in the tone mark: $marks", marks >= 20)
                }
            }
        }
    }

    private fun IntRect.area() = width * height

    @Test
    fun tapOnTheToastReachesTheButtonBeneath() {
        var taps by mutableIntStateOf(0)
        page {
            Box(Modifier.fillMaxSize()) {
                Button(
                    "Under", { taps++ },
                    Modifier.align(Alignment.BottomCenter).padding(bottom = 76.dp).fillMaxWidth(0.5f),
                )
            }
        }
        show(SuccessMessage)
        val plane = plane(SuccessMessage)
        val under = compose.onNodeWithText("Under").fetchSemanticsNode().boundsInRoot
        check(under.contains(plane.center)) { "the button $under is not under the toast's center ${plane.center}" }
        compose.onNodeWithText(SuccessMessage).performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("taps on the button under the toast", 1, taps)
    }

    // Routing. The clock is paused; every frame draws both windows and logs which drew a toast.

    private fun routed(content: @Composable () -> Unit = {}) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                val colors = PaltaTheme.colors
                Box(Modifier.testTag(PageTag).fillMaxSize().drawBehind { drawRect(colors.base) }) {
                    HostProbe(h)
                    content()
                    SpecimenSheet(SheetSpecimen.Container, sheetVisible, h)
                    ToastHost(state, Modifier.fillMaxSize())
                    if (second) ToastHost(secondState, Modifier.fillMaxSize())
                }
            }
        }
        frame()
        compose.runOnIdle { dispatchNavInsets(h.host, ThreeButtonNav) }
        frame()
    }

    /** Runs one frame, draws both windows, and returns the windows that drew a toast plane. */
    private fun frame(): Set<Int> {
        val from = ToastDrawStats.draws.size
        compose.mainClock.advanceTimeByFrame()
        compose.runOnIdle {}
        compose.drawFrame(h.host.rootView)
        h.view?.let { view -> if (compose.runOnIdle { view.isAttachedToWindow }) compose.drawFrame(view) }
        return toastWindowsSince(from)
    }

    private fun write(block: () -> Unit) = compose.writePaused(block)

    private fun openSheet() {
        write { sheetVisible = true }
        repeat(60) { frame() }
        check(shownDialogs() == 1) { "the sheet did not open" }
    }

    /** Shows [message] and runs frames until it has entered; returns that frame's time. */
    private fun showRouted(message: String = SuccessMessage, tone: PaltaTone = PaltaTone.Success): Long {
        write { state.show(message, tone) }
        repeat(120) {
            frame()
            if (state.current?.text == message && state.presence.value == 1f && !state.presence.isRunning) return now
        }
        error("$message did not enter")
    }

    private fun inDialog(message: String) =
        compose.onAllNodes(hasText(message) and hasAnyAncestor(isDialog())).fetchSemanticsNodes().size

    private fun outsideDialog(message: String) =
        compose.onAllNodes(hasText(message) and !hasAnyAncestor(isDialog())).fetchSemanticsNodes().size

    @Test
    fun toastRaisedOverAnOpenSheetDrawsInTheSheetWindowAndFollowsTheRoutedHost() {
        routed()
        openSheet()
        showRouted()
        assertEquals("toast nodes in the sheet window", 1, inDialog(SuccessMessage))
        assertEquals("toast nodes in the Activity window", 0, outsideDialog(SuccessMessage))

        write { second = true }
        repeat(3) { frame() }
        write { secondState.show(SecondHostMessage) }
        repeat(60) { frame() }
        assertEquals("second host's toast in the sheet window", 1, inDialog(SecondHostMessage))

        write { second = false }
        repeat(3) { frame() }
        assertEquals("first host's toast in the sheet window again", 1, inDialog(SuccessMessage))
    }

    @Test
    fun closingSheetKeepsTheToastAboveItUntilItsWindowGoes() {
        routed()
        openSheet()
        val entered = showRouted()
        val settled = List(5) { frame() }
        val sheetWindow = settled.first().single()
        assertTrue("the sheet window did not draw the toast every frame: $settled", settled.all { it == setOf(sheetWindow) })

        while (now < entered + 1_000L) frame()
        write { sheetVisible = false }
        var exitFrames = 0
        var handed = false
        repeat(120) {
            val drew = frame()
            if (shownDialogs() == 1) {
                exitFrames++
                assertEquals("windows drawing the toast on exit frame $exitFrames", setOf(sheetWindow), drew)
                assertEquals("toast nodes under the sheet window on exit frame $exitFrames", 1, inDialog(SuccessMessage))
                assertEquals("presence on exit frame $exitFrames", 1f, state.presence.value)
            } else if (!handed) {
                handed = true
                assertTrue("the Activity window did not draw the toast when the sheet window went: $drew", drew.isNotEmpty() && sheetWindow !in drew)
            }
        }
        assertTrue("the sheet exit had $exitFrames frames", exitFrames > 3)
        assertTrue("the sheet window never went", handed)

        var exit: Long? = null
        while (now < entered + 3_000L + 500L) {
            frame()
            if (exit == null && state.presence.value < 1f) exit = now
        }
        assertNotNull("the toast never left", exit)
        assertTrue("the toast left ${exit!! - entered} ms after it entered, not 3000", exit - entered in 3_000L - Frame..3_000L + 3 * Frame)
    }

    @Test
    fun toastRaisedDuringTheSheetExitIsAnnouncedFromTheSheetWindow() {
        routed()
        openSheet()
        write { sheetVisible = false }
        frame()
        frame()
        write { state.show(SuccessMessage, PaltaTone.Success) }
        frame()
        frame()
        check(shownDialogs() == 1) { "the sheet window went before the check" }
        compose.onNode(hasText(SuccessMessage) and hasAnyAncestor(isDialog()))
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite))
        compose.onAllNodes(hasText(ContainerTitle) and hasAnyAncestor(isDialog())).assertCountEquals(0)
    }

    @Test
    fun sheetOpeningOverAVisibleToastNeverLeavesAFrameWithoutIt() {
        routed()
        showRouted()
        val log = mutableListOf<Set<Int>>()
        write { sheetVisible = true }
        while (state.current != null && log.size < 400) log += frame()
        assertTrue("the toast was still up after 400 frames", state.current == null)
        // The exit fades the plane out, so frames after the last draw are the toast already gone.
        val lastDrawn = log.indexOfLast { it.isNotEmpty() }
        val empty = log.indices.filter { it < lastDrawn && log[it].isEmpty() }
        assertTrue("frames with no toast drawn: $empty", empty.isEmpty())
        assertTrue("frames drawn by both windows: ${log.count { it.size >= 2 }}", log.count { it.size >= 2 } <= 1)
        assertTrue("the toast never moved into the sheet window", log.flatten().toSet().size >= 2)
    }

    @Test
    fun toastKeepsItsPlaceAboveTheBottomBarAcrossBothMoves() {
        val screen = ScreenHandles()
        routed { BoxesScreen(screen) }
        showRouted()
        fun bottoms() = compose.onAllNodes(hasText(SuccessMessage)).fetchSemanticsNodes().map { it.boundsInRoot.bottom }
        val rest = bottoms().single()
        val opened = now
        write { sheetVisible = true }
        var insetsSent = false
        val seen = mutableListOf<Float>()
        while (now < opened + 2_000L) {
            frame()
            if (!insetsSent && h.view != null && shownDialogs() == 1) {
                compose.runOnIdle { dispatchNavInsets(h.window.decorView, ThreeButtonNav) }
                insetsSent = true
            }
            if (now >= opened + 1_000L && sheetVisible) write { sheetVisible = false }
            seen += bottoms()
        }
        check(shownDialogs() == 0) { "the sheet did not close" }
        for (bottom in seen) assertEquals("toast bottom across the moves", rest, bottom, 1f)
    }

    @Test
    fun twoHostsOnOneStateDriveItOnceAndTheOlderTakesOver() {
        routed()
        write {
            secondState = state
            second = true
        }
        repeat(3) { frame() }
        write {
            state.show(SuccessMessage, PaltaTone.Success)
            state.show(InfoMessage, PaltaTone.Info)
        }
        val shown = now
        while (now < shown + 1_000L) {
            frame()
            assertTrue("${state.activeJobs} jobs with both hosts at ${now - shown} ms", state.activeJobs <= 1)
        }
        assertEquals("jobs with both hosts before the removal", 1, state.activeJobs)
        write { second = false }
        val removed = now
        val texts = mutableListOf<String?>()
        var exit: Long? = null
        // The removed host leaves on the removal frame; the older one starts driving the toast on the next.
        var first = true
        var driving: Long? = null
        while (now < removed + 3_000L + 600L) {
            val drew = frame()
            if (first) {
                assertTrue("${state.activeJobs} jobs on the removal frame", state.activeJobs <= 1)
                first = false
            } else {
                assertEquals("jobs at ${now - removed} ms after the removal", 1, state.activeJobs)
            }
            if (driving == null && state.activeJobs == 1) driving = now
            if (state.current?.text == SuccessMessage) {
                assertTrue("no draw at ${now - removed} ms after the removal", drew.isNotEmpty())
                if (exit == null && state.presence.value < 1f) exit = now
            }
            texts += state.current?.text
        }
        assertNotNull("the toast never left after the removal", exit)
        val start = checkNotNull(driving) { "no host drove the toast after the removal" }
        assertTrue("the older host started driving ${start - removed} ms after the removal", start - removed <= 2 * Frame)
        assertTrue(
            "the toast left ${exit!! - start} ms after the older host started driving, not a full 3000",
            exit - start in 3_000L - Frame..3_000L + 3 * Frame,
        )
        val changes = texts.zipWithNext().count { (a, b) -> a != b }
        assertEquals("queue advances after the removal: $texts", 1, changes)
        assertEquals("visible after the exit", InfoMessage, texts.last())
    }
}
