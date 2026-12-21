package io.palta.ui.components

import android.view.ViewConfiguration
import androidx.activity.ComponentActivity
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.abs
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
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Carbon = PaltaAppearance.Carbon.tokens
private val Scrolls = SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange)

/** A short landscape window with no bottom bar, before and with a `200.dp` keyboard. */
private val LandscapeBare = NavInsets(navigation = 0.dp, tappable = 0.dp)
private val LandscapeKeyboard = LandscapeBare.copy(ime = 200.dp)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class SheetTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var direction by mutableStateOf(LayoutDirection.Ltr)

    /** One entry per logged frame: the plane's translation in px and the scrim's alpha. */
    private val frames = mutableListOf<Pair<Float, Float>>()

    private val density get() = compose.density.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    private val slop get() = ViewConfiguration.get(h.host.context).scaledTouchSlop.toFloat()

    private fun open(content: @Composable () -> Unit) {
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme { OverlayPage(h, content) }
            }
        }
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
    }

    private fun openSpecimen(
        specimen: SheetSpecimen,
        insets: NavInsets = GestureNav,
        corners: DisplayCorners = PhoneCorners,
        focusCode: Boolean = false,
    ) {
        open { SpecimenSheet(specimen, visible, h, corners, focusCode) }
        setInsets(insets)
    }

    private fun setInsets(value: NavInsets) {
        compose.runOnIdle { dispatchNavInsets(h.window.decorView, value) }
        compose.waitForIdle()
        compose.drawFrame(checkNotNull(h.view))
    }

    private fun bounds(node: SemanticsNodeInteraction) = node.fetchSemanticsNode().boundsInRoot

    private fun text(value: String) = bounds(compose.onNodeWithText(value, useUnmergedTree = true))

    private fun button(label: String) = bounds(compose.onNodeWithText(label))

    private fun plane() = bounds(compose.onNodeWithTag(PlaneTag))

    private fun windowSize() = compose.dialogRoot().fetchSemanticsNode().size

    private fun codeField() = compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog()))

    private fun assertRadii(label: String, start: Float, end: Float) {
        assertEquals("$label bottom-start radius", start, SheetDrawStats.bottomStartRadius, 0.01f)
        assertEquals("$label bottom-end radius", end, SheetDrawStats.bottomEndRadius, 0.01f)
    }

    /** Fails unless both footer buttons of the container sheet follow [outer] in their bottom corners and `14.dp` elsewhere. */
    private fun assertFooterCorners(label: String, outer: Dp) {
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val c = 14.dp
        // Physical corners: top-left, top-right, bottom-right, bottom-left.
        for ((name, radii) in listOf("Remove" to listOf(c, c, c, outer), "Restart" to listOf(c, c, outer, c))) {
            val rect = compose.rectIn(PlaneTag, compose.onNodeWithText(name))
            val fill = Color(pixels[rect.left + px(4f), rect.center.y])
            assertCornerRadii("$label $name", pixels, rect, radii, fill, Carbon.colors.raised, density)
        }
    }

    @Test
    fun gestureNavigationDocksTheSheetWithTheDisplayCorners() {
        openSpecimen(SheetSpecimen.Container)
        val window = windowSize()
        val plane = plane()
        assertNear("plane start", px(8f), plane.left.roundToInt())
        assertNear("plane end", window.width - px(8f), plane.right.roundToInt())
        assertNear("plane bottom", px(892f - 8f), plane.bottom.roundToInt())
        val docked = dockedRadius(126, density)
        assertRadii("gesture navigation", docked, docked)

        // On the bottom-start diagonal, the pixel just inside the docked contour is the plane and
        // the one just outside it, which a 28.dp corner would still cover, is not.
        val screen = compose.screenPixels()
        val left = plane.left.roundToInt()
        val bottom = plane.bottom.roundToInt() - 1
        // Past the plane's 1.dp rim, which lines the inside of the contour.
        val inside = ceil(cornerDiagonal(docked.dp, density) + density + 1.5f).toInt()
        val outside = floor(cornerDiagonal(docked.dp, density) - 1.5f).toInt()
        check(outside > cornerDiagonal(28.dp, density) + 1f) { "the outside probe is not inside a 28.dp corner" }
        val raised = Carbon.colors.raised
        val inner = screen.getPixel(left + inside, bottom - inside)
        val outer = screen.getPixel(left + outside, bottom - outside)
        assertTrue("inside the docked corner ${hex(inner)} is not the plane", channelDistance(inner, raised) <= 3)
        assertTrue("outside the docked corner ${hex(outer)} is still the plane", channelDistance(outer, raised) > 6)

        assertFooterCorners("docked", (docked - 20f).dp)
        assertNear("footer bottom padding", (plane.bottom - px(20f)).roundToInt(), button("Restart").bottom.roundToInt())
    }

    @Test
    fun threeButtonNavigationLiftsTheSheetAboveTheBar() {
        openSpecimen(SheetSpecimen.Container, ThreeButtonNav)
        assertNear("plane bottom", px(892f - 48f - 8f), plane().bottom.roundToInt())
        assertRadii("3-button navigation", 28f, 28f)
        assertFooterCorners("lifted", 14.dp)
    }

    @Test
    fun unknownDisplayCornersGiveFloatingCorners() {
        openSpecimen(SheetSpecimen.Container, corners = UnknownCorners)
        assertNear("plane bottom", px(892f - 8f), plane().bottom.roundToInt())
        assertRadii("unknown corners", 28f, 28f)
    }

    @Test
    fun keyboardLiftsTheSheetAndItsCornersFollowTheFirst8Dp() {
        openSpecimen(SheetSpecimen.Container)
        setInsets(GestureNav.copy(ime = 300.dp))
        assertNear("plane bottom with the keyboard", px(892f - 308f), plane().bottom.roundToInt())
        assertRadii("keyboard", 28f, 28f)

        val docked = dockedRadius(126, density)
        val maxStep = (docked - 28f) / (8f * density) + 0.01f
        val radii = (0..px(16f)).map { step ->
            setInsets(GestureNav.copy(ime = (step / density).dp))
            assertEquals("bottom-end radius at $step px", SheetDrawStats.bottomStartRadius, SheetDrawStats.bottomEndRadius, 0.01f)
            SheetDrawStats.bottomStartRadius
        }
        assertEquals("radius with no keyboard", docked, radii.first(), 0.01f)
        for (step in 1 until radii.size) {
            val change = radii[step - 1] - radii[step]
            assertTrue("radius rose at $step px: $radii", change >= -0.001f)
            assertTrue("radius moved by $change at $step px, more than $maxStep", change <= maxStep)
        }
        for (step in px(8f) until radii.size) assertEquals("radius at $step px", 28f, radii[step], 0.01f)
    }

    @Test
    fun longSheetStopsUnderTheStatusBarAndScrollsItsBody() {
        openSpecimen(SheetSpecimen.LongText)
        val plane = plane()
        assertNear("plane top", px(24f + 16f), plane.top.roundToInt())
        val done = button("Done")
        assertTrue("Done $done is not whole inside the plane $plane", done.top >= plane.top && done.bottom <= plane.bottom)
        assertNear("Done bottom", (plane.bottom - px(20f)).roundToInt(), done.bottom.roundToInt())
        compose.onNodeWithText("Done").assert(!hasAnyAncestor(Scrolls), messagePrefixOnError = { "the footer scrolls with the body" })
        val ranges = compose.onAllNodes(Scrolls and hasAnyAncestor(isDialog())).fetchSemanticsNodes()
            .map { it.config[SemanticsProperties.VerticalScrollAxisRange].maxValue() }
        assertTrue("no body scroll range above 0: $ranges", ranges.any { it > 0f })
    }

    @Test
    @Config(qualifiers = Wide900)
    fun wideWindowCentersTheSheetAtItsLargestWidth() {
        openSpecimen(SheetSpecimen.Container)
        val plane = plane()
        val window = windowSize()
        assertNear("plane width", px(560f), plane.width.roundToInt())
        assertNear("plane start", (window.width - px(560f)) / 2, plane.left.roundToInt())
        assertRadii("wide window", 28f, 28f)
    }

    @Test
    fun headerAndBodyFollowTheOverlaySpacing() {
        var plainChild by mutableStateOf(false)
        open {
            if (plainChild) {
                CompositionLocalProvider(LocalDisplayCorners provides PhoneCorners) {
                    Sheet(visible, { h.log += "dismiss" }, Modifier.testTag(PlaneTag), title = NetworkTitle, subtitle = "living-room-tv") {
                        OverlayProbe(h)
                        BasicText("Running containers: 3", Modifier.testTag("plain"))
                    }
                }
            } else {
                SpecimenSheet(SheetSpecimen.Network, visible, h)
            }
        }
        setInsets(GestureNav)
        val plane = plane()
        assertNear("title top", (plane.top + px(24f + 4f)).roundToInt(), text(NetworkTitle).top.roundToInt())
        val subtitle = text("living-room-tv")
        // The rows' column brings its own 16.dp; each row has 12.dp above its text.
        val first = text("Ethernet")
        assertNear("first row top", (subtitle.bottom + px(4f + 16f)).roundToInt(), (first.top - px(12f)).roundToInt())
        assertNear("row label start", (plane.left + px(20f)).roundToInt(), first.left.roundToInt())
        assertNear("row value end", (plane.right - px(20f)).roundToInt(), text("192.0.2.143").right.roundToInt())
        assertNear("title start", (plane.left + px(20f)).roundToInt(), text(NetworkTitle).left.roundToInt())

        compose.runOnIdle { plainChild = true }
        compose.waitForIdle()
        assertNear(
            "plain first child top",
            (text("living-room-tv").bottom + px(4f)).roundToInt(),
            bounds(compose.onNodeWithTag("plain")).top.roundToInt(),
        )
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun narrowWindowShrinksThePlaneAndSplitsTheFooter() {
        openSpecimen(SheetSpecimen.Container)
        assertNear("plane width at 320.dp", px(304f), plane().width.roundToInt())
        assertNear("Remove width", px(128f), button("Remove").width.roundToInt())
        assertNear("Restart width", px(128f), button("Restart").width.roundToInt())
    }

    @Test
    fun rightToLeftTakesTheMirroredDisplayCorners() {
        openSpecimen(SheetSpecimen.Container, corners = TestDisplayCorners(126, 110))
        val wide = dockedRadius(126, density)
        val narrow = dockedRadius(110, density)
        assertRadii("left to right", wide, narrow)
        compose.runOnIdle { direction = LayoutDirection.Rtl }
        compose.waitForIdle()
        compose.drawFrame(checkNotNull(h.view))
        assertRadii("right to left", narrow, wide)
        val plane = plane()
        assertNear("Remove end in RTL", (plane.right - px(20f)).roundToInt(), button("Remove").right.roundToInt())
    }

    // Drag. The clock is paused and every frame is logged.

    private fun frame() {
        compose.overlayFrame(h)
        frames += SheetDrawStats.translationY to SheetDrawStats.scrimAlpha
    }

    private fun openPaused(specimen: SheetSpecimen = SheetSpecimen.Container, onDismiss: (() -> Unit)? = null) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) { SpecimenSheet(specimen, visible, h, onDismissRequest = onDismiss ?: { h.log += "dismiss" }) }
            }
        }
        compose.overlayFrame(h)
        compose.writePaused { visible = true }
        repeat(90) { compose.overlayFrame(h) }
        compose.overlayInsets(h, GestureNav)
        repeat(3) { compose.overlayFrame(h) }
        check(abs(SheetDrawStats.translationY) < 0.5f) { "the sheet did not settle: ${SheetDrawStats.translationY}" }
        frames.clear()
    }

    private fun pressHandle() {
        compose.onNodeWithTag(PlaneTag).performTouchInput { down(Offset(width / 2f, 12.dp.toPx())) }
        frame()
    }

    /**
     * Moves the pointer by [total] px in steps of [step] px, one 16 ms frame each. Each move is sent
     * at the current time; the frame is what advances the clock, so a step takes one frame.
     */
    private fun dragBy(total: Float, step: Float) {
        var moved = 0f
        while (abs(moved) < abs(total) - 0.01f) {
            val delta = if (abs(total - moved) < abs(step)) total - moved else step
            compose.dialogRoot().performTouchInput { moveBy(Offset(0f, delta), delayMillis = 0L) }
            moved += delta
            frame()
        }
    }

    private fun lift() = compose.dialogRoot().performTouchInput { up() }

    /** Lifts the pointer after a pause, so it leaves with no speed. */
    private fun liftStill() = compose.dialogRoot().performTouchInput {
        advanceEventTime(300)
        up()
    }

    /** Opens the container sheet with the clock paused and stops while its enter is between 20% and 70% of the way. */
    private fun openMidEnter(onDismiss: (() -> Unit)? = null) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) {
                    SpecimenSheet(SheetSpecimen.Container, visible, h, onDismissRequest = onDismiss ?: { h.log += "dismiss" })
                }
            }
        }
        compose.overlayFrame(h)
        compose.writePaused { visible = true }
        repeat(30) {
            compose.overlayFrame(h)
            if (h.view != null) {
                val travel = compose.onNodeWithTag(PlaneTag).fetchSemanticsNode().size.height + SheetDrawStats.bottomGap + 48f * density
                val presence = 1f - SheetDrawStats.translationY / travel
                if (presence in 0.2f..0.7f) {
                    frames.clear()
                    return
                }
            }
        }
        error("the enter never passed through 20..70%: ${SheetDrawStats.translationY}")
    }

    /** Fails unless [ys], starting at a held offset, returns to 0 without a reversal, a snap or a large overshoot. */
    private fun assertSettlesBack(ys: List<Float>) {
        val held = ys.first()
        val back = ys.indexOfFirst { it <= 0.5f }
        assertTrue("the sheet never came back: ${ys.takeLast(5)}", back > 0)
        for (i in 1..back) {
            assertTrue("the sheet moved down on frame $i of the settle: $ys", ys[i] <= ys[i - 1] + 0.5f)
            assertTrue("the sheet jumped ${ys[i - 1] - ys[i]} px on frame $i of the settle", ys[i - 1] - ys[i] <= 0.35f * held)
        }
        for (i in back until ys.size) assertTrue("overshoot past rest on frame $i: ${ys[i]}", ys[i] >= -0.01f * held - 0.5f)
        assertEquals("translation at rest", 0f, ys.last(), 0.5f)
    }

    @Test
    fun slowDragFollowsTheFingerAndSettlesBackBelowTheThreshold() {
        openPaused()
        pressHandle()
        dragBy(slop + 100f * density, 1f)
        frame()
        val start = frames.indexOfFirst { it.first > 0.5f }
        assertTrue("the sheet never moved", start >= 0)
        assertTrue("the drag started ${start} px in, past the touch slop $slop", start <= slop + 2f)
        for (i in start + 1 until frames.size - 1) {
            assertEquals("translation step on frame $i", 1f, frames[i].first - frames[i - 1].first, 0.5f)
        }
        assertEquals("translation at 100.dp", 100f * density, frames.last().first, 1.5f)
        for (i in 1 until frames.size) {
            assertTrue("scrim rose on frame $i", frames[i].second <= frames[i - 1].second + 1e-4f)
        }
        assertTrue("scrim did not fade with the drag", frames.last().second < frames.first().second)

        val held = frames.last().first
        frames.clear()
        lift()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 0, h.count("dismiss"))
        assertSettlesBack(listOf(held) + frames.map { it.first })
    }

    @Test
    fun slowReleasePastTheThresholdDismissesOnceAndExitsFromTheFinger() {
        openPaused(onDismiss = {
            h.log += "dismiss"
            visible = false
        })
        val height = plane().height
        pressHandle()
        dragBy(slop + 130f * density, 4f)
        frame()
        val held = SheetDrawStats.translationY
        val travel = height + SheetDrawStats.bottomGap + 48f * density
        frames.clear()
        lift()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 1, h.count("dismiss"))
        val ys = listOf(held) + frames.map { it.first }
        val reached = ys.indexOfFirst { it >= travel - 0.5f }.let { if (it < 0) ys.size else it }
        for (i in 1 until reached) assertTrue("the sheet rose on exit frame $i: $ys", ys[i] >= ys[i - 1] - 0.5f)
        val far = ys.max()
        assertTrue("the exit stopped at $far of $travel px", far >= 0.98f * travel)
        assertTrue("the exit overshot by ${far - travel} px", far - travel <= 0.01f * travel)
        assertEquals("shown dialogs after the exit", 0, shownDialogs())
    }

    @Test
    fun flickDismissesAndCarriesItsSpeedIntoTheExit() {
        openPaused(onDismiss = {
            h.log += "dismiss"
            visible = false
        })
        pressHandle()
        frames.clear()
        // 16.dp per 16 ms frame is 1000.dp/s; the drag is 40.dp past the touch slop.
        val step = 16f * density
        dragBy(slop + 8f * density, slop + 8f * density)
        dragBy(step, step)
        dragBy(step, step)
        val release = frames.size - 1
        val lastStep = frames[release].first - frames[release - 1].first
        assertTrue("the last drag frame moved $lastStep px", lastStep > 0.5f * step)
        lift()
        repeat(40) { frame() }
        assertEquals("dismiss requests", 1, h.count("dismiss"))

        val ys = frames.map { it.first }
        val first = (release + 1 until ys.size).firstOrNull { ys[it] - ys[it - 1] > 0.5f }
        assertNotNull("the sheet never moved after the release: $ys", first)
        assertTrue("the exit started ${first!! - release} frames after the release", first - release <= 4)
        assertTrue(
            "the first exit step ${ys[first] - ys[first - 1]} px is under half the last drag step $lastStep px",
            ys[first] - ys[first - 1] >= 0.5f * lastStep,
        )
        for (i in release + 1 until ys.size) assertTrue("the sheet rose on frame $i after the flick", ys[i] >= ys[i - 1] - 0.5f)
    }

    @Test
    fun upwardDragStretchesLikeARubberBand() {
        openPaused()
        pressHandle()
        dragBy(-(slop + 100f * density), -2f)
        frame()
        assertEquals("translation for a 100.dp upward drag", -20f * density, SheetDrawStats.translationY, 0.5f)
        lift()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 0, h.count("dismiss"))
        assertEquals("translation after the release", 0f, SheetDrawStats.translationY, 0.5f)
    }

    @Test
    fun bodyDragScrollsTheBodyAndMovesNothingElse() {
        openPaused(SheetSpecimen.LongText)
        val top = plane().top
        val paragraph = compose.onNodeWithText(longParagraph(3), useUnmergedTree = true)
        val before = bounds(paragraph).top
        compose.onNodeWithTag(PlaneTag).performTouchInput { swipeUp(height * 0.7f, height * 0.4f, durationMillis = 300) }
        repeat(60) { frame() }
        assertTrue("the body did not scroll: ${bounds(paragraph).top} from $before", bounds(paragraph).top < before - px(10f))
        compose.onNodeWithTag(PlaneTag).performTouchInput { swipeDown(height * 0.4f, height * 0.7f, durationMillis = 300) }
        repeat(60) { frame() }
        assertTrue("the plane moved during body drags: $frames", frames.all { abs(it.first) < 0.5f })
        assertEquals("plane top after body drags", top, plane().top, 0.5f)
        assertEquals("dismiss requests", 0, h.count("dismiss"))
    }

    @Test
    fun tapOnTheHandleDoesNothing() {
        openPaused()
        compose.onNodeWithTag(PlaneTag).performTouchInput { click(Offset(width / 2f, 12.dp.toPx())) }
        repeat(30) { frame() }
        assertTrue("the plane moved after a tap: $frames", frames.all { abs(it.first) < 0.5f })
        assertEquals("dismiss requests", 0, h.count("dismiss"))
        assertEquals("shown dialogs", 1, shownDialogs())
    }

    @Test
    fun dragDismissalTheCallerIgnoresSpringsBackToRest() {
        openPaused()
        pressHandle()
        dragBy(slop + 130f * density, 4f)
        frame()
        val held = SheetDrawStats.translationY
        frames.clear()
        lift()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 1, h.count("dismiss"))
        assertSettlesBack(listOf(held) + frames.map { it.first })
        assertEquals("shown dialogs after the ignored dismissal", 1, shownDialogs())
    }

    @Test
    fun handleTakesADragThatStartsJustAboveThePlane() {
        openPaused(SheetSpecimen.Plain)
        val plane = plane()
        compose.dialogRoot().performTouchInput { down(Offset(plane.center.x, plane.top - 6.dp.toPx())) }
        frame()
        dragBy(slop + 40f * density, 4f)
        frame()
        assertTrue("a drag from 6.dp above the plane moved it ${SheetDrawStats.translationY} px", SheetDrawStats.translationY > 30f * density)
        liftStill()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 0, h.count("dismiss"))
        assertEquals("shown dialogs", 1, shownDialogs())
        assertEquals("translation after the release", 0f, SheetDrawStats.translationY, 0.5f)
    }

    @Test
    fun dismissingDragDuringTheEnterExitsFromWhereTheSheetIs() {
        openMidEnter(onDismiss = {
            h.log += "dismiss"
            visible = false
        })
        pressHandle()
        dragBy(slop + 130f * density, 32f)
        val release = frames.size - 1
        lift()
        repeat(60) { frame() }
        assertEquals("dismiss requests", 1, h.count("dismiss"))
        val ys = frames.map { it.first }
        val far = ys.max()
        val end = ys.indexOfFirst { it >= far - 0.5f }
        for (i in release + 1..end) assertTrue("the sheet rose on frame ${i - release} after the release: $ys", ys[i] >= ys[i - 1] - 0.5f)
        assertEquals("shown dialogs after the exit", 0, shownDialogs())
    }

    @Test
    fun shortDragDuringTheEnterSettlesWhileTheEnterFinishes() {
        openMidEnter()
        pressHandle()
        dragBy(slop + 60f * density, 4f)
        liftStill()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 0, h.count("dismiss"))
        assertEquals("shown dialogs", 1, shownDialogs())
        assertEquals("translation after the enter and the settle", 0f, SheetDrawStats.translationY, 0.5f)
    }

    @Test
    fun dragHeldWhileTheCallerHidesAndShowsTheSheetSettlesBack() {
        openPaused()
        pressHandle()
        dragBy(slop + 60f * density, 4f)
        compose.writePaused { visible = false }
        frame()
        frame()
        compose.writePaused { visible = true }
        frame()
        frame()
        liftStill()
        repeat(90) { frame() }
        assertEquals("dismiss requests", 0, h.count("dismiss"))
        assertEquals("shown dialogs", 1, shownDialogs())
        assertEquals("translation after the release", 0f, SheetDrawStats.translationY, 0.5f)
    }

    // Keyboard and focus.

    @Test
    fun keyboardKeepsTheCodeAndThePairButtonInView() {
        openSpecimen(SheetSpecimen.Pair, focusCode = true)
        setInsets(GestureNav.copy(ime = 300.dp))
        val imeTop = windowSize().height - px(300f)
        val code = codeField()
        code.assertIsFocused()
        val box = bounds(code)
        assertTrue("code input bottom ${box.bottom} is under the keyboard top $imeTop", box.bottom <= imeTop + 1)
        val plane = plane()
        val pair = button("Pair")
        assertTrue("Pair $pair is not whole inside the plane $plane", pair.top >= plane.top && pair.bottom <= plane.bottom)
        assertTrue("Pair bottom ${pair.bottom} is under the keyboard top $imeTop", pair.bottom <= imeTop + 1)

        val body = compose.onAllNodes(Scrolls and hasAnyAncestor(isDialog())).fetchSemanticsNodes().single()
        val range = body.config[SemanticsProperties.VerticalScrollAxisRange]
        val hint = text(PairCodeHint)
        assertTrue(
            "the body scrolled past the code field: hint bottom ${hint.bottom}, viewport ${body.boundsInRoot}, scroll ${range.value()} of ${range.maxValue()}",
            hint.bottom <= body.boundsInRoot.bottom + 1 || range.value() >= range.maxValue() - 1f,
        )
    }

    @Test
    @Config(qualifiers = Landscape)
    fun shortWindowPinsTheHandleAndScrollsEverythingBelowIt() {
        openSpecimen(SheetSpecimen.Pair, LandscapeKeyboard, focusCode = true)
        val plane = plane()
        // 392 - (24 + 16) - (200 + 8) leaves a 144.dp plane.
        assertNear("plane height", px(144f), plane.height.roundToInt())
        assertNear("plane width", px(560f), plane.width.roundToInt())

        val regions = compose.onAllNodes(Scrolls and hasAnyAncestor(isDialog()))
        regions.assertCountEquals(1)
        val region = regions[0].fetchSemanticsNode().boundsInRoot
        assertNear("scroll region top under the handle row", (plane.top + px(24f)).roundToInt(), region.top.roundToInt())
        for ((name, node) in listOf(
            "title" to compose.onNodeWithText(PairTitle, useUnmergedTree = true),
            "code" to codeField(),
            "Pair" to compose.onNodeWithText("Pair"),
        )) {
            node.assert(hasAnyAncestor(Scrolls), messagePrefixOnError = { "$name is not in the scroll region" })
        }
        val code = bounds(codeField())
        assertTrue("focused code input $code is not whole inside the plane $plane", code.top >= plane.top && code.bottom <= plane.bottom)

        compose.onNodeWithText("Pair").performScrollTo()
        compose.waitForIdle()
        val end = plane()
        val pair = button("Pair")
        assertTrue("Pair $pair is not whole inside the plane $end", pair.top >= end.top && pair.bottom <= end.bottom)
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val handle = Carbon.colors.inkFaint.compositeOver(Carbon.colors.raised)
        assertPixel("handle at the plane's top after scrolling to the end", pixels, pixels.width / 2, px(12f), handle, 3)
    }

    @Test
    @Config(qualifiers = Landscape)
    fun keyboardInAShortWindowKeepsFocusAndTheTypedCode() {
        openSpecimen(SheetSpecimen.Pair, LandscapeBare)
        compose.onNodeWithText(PairTitle, useUnmergedTree = true)
            .assert(!hasAnyAncestor(Scrolls), messagePrefixOnError = { "the header scrolls before the keyboard opens" })
        codeField().performClick()
        codeField().performTextInput("4821")
        codeField().assertIsFocused().assert(hasText("4821"))

        // An instant 200.dp keyboard leaves a 144.dp plane: everything below the handle row scrolls.
        setInsets(LandscapeKeyboard)
        assertNear("plane height with the keyboard", px(144f), plane().height.roundToInt())
        compose.onNodeWithText(PairTitle, useUnmergedTree = true)
            .assert(hasAnyAncestor(Scrolls), messagePrefixOnError = { "the header did not move into the scroll region" })
        codeField().assertIsFocused().assert(hasText("4821"))
    }
}
