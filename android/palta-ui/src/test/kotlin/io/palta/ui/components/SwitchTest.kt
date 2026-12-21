package io.palta.ui.components

import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewConfiguration
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"

private val Carbon = tokensOf(PaltaAppearance.Carbon)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SwitchTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()
    private lateinit var view: View

    private fun px(dp: Float) = dp * compose.density.density

    @Test
    fun drawsExactlyWhatTheRowSwitchDraws() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            Column {
                for (look in listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)) {
                    PaltaTheme(look) {
                        val group = PaltaTheme.colors.group
                        for (case in SwitchStates) {
                            Row(Modifier.background(group).padding(8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Switch(
                                    case.checked, {}, "Run pihole", Modifier.testTag("$look ${case.key} public"),
                                    enabled = case.enabled, loading = case.loading,
                                )
                                SwitchVisual(
                                    checked = case.checked, enabled = case.enabled, loading = case.loading,
                                    modifier = Modifier.testTag("$look ${case.key} row"),
                                )
                            }
                        }
                    }
                }
            }
        }
        compose.mainClock.advanceTimeBy(600)
        for (look in listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)) {
            for (case in SwitchStates) {
                val label = "$look ${case.key}"
                assertSamePixels(label, compose.onNodeWithTag("$label public").pixels(), compose.onNodeWithTag("$label row").pixels())
            }
        }
    }

    @Test
    fun pressStretchesTheThumbTowardItsTravelAndMirrorsInRtl() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Column(
                    Modifier.background(PaltaTheme.colors.group).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(24.dp),
                ) {
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            for (checked in listOf(false, true)) {
                                Switch(checked, {}, "Run pihole", Modifier.testTag("$direction $checked"))
                            }
                        }
                    }
                    Switch(false, {}, "Run nginx", Modifier.testTag("loading"), loading = true)
                    Switch(false, {}, "Run unbound", Modifier.testTag("disabled"), enabled = false)
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        val density = compose.density.density
        val colors = Carbon.colors
        val trackOn = Carbon.accents.neutral.switchTrackOn

        /** The thumb on the row [y] picks, on the switch tagged [tag] held `232 ms` past the tap timeout or at rest. */
        fun thumb(tag: String, y: (Pixels) -> Int, thumb: Color, track: Color, held: Boolean): ThumbSpan {
            val node = compose.onNodeWithTag(tag)
            if (held) {
                node.performTouchInput { down(center) }
                compose.mainClock.advanceTimeBy(ViewConfiguration.getTapTimeout() + 232L)
            }
            val pixels = node.pixels()
            // 2.dp in from each end, past the off track's edge ring.
            val span = pixels.thumbOnRow(y(pixels), thumb, track, from = px(2f).toInt(), until = pixels.width - px(2f).toInt())
            if (held) {
                node.performTouchInput { up() }
                compose.mainClock.advanceTimeBy(1_000)
            }
            return checkNotNull(span) { "no thumb on $tag" }
        }

        for (direction in LayoutDirection.entries) {
            for (checked in listOf(false, true)) {
                val tag = "$direction $checked"
                val track = if (checked) trackOn else colors.switchOff
                val span = thumb(tag, { it.height / 2 }, colors.switchThumb, track, held = true)
                val atStart = checked == (direction == LayoutDirection.Rtl)
                val (start, end) = if (atStart) 3f to 27f else 19f to 43f
                assertEquals("$tag held: thumb start in dp", start, span.start / density, 0.4f)
                assertEquals("$tag held: thumb end in dp", end, span.end / density, 0.4f)
            }
        }

        // 2.dp into the thumb from its top: above the spinner, where a 20.dp circle is 12.dp wide.
        val upper = { _: Pixels -> px(5f).toInt() }
        val busyTrack = lerp(colors.switchOff, trackOn, 0.55f)
        val disabledThumb = lerp(colors.switchThumb, colors.group, 0.45f)
        val disabledTrack = lerp(colors.switchOff, colors.group, 0.5f)
        for ((tag, thumbColor, track) in listOf(
            Triple("loading", colors.switchThumb, busyTrack),
            Triple("disabled", disabledThumb, disabledTrack),
        )) {
            val rest = thumb(tag, upper, thumbColor, track, held = false)
            val held = thumb(tag, upper, thumbColor, track, held = true)
            assertEquals("$tag thumb width held, in px", rest.width, held.width, 1f)
            assertEquals("$tag thumb middle held, in px", rest.center, held.center, 1f)
        }
    }

    @Test
    fun touchTargetReachesElevenDpAboveTheTrackWithoutGrowingIt() {
        val calls = mutableListOf<Boolean>()
        compose.setContent {
            PaltaTheme {
                Box(Modifier.padding(24.dp)) {
                    Switch(false, { calls += it }, "Run pihole", Modifier.testTag("switch"))
                }
            }
        }
        compose.waitForIdle()
        val bounds = compose.onNodeWithTag("switch").fetchSemanticsNode().boundsInRoot
        assertEquals("layout width", px(46f), bounds.width, 1f)
        assertEquals("layout height", px(26f), bounds.height, 1f)

        val node = compose.onNodeWithTag("switch")
        node.performTouchInput { click(Offset(centerX, -px(12f))) }
        compose.letPressFade()
        assertEquals("calls from a tap 12.dp above the track", emptyList<Boolean>(), calls)
        node.performTouchInput { click(Offset(centerX, -px(10f))) }
        compose.letPressFade()
        assertEquals("calls from a tap 10.dp above the track", listOf(true), calls)
    }

    @Test
    fun aWiderSlotLeavesTheDrawnSwitchAt46By26() {
        compose.setContent {
            PaltaTheme {
                val group = PaltaTheme.colors.group
                Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Box(Modifier.testTag("min width").width(100.dp).background(group), propagateMinConstraints = true) {
                        Switch(false, {}, "Run pihole")
                    }
                    Box(Modifier.testTag("fill width").width(100.dp).background(group)) {
                        Switch(false, {}, "Run unbound", Modifier.fillMaxWidth())
                    }
                }
            }
        }
        compose.waitForIdle()
        for ((tag, name) in listOf("min width" to "Run pihole", "fill width" to "Run unbound")) {
            val node = compose.onNode(hasContentDescription(name)).fetchSemanticsNode().boundsInRoot
            assertEquals("$tag: switch node width", px(46f), node.width, 1f)
            val pixels = compose.onNodeWithTag(tag).pixels()
            val drawn = (0 until pixels.height).flatMap { y ->
                (0 until pixels.width).filter { x -> channelDistance(pixels[x, y], Carbon.colors.group) > 3 }.map { x -> x to y }
            }
            check(drawn.isNotEmpty()) { "$tag: no switch drawn" }
            val width = drawn.maxOf { it.first } - drawn.minOf { it.first } + 1
            val height = drawn.maxOf { it.second } - drawn.minOf { it.second } + 1
            assertEquals("$tag: drawn width", px(46f), width.toFloat(), 2f)
            assertEquals("$tag: drawn height", px(26f), height.toFloat(), 2f)
        }
    }

    @Test
    fun userTogglesCallOnceWithATickAndDrawNothingUntilChecked() {
        var checked by mutableStateOf(false)
        val calls = mutableListOf<Boolean>()
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).background(PaltaTheme.colors.group).padding(24.dp)) {
                    Switch(checked, { calls += it }, "Run pihole", Modifier.testTag("switch"))
                }
            }
        }
        compose.waitForIdle()
        val node = compose.onNodeWithTag("switch")
        val before = compose.onNodeWithTag(Host).pixels()

        compose.markHaptics(view)
        node.performTouchInput { click() }
        compose.letPressFade()
        assertEquals("a tap", listOf(true), calls)
        assertEquals("tap haptic", HapticFeedbackConstants.CLOCK_TICK, compose.lastHaptic(view))
        assertSamePixels("unchanged before checked", compose.onNodeWithTag(Host).pixels(), before)

        compose.enterKeyboardMode(modes)
        node.requestFocus()
        compose.markHaptics(view)
        node.performKeyInput { pressKey(Key.Enter) }
        compose.waitForIdle()
        assertEquals("Enter", listOf(true, true), calls)
        assertEquals("Enter haptic", HapticFeedbackConstants.CLOCK_TICK, compose.lastHaptic(view))

        compose.markHaptics(view)
        node.performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
        assertEquals("semantics toggle", listOf(true, true, true), calls)
        assertEquals("semantics toggle haptic", HapticFeedbackConstants.CLOCK_TICK, compose.lastHaptic(view))

        compose.markHaptics(view)
        compose.runOnIdle { checked = true }
        compose.waitForIdle()
        assertEquals("no haptic on a programmatic change", NoHaptic, compose.lastHaptic(view))
        val on = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, "switch")
        assertPixel(
            "thumb at the on end once checked", on, box.left + px(33f).toInt(), box.center.y,
            Carbon.colors.switchThumb, tolerance = 3,
        )
    }

    @Test
    fun loadingSwitchIgnoresEveryInputAndADisabledOneIgnoresTaps() {
        var calls = 0
        compose.mainClock.autoAdvance = false
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            PaltaTheme {
                Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Switch(false, { calls++ }, "Run nginx", Modifier.testTag("loading"), loading = true)
                    Switch(false, { calls++ }, "Run unbound", Modifier.testTag("disabled"), enabled = false)
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        compose.markHaptics(view)
        for (tag in listOf("loading", "disabled")) {
            compose.onNodeWithTag(tag).performTouchInput { click() }
            compose.mainClock.advanceTimeBy(500)
        }
        val loading = compose.onNodeWithTag("loading")
        loading.performSemanticsAction(SemanticsActions.OnClick)
        compose.mainClock.advanceTimeBy(500)
        compose.enterKeyboardMode(modes)
        loading.requestFocus()
        compose.mainClock.advanceTimeByFrame()
        loading.performKeyInput { pressKey(Key.Enter) }
        compose.mainClock.advanceTimeBy(500)
        assertEquals("calls while loading or disabled", 0, calls)
        assertEquals("haptics while loading or disabled", NoHaptic, compose.lastHaptic(view))
    }
}
