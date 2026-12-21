package io.palta.ui.foundation

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Phone
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaColors
import io.palta.ui.theme.PaltaElevation
import io.palta.ui.theme.PaltaShadowLayer
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.roundToInt
import kotlin.math.sqrt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val White = Color(0xFFFFFFFF)
private const val Surface = "surface"
private const val Host = "surface-host"
private const val Sharp = "sharp"

private fun hostOf(tag: String) = "$tag-host"

@Composable
private fun Specimen(
    tag: String,
    width: Dp,
    height: Dp,
    shape: SquircleShape,
    fill: (PaltaColors) -> Color,
    shadow: (PaltaElevation.() -> List<PaltaShadowLayer>)?,
    padding: Dp = 64.dp,
    backdrop: Color = White,
) {
    val colors = PaltaTheme.colors
    Box(Modifier.testTag(hostOf(tag)).background(backdrop).padding(padding)) {
        Box(Modifier.testTag(tag).size(width, height).squircleSurface(shape, color = { fill(colors) }, shadow = shadow))
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SurfaceRenderingTest {
    @get:Rule val compose = createComposeRule()

    private var appearance by mutableStateOf(PaltaAppearance.Carbon)

    private fun px(value: Dp) = with(compose.density) { value.toPx() }

    private fun show(content: @Composable () -> Unit) {
        compose.setContent { PaltaTheme(appearance) { content() } }
        compose.waitForIdle()
        assertEquals("density of the qualifiers", 2.75f, compose.density.density)
    }

    private fun capture(tag: String = Surface) = compose.onNodeWithTag(hostOf(tag)).pixels()

    @Test
    fun insetLayersAreCrispAndDropLayersTranslucent() {
        for (appearance in PaltaAppearance.entries) {
            val elevation = PaltaElevation(appearance)
            val tokens = listOf(
                "controlEdge" to elevation.controlEdge,
                "plateEdge" to elevation.plateEdge,
                "thumbShadow" to elevation.thumbShadow,
                "switchThumbShadow" to elevation.switchThumbShadow,
                "groupShadow" to elevation.groupShadow,
                "floatShadow" to elevation.floatShadow,
            )
            for ((name, layers) in tokens) {
                for (layer in layers) {
                    if (layer.inset) {
                        assertEquals("$appearance $name inset blur", 0.dp, layer.blur)
                    } else {
                        assertTrue("$appearance $name drop color is opaque", layer.color.alpha < 1f)
                    }
                }
            }
        }
    }

    @Test
    fun floatShadowFallsBelowAndFollowsTheCorner() {
        show {
            Column {
                Specimen(Surface, 200.dp, 120.dp, SquircleShape(28.dp), { it.raised }, { floatShadow })
                Specimen(Sharp, 200.dp, 120.dp, SquircleShape(0.dp), { it.raised }, { floatShadow })
            }
        }
        val pixels = capture()
        val box = compose.boundsIn(Host, Surface)
        val centerX = (box.left + box.right) / 2
        val bottom = pixels.darkness(centerX, box.bottom + px(20.dp).roundToInt())
        val side = pixels.darkness(box.left - px(20.dp).roundToInt(), (box.top + box.bottom) / 2)
        assertTrue("20.dp below the bottom center is darker than the backdrop, darkness $bottom", bottom > 6)
        assertTrue("20.dp beside the left edge ($side) is lighter than below the box ($bottom)", side < bottom)

        // The corner arc's midpoint sits r * (1 - 1 / sqrt 2) in from the box corner on each axis.
        val inset = px(28.dp) * (1f - 1f / sqrt(2f))
        val out = px(4.dp) / sqrt(2f)
        val x = (box.right - inset + out).toInt()
        val y = (box.bottom - inset + out).toInt()
        val corner = pixels.darkness(x, y)
        assertTrue("4.dp outside the bottom-right corner diagonal is darker than the backdrop, darkness $corner", corner > 6)

        // Just outside the box corner, the rounded shadow is farther from its edge than a sharp one.
        val sharpBox = compose.boundsIn(hostOf(Sharp), Sharp)
        val past = px(1.dp).roundToInt()
        val rounded = pixels.darkness(box.right + past, box.bottom + past)
        val sharp = capture(Sharp).darkness(sharpBox.right + past, sharpBox.bottom + past)
        assertTrue("past the box corner, rounded ($rounded) is lighter than sharp ($sharp)", rounded < sharp)
    }

    @Test
    fun negativeSpreadShrinksTheShadow() {
        val ambient = PaltaShadowLayer(0.dp, 14.dp, 36.dp, (-8).dp, false, Color(0x8C000000))
        val unspread = PaltaShadowLayer(0.dp, 14.dp, 36.dp, 0.dp, false, Color(0x8C000000))
        val inset = listOf(ambient)
        val flush = listOf(unspread)
        show {
            Column {
                Specimen("inset", 200.dp, 120.dp, SquircleShape(28.dp), { it.raised }, { inset }, padding = 72.dp)
                Specimen("flush", 200.dp, 120.dp, SquircleShape(28.dp), { it.raised }, { flush }, padding = 72.dp)
            }
        }
        fun darkestBelow(tag: String): Int {
            val pixels = capture(tag)
            val box = compose.boundsIn(hostOf(tag), tag)
            val centerX = (box.left + box.right) / 2
            return (box.bottom until pixels.height).maxOf { pixels.darkness(centerX, it) }
        }
        val shrunk = darkestBelow("inset")
        val full = darkestBelow("flush")
        assertTrue("spread -8.dp darkest row ($shrunk) is lighter than spread 0 ($full)", shrunk < full)
    }

    @Test
    fun darkControlEdgeDrawsATopLip() {
        val tokens = PaltaAppearance.Carbon.tokens
        show {
            Specimen(
                Surface, 48.dp, 48.dp, SquircleShape(14.dp), { it.control }, { controlEdge },
                padding = 16.dp, backdrop = tokens.colors.base,
            )
        }
        val pixels = compose.onNodeWithTag(Surface).pixels()
        val control = tokens.colors.control
        val lip = Color(0x0DFFFFFF).compositeOver(control)
        val x = pixels.width / 2
        for (y in 0..2) assertPixel("lip row $y", pixels, x, y, lip)
        assertPixel("row below the lip", pixels, x, 3, control)
    }

    @Test
    fun paperControlEdgeDrawsAnInnerRingAndADropRow() {
        appearance = PaltaAppearance.Paper
        val tokens = PaltaAppearance.Paper.tokens
        show {
            Specimen(Surface, 48.dp, 48.dp, SquircleShape(14.dp), { it.control }, { controlEdge }, padding = 16.dp)
        }
        val surface = compose.onNodeWithTag(Surface).pixels()
        val control = tokens.colors.control
        val ring = tokens.elevation.controlEdge.single { it.inset }.color.compositeOver(control)
        val w = surface.width
        val h = surface.height
        for (i in 0..2) {
            assertPixel("top ring $i", surface, w / 2, i, ring)
            assertPixel("bottom ring $i", surface, w / 2, h - 1 - i, ring)
            assertPixel("left ring $i", surface, i, h / 2, ring)
            assertPixel("right ring $i", surface, w - 1 - i, h / 2, ring)
        }
        assertPixel("inside the top ring", surface, w / 2, 3, control)
        assertPixel("inside the left ring", surface, 3, h / 2, control)

        val host = capture()
        val box = compose.boundsIn(Host, Surface)
        val below = host[(box.left + box.right) / 2, box.bottom]
        assertTrue("the row below the box is darker than the backdrop, got ${hex(below)}", channelDistance(below, White) > 2)
    }

    @Test
    fun blurRadiusConvertsToOneSigma() {
        val layer = listOf(PaltaShadowLayer(0.dp, 0.dp, 16.dp, 0.dp, false, Color(0xF0000000)))
        show {
            Specimen(Surface, 100.dp, 100.dp, SquircleShape(0.dp), { White }, { layer })
        }
        val pixels = capture()
        val box = compose.boundsIn(Host, Surface)
        // CSS blur 16.dp is a Gaussian with sigma 8.dp; one sigma outside a straight edge it covers 0.1587.
        val gray = 1f - (0xF0 / 255f) * 0.1587f
        val expected = Color(gray, gray, gray)
        assertPixel("one sigma below the bottom edge", pixels, (box.left + box.right) / 2, box.bottom + px(8.dp).roundToInt(), expected, 4)
    }

    @Test
    fun crispThumbRingSnapsToOnePixel() {
        appearance = PaltaAppearance.Paper
        val ringLayer = PaltaElevation(PaltaAppearance.Paper).thumbShadow.first()
        check(!ringLayer.inset && ringLayer.blur == 0.dp && ringLayer.spread == 0.5.dp) { "Paper thumbShadow starts with its 0.5.dp ring" }
        val ringOnly = listOf(ringLayer)
        show {
            Specimen(Surface, 96.dp, 34.dp, SquircleShape(10.dp), { it.thumb }, { ringOnly }, padding = 16.dp)
        }
        val pixels = capture()
        val box = compose.boundsIn(Host, Surface)
        val ring = ringLayer.color.compositeOver(White)
        val midY = (box.top + box.bottom) / 2
        val midX = (box.left + box.right) / 2
        assertPixel("left ring", pixels, box.left - 1, midY, ring)
        assertPixel("beyond the left ring", pixels, box.left - 2, midY, White)
        assertPixel("top ring", pixels, midX, box.top - 1, ring)
        assertPixel("beyond the top ring", pixels, midX, box.top - 2, White)
    }

    @Test
    fun layerCountFollowsTheAppearance() {
        show {
            Specimen(Surface, 200.dp, 64.dp, SquircleShape(22.dp), { it.group }, { groupShadow }, padding = 16.dp)
        }
        fun below(): Int {
            val pixels = capture()
            val box = compose.boundsIn(Host, Surface)
            return pixels[(box.left + box.right) / 2, box.bottom]
        }
        assertTrue("Carbon groupShadow has no layers", channelDistance(below(), White) <= 2)
        compose.runOnIdle { appearance = PaltaAppearance.Paper }
        compose.waitForIdle()
        assertTrue("Paper groupShadow draws below the box", channelDistance(below(), White) > 2)
        compose.runOnIdle { appearance = PaltaAppearance.Carbon }
        compose.waitForIdle()
        assertTrue("back on Carbon the layer is gone", channelDistance(below(), White) <= 2)
    }

    @Test
    fun firstLayerPaintsOnTop() {
        val red = Color(0xFFFF0000)
        val blue = Color(0xFF0000FF)
        val layers = listOf(
            PaltaShadowLayer(0.dp, 0.dp, 0.dp, 2.dp, false, red),
            PaltaShadowLayer(0.dp, 0.dp, 0.dp, 6.dp, false, blue),
        )
        show {
            Specimen(Surface, 96.dp, 96.dp, SquircleShape(14.dp), { White }, { layers }, padding = 16.dp)
        }
        val pixels = capture()
        val box = compose.boundsIn(Host, Surface)
        val midY = (box.top + box.bottom) / 2
        assertPixel("where both layers overlap", pixels, box.left - 3, midY, red)
        assertPixel("where only the wider layer reaches", pixels, box.left - 12, midY, blue)
    }
}
