package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Density to the expected line thickness in px. */
private val Thickness = listOf(2.75f to 3, 2f to 2, 1.5f to 2, 1f to 1)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SeparatorTest {
    @get:Rule val compose = createComposeRule()

    private fun size(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().size

    @Test
    fun thicknessIsWholeDevicePixelsAtEveryDensity() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for ((density, _) in Thickness) {
                        CompositionLocalProvider(LocalDensity provides Density(density)) {
                            Box(Modifier.width(200.dp)) { Separator(Modifier.testTag("horizontal $density")) }
                            Row(Modifier.height(48.dp)) {
                                Separator(Modifier.testTag("vertical $density"), orientation = Orientation.Vertical)
                            }
                        }
                    }
                }
            }
        }
        for ((density, thickness) in Thickness) {
            val horizontal = size("horizontal $density")
            val vertical = size("vertical $density")
            assertEquals("horizontal thickness at $density", thickness, horizontal.height)
            assertEquals("horizontal length at $density", (200 * density).roundToInt(), horizontal.width)
            assertEquals("vertical thickness at $density", thickness, vertical.width)
            assertEquals("vertical length at $density", (48 * density).roundToInt(), vertical.height)
        }
    }

    @Test
    fun lineFillsItsPixelRowsWithHairlineAndLeavesNeighborsUntouched() {
        val looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)
        compose.setContent {
            Column {
                for (look in looks) {
                    PaltaTheme(look) {
                        Box(
                            Modifier
                                .testTag("$look")
                                .background(tokensOf(look).colors.base)
                                .padding(vertical = 8.dp)
                                .width(200.dp),
                        ) {
                            Separator(Modifier.testTag("$look line"))
                        }
                    }
                }
            }
        }
        for (look in looks) {
            val colors = tokensOf(look).colors
            val pixels = compose.onNodeWithTag("$look").pixels()
            val line = compose.boundsIn("$look", "$look line")
            val hairline = colors.hairline.compositeOver(colors.base)
            for (x in line.left until line.right) {
                for (y in line.top until line.bottom) assertPixel("$look line", pixels, x, y, hairline)
                assertPixel("$look row above", pixels, x, line.top - 1, colors.base, tolerance = 0)
                assertPixel("$look row below", pixels, x, line.bottom, colors.base, tolerance = 0)
            }
        }
    }

    @Test
    fun unboundedInsetAndIntrinsicRowEdges() {
        val colors = tokensOf(PaltaAppearance.Carbon).colors
        compose.setContent {
            PaltaTheme {
                Column(Modifier.background(colors.base)) {
                    Row(Modifier.horizontalScroll(rememberScrollState())) { Separator(Modifier.testTag("scrolling")) }
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            Box(Modifier.testTag("inset $direction").width(200.dp).padding(vertical = 4.dp)) {
                                Separator(Modifier.padding(start = 54.dp))
                            }
                        }
                    }
                    Row(Modifier.testTag("stats").height(IntrinsicSize.Min)) {
                        Box(Modifier.size(48.dp))
                        Separator(Modifier.padding(vertical = 16.dp).testTag("rule"), orientation = Orientation.Vertical)
                        Box(Modifier.size(48.dp))
                    }
                }
            }
        }
        assertEquals("width in a horizontally scrolling row", 0, size("scrolling").width)

        val inset = with(compose.density) { 54.dp.roundToPx() }
        val y = with(compose.density) { 4.dp.roundToPx() } + 1
        val hairline = colors.hairline.compositeOver(colors.base)
        val ltr = compose.onNodeWithTag("inset ${LayoutDirection.Ltr}").pixels()
        assertPixel("LTR before the inset", ltr, inset - 1, y, colors.base)
        assertPixel("LTR at the inset", ltr, inset, y, hairline)
        assertPixel("LTR at the end", ltr, ltr.width - 1, y, hairline)
        val rtl = compose.onNodeWithTag("inset ${LayoutDirection.Rtl}").pixels()
        assertPixel("RTL at the start", rtl, 0, y, hairline)
        assertPixel("RTL at the inset", rtl, rtl.width - inset - 1, y, hairline)
        assertPixel("RTL past the inset", rtl, rtl.width - inset, y, colors.base)

        val rule = compose.boundsIn("stats", "rule")
        assertEquals("line top in an IntrinsicSize.Min row", with(compose.density) { 16.dp.toPx() }, rule.top.toFloat(), 1f)
        assertEquals("line bottom in an IntrinsicSize.Min row", with(compose.density) { 32.dp.toPx() }, rule.bottom.toFloat(), 1f)
    }
}
