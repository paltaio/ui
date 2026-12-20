package io.palta.ui.foundation

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Plane = "plane"
private const val Host = "plane-host"
private val PlaneShape = SquircleShape(28.dp)

private fun brightness(argb: Int) = ((argb shr 16) and 0xFF) + ((argb shr 8) and 0xFF) + (argb and 0xFF)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = "w392dp-h872dp-440dpi")
class SpecularRimTest {
    @get:Rule val compose = createComposeRule()

    private class Rim(val pixels: Pixels, val top: Int, val left: Int, val width: Int, val height: Int)

    private var rimShown by mutableStateOf(false)

    /** Draws the plane without the rim, then with it; no pixel outside the plane may change. */
    private fun draw(appearance: PaltaAppearance): Rim {
        val base = appearance.tokens.colors.base
        compose.setContent {
            PaltaTheme(appearance) {
                val colors = PaltaTheme.colors
                Box(Modifier.testTag(Host).background(base).padding(16.dp)) {
                    Box(
                        Modifier
                            .testTag(Plane)
                            .size(200.dp, 120.dp)
                            .squircleSurface(PlaneShape, color = { colors.raised })
                            .then(if (rimShown) Modifier.specularRim(PlaneShape) else Modifier),
                    )
                }
            }
        }
        compose.waitForIdle()
        assertEquals("density of the qualifiers", 2.75f, compose.density.density)
        val plain = compose.onNodeWithTag(Host).pixels()
        compose.runOnIdle { rimShown = true }
        compose.waitForIdle()
        val pixels = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, Plane)
        for (y in 0 until pixels.height) {
            for (x in 0 until pixels.width) {
                if (x in box.left until box.right && y in box.top until box.bottom) continue
                // The fill's anti-aliasing can tint a pixel next to the box on some SDKs, so the
                // reference is the plane without the rim rather than base.
                assertTrue(
                    "pixel ($x, $y) outside the plane changed with the rim: ${hex(plain[x, y])} to ${hex(pixels[x, y])}",
                    channelDistance(pixels[x, y], Color(plain[x, y])) <= 2,
                )
            }
        }
        return Rim(pixels, box.top, box.left, box.width, box.height)
    }

    private fun Rim.at(x: Int, y: Int) = pixels[left + x, top + y]

    private fun dp(value: Int) = with(compose.density) { value.dp.toPx() }.roundToInt()

    /** The rim covers exactly the outermost 3px on the top center and on the left edge at `y = 60.dp`. */
    private fun assertWidth(rim: Rim, appearance: PaltaAppearance) {
        val raised = appearance.tokens.colors.raised
        val midX = rim.width / 2
        val y60 = dp(60)
        for (i in 0..2) {
            assertTrue("top rim row $i", channelDistance(rim.at(midX, i), raised) > 2)
            assertTrue("left rim column $i", channelDistance(rim.at(i, y60), raised) > 2)
        }
        assertTrue("row 3 is the fill", channelDistance(rim.at(midX, 3), raised) <= 2)
        assertTrue("column 3 is the fill", channelDistance(rim.at(3, y60), raised) <= 2)
    }

    @Test
    fun carbonRimFadesFromTopToEdge() {
        val rim = draw(PaltaAppearance.Carbon)
        val colors = PaltaAppearance.Carbon.tokens.colors
        val top = colors.rimTop.compositeOver(colors.raised)
        val edge = colors.rimEdge.compositeOver(colors.raised)
        assertPixel("top center", rim.pixels, rim.left + rim.width / 2, rim.top, top)
        assertPixel("left edge at 60.dp", rim.pixels, rim.left, rim.top + dp(60), edge)

        // The fully covered rim pixel in the row is the brightest one on the left side.
        val y12 = dp(12)
        val mid = (0 until rim.width / 4).maxOf { brightness(rim.at(it, y12)) }
        assertTrue(
            "rim at 12.dp ($mid) lies between rimEdge (${brightness(rim.at(0, dp(60)))}) and rimTop (${brightness(rim.at(rim.width / 2, 0))})",
            mid > brightness(rim.at(0, dp(60))) && mid < brightness(rim.at(rim.width / 2, 0)),
        )
        assertWidth(rim, PaltaAppearance.Carbon)
    }

    @Test
    fun graphiteRimStaysInsideThePlane() {
        val rim = draw(PaltaAppearance.Graphite)
        val colors = PaltaAppearance.Graphite.tokens.colors
        assertPixel("top center", rim.pixels, rim.left + rim.width / 2, rim.top, colors.rimTop.compositeOver(colors.raised))
        assertPixel("left edge at 60.dp", rim.pixels, rim.left, rim.top + dp(60), colors.rimEdge.compositeOver(colors.raised))
        assertWidth(rim, PaltaAppearance.Graphite)
    }

    @Test
    fun paperRimIsAFlatHairline() {
        val rim = draw(PaltaAppearance.Paper)
        val colors = PaltaAppearance.Paper.tokens.colors
        val edge = colors.rimEdge.compositeOver(colors.raised)
        assertPixel("top center", rim.pixels, rim.left + rim.width / 2, rim.top, edge)
        assertPixel("left edge at 60.dp", rim.pixels, rim.left, rim.top + dp(60), edge)
        assertWidth(rim, PaltaAppearance.Paper)
    }
}
