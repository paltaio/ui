package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Backdrop = Color(0xFFFF00FF)
private val ColorAppearances = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class BadgeTest {
    @get:Rule val compose = createComposeRule()

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    @Test
    fun fillAndLabelFollowTheTone() {
        compose.setContent {
            Column {
                for (appearance in ColorAppearances) {
                    val group = tokensOf(appearance).colors.group
                    PaltaTheme(appearance) {
                        for (tone in PaltaTone.entries) {
                            Box(Modifier.testTag("$appearance $tone").background(group)) {
                                Badge("$appearance $tone", tone = tone)
                            }
                        }
                    }
                }
            }
        }
        for (appearance in ColorAppearances) {
            val theme = tokensOf(appearance)
            for (tone in PaltaTone.entries) {
                val tag = "$appearance $tone"
                val pixels = compose.onNodeWithTag(tag).pixels()
                val fill = theme.tones.of(tone).tint.compositeOver(theme.colors.group)
                assertPixel("$tag fill", pixels, px(4.5f).toInt(), pixels.height / 2, fill)
                val core = pixels.farthestFrom(fill, compose.textBoundsIn(tag, tag))
                val ink = expectedLabelInk(appearance, tone)
                assertTrue(
                    "$tag label core ${hex(core)} against ${hex(ink.toArgb())}",
                    channelDistance(core, ink) <= 3,
                )
            }
        }
    }

    // Compose scales large text nonlinearly at font scale 2, so the 2x height is the label's line plus
    // the padding rather than a fixed 42.dp.
    @Test
    fun badgeIsAStadiumAroundItsLabel() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("one").background(Backdrop)) { Badge("Signed") }
                    val density = LocalDensity.current
                    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
                        Box(Modifier.testTag("two").background(Backdrop)) { Badge("Update", tone = PaltaTone.Info) }
                    }
                }
            }
        }
        val one = bounds("one")
        val text = compose.onNodeWithText("Signed", useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        assertEquals("height at font scale 1", px(24f), one.height, 1f)
        assertEquals("width around the label", text.width + px(18f), one.width, 1f)

        val twoText = compose.onNodeWithText("Update", useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
        assertEquals("height at font scale 2", twoText.height + px(6f), bounds("two").height, 1f)
        val pixels = compose.onNodeWithTag("two").pixels()
        val fill = PaltaTokens.carbon.tones.info.tint
        assertPixel("start edge 12.dp from the top", pixels, 1, px(12f).toInt(), Backdrop)
        assertPixel("start edge at mid-height", pixels, 1, pixels.height / 2, fill)
    }

    @Test
    fun longLabelEndsInAnEllipsisOnOneLine() {
        val label = "Signed by the release key for this box"
        compose.setContent {
            PaltaTheme {
                Box(Modifier.width(120.dp)) {
                    Box(Modifier.testTag("badge")) { Badge(label) }
                }
            }
        }
        val badge = bounds("badge")
        assertTrue("width ${badge.width} px over 120.dp", badge.width <= px(120f) + 0.5f)
        assertEquals("height", px(24f), badge.height, 1f)
        val layouts = mutableListOf<TextLayoutResult>()
        val node = compose.onNodeWithText(label, useUnmergedTree = true).fetchSemanticsNode()
        checkNotNull(node.config[SemanticsActions.GetTextLayoutResult].action).invoke(layouts)
        assertEquals("lines", 1, layouts.single().lineCount)
        assertTrue("the label overflows into an ellipsis", layouts.single().hasVisualOverflow)
    }
}
