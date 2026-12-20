package io.palta.ui

import android.view.ViewConfiguration
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ReusableContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaPressState
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import org.junit.Assert.assertEquals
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

/** A scale the test can set before content starts, so one rule covers normal and reduced motion. */
private class TestMotionScale : MotionDurationScale {
    override var scaleFactor: Float = 1f
}

private class FrameSample(val time: Long, val progress: Float, val scale: Float)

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
}
