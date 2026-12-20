package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.LayoutDirection
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.cos
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Appearances = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)

private val StateTone = mapOf(
    StatusBadgeState.Online to PaltaTone.Success,
    StatusBadgeState.Starting to PaltaTone.Info,
    StatusBadgeState.Updating to PaltaTone.Warning,
    StatusBadgeState.Degraded to PaltaTone.Warning,
    StatusBadgeState.Failed to PaltaTone.Danger,
    StatusBadgeState.Offline to PaltaTone.Neutral,
)

private val Spinning = setOf(StatusBadgeState.Starting, StatusBadgeState.Updating)

/** Centroid of the pixels in columns [columns] that sit closer to [mark] than to [fill]. */
private fun Pixels.markCenter(mark: Color, fill: Color, columns: IntRange): Pair<Float, Float> {
    var sx = 0.0
    var sy = 0.0
    var n = 0
    for (y in 0 until height) {
        for (x in columns) {
            if (channelDistance(this[x, y], mark) < channelDistance(this[x, y], fill)) {
                sx += x + 0.5
                sy += y + 0.5
                n++
            }
        }
    }
    check(n > 0) { "no mark pixels" }
    return (sx / n).toFloat() to (sy / n).toFloat()
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class StatusBadgeTest {
    @get:Rule val compose = createComposeRule()

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    @Test
    fun eachStateDrawsItsToneAndMark() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            Column {
                for (appearance in Appearances) {
                    val group = tokensOf(appearance).colors.group
                    PaltaTheme(appearance) {
                        for (state in StatusBadgeState.entries) {
                            Box(Modifier.testTag("$appearance $state").background(group)) {
                                StatusBadge("$appearance $state", state)
                            }
                        }
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        for (appearance in Appearances) {
            val theme = tokensOf(appearance)
            for (state in StatusBadgeState.entries) {
                val tag = "$appearance $state"
                val tone = StateTone.getValue(state)
                val pixels = compose.onNodeWithTag(tag).pixels()
                val text = compose.textBoundsIn(tag, tag)
                val cy = (text.top + text.bottom) / 2
                val fill = theme.tones.of(tone).tint.compositeOver(theme.colors.group)
                assertPixel("$tag fill", pixels, px(4f).toInt(), cy, fill)
                when (state) {
                    StatusBadgeState.Offline -> {
                        assertPixel("$tag hollow center", pixels, px(12.5f).toInt(), cy, fill)
                        assertPixel("$tag ring", pixels, px(12.5f + 2.75f).toInt(), cy, theme.colors.inkMuted)
                    }
                    in Spinning -> {
                        val mark = expectedMark(appearance, tone)
                        val cx = px(14f)
                        assertPixel("$tag spinner center", pixels, cx.toInt(), cy, fill)
                        val radius = px(12f) * 6f / 16f
                        val onRing = (0 until 360).map { degrees ->
                            val theta = Math.toRadians(degrees.toDouble())
                            pixels[(cx + radius * sin(theta)).toInt(), (cy + 0.5f - radius * cos(theta)).toInt()]
                        }
                        assertTrue(
                            "$tag spinner head in ${hex(mark.toArgb())}",
                            onRing.any { channelDistance(it, mark) <= 3 },
                        )
                    }
                    else -> assertPixel("$tag dot", pixels, px(12.5f).toInt(), cy, expectedMark(appearance, tone))
                }
            }
        }
    }

    @Test
    fun dotSitsAtTheStartOnTheLabelLine() {
        val carbon = tokensOf(PaltaAppearance.Carbon)
        val group = carbon.colors.group
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("online").background(group)) { StatusBadge("Online", StatusBadgeState.Online) }
                    Box(Modifier.testTag("dot")) { StatusBadge("Restarting", StatusBadgeState.Online) }
                    Box(Modifier.testTag("spinner")) { StatusBadge("Restarting", StatusBadgeState.Starting) }
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        Box(Modifier.testTag("rtl").background(group)) { StatusBadge("Running", StatusBadgeState.Online) }
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        val mark = carbon.tones.success.solid
        val fill = carbon.tones.success.tint

        val online = bounds("online")
        assertEquals("height", px(26f), online.height, 1f)
        val text = compose.textBoundsIn("online", "Online")
        assertEquals("label start", px(9f + 7f + 6f), text.left.toFloat(), 1f)
        val (x, y) = compose.onNodeWithTag("online").pixels().markCenter(mark, fill, 0 until text.left)
        assertEquals("dot center from the start", px(12.5f), x, 1f)
        assertEquals("dot center against the label line", (text.top + text.bottom) / 2f, y, 1f)

        assertEquals("spinner badge against dot badge", px(3f), bounds("spinner").width - bounds("dot").width, 1f)

        val rtl = compose.onNodeWithTag("rtl").pixels()
        val rtlText = compose.textBoundsIn("rtl", "Running")
        val (rx, _) = rtl.markCenter(mark, fill, rtlText.right until rtl.width)
        assertEquals("RTL dot center from the right edge", px(12.5f), rtl.width - rx, 1f)
    }

    @Test
    fun labelTakesTheStateInk() {
        val paper = tokensOf(PaltaAppearance.Paper)
        compose.setContent {
            PaltaTheme(PaltaAppearance.Paper) {
                Column {
                    Box(Modifier.testTag("offline").background(paper.colors.group)) {
                        StatusBadge("Offline", StatusBadgeState.Offline)
                    }
                    Box(Modifier.testTag("online").background(paper.colors.group)) {
                        StatusBadge("Online", StatusBadgeState.Online)
                    }
                }
            }
        }
        val cases = listOf(
            Triple("offline", "Offline", paper.colors.inkMuted to paper.tones.neutral.tint),
            Triple("online", "Online", paper.tones.success.ink to paper.tones.success.tint),
        )
        for ((tag, label, colors) in cases) {
            val (ink, tint) = colors
            val core = compose.onNodeWithTag(tag).pixels()
                .farthestFrom(tint.compositeOver(paper.colors.group), compose.textBoundsIn(tag, label))
            assertTrue("$label label core ${hex(core)} against ${hex(ink.toArgb())}", channelDistance(core, ink) <= 3)
        }
    }
}
