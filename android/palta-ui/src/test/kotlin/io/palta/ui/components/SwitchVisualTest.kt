package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.abs
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private class SwitchState(val key: String, val checked: Boolean, val enabled: Boolean, val loading: Boolean)

private val States = listOf(
    SwitchState("off", checked = false, enabled = true, loading = false),
    SwitchState("on", checked = true, enabled = true, loading = false),
    SwitchState("loading", checked = false, enabled = true, loading = true),
    SwitchState("disabled off", checked = false, enabled = false, loading = false),
    SwitchState("disabled on", checked = true, enabled = false, loading = false),
)

private val Looks = listOf(
    PaltaAppearance.Carbon to PaltaAccent.Neutral,
    PaltaAppearance.Carbon to PaltaAccent.Blue,
    PaltaAppearance.Paper to PaltaAccent.Neutral,
)

private fun PaltaTokens.Accents.of(accent: PaltaAccent): PaltaTokens.Accent = when (accent) {
    PaltaAccent.Neutral -> neutral
    PaltaAccent.Indigo -> indigo
    PaltaAccent.Blue -> blue
    PaltaAccent.Violet -> violet
    PaltaAccent.Amber -> amber
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SwitchVisualTest {
    @get:Rule val compose = createComposeRule()

    private fun px(dp: Float) = (dp * compose.density.density).toInt()

    @Test
    fun eachStateDrawsItsTrackRingAndThumb() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            Column {
                for ((look, accent) in Looks) {
                    PaltaTheme(look, accent) {
                        val group = PaltaTheme.colors.group
                        for (state in States) {
                            Box(Modifier.background(group).padding(8.dp)) {
                                SwitchVisual(
                                    state.checked, state.enabled, state.loading,
                                    Modifier.testTag("$look $accent ${state.key}"),
                                )
                            }
                        }
                    }
                }
            }
        }
        compose.mainClock.advanceTimeBy(600)

        for ((look, accent) in Looks) {
            val theme = tokensOf(look)
            val colors = theme.colors
            val trackOn = theme.accents.of(accent).switchTrackOn
            val disabledThumb = lerp(colors.switchThumb, colors.group, 0.45f)
            for (state in States) {
                val label = "$look $accent ${state.key}"
                val pixels = compose.onNodeWithTag(label).pixels()
                assertEquals("$label width", (46 * compose.density.density).roundToInt().toFloat(), pixels.width.toFloat(), 1f)
                assertEquals("$label height", (26 * compose.density.density).roundToInt().toFloat(), pixels.height.toFloat(), 1f)
                val mid = pixels.height / 2
                // The free end of the track, 5.dp in from the end the thumb is away from.
                val freeX = if (state.checked) px(5f) else px(41f)
                val thumbX = if (state.checked) px(33f) else px(13f)
                val track = when {
                    !state.enabled && state.checked -> lerp(trackOn, colors.group, 0.6f)
                    !state.enabled -> lerp(colors.switchOff, colors.group, 0.5f)
                    state.loading -> lerp(colors.switchOff, trackOn, 0.55f)
                    state.checked -> trackOn
                    else -> colors.switchOff
                }
                assertPixel("$label track", pixels, freeX, mid, track, tolerance = 3)
                val ringRow = if (state.key == "off") colors.switchOffEdge.compositeOver(track) else track
                for (y in 0 until 3) assertPixel("$label top center ${y}px down", pixels, px(23f), y, ringRow, tolerance = 3)
                assertPixel("$label top center 3px down", pixels, px(23f), 3, track, tolerance = 3)
                if (!state.loading) {
                    val thumb = if (state.enabled) colors.switchThumb else disabledThumb
                    assertPixel("$label thumb center", pixels, thumbX, mid, thumb, tolerance = 3)
                }
                if (!state.enabled) {
                    assertPixel("$label no thumb shadow below the thumb", pixels, thumbX, px(24.5f), track, tolerance = 3)
                }
            }
        }
    }

    @Test
    fun thumbSpansMirrorInRtl() {
        compose.setContent {
            PaltaTheme {
                val group = PaltaTheme.colors.group
                Column {
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            for (checked in listOf(false, true)) {
                                Box(Modifier.background(group).padding(8.dp)) {
                                    SwitchVisual(checked, enabled = true, loading = false, modifier = Modifier.testTag("$direction $checked"))
                                }
                            }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        val colors = tokensOf(PaltaAppearance.Carbon).colors
        val trackOn = tokensOf(PaltaAppearance.Carbon).accents.neutral.switchTrackOn
        val density = compose.density.density
        for (direction in LayoutDirection.entries) {
            for (checked in listOf(false, true)) {
                val pixels = compose.onNodeWithTag("$direction $checked").pixels()
                val track = if (checked) trackOn else colors.switchOff
                val center = pixels.thumbCenter(pixels.height / 2, px(2f), pixels.width - px(2f), colors.switchThumb, track) / density
                val atStart = checked == (direction == LayoutDirection.Rtl)
                val expected = if (atStart) 13f else 33f
                assertEquals("$direction ${if (checked) "on" else "off"} thumb center in dp", expected, center, 0.4f)
            }
        }
    }

    @Test
    fun edgeRingFadesWithTheLoadingMix() {
        var loading by mutableStateOf(false)
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.background(PaltaTheme.colors.group).padding(8.dp)) {
                    SwitchVisual(checked = false, enabled = true, loading = loading, modifier = Modifier.testTag("switch"))
                }
            }
        }
        compose.mainClock.advanceTimeBy(100)
        val colors = tokensOf(PaltaAppearance.Carbon).colors
        val mix = lerp(colors.switchOff, tokensOf(PaltaAppearance.Carbon).accents.neutral.switchTrackOn, 0.55f)
        val shift = intArrayOf(0, 8, 16).maxBy {
            abs(((mix.toArgb() shr it) and 0xFF) - ((colors.switchOff.toArgb() shr it) and 0xFF))
        }
        fun channel(argb: Int) = (argb shr shift) and 0xFF

        /** Share of the way from the plain track to the loading mix, and the ring's lift over the track. */
        fun sample(): Pair<Float, Int> {
            val pixels = compose.onNodeWithTag("switch").pixels()
            val track = pixels[px(41f), pixels.height / 2]
            val busy = (channel(track) - channel(colors.switchOff.toArgb())).toFloat() /
                (channel(mix.toArgb()) - channel(colors.switchOff.toArgb()))
            return busy to ring(pixels)
        }

        val rest = ring(compose.onNodeWithTag("switch").pixels())
        assertTrue("the off track shows its ring, lift $rest", rest >= 6)

        for (next in listOf(true, false)) {
            compose.runOnIdle { loading = next }
            repeat(20) {
                compose.mainClock.advanceTimeBy(16)
                val (busy, lift) = sample()
                val expected = rest * (1f - busy.coerceIn(0f, 1f))
                assertTrue(
                    "loading $next: ring lift $lift with the track ${"%.2f".format(busy)} of the way to the mix, expected about $expected",
                    abs(lift - expected) <= 3f,
                )
            }
        }
    }

    /** Channel distance between the ring row and the plain track row at the top center. */
    private fun ring(pixels: Pixels): Int = channelDistance(pixels[px(23f), 1], Color(pixels[px(23f), 4]))
}
