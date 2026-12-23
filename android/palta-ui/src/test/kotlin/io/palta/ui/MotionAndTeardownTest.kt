package io.palta.ui

import android.view.ViewConfiguration
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReusableContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalAccessibilityManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertSpecimen
import io.palta.ui.components.AudioOutputs
import io.palta.ui.components.BoxSection
import io.palta.ui.components.Button
import io.palta.ui.components.CheckboxProbe
import io.palta.ui.components.ListRow
import io.palta.ui.components.ListRowControl
import io.palta.ui.components.MediaTab
import io.palta.ui.components.MediaTabs
import io.palta.ui.components.Meter
import io.palta.ui.components.NavTabsStyle
import io.palta.ui.components.OverlayHandles
import io.palta.ui.components.OverlayPage
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Phone
import io.palta.ui.components.Phone412
import io.palta.ui.components.PhoneInsets
import io.palta.ui.components.PlaneTag
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.RadioGroupStyle
import io.palta.ui.components.RadioProbe
import io.palta.ui.components.SheetDrawStats
import io.palta.ui.components.SheetSpecimen
import io.palta.ui.components.Slider
import io.palta.ui.components.SliderProbe
import io.palta.ui.components.SpecimenDialog
import io.palta.ui.components.SpecimenSheet
import io.palta.ui.components.Spinner
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.components.SuccessMessage
import io.palta.ui.components.Switch
import io.palta.ui.components.TabbedHandles
import io.palta.ui.components.TabbedHost
import io.palta.ui.components.TabbedScreen
import io.palta.ui.components.ThumbSpan
import io.palta.ui.components.ToastHost
import io.palta.ui.components.ToastHostState
import io.palta.ui.components.angleStep
import io.palta.ui.components.applyInsets
import io.palta.ui.components.assertColor
import io.palta.ui.components.barRow
import io.palta.ui.components.fillLength
import io.palta.ui.components.framesPending
import io.palta.ui.components.segment
import io.palta.ui.components.segmentLabel
import io.palta.ui.components.shownDialogs
import io.palta.ui.components.spinnerHeadAngle
import io.palta.ui.components.tab
import io.palta.ui.components.thumbOnRow
import io.palta.ui.components.writePaused
import io.palta.ui.foundation.PaltaPressState
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rectIn
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Frame = 16L
private const val Fade = 140L
private const val ControlTag = "control"
private const val PressedScale = 0.97f
private const val SpinnerTag = "spinner"
private const val MeterTag = "meter"
private const val ToggleTag = "toggle"
private const val ToggleTitle = "Starts at boot"
private const val SelectTag = "select"
private const val SelectTitle = "Lobby welcome"

private val SpinnerBackdrop = PaltaTokens.carbon.colors.base
private val SpinnerHead = PaltaTokens.carbon.colors.inkStrong
private val MeterBackdrop = PaltaTokens.carbon.colors.group
private val MeterFill = PaltaTokens.carbon.accents.neutral.accent
private val MeterTrack = PaltaTokens.carbon.colors.meterTrack.compositeOver(MeterBackdrop)
private val SwitchThumb = PaltaTokens.carbon.colors.switchThumb
private val TrackOn = PaltaTokens.carbon.accents.neutral.switchTrackOn
private const val PublicSwitchTag = "public-switch"
private const val SegmentedTag = "segmented"
private const val RadioListTag = "radio-list"
private const val SliderTag = "slider"
private const val SliderLabel = "Volume"
private val SwitchOff = PaltaTokens.carbon.colors.switchOff
private val SegmentThumb = PaltaTokens.carbon.colors.thumb
private val SegmentTrack = PaltaTokens.carbon.colors.track
private val SegmentInkStrong = PaltaTokens.carbon.colors.inkStrong
private val SegmentInkMuted = PaltaTokens.carbon.colors.inkMuted

/** Largest change in the switch thumb's width from one frame to the next while it stretches, in dp. */
private const val MaxStretchStep = 2f

/** Largest thumb move from one frame to the next, as a share of a segment's width; the same bound holds a label's color share. */
private const val MaxSlideStep = 0.35f

/** Frames a 160 ms animation runs for, from the first frame that shows it moving to the one it ends on. */
private val CheckboxFrames = 8..11

/** Largest slider thumb move from one frame to the next, as a share of the whole glide. */
private const val MaxGlideStep = 0.2f

/** Frames a change with animations off may take to show: the write, the recomposition and the jump. */
private const val SettleFrames = 4

/** Thumb travel from off to on. */
private const val Travel = 20f

/**
 * A scale backed by snapshot state, like the platform's, so one rule covers normal and reduced
 * motion and a test can change it while content runs.
 */
private class TestMotionScale : MotionDurationScale {
    override var scaleFactor by mutableFloatStateOf(1f)
}

private class FrameSample(val time: Long, val progress: Float, val scale: Float)

/** One frame of a row's switch: the thumb's start in dp from the track's start, and a free track pixel. */
private class SwitchFrame(val thumb: Float, val track: Int)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class MotionAndTeardownTest {
    private val motion = TestMotionScale()

    @get:Rule val compose = createComposeRule(motion)

    private val hold = ViewConfiguration.getPressedStateDuration().toLong()
    private lateinit var state: PaltaPressState
    private var now = 0L
    private val samples = mutableListOf<FrameSample>()

    @Composable
    private fun Control(source: MutableInteractionSource) {
        Box(
            Modifier
                .size(48.dp)
                .pressFeedback(source, state, PressedScale)
                .clickable(interactionSource = source, indication = null) {},
        ) {
            Box(Modifier.matchParentSize().testTag(ControlTag))
        }
    }

    /** Shows one control whose press state outlives it while [visible] is false. */
    private fun show(source: () -> MutableInteractionSource, visible: () -> Boolean = { true }) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            state = rememberPaltaPressState()
            PaltaTheme {
                Box(Modifier.padding(24.dp)) {
                    if (visible()) Control(source())
                }
            }
        }
        advance(Frame)
        samples.clear()
        now = 0L
    }

    private fun scale(): Float {
        val width = compose.onNodeWithTag(ControlTag, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot.width
        return width / with(compose.density) { 48.dp.toPx() }
    }

    private fun advance(ms: Long) {
        compose.mainClock.advanceTimeBy(ms)
        now += ms
    }

    private fun frame(ms: Long = Frame) {
        advance(ms)
        samples += FrameSample(now, state.progress, scale())
    }

    private fun framesUntil(time: Long) {
        while (now + Frame <= time) frame()
    }

    private fun down() = compose.onNodeWithTag(ControlTag, useUnmergedTree = true).performTouchInput { down(center) }

    private fun up() = compose.onNodeWithTag(ControlTag, useUnmergedTree = true).performTouchInput { up() }

    /** A `40 ms` tap starting at the current time, sampled in frames, with up sent at `40 ms`. */
    private fun shortTap(): Long {
        val start = now
        down()
        frame()
        frame()
        frame(8)
        up()
        return start
    }

    private fun assertSmoothScale(from: List<FrameSample>) {
        from.zipWithNext().forEach { (a, b) ->
            assertTrue(
                "scale jumps from ${a.scale} at ${a.time} ms to ${b.scale} at ${b.time} ms",
                abs(b.scale - a.scale) <= 0.02f,
            )
        }
    }

    @Test
    fun shortTapHoldsTheFillThenFades() {
        val source = MutableInteractionSource()
        show({ source })
        val start = shortTap()
        framesUntil(start + hold + Fade + 4 * Frame)

        assertEquals("fill on the first frame after down", 1f, samples.first().progress)
        val held = samples.filter { it.time - start < hold }
        assertTrue("frames inside the hold", held.size >= 3)
        held.forEach { assertEquals("fill at ${it.time} ms, inside the hold", 1f, it.progress) }

        val fading = samples.filter { it.time - start >= hold }
        fading.zipWithNext().forEach { (a, b) ->
            assertTrue("fill rises from ${a.progress} to ${b.progress} at ${b.time} ms", b.progress <= a.progress)
        }
        // The fade starts on the first frame after the hold and ends on a frame.
        fading.filter { it.time - start >= hold + Fade + 2 * Frame }.forEach {
            assertEquals("fill at ${it.time} ms, after the fade", 0f, it.progress)
        }

        assertTrue("the control scaled down during the press", samples.minOf { it.scale } < 1f)
        assertEquals("scale at rest after the tap", 1f, samples.last().scale, 1e-3f)
        assertSmoothScale(samples)
    }

    @Test
    fun pressDuringTheFadeRestartsFromFullFill() {
        val source = MutableInteractionSource()
        show({ source })
        shortTap()
        while (state.progress == 1f) frame()
        assertTrue("the fade is under way", state.progress > 0f)

        val second = shortTap()
        assertEquals("fill on the frame after the second press", 1f, samples.first { it.time > second }.progress)
        framesUntil(second + hold + Fade + 4 * Frame)
        samples.filter { it.time > second && it.time - second < hold }.forEach {
            assertEquals("fill at ${it.time} ms inside the second hold", 1f, it.progress)
        }
        assertEquals("fill after the second fade", 0f, samples.last().progress)
        assertSmoothScale(samples)
    }

    @Test
    fun pressDuringTheHoldKeepsTheFill() {
        val source = MutableInteractionSource()
        show({ source })
        shortTap()
        frame(10)
        val second = now
        assertTrue("the second press lands inside the hold", second < hold)
        down()
        framesUntil(second + hold + Fade + 4 * Frame)
        samples.filter { it.time > second }.forEach {
            assertEquals("fill at ${it.time} ms under the second press", 1f, it.progress)
        }
    }

    @Test
    fun overlappingPressesHoldUntilTheLastRelease() {
        val source = MutableInteractionSource()
        show({ source })
        val a = PressInteraction.Press(Offset.Zero)
        val b = PressInteraction.Press(Offset(1f, 1f))
        compose.runOnIdle {
            check(source.tryEmit(a))
            check(source.tryEmit(b))
            check(source.tryEmit(PressInteraction.Release(a)))
        }
        framesUntil(hold + Fade + 4 * Frame)
        samples.forEach { assertEquals("fill at ${it.time} ms while the second press is held", 1f, it.progress) }
        assertTrue("scaled down while the second press is held", samples.last().scale < 1f)

        val released = now
        compose.runOnIdle { check(source.tryEmit(PressInteraction.Release(b))) }
        framesUntil(released + hold + Fade + 4 * Frame)
        val after = samples.filter { it.time > released }
        assertTrue("the fade starts after the last release", after.any { it.progress > 0f && it.progress < 1f })
        assertEquals("fill after the last release", 0f, after.last().progress)
        assertEquals("scale after the last release", 1f, after.last().scale, 1e-3f)
    }

    @Test
    fun reducedMotionSettlesInOneFrameButKeepsTheHold() {
        motion.scaleFactor = 0f
        val source = MutableInteractionSource()
        show({ source })
        val start = shortTap()
        val released = now
        framesUntil(start + hold + 4 * Frame)

        assertEquals("scale on the frame after up", 1f, samples.first { it.time > released }.scale, 1e-3f)
        samples.filter { it.time - start < hold }.forEach {
            assertEquals("fill at ${it.time} ms, inside the hold", 1f, it.progress)
        }
        samples.filter { it.time - start >= hold + Frame }.forEach {
            assertEquals("fill at ${it.time} ms, after the hold", 0f, it.progress)
        }
    }

    private fun assertTornDown(after: String) {
        advance(Frame)
        assertEquals("jobs left after $after", 0, state.activeJobs)
        assertEquals("fill after $after", 0f, state.progress)
        repeat((2000 / Frame).toInt()) {
            advance(Frame)
            assertEquals("fill written after $after", 0f, state.progress)
            assertEquals("jobs restarted after $after", 0, state.activeJobs)
        }
    }

    @Test
    fun removalMidHoldCancelsEverything() {
        val source = MutableInteractionSource()
        var visible by mutableStateOf(true)
        show({ source }, { visible })
        down()
        frame()
        advance(4)
        assertEquals("pressed before removal", 1f, state.progress)
        compose.runOnIdle { visible = false }
        assertTornDown("removal 20 ms after down")
    }

    @Test
    fun removalMidSpringCancelsEverything() {
        val source = MutableInteractionSource()
        var visible by mutableStateOf(true)
        show({ source }, { visible })
        shortTap()
        frame()
        frame(14)
        assertTrue("the scale is still springing back", samples.last().scale < 1f)
        compose.runOnIdle { visible = false }
        assertTornDown("removal 30 ms after up")
    }

    @Test
    fun swappedSourceIgnoresTheOldRelease() {
        val first = MutableInteractionSource()
        val second = MutableInteractionSource()
        var source by mutableStateOf(first)
        show({ source })
        val press = PressInteraction.Press(Offset.Zero)
        compose.runOnIdle { check(first.tryEmit(press)) }
        frame()
        assertEquals("pressed through the first source", 1f, state.progress)

        compose.runOnIdle { source = second }
        frame()
        assertEquals("fill after the swap", 0f, state.progress)
        val stale = PressInteraction.Press(Offset.Zero)
        val swapped = now
        compose.runOnIdle {
            check(first.tryEmit(PressInteraction.Release(press)))
            check(first.tryEmit(stale))
        }
        framesUntil(swapped + hold + Fade + 4 * Frame)
        samples.filter { it.time > swapped }.forEach {
            assertEquals("fill at ${it.time} ms after a press on the old source", 0f, it.progress)
            assertEquals("scale at ${it.time} ms after a press on the old source", 1f, it.scale, 1e-3f)
        }

        val pressed = now
        compose.runOnIdle { check(second.tryEmit(PressInteraction.Press(Offset.Zero))) }
        frame()
        assertEquals("pressed through the new source", 1f, state.progress)
        compose.runOnIdle { check(first.tryEmit(PressInteraction.Release(stale))) }
        framesUntil(pressed + hold + Fade + 4 * Frame)
        samples.filter { it.time > pressed }.forEach {
            assertEquals("fill at ${it.time} ms after a release on the old source", 1f, it.progress)
        }
        assertTrue("still scaled down under the new press", samples.last().scale < 1f)
    }

    @Test
    fun reusedNodeStartsAtRest() {
        val source = MutableInteractionSource()
        var key by mutableIntStateOf(0)
        compose.mainClock.autoAdvance = false
        compose.setContent {
            state = rememberPaltaPressState()
            PaltaTheme {
                Box(Modifier.padding(24.dp)) {
                    ReusableContent(key) { Control(source) }
                }
            }
        }
        advance(Frame)

        val press = PressInteraction.Press(Offset.Zero)
        compose.runOnIdle { check(source.tryEmit(press)) }
        frame()
        frame()
        assertEquals("pressed before the swap", 1f, state.progress)
        assertTrue("scaled before the swap", samples.last().scale < 1f)

        compose.runOnIdle { key++ }
        frame()
        assertEquals("fill after reuse", 0f, state.progress)
        assertEquals("scale after reuse", 1f, samples.last().scale, 1e-3f)
        frame()
        assertEquals("fill stays at rest without a new press", 0f, state.progress)

        compose.runOnIdle { check(source.tryEmit(PressInteraction.Press(Offset.Zero))) }
        frame()
        assertEquals("a new press fills at once", 1f, state.progress)
        frame()
        frame()
        assertTrue("a new press scales down", samples.last().scale < 1f)
    }

    private fun showSpinner(visible: () -> Boolean = { true }) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(SpinnerTag).size(240.dp).background(SpinnerBackdrop)) {
                    if (visible()) Spinner(null, size = 240.dp, color = { SpinnerHead })
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    private fun spinnerAngle() = compose.onNodeWithTag(SpinnerTag).pixels().spinnerHeadAngle(SpinnerHead)

    /** Head turns in degrees over [frames] frames; [before] runs ahead of the frame with its index. */
    private fun spinnerSteps(frames: Int, before: (Int) -> Unit = {}): List<Float> {
        var last = spinnerAngle()
        return List(frames) { index ->
            before(index)
            compose.mainClock.advanceTimeByFrame()
            val angle = spinnerAngle()
            angleStep(last, angle).also { last = angle }
        }
    }

    @Test
    fun spinnerFollowsAScaleChangeOnTheNextFrame() {
        showSpinner()
        val steps = spinnerSteps(20) { index -> if (index == 10) compose.runOnIdle { motion.scaleFactor = 0f } }
        steps.forEachIndexed { index, step ->
            val expected = if (index < 10) 7.2f else 3.6f
            assertEquals("step on frame ${index + 1}", expected, step, 1.5f)
        }
    }

    @Test
    fun removedSpinnerRequestsNoMoreFrames() {
        var visible by mutableStateOf(true)
        showSpinner { visible }
        assertTrue("a turning spinner waits for frames", compose.framesPending())
        compose.runOnIdle { visible = false }
        compose.mainClock.advanceTimeByFrame()
        compose.mainClock.advanceTimeBy(2_000)
        assertFalse("frames requested after the spinner left", compose.framesPending())
    }

    @Test
    fun statusBadgeLeavingStartingStopsItsSpinner() {
        var state by mutableStateOf(StatusBadgeState.Starting)
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { StatusBadge("Connecting", state) } }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        assertTrue("a Starting badge waits for frames", compose.framesPending())
        compose.runOnIdle { state = StatusBadgeState.Online }
        compose.mainClock.advanceTimeByFrame()
        assertFalse("frames requested after Online", compose.framesPending())
    }

    private var meterValue by mutableFloatStateOf(0f)

    private fun showMeter(initial: Float) {
        meterValue = initial
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(MeterTag).width(300.dp).background(MeterBackdrop)) {
                    Meter(meterValue, "Downloading")
                }
            }
        }
        compose.mainClock.advanceTimeByFrame()
    }

    /** One pixel as a fraction of the meter's width. */
    private fun onePixel() = 1f / with(compose.density) { 300.dp.toPx() }

    /** Fill end as a fraction of the meter's width. */
    private fun meterEnd(): Float {
        val pixels = compose.onNodeWithTag(MeterTag).pixels()
        return pixels.fillLength(pixels.barRow(MeterBackdrop), MeterFill, MeterTrack) / pixels.width
    }

    private fun meterEnds(frames: Int) = List(frames) {
        compose.mainClock.advanceTimeByFrame()
        meterEnd()
    }

    private fun assertNoJump(ends: List<Float>) {
        ends.zipWithNext().forEachIndexed { index, (from, to) ->
            assertTrue("fill jumps from $from to $to on frame ${index + 2}", abs(to - from) <= 0.12f)
        }
    }

    @Test
    fun meterFillGlidesToANewValue() {
        showMeter(0.2f)
        compose.runOnIdle { meterValue = 0.8f }
        // The write reaches the recomposer when the test next idles, so the glide's first frame is the third.
        val ends = meterEnds(47)
        ends.zipWithNext().forEachIndexed { index, (from, to) ->
            assertTrue("fill shrinks from $from to $to on frame ${index + 2}", to >= from - onePixel())
        }
        assertNoJump(ends)
        assertEquals("fill 700 ms into the glide", 0.8f, ends.last(), onePixel())
    }

    @Test
    fun meterRetargetsMidGlideWithoutAJump() {
        showMeter(0.2f)
        compose.runOnIdle { meterValue = 0.8f }
        val ends = meterEnds(13).toMutableList()
        assertTrue("the fill passed 50% before the retarget", ends.last() > 0.5f)
        compose.runOnIdle { meterValue = 0.5f }
        ends += meterEnds(50)
        assertNoJump(ends)
        assertEquals("fill after the retarget", 0.5f, ends.last(), onePixel())
    }

    @Test
    fun meterShowsItsFirstValueAtOnce() {
        showMeter(0.6f)
        assertEquals("fill on the first frame", 0.6f, meterEnd(), onePixel())
    }

    private var toggleChecked by mutableStateOf(false)
    private var toggleLoading by mutableStateOf(false)

    private fun showToggle(control: ListRowControl = ListRowControl.Switch, visible: () -> Boolean = { true }) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.width(288.dp).background(MeterBackdrop)) {
                    if (visible()) {
                        ListRow(
                            ToggleTitle,
                            checked = toggleChecked,
                            onCheckedChange = { toggleChecked = it },
                            modifier = Modifier.testTag(ToggleTag),
                            loading = toggleLoading,
                            control = control,
                        )
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    /** Toggles the row through its semantics action, the path TalkBack and the tap both end in. */
    private fun toggle() = compose.onNodeWithText(ToggleTitle).performSemanticsAction(SemanticsActions.OnClick)

    private fun switchFrame(): SwitchFrame {
        val pixels = compose.onNodeWithTag(ToggleTag).pixels()
        val density = compose.density.density
        val trackStart = pixels.width - 62f * density
        val y = pixels.height / 2
        val from = (trackStart + 2f * density).toInt()
        val until = (pixels.width - 18f * density).toInt()
        val near = (from until until).filter { channelDistance(pixels[it, y], SwitchThumb) <= 24 }
        check(near.isNotEmpty()) { "no thumb on the switch's middle row" }
        // Track pixels clear of the thumb and its shadow: the end the thumb is away from.
        val free = if ((near.average() - trackStart) / density < 23f) 36f else 10f
        val track = pixels[(trackStart + free * density).toInt(), y]
        val span = pixels.thumbOnRow(y, SwitchThumb, Color(track), from, until)
        val center = checkNotNull(span) { "no thumb on the switch's middle row" }.center
        return SwitchFrame((center - trackStart) / density - 10f, track)
    }

    private fun switchFrames(count: Int) = List(count) {
        compose.mainClock.advanceTimeBy(Frame)
        switchFrame()
    }

    private fun assertNoJumps(label: String, thumbs: List<Float>) {
        thumbs.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("$label: thumb steps ${b - a} dp on frame ${index + 1}", abs(b - a) <= 4f)
        }
    }

    /**
     * From the first frame that moves until the thumb, past its farthest point from [target], comes
     * within 2.dp of it, no frame repeats the one before: a stall means a spring restarted from rest
     * instead of carrying its velocity.
     */
    private fun assertNoStall(label: String, thumbs: List<Float>, target: Float) {
        val first = thumbs.zipWithNext().indexOfFirst { (a, b) -> abs(b - a) > 0.02f }
        check(first >= 0) { "$label: the thumb never moved" }
        val farthest = thumbs.indices.maxBy { abs(thumbs[it] - target) }
        val arrived = (farthest until thumbs.size).firstOrNull { abs(thumbs[it] - target) <= 2f } ?: thumbs.size
        for (index in first + 1 until arrived) {
            assertTrue(
                "$label: thumb holds at ${thumbs[index]} dp on frame $index, ${abs(thumbs[index] - target)} dp from $target",
                abs(thumbs[index] - thumbs[index - 1]) > 0.02f,
            )
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowSwitchSpringsOnWithoutJumpsOrStalls() {
        showToggle()
        val off = switchFrame()
        toggle()
        val frames = switchFrames(40)
        val thumbs = listOf(off.thumb) + frames.map { it.thumb }
        val on = off.thumb + Travel
        assertEquals("thumb travel after 640 ms", on, thumbs.last(), 0.3f)
        val settled = thumbs.indices.first { index -> thumbs.drop(index).all { abs(it - on) <= 0.3f } }
        assertTrue("thumb settles ${settled * Frame} ms after the toggle", settled * Frame <= 600)
        assertNoJumps("off to on", thumbs)
        assertNoStall("off to on", thumbs, on)

        val distances = (listOf(off.track) + frames.map { it.track }).map { channelDistance(it, TrackOn) }
        distances.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("track turns away from the on color on frame ${index + 1}: $a to $b", b <= a + 1)
        }
        val started = distances.indexOfFirst { it < distances.first() - 1 }
        val done = distances.indexOfFirst { it <= 2 }
        assertTrue("the track reaches the on color", done >= 0)
        assertTrue("track color takes ${(done - started + 1) * Frame} ms from its first change", (done - started) * Frame <= 200 + Frame)
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowSwitchToggledBackMidSpringCarriesItsVelocity() {
        showToggle()
        val off = switchFrame()
        toggle()
        val toward = switchFrames(7) + run {
            compose.mainClock.advanceTimeBy(8)
            listOf(switchFrame())
        }
        toggle()
        val back = switchFrames(50)
        val thumbs = listOf(off.thumb) + toward.map { it.thumb } + back.map { it.thumb }
        assertTrue("the thumb was moving toward on at 120 ms", toward.last().thumb - toward[toward.size - 2].thumb > 0.5f)
        assertNoJumps("toggled back at 120 ms", thumbs)
        assertNoStall("toggled back at 120 ms", toward.map { it.thumb } + back.map { it.thumb }, off.thumb)
        assertEquals("thumb back at off", off.thumb, thumbs.last(), 0.3f)
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowSwitchSettlesOnTheNextFrameWithAnimationsOff() {
        motion.scaleFactor = 0f
        showToggle()
        val off = switchFrame()
        toggle()
        val frames = switchFrames(5)
        val moved = frames.first { abs(it.thumb - off.thumb) > 0.05f }
        assertEquals("thumb on the first frame it moves", off.thumb + Travel, moved.thumb, 0.3f)
        assertTrue("track on the first frame the thumb moves", channelDistance(moved.track, TrackOn) <= 2)
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowSwitchRemovedMidSpringOrWhileLoadingLeavesNoAnimation() {
        var visible by mutableStateOf(true)
        showToggle { visible }
        toggle()
        switchFrames(5)
        assertTrue("a springing switch waits for frames", compose.framesPending())
        compose.runOnIdle { visible = false }
        compose.mainClock.advanceTimeByFrame()
        compose.mainClock.advanceTimeBy(2_000)
        assertFalse("frames requested after the row left mid-spring", compose.framesPending())

        compose.runOnIdle {
            toggleLoading = true
            visible = true
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        assertTrue("a loading switch waits for frames", compose.framesPending())
        compose.runOnIdle { toggleLoading = false }
        compose.mainClock.advanceTimeBy(400)
        assertFalse("frames requested after loading ended", compose.framesPending())

        compose.runOnIdle { toggleLoading = true }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        compose.runOnIdle { visible = false }
        compose.mainClock.advanceTimeByFrame()
        compose.mainClock.advanceTimeBy(2_000)
        assertFalse("frames requested after the loading row left", compose.framesPending())
    }

    private fun checkbox(): CheckboxProbe {
        val pixels = compose.onNodeWithTag(ToggleTag).pixels()
        return CheckboxProbe(pixels, IntRect(0, 0, pixels.width, pixels.height), compose.density.density)
    }

    /** Frames from the first one [moved] holds on to the first one after it with no frame requested. */
    private fun framesToSettle(label: String, moved: () -> Boolean): Int {
        var first = -1
        for (frame in 0 until 40) {
            compose.mainClock.advanceTimeBy(Frame)
            if (first < 0 && moved()) first = frame
            if (first >= 0 && !compose.framesPending()) return frame - first
        }
        throw AssertionError(if (first < 0) "$label never moved" else "$label still runs after 640 ms")
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowCheckboxDrawsItsCheckOver160Ms() {
        showToggle(ListRowControl.Checkbox)
        for (checked in listOf(true, false)) {
            val rest = checkbox().run { fill to mark }
            toggle()
            val frames = framesToSettle("checked $checked") { checkbox().run { fill to mark } != rest }
            assertTrue("checked $checked settles in $frames frames", frames in CheckboxFrames)
            assertColor("check's end, checked $checked", checkbox().markEnd, if (checked) SwitchThumb else MeterBackdrop)
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowCheckboxSettlesOnTheNextFrameWithAnimationsOff() {
        motion.scaleFactor = 0f
        showToggle(ListRowControl.Checkbox)
        val rest = checkbox().run { fill to mark }
        toggle()
        val moved = List(5) {
            compose.mainClock.advanceTimeBy(Frame)
            checkbox()
        }.first { (it.fill to it.mark) != rest }
        assertColor("fill on the first frame it changes", moved.fill, TrackOn)
        assertColor("check's end on the first frame it changes", moved.markEnd, SwitchThumb)
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowCheckboxRemovedMidDrawOrWhileLoadingLeavesNoAnimation() {
        var visible by mutableStateOf(true)
        showToggle(ListRowControl.Checkbox) { visible }
        toggle()
        repeat(4) {
            compose.mainClock.advanceTimeBy(Frame)
            compose.waitForIdle()
        }
        assertTrue("a check being drawn waits for frames", compose.framesPending())
        compose.writePaused { visible = false }
        compose.mainClock.advanceTimeByFrame()
        assertFalse("frames requested after the row left mid-draw", compose.framesPending())

        compose.writePaused {
            toggleLoading = true
            visible = true
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        assertTrue("a loading checkbox waits for frames", compose.framesPending())
        compose.writePaused { toggleLoading = false }
        compose.mainClock.advanceTimeBy(400)
        assertFalse("frames requested after loading ended", compose.framesPending())

        compose.writePaused { toggleLoading = true }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        compose.writePaused { visible = false }
        compose.mainClock.advanceTimeByFrame()
        assertFalse("frames requested after the loading row left", compose.framesPending())
    }

    private var rowSelected by mutableStateOf<Boolean?>(null)

    private fun showSelectable(visible: () -> Boolean = { true }) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.width(288.dp).background(MeterBackdrop)) {
                    if (visible()) ListRow(SelectTitle, Modifier.testTag(SelectTag), onClick = {}, selected = rowSelected)
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    /** Width in dp the selection checkbox and its gap take from the title. */
    private fun selectionWidth(): Float {
        val row = compose.onNodeWithTag(SelectTag).fetchSemanticsNode().boundsInRoot
        val title = compose.onNodeWithText(SelectTitle, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        return (row.right - title.right) / compose.density.density - 16f
    }

    @Test
    @Config(qualifiers = Phone)
    fun selectionCheckboxEntersAndLeavesOver160Ms() {
        showSelectable()
        for ((next, width) in listOf(true to 38f, null to 0f)) {
            val rest = selectionWidth()
            compose.writePaused { rowSelected = next }
            val frames = framesToSettle("selected $next") { abs(selectionWidth() - rest) > 0.5f }
            assertTrue("selected $next settles in $frames frames", frames in CheckboxFrames)
            assertEquals("width at the end, selected $next", width, selectionWidth(), 0.4f)
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun selectionCheckboxSettlesOnTheNextFrameWithAnimationsOff() {
        motion.scaleFactor = 0f
        showSelectable()
        for ((next, width) in listOf(true to 38f, null to 0f)) {
            val rest = selectionWidth()
            compose.writePaused { rowSelected = next }
            val moved = List(5) {
                compose.mainClock.advanceTimeBy(Frame)
                selectionWidth()
            }.first { abs(it - rest) > 0.5f }
            assertEquals("width on the first frame it changes, selected $next", width, moved, 0.4f)
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun rowRemovedWhileItsSelectionCheckboxMovesLeavesNoAnimation() {
        var visible by mutableStateOf(true)
        showSelectable { visible }
        for (next in listOf(true, null)) {
            compose.writePaused { rowSelected = next }
            repeat(4) { compose.mainClock.advanceTimeBy(Frame) }
            assertTrue("a moving checkbox waits for frames, selected $next", compose.framesPending())
            compose.writePaused { visible = false }
            compose.mainClock.advanceTimeByFrame()
            assertFalse("frames requested after the row left, selected $next", compose.framesPending())
            compose.writePaused { visible = true }
            repeat(3) { compose.mainClock.advanceTimeByFrame() }
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun buttonRequestsNoFramesAfterLoadingEnds() {
        var loading by mutableStateOf(false)
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { Button("Scan again", onClick = {}, loading = loading) } }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }

        compose.writePaused { loading = true }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        assertTrue("a loading button waits for frames", compose.framesPending())
        compose.writePaused { loading = false }
        compose.mainClock.advanceTimeBy(400)
        assertFalse("frames requested after loading ended", compose.framesPending())
    }

    private var publicSwitchVisible by mutableStateOf(true)
    private var publicSwitchLoading by mutableStateOf(false)

    private fun showPublicSwitch() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.background(MeterBackdrop).padding(24.dp)) {
                    if (publicSwitchVisible) {
                        Switch(false, {}, "Run pihole", Modifier.testTag(PublicSwitchTag), loading = publicSwitchLoading)
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    private fun publicSwitch() = compose.onNodeWithTag(PublicSwitchTag)

    /** Width in dp of the off switch's thumb along its middle row, 2.dp in from each end. */
    private fun stretchWidth(): Float {
        val pixels = publicSwitch().pixels()
        val density = compose.density.density
        val inset = (2 * density).toInt()
        val span = pixels.thumbOnRow(pixels.height / 2, SwitchThumb, SwitchOff, from = inset, until = pixels.width - inset)
        return checkNotNull(span) { "no thumb on the switch" }.width / density
    }

    private fun stretchFrames(count: Int) = List(count) {
        compose.mainClock.advanceTimeBy(Frame)
        stretchWidth()
    }

    /** Widths move only toward [to], by at most [MaxStretchStep] a frame, and end there. */
    private fun assertStretch(label: String, widths: List<Float>, to: Float) {
        val from = widths.first()
        widths.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("$label: width steps ${b - a} dp on frame ${index + 1}", abs(b - a) <= MaxStretchStep)
            assertTrue("$label: width turns back from $a to $b dp on frame ${index + 1}", (b - a) * (to - from) >= -0.05f)
        }
        assertEquals("$label: width at the end", to, widths.last(), 0.3f)
    }

    @Test
    @Config(qualifiers = Phone)
    fun publicSwitchPressStretchesAndReturnsWithoutJumps() {
        showPublicSwitch()
        val rest = stretchWidth()
        assertEquals("thumb width at rest", 20f, rest, 0.3f)

        publicSwitch().performTouchInput { down(center) }
        val grow = listOf(rest) + stretchFrames(16)
        assertStretch("press", grow, 24f)
        val started = grow.indexOfFirst { it > rest + 0.05f }
        val done = grow.indexOfFirst { it >= 24f - 0.3f }
        assertTrue("the stretch takes ${(done - started) * Frame} ms from its first frame", (done - started) * Frame <= 160 + Frame)
        publicSwitch().performTouchInput { up() }
        assertStretch("release", listOf(grow.last()) + stretchFrames(16), 20f)

        publicSwitch().performTouchInput { down(center) }
        val held = stretchFrames(16)
        assertEquals("width held before the cancel", 24f, held.last(), 0.3f)
        publicSwitch().performTouchInput { cancel() }
        assertStretch("cancel", listOf(held.last()) + stretchFrames(16), 20f)
    }

    /**
     * Width in dp of the off thumb along the row 2.dp into it, above where a spinner turns, read
     * against the track 38.dp in from the start, so a track easing into the loading mix counts as
     * track.
     */
    private fun stretchChord(): Float {
        val pixels = publicSwitch().pixels()
        val density = compose.density.density
        val y = (5 * density).toInt()
        val track = Color(pixels[(38 * density).toInt(), y])
        val inset = (2 * density).toInt()
        val span = pixels.thumbOnRow(y, SwitchThumb, track, from = inset, until = pixels.width - inset)
        return checkNotNull(span) { "no thumb on the switch's upper row" }.width / density
    }

    @Test
    @Config(qualifiers = Phone)
    fun publicSwitchTurningLoadingWhileHeldEasesTheStretchBack() {
        showPublicSwitch()
        val rest = stretchChord()
        publicSwitch().performTouchInput { down(center) }
        repeat(16) { compose.mainClock.advanceTimeBy(Frame) }
        val held = stretchChord()
        assertTrue("thumb stretched while held: $rest dp at rest, $held dp held", held - rest > 2f)
        compose.runOnIdle {
            publicSwitchLoading = true
            Snapshot.sendApplyNotifications()
        }
        val back = listOf(held) + List(16) {
            compose.mainClock.advanceTimeBy(Frame)
            stretchChord()
        }
        assertStretch("loading while held", back, rest)
    }

    @Test
    @Config(qualifiers = Phone)
    fun publicSwitchAtRestOrRemovedMidStretchRequestsNoFrames() {
        showPublicSwitch()
        assertFalse("a switch at rest waits for frames", compose.framesPending())
        publicSwitch().performTouchInput { down(center) }
        stretchFrames(3)
        assertTrue("a stretching switch waits for frames", compose.framesPending())
        compose.runOnIdle { publicSwitchVisible = false }
        compose.mainClock.advanceTimeByFrame()
        compose.mainClock.advanceTimeBy(2_000)
        assertFalse("frames requested after the switch left mid-stretch", compose.framesPending())
    }

    private var segmentSelected by mutableStateOf(BoxSection[0])
    private var segmentsVisible by mutableStateOf(true)

    private fun showSegments(width: Dp = 360.dp) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.width(width).background(MeterBackdrop)) {
                    if (segmentsVisible) {
                        RadioGroup(BoxSection, segmentSelected, {}, { it }, Modifier.fillMaxWidth().testTag(SegmentedTag))
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    private fun segmentPixels() = compose.onNodeWithTag(SegmentedTag).pixels()

    /** The thumb in dp from the track's start, on the row 4.dp into the thumb, above the labels. */
    private fun segmentThumb(pixels: Pixels = segmentPixels()): ThumbSpan {
        val density = compose.density.density
        val padding = (4 * density).toInt()
        val span = pixels.thumbOnRow((8 * density).toInt(), SegmentThumb, SegmentTrack, from = padding, until = pixels.width - padding)
        checkNotNull(span) { "no thumb on the segmented track" }
        return ThumbSpan(span.center / density, span.width / density)
    }

    private fun segmentFrames(count: Int) = List(count) {
        compose.mainClock.advanceTimeBy(Frame)
        segmentThumb()
    }

    /** Middle and width in dp of each segment, from the track's start. */
    private fun segmentBoxes(): List<ThumbSpan> {
        val density = compose.density.density
        return BoxSection.map {
            val box = compose.rectIn(SegmentedTag, compose.segment(SegmentedTag, it))
            ThumbSpan((box.left + box.right) / 2f / density, box.width / density)
        }
    }

    /** One pixel inside a glyph of each label, found at rest, where the label's color shows unmixed. */
    private fun labelCores(selected: String): List<Pair<Int, Int>> {
        val pixels = segmentPixels()
        return BoxSection.map { label ->
            val area = compose.rectIn(SegmentedTag, compose.segmentLabel(SegmentedTag, label))
            val ink = if (label == selected) SegmentInkStrong else SegmentInkMuted
            val core = (area.top until area.bottom).firstNotNullOfOrNull { y ->
                (area.left until area.right).firstOrNull { x -> channelDistance(pixels[x, y], ink) <= 1 }?.let { it to y }
            }
            checkNotNull(core) { "no glyph core in $label" }
        }
    }

    /** How far the pixel at [core] sits from inkMuted toward inkStrong, read on red, the channel that differs most. */
    private fun inkShare(pixels: Pixels, core: Pair<Int, Int>): Float {
        fun red(argb: Int) = (argb shr 16) and 0xFF
        val muted = red(SegmentInkMuted.toArgb())
        val strong = red(SegmentInkStrong.toArgb())
        return (red(pixels[core.first, core.second]) - muted).toFloat() / (strong - muted)
    }

    @Test
    @Config(qualifiers = Phone)
    fun segmentedThumbGlidesTwoSegmentsWithoutJumpsOrStalls() {
        showSegments()
        val boxes = segmentBoxes()
        val cores = labelCores(BoxSection[0])
        val rest = segmentPixels()
        val thumbs = mutableListOf(segmentThumb(rest).center)
        val inks = mutableListOf(cores.map { inkShare(rest, it) })
        assertEquals("thumb at rest", boxes[0].center, thumbs.first(), 0.4f)

        compose.runOnIdle { segmentSelected = BoxSection[2] }
        repeat(40) {
            compose.mainClock.advanceTimeBy(Frame)
            val pixels = segmentPixels()
            thumbs += segmentThumb(pixels).center
            inks += cores.map { inkShare(pixels, it) }
        }

        val target = boxes[2].center
        val bound = MaxSlideStep * boxes[0].width
        thumbs.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("thumb steps ${b - a} dp on frame ${index + 1}", abs(b - a) <= bound)
        }
        assertTrue("thumb passes System by ${thumbs.max() - target} dp", thumbs.max() - target < 1f)
        val halfPixel = 0.5f / compose.density.density
        // Index 38 is the first frame at or past 600 ms.
        thumbs.drop(38).forEachIndexed { index, thumb ->
            assertEquals("thumb ${(index + 38) * Frame} ms after the change", target, thumb, halfPixel)
        }
        assertNoStall("Status to System", thumbs, target)

        BoxSection.forEachIndexed { which, name ->
            inks.zipWithNext().forEachIndexed { index, (a, b) ->
                assertTrue("$name color share steps ${b[which] - a[which]} on frame ${index + 1}", abs(b[which] - a[which]) <= MaxSlideStep)
            }
            assertEquals("$name color share at the end", if (which == 2) 1f else 0f, inks.last()[which], 0.05f)
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun segmentedThumbSettlesOnAMiddleSegmentWithoutAFinalJump() {
        showSegments()
        val boxes = segmentBoxes()
        compose.runOnIdle { segmentSelected = BoxSection[1] }
        val thumbs = listOf(segmentThumb().center) + segmentFrames(45).map { it.center }
        val target = boxes[1].center
        // Once the thumb has slowed near Containers, the rest of the settle stays as slow.
        val calm = checkNotNull(
            (1 until thumbs.size).firstOrNull { abs(thumbs[it] - target) <= 2f && abs(thumbs[it] - thumbs[it - 1]) < 0.5f },
        ) { "the thumb never slowed near Containers: $thumbs" }
        for (index in calm + 1 until thumbs.size) {
            val step = thumbs[index] - thumbs[index - 1]
            assertTrue("thumb steps $step dp on frame $index, after slowing near Containers on frame $calm", abs(step) <= 0.5f)
        }
        assertEquals("thumb at Containers", target, thumbs.last(), 0.5f / compose.density.density)
    }

    @Test
    @Config(qualifiers = Phone)
    fun segmentedRetargetMidSlideCarriesItsVelocity() {
        showSegments()
        val boxes = segmentBoxes()
        compose.runOnIdle { segmentSelected = BoxSection[2] }
        val toward = mutableListOf(segmentThumb().center)
        // Past Containers, so a slide that drops its velocity turns back at once.
        val past = boxes[1].center + 0.15f * boxes[1].width
        while (toward.last() < past && toward.size < 20) toward += segmentFrames(1).single().center
        check(toward.last() >= past) { "the thumb never passed Containers" }
        compose.mainClock.advanceTimeBy(4)
        toward += segmentThumb().center

        compose.runOnIdle { segmentSelected = BoxSection[1] }
        val back = segmentFrames(45).map { it.center }
        val after = listOf(toward.last()) + back.take(4)
        val rising = after.zipWithNext().count { (a, b) -> b - a > 0.5f }
        assertTrue("the thumb kept moving toward System on $rising frames after the retarget: $after", rising >= 2)
        val bound = MaxSlideStep * boxes[0].width
        (toward + back).zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("thumb steps ${b - a} dp on frame ${index + 1}", abs(b - a) <= bound)
        }
        assertEquals("thumb at Containers", boxes[1].center, back.last(), 0.5f / compose.density.density)
    }

    @Test
    @Config(qualifiers = Phone)
    fun segmentedThumbWidthFollowsItsPositionAcrossUnequalSegments() {
        showSegments(288.dp)
        val boxes = segmentBoxes()
        assertTrue("segments of one width at 288.dp: ${boxes.map { it.width }}", abs(boxes[1].width - boxes[0].width) > 4f)
        // The sampled row crosses the corner curves, so it is shorter than the thumb by the same amount at every width.
        val inset = boxes[0].width - segmentThumb().width

        compose.runOnIdle { segmentSelected = BoxSection[2] }
        segmentFrames(40).forEachIndexed { index, frame ->
            val from = if (frame.center <= boxes[1].center) 0 else 1
            val share = ((frame.center - boxes[from].center) / (boxes[from + 1].center - boxes[from].center)).coerceIn(0f, 1f)
            val expected = boxes[from].width + (boxes[from + 1].width - boxes[from].width) * share - inset
            assertEquals("thumb width on frame ${index + 1}, middle at ${frame.center} dp", expected, frame.width, 1f)
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun segmentedAtRestOrRemovedMidSlideRequestsNoFrames() {
        showSegments()
        assertFalse("a group at rest waits for frames", compose.framesPending())
        compose.runOnIdle { segmentSelected = BoxSection[2] }
        segmentFrames(4)
        assertTrue("a sliding thumb waits for frames", compose.framesPending())
        compose.runOnIdle { segmentsVisible = false }
        compose.mainClock.advanceTimeByFrame()
        compose.mainClock.advanceTimeBy(2_000)
        assertFalse("frames requested after the group left mid-slide", compose.framesPending())
    }

    private var radioSelected by mutableStateOf(AudioOutputs[0])

    private fun showRadioList(visible: () -> Boolean = { true }) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(RadioListTag).width(288.dp).background(MeterBackdrop)) {
                    if (visible()) RadioGroup(AudioOutputs, radioSelected, {}, { it }, style = RadioGroupStyle.List)
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    /** The circles of [AudioOutputs], in order. */
    private fun radios(): List<RadioProbe> {
        val pixels = compose.onNodeWithTag(RadioListTag).pixels()
        return AudioOutputs.map {
            RadioProbe(pixels, compose.rectIn(RadioListTag, compose.segment(RadioListTag, it)), compose.density.density)
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun radioListFillFadesOver160MsWhileItsDotSprings() {
        showRadioList()
        val fills = mutableListOf<List<Int>>()
        val dots = mutableListOf<List<Float>>()
        fun sample() {
            val pair = radios().take(2)
            fills += pair.map { it.fill }
            dots += pair.map { it.dotWidth }
        }
        sample()
        compose.writePaused { radioSelected = AudioOutputs[1] }
        repeat(40) {
            compose.mainClock.advanceTimeBy(Frame)
            sample()
        }

        for ((which, end) in listOf(MeterBackdrop, TrackOn).withIndex()) {
            val name = AudioOutputs[which]
            val away = fills.map { channelDistance(it[which], end) }
            away.zipWithNext().forEachIndexed { index, (a, b) ->
                assertTrue("$name fill turns back on frame ${index + 1}: $a to $b", b <= a + 1)
            }
            // The last steps of an eased fade are too small to change the color.
            val changes = fills.zipWithNext().indices.filter { fills[it][which] != fills[it + 1][which] }
            val frames = changes.last() - changes.first() + 1
            assertTrue("$name fill changes for $frames frames", frames in 5..11)
            assertTrue("$name fill ends ${away.last()} from its color", away.last() <= 2)
        }

        val (out, into) = List(2) { which -> dots.map { it[which] } }
        assertEquals("dot at rest", 8f, out.first(), 0.4f)
        assertNoJumps("dot out", out)
        assertEquals("dot left behind", 0f, out.last(), 0f)
        assertNoJumps("dot in", into)
        assertNoStall("dot in", into, 8f)
        // The release spring goes about 4% past its target, and a tween never does.
        assertTrue("the dot peaks at ${into.max()} dp", into.max() - into.last() in 0.15f..0.6f)
        assertEquals("dot at the end", 8f, into.last(), 0.4f)
    }

    @Test
    @Config(qualifiers = Phone)
    fun radioListSettlesOnTheNextFrameWithAnimationsOff() {
        motion.scaleFactor = 0f
        showRadioList()
        val rest = radios().take(2).map { it.fill to it.dot }
        compose.writePaused { radioSelected = AudioOutputs[1] }
        val (out, into) = List(5) {
            compose.mainClock.advanceTimeBy(Frame)
            radios()
        }.first { frame -> frame.take(2).map { it.fill to it.dot } != rest }
        assertColor("new fill on the first frame anything changes", into.fill, TrackOn)
        assertColor("edge of the new dot on that frame", into.dotEdge, SwitchThumb)
        assertColor("old fill on that frame", out.fill, MeterBackdrop)
        assertColor("old dot on that frame", out.dot, MeterBackdrop)
    }

    @Test
    @Config(qualifiers = Phone)
    fun radioListAtRestOrRemovedMidChangeRequestsNoFrames() {
        var visible by mutableStateOf(true)
        showRadioList { visible }
        assertFalse("a list at rest waits for frames", compose.framesPending())
        compose.writePaused { radioSelected = AudioOutputs[1] }
        repeat(4) { compose.mainClock.advanceTimeBy(Frame) }
        assertTrue("a changing list waits for frames", compose.framesPending())
        compose.writePaused { visible = false }
        compose.mainClock.advanceTimeByFrame()
        assertFalse("frames requested after the list left mid-change", compose.framesPending())
    }

    private var sliderValue by mutableStateOf<Int?>(0)

    /** Whether the slider's caller keeps what `onValueChange` hands it. */
    private var sliderKeepsChanges = true

    /** A slider of 25 a step on a track that starts `16.dp` in and is `256.dp` long. */
    private fun showSlider(visible: () -> Boolean = { true }) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(SliderTag).size(288.dp, 80.dp).background(MeterBackdrop)) {
                    if (visible()) {
                        Slider(sliderValue, { if (sliderKeepsChanges) sliderValue = it }, SliderLabel, step = 25)
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
    }

    /** The slider's thumb in dp from the track's start, or null while there is none. */
    private fun sliderThumb(): ThumbSpan? {
        val row = compose.rectIn(SliderTag, compose.onNodeWithContentDescription(SliderLabel))
        return SliderProbe(compose.onNodeWithTag(SliderTag).pixels(), row, compose.density.density).thumb
    }

    private fun sliderFrames(count: Int): List<ThumbSpan?> = List(count) {
        compose.mainClock.advanceTimeBy(Frame)
        sliderThumb()
    }

    /** Runs [count] frames without capturing them. Idles after each, so state a touch wrote reaches the next one. */
    private fun skipFrames(count: Int) = repeat(count) {
        compose.mainClock.advanceTimeBy(Frame)
        compose.waitForIdle()
    }

    /** The point on the slider's track [dp] from its start. */
    private fun onTrack(dp: Float) = Offset((16f + dp) * compose.density.density, 56f * compose.density.density)

    private fun tapSlider(dp: Float) = compose.onNodeWithTag(SliderTag).performTouchInput { click(onTrack(dp)) }

    /**
     * Presses the middle of an unknown slider and waits 16 frames for the stretch to settle while the thumb is still
     * hidden, then drags right, which starts the thumb's fade-in. Returns with the finger down, before the thumb
     * comes in.
     */
    private fun dragUnknownSlider() {
        val step = Offset(20f * compose.density.density, 0f)
        compose.onNodeWithTag(SliderTag).performTouchInput { down(onTrack(128f)) }
        skipFrames(16)
        repeat(2) { compose.onNodeWithTag(SliderTag).performTouchInput { moveBy(step) } }
    }

    private fun liftFromSlider() = compose.onNodeWithTag(SliderTag).performTouchInput { up() }

    @Test
    @Config(qualifiers = Phone)
    fun sliderTapGlidesAcrossTheTrackWithoutJumps() {
        showSlider()
        val rest = checkNotNull(sliderThumb()).center
        tapSlider(244f)
        val centers = listOf(rest) + sliderFrames(40).map { checkNotNull(it) { "the thumb left the track" }.center }
        centers.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("thumb steps ${b - a} dp on frame ${index + 1}", b - a in -0.5f..MaxGlideStep * (244f - 12f))
        }
        assertEquals("thumb after 640 ms", 244f, centers.last(), 0.5f)
    }

    @Test
    @Config(qualifiers = Phone)
    fun sliderPressStretchesTheThumbAndReturnsWithoutJumps() {
        sliderValue = 50
        showSlider()
        fun widths() = sliderFrames(16).map { checkNotNull(it) { "the thumb left the track" }.width }
        val rest = checkNotNull(sliderThumb()).width
        assertEquals("thumb width at rest", 24f, rest, 0.3f)
        compose.onNodeWithTag(SliderTag).performTouchInput { down(onTrack(128f)) }
        val grow = listOf(rest) + widths()
        assertStretch("press", grow, 28f)
        val started = grow.indexOfFirst { it > rest + 0.05f }
        val done = grow.indexOfFirst { it >= 28f - 0.3f }
        assertTrue("the stretch takes ${(done - started) * Frame} ms from its first frame", (done - started) * Frame <= 160 + Frame)
        liftFromSlider()
        assertStretch("release", listOf(grow.last()) + widths(), 24f)
    }

    @Test
    @Config(qualifiers = Phone)
    fun unknownSliderThumbFadesInAndOutOver160Ms() {
        sliderValue = null
        sliderKeepsChanges = false
        showSlider()
        dragUnknownSlider()
        val fadeIn = framesToSettle("the thumb coming in") { sliderThumb() != null }
        // The first frames can be too faint to find a thumb in.
        assertTrue("the thumb comes in over $fadeIn frames", fadeIn in 6..11)
        val held = checkNotNull(sliderThumb()).width
        liftFromSlider()
        val fadeOut = framesToSettle("the thumb leaving") { (sliderThumb()?.width ?: 0f) < held - 0.3f }
        assertTrue("the thumb leaves over $fadeOut frames", fadeOut in CheckboxFrames)
        assertEquals("a thumb is left with no value", null, sliderThumb())
    }

    @Test
    @Config(qualifiers = Phone)
    fun sliderSettlesOnTheNextFrameWithAnimationsOff() {
        motion.scaleFactor = 0f
        sliderValue = 50
        showSlider()
        tapSlider(244f)
        skipFrames(SettleFrames)
        assertEquals("thumb after a tap", 244f, checkNotNull(sliderThumb()).center, 0.5f)
        assertFalse("frames requested once the tap settled", compose.framesPending())

        compose.writePaused {
            sliderKeepsChanges = false
            sliderValue = null
        }
        skipFrames(SettleFrames)
        dragUnknownSlider()
        skipFrames(SettleFrames)
        assertTrue("no thumb while dragging from unknown", sliderThumb() != null)
        liftFromSlider()
        skipFrames(SettleFrames)
        assertEquals("a thumb is left with no value", null, sliderThumb())
        assertFalse("frames requested once the release settled", compose.framesPending())
    }

    @Test
    @Config(qualifiers = Phone)
    fun sliderRemovedMidGlideOrMidFadeRequestsNoFrames() {
        var visible by mutableStateOf(true)
        showSlider { visible }
        assertFalse("a slider at rest waits for frames", compose.framesPending())
        tapSlider(244f)
        skipFrames(5)
        assertTrue("a gliding thumb waits for frames", compose.framesPending())
        compose.writePaused { visible = false }
        compose.mainClock.advanceTimeByFrame()
        assertFalse("frames requested after the slider left mid-glide", compose.framesPending())

        compose.writePaused {
            sliderKeepsChanges = false
            sliderValue = null
            visible = true
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        dragUnknownSlider()
        skipFrames(16)
        liftFromSlider()
        skipFrames(4)
        assertTrue("a leaving thumb waits for frames", compose.framesPending())
        compose.writePaused { visible = false }
        compose.mainClock.advanceTimeByFrame()
        assertFalse("frames requested after the slider left mid-fade", compose.framesPending())
    }

    @Test
    @Config(qualifiers = Phone412)
    fun overlayLeavingMidEnterOrMidExitTakesItsWindowAndRegistryEntry() {
        val h = OverlayHandles()
        var present by mutableStateOf(true)
        var visible by mutableStateOf(false)
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { OverlayPage(h) { if (present) SpecimenDialog(AlertSpecimen.Restart, visible, h) } } }
        advance(Frame)

        fun assertGone(after: String) {
            advance(Frame)
            assertEquals("shown dialogs one frame after $after", 0, shownDialogs())
            assertTrue("registered overlays after $after", checkNotNull(h.registry).overlays.isEmpty())
            advance(2_000)
            assertEquals("shown dialogs 2 s after $after", 0, shownDialogs())
        }

        compose.writePaused { visible = true }
        advance(Frame)
        advance(14)
        assertEquals("shown dialogs 30 ms into the enter", 1, shownDialogs())
        assertEquals("registered overlays 30 ms into the enter", 1, h.registry?.overlays?.size)
        compose.writePaused { present = false }
        assertGone("leaving 30 ms into the enter")

        compose.writePaused { present = true }
        advance(1_000)
        compose.writePaused { visible = false }
        advance(Frame)
        advance(14)
        assertEquals("shown dialogs 30 ms into the exit", 1, shownDialogs())
        compose.writePaused { present = false }
        assertGone("leaving 30 ms into the exit")
    }

    /** The container sheet, composed while [present], showing while [visible]. */
    private fun showSheet(h: OverlayHandles, present: () -> Boolean, visible: () -> Boolean) {
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { OverlayPage(h) { if (present()) SpecimenSheet(SheetSpecimen.Container, visible(), h) } } }
        advance(Frame)
    }

    private fun sheetFrame(h: OverlayHandles) {
        advance(Frame)
        compose.runOnIdle {}
        val view = h.view
        if (view != null && compose.runOnIdle { view.isAttachedToWindow }) compose.drawFrame(view)
    }

    /** Puts a pointer on the sheet's handle and drags it [dp] past the touch slop. */
    private fun dragHandle(h: OverlayHandles, dp: Float) {
        val slop = ViewConfiguration.get(h.host.context).scaledTouchSlop.toFloat()
        compose.onNodeWithTag(PlaneTag).performTouchInput {
            down(Offset(width / 2f, 12.dp.toPx()))
            moveBy(Offset(0f, slop + dp * density))
        }
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetLeavingMidDragMidSettleOrMidExitTakesItsWindowAndAnimations() {
        val h = OverlayHandles()
        var present by mutableStateOf(false)
        var visible by mutableStateOf(false)
        showSheet(h, { present }, { visible })

        fun openSettled() {
            compose.writePaused {
                present = true
                visible = true
            }
            repeat(60) { sheetFrame(h) }
            check(shownDialogs() == 1) { "the sheet did not open" }
        }

        fun assertGone(after: String) {
            advance(Frame)
            assertEquals("shown dialogs one frame after $after", 0, shownDialogs())
            assertTrue("registered overlays after $after", checkNotNull(h.registry).overlays.isEmpty())
            advance(2_000)
            assertFalse("frames requested 2 s after $after", compose.framesPending())
            assertEquals("shown dialogs 2 s after $after", 0, shownDialogs())
        }

        openSettled()
        dragHandle(h, 60f)
        sheetFrame(h)
        compose.writePaused { present = false }
        assertGone("leaving mid-drag")

        openSettled()
        dragHandle(h, 60f)
        sheetFrame(h)
        compose.onNodeWithTag(PlaneTag).performTouchInput {
            advanceEventTime(300)
            up()
        }
        sheetFrame(h)
        sheetFrame(h)
        assertTrue("the sheet is not settling: ${SheetDrawStats.translationY}", SheetDrawStats.translationY > 1f)
        compose.writePaused { present = false }
        assertGone("leaving mid-settle")

        openSettled()
        compose.writePaused { visible = false }
        sheetFrame(h)
        sheetFrame(h)
        assertEquals("shown dialogs mid-exit", 1, shownDialogs())
        compose.writePaused { present = false }
        assertGone("leaving mid-exit")
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetWithAnimationsOffOpensAndClosesInOneFrameAndADragStillTracks() {
        motion.scaleFactor = 0f
        val h = OverlayHandles()
        var visible by mutableStateOf(false)
        // Cleared first, so only this sheet's own drawing can set it.
        SheetDrawStats.translationY = Float.NaN
        showSheet(h, { true }, { visible })
        compose.writePaused { visible = true }
        sheetFrame(h)
        sheetFrame(h)
        assertEquals("translation on the frame after the window", 0f, SheetDrawStats.translationY, 0.5f)

        dragHandle(h, 50f)
        sheetFrame(h)
        val dp = compose.density.density
        assertEquals("translation while dragged 50.dp", 50f * dp, SheetDrawStats.translationY, 1.5f)
        compose.onNodeWithTag(PlaneTag).performTouchInput {
            advanceEventTime(300)
            up()
        }
        sheetFrame(h)
        sheetFrame(h)
        assertEquals("translation after the release", 0f, SheetDrawStats.translationY, 0.5f)

        compose.writePaused { visible = false }
        sheetFrame(h)
        sheetFrame(h)
        assertEquals("shown dialogs after the close", 0, shownDialogs())
    }

    /** Hosts [state] over the whole window with the platform's timeout left out. */
    private fun showToastHost(state: ToastHostState) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                CompositionLocalProvider(LocalAccessibilityManager provides null) {
                    Box(Modifier.fillMaxSize()) { ToastHost(state, Modifier.fillMaxSize()) }
                }
            }
        }
        advance(Frame)
    }

    private fun toastBottom(): Float? =
        compose.onAllNodes(hasText(SuccessMessage)).fetchSemanticsNodes().singleOrNull()?.boundsInRoot?.bottom

    /** Fails unless [offsets] moves toward [target] without a reversal past [slack] px, apart from one turn at its first peak. */
    private fun assertTowardAfterFirstPeak(label: String, offsets: List<Float>, target: Float, slack: Float) {
        val start = offsets.first()
        val down = start > target
        val peak = if (down) offsets.indices.minBy { offsets[it] } else offsets.indices.maxBy { offsets[it] }
        for (i in 1..peak) {
            val step = offsets[i] - offsets[i - 1]
            assertTrue("$label moved away from the target on frame $i: $offsets", if (down) step <= slack else step >= -slack)
        }
        for (i in peak + 1 until offsets.size) {
            val step = offsets[i] - offsets[i - 1]
            assertTrue("$label turned again on frame $i after its first peak: $offsets", if (down) step >= -slack else step <= slack)
        }
    }

    @Test
    @Config(qualifiers = Phone412)
    fun toastEntersAndLeavesWithoutJumps() {
        val state = ToastHostState()
        showToastHost(state)
        val dp = compose.density.density
        compose.writePaused { state.show(SuccessMessage, PaltaTone.Success, 60_000L) }
        val enter = mutableListOf<Pair<Float, Float>>()
        repeat(60) {
            advance(Frame)
            toastBottom()?.let { enter += state.presence.value to it }
        }
        val rest = enter.last().second
        val enterOffsets = enter.map { it.second - rest }
        assertEquals("translation when first drawn", 20f * dp, enterOffsets.first(), 1.5f)
        for (i in 1 until enterOffsets.size) {
            val step = enterOffsets[i - 1] - enterOffsets[i]
            assertTrue("enter moved ${step / dp}.dp on frame $i", abs(step) <= 4f * dp)
        }
        assertTowardAfterFirstPeak("enter translation", enterOffsets, 0f, 0.5f)
        assertTowardAfterFirstPeak("enter presence", enter.map { it.first }, 1f, 1e-3f)

        compose.writePaused { state.dismissCurrent() }
        val exit = mutableListOf<Pair<Float, Float>>()
        repeat(30) {
            advance(Frame)
            toastBottom()?.let { exit += state.presence.value to it }
        }
        val exitOffsets = listOf(0f) + exit.map { it.second - rest }
        for (i in 1 until exitOffsets.size) {
            val step = exitOffsets[i] - exitOffsets[i - 1]
            assertTrue("exit moved back up on frame $i: $exitOffsets", step >= -0.5f)
            // The exit's 220 ms tween covers about 29% of its 20.dp on its first frame.
            assertTrue("exit moved ${step / dp}.dp on frame $i", step <= 6.5f * dp)
        }
        assertTrue("exit presence rose: ${exit.map { it.first }}", exit.zipWithNext().all { (a, b) -> b.first <= a.first + 1e-4f })
    }

    @Test
    @Config(qualifiers = Phone412)
    fun toastWithAnimationsOffShowsAtOnceAndKeepsItsTimeout() {
        motion.scaleFactor = 0f
        val state = ToastHostState()
        showToastHost(state)
        compose.writePaused { state.show(SuccessMessage, PaltaTone.Success) }
        val shown = now
        advance(Frame)
        advance(Frame)
        assertEquals("presence on the first frames", 1f, state.presence.value)
        while (now < shown + 3_000L - 2 * Frame) {
            advance(Frame)
            assertEquals("presence at ${now - shown} ms", 1f, state.presence.value)
            assertEquals("visible at ${now - shown} ms", SuccessMessage, state.current?.text)
        }
        while (now < shown + 3_000L + 4 * Frame) advance(Frame)
        assertEquals("visible one frame after the timeout", null, state.current)
    }

    /** The tabs' pill in px from the left of the capture of [host], on the row 4.dp into the cells, above their icons. */
    private fun navPill(host: String, nav: TabbedHandles, fill: Color): Float {
        val cells = nav.tabs.map { compose.rectIn(host, compose.tab(it)) }
        val pill = PaltaTokens.carbon.accents.neutral.accentSoft.compositeOver(fill)
        val dp = compose.density.density
        // On this row the floating dock's rim reaches 2.dp into the outer cells, and the pill's corners start 4.dp in.
        val inset = (3 * dp).toInt()
        val span = compose.onNodeWithTag(host).pixels().thumbOnRow(
            cells.first().top + (4 * dp).toInt(), pill, fill,
            from = cells.first().left + inset, until = cells.last().right - inset,
        )
        return checkNotNull(span) { "no pill on the tabs" }.center
    }

    private fun navCenter(host: String, tab: MediaTab): Float = compose.rectIn(host, compose.tab(tab)).let { (it.left + it.right) / 2f }

    @Test
    @Config(qualifiers = Phone)
    fun navTabsPillGlidesAcrossEveryTabWithoutJumpsOrStalls() {
        val nav = TabbedHandles()
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme { Box(Modifier.testTag(TabbedHost).fillMaxWidth().background(SpinnerBackdrop)) { MediaTabs(nav) } }
        }
        compose.writePaused {
            nav.style = NavTabsStyle.Docked
            nav.selected = MediaTab.Tvs
        }
        skipFrames(45)
        val fill = PaltaTokens.carbon.colors.base
        val dp = compose.density.density
        val cell = compose.rectIn(TabbedHost, compose.tab(MediaTab.Tvs)).width / dp
        val pills = mutableListOf(navPill(TabbedHost, nav, fill) / dp)
        assertEquals("pill at rest", navCenter(TabbedHost, MediaTab.Tvs) / dp, pills.first(), 0.5f)

        compose.writePaused { nav.selected = MediaTab.Schedules }
        repeat(40) {
            skipFrames(1)
            pills += navPill(TabbedHost, nav, fill) / dp
        }
        pills.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("pill steps ${b - a} dp on frame ${index + 1}", abs(b - a) <= MaxSlideStep * cell)
        }
        val target = navCenter(TabbedHost, MediaTab.Schedules) / dp
        assertNoStall("first to last", pills, target)
        assertEquals("pill after 640 ms", target, pills.last(), 0.5f)
    }

    /** A settled screen over one tall empty item, so docked tabs sit on their scrolled fill. */
    private fun showNavScreen(nav: TabbedHandles, visible: () -> Boolean = { true }) {
        nav.rows = false
        nav.barContent = 96.dp
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { if (visible()) TabbedScreen(nav) } }
        compose.mainClock.advanceTimeByFrame()
        compose.applyInsets(nav.view, PhoneInsets)
        skipFrames(3)
        assertFalse("tabs at rest wait for frames", compose.framesPending())
    }

    @Test
    @Config(qualifiers = Phone412)
    fun navTabsAndTheirSwapSettleOnTheNextFrameWithAnimationsOff() {
        motion.scaleFactor = 0f
        val nav = TabbedHandles()
        showNavScreen(nav)
        val rest = compose.runOnIdle { nav.clearance }
        compose.writePaused { nav.selected = MediaTab.Schedules }
        skipFrames(SettleFrames)
        assertEquals("pill", navCenter(TabbedHost, MediaTab.Schedules), navPill(TabbedHost, nav, MeterBackdrop), 1.5f)
        assertFalse("frames requested once the pill settled", compose.framesPending())

        compose.writePaused { nav.selecting = true }
        skipFrames(SettleFrames)
        assertEquals("clearance of the bar", 168f * compose.density.density, compose.runOnIdle { nav.clearance }.toFloat(), 1f)
        assertFalse("frames requested once the bar settled", compose.framesPending())
        compose.writePaused { nav.selecting = false }
        skipFrames(SettleFrames)
        assertEquals("clearance of the tabs", rest, compose.runOnIdle { nav.clearance })
        assertEquals("bars left composed", 0, nav.barsComposed)
        assertFalse("frames requested once the tabs settled", compose.framesPending())
    }

    @Test
    @Config(qualifiers = Phone412)
    fun navTabsRemovedMidGlideOrMidSwapRequestNoFrames() {
        val nav = TabbedHandles()
        var visible by mutableStateOf(true)
        showNavScreen(nav) { visible }
        val changes = listOf<Pair<String, () -> Unit>>(
            "mid-glide" to { nav.selected = MediaTab.Schedules },
            "mid-swap" to { nav.selecting = true },
        )
        for ((label, change) in changes) {
            compose.writePaused { visible = true }
            skipFrames(3)
            compose.writePaused(change)
            skipFrames(4)
            assertTrue("nothing runs $label", compose.framesPending())
            compose.writePaused { visible = false }
            compose.mainClock.advanceTimeByFrame()
            assertFalse("frames requested after the screen left $label", compose.framesPending())
        }
    }
}
