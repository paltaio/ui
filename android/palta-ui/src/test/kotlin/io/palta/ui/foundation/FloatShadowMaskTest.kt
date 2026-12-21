package io.palta.ui.foundation

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import androidx.compose.ui.graphics.asAndroidPath
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaElevation
import io.palta.ui.theme.PaltaShadowLayer
import java.nio.ByteBuffer
import java.util.Collections
import java.util.IdentityHashMap
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val PhoneDensity = Density(2.75f)

/** Room around the surface on every side of the comparison canvas, past the widest blur. */
private const val Margin = 200

/** A bottom-docked plane's shape: top corners `28.dp`, bottom `37.8.dp`. */
private val DockedShape = SquircleShape(28.dp, 28.dp, 37.8.dp, 37.8.dp)
private val PlaneShape = SquircleShape(28.dp)
private val PillShape = SquircleShape(24.dp)

private fun sizeOf(width: Dp, height: Dp) = with(PhoneDensity) { IntSize(width.roundToPx(), height.roundToPx()) }

// CSS blur B is a Gaussian with sigma B / 2; HWUI's radius gives sigma 0.57735 * radius + 0.5.
private fun shadowRadius(blurPx: Float) = ((blurPx / 2f - 0.5f) / 0.57735f).coerceAtLeast(0.001f)

/** One surface and one of its blurred layers, as the surface node would hand them to its mask. */
private class Case(val size: IntSize, val shape: SquircleShape, val layer: PaltaShadowLayer) {
    val radii = shape.resolveRadii(LayoutDirection.Ltr, PhoneDensity)

    /** A fresh mask built for this case. */
    fun mask(): FloatShadowMask = FloatShadowMask().also {
        assertTrue("a fresh mask builds on its first update", it.update(size, radii, shape.smoothing, layer, PhoneDensity))
    }
}

private val floatShadow = PaltaElevation(PaltaAppearance.Carbon).floatShadow
private val Key = floatShadow.single { it.blur < 24.dp }
private val Ambient = floatShadow.single { it.blur >= 24.dp }

/** Alpha of every pixel of an `ARGB_8888` bitmap, row by row. */
private fun Bitmap.alphas(): IntArray {
    val argb = IntArray(width * height)
    getPixels(argb, 0, width, 0, 0, width, height)
    return IntArray(argb.size) { (argb[it] ushr 24) and 0xFF }
}

private class MaskError(val max: Int, val mean: Double)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class FloatShadowMaskTest {
    private val tint = Paint(Paint.FILTER_BITMAP_FLAG).apply { color = Color.BLACK }

    private fun canvasFor(case: Case): Bitmap = Bitmap.createBitmap(
        case.size.width + 2 * Margin,
        case.size.height + 2 * Margin + with(PhoneDensity) { case.layer.y.roundToPx() },
        Bitmap.Config.ARGB_8888,
    )

    /** The mask drawn with an opaque black tint, surface origin at ([Margin], [Margin]). */
    private fun drawMask(case: Case, mask: FloatShadowMask): Bitmap {
        val target = canvasFor(case)
        val canvas = Canvas(target)
        canvas.translate(Margin.toFloat(), Margin.toFloat())
        mask.draw(canvas, tint)
        return target
    }

    /**
     * The full-size mask of the same layer: the whole contour blurred at `1x` into an `ALPHA_8`
     * bitmap padded by `3 sigma`, drawn with the same tint at the same origin.
     */
    private fun drawReference(case: Case): Bitmap {
        val layer = case.layer
        val (blur, spread, x, y) = with(PhoneDensity) {
            listOf(layer.blur.toPx(), layer.spread.toPx(), layer.x.toPx(), layer.y.toPx())
        }
        val r = case.radii
        fun grow(radius: Float) = if (radius > 0f) max(0f, radius + spread) else 0f
        val left = -spread + x
        val top = -spread + y
        val right = case.size.width + spread + x
        val bottom = case.size.height + spread + y
        val contour = newPath()
        contour.addSquircle(left, top, right, bottom, grow(r.tl), grow(r.tr), grow(r.br), grow(r.bl), case.shape.smoothing)
        val pad = ceil(3f * blur / 2f).toInt()
        val destination = Rect(
            floor(left).toInt() - pad, floor(top).toInt() - pad,
            ceil(right).toInt() + pad, ceil(bottom).toInt() + pad,
        )
        val alpha = Bitmap.createBitmap(destination.width(), destination.height(), Bitmap.Config.ALPHA_8)
        Canvas(alpha).apply {
            translate(-destination.left.toFloat(), -destination.top.toFloat())
            drawPath(
                contour.asAndroidPath(),
                Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    color = Color.BLACK
                    maskFilter = BlurMaskFilter(shadowRadius(blur), BlurMaskFilter.Blur.NORMAL)
                },
            )
        }
        val target = canvasFor(case)
        Canvas(target).apply {
            translate(Margin.toFloat(), Margin.toFloat())
            drawBitmap(alpha, null, destination, tint)
        }
        return target
    }

    /** Alpha error of the mask against the full-size reference, over every pixel either one covers. */
    private fun error(case: Case): MaskError {
        val actual = drawMask(case, case.mask()).alphas()
        val expected = drawReference(case).alphas()
        var worst = 0
        var sum = 0L
        var covered = 0
        for (i in actual.indices) {
            if (actual[i] == 0 && expected[i] == 0) continue
            val d = abs(actual[i] - expected[i])
            worst = max(worst, d)
            sum += d
            covered++
        }
        assertTrue("the shadow covered no pixel", covered > 0)
        return MaskError(worst, sum.toDouble() / covered)
    }

    private fun assertMaskSize(label: String, mask: FloatShadowMask, width: Int, height: Int) {
        assertEquals("$label width", width, mask.bitmap.width)
        assertEquals("$label height", height, mask.bitmap.height)
        assertEquals("$label bytes", width * height, mask.bitmap.allocationByteCount)
    }

    @Test
    fun masksHoldOnlyTheCornerCaps() {
        val docked = sizeOf(376.7.dp, 600.dp)
        val key = Case(docked, DockedShape, Key).mask()
        val ambient = Case(docked, DockedShape, Ambient).mask()
        assertMaskSize("docked plane key mask", key, 388, 345)
        assertMaskSize("docked plane ambient mask", ambient, 434, 413)
        assertMaskSize("all-28.dp key mask", Case(docked, PlaneShape, Key).mask(), 302, 302)
        assertMaskSize("all-28.dp ambient mask", Case(docked, PlaneShape, Ambient).mask(), 390, 392)
    }

    @Test
    fun capsMatchTheFullSizeMask() {
        val docked = sizeOf(376.7.dp, 600.dp)
        val key = error(Case(docked, DockedShape, Key))
        assertTrue("key layer at 1x: max error ${key.max}/255", key.max <= 1)
        val ambient = error(Case(docked, DockedShape, Ambient))
        assertTrue("ambient layer at 0.5x: max error ${ambient.max}/255", ambient.max <= 5)
        assertTrue("ambient layer at 0.5x: mean error ${ambient.mean}/255", ambient.mean <= 1.0)
    }

    @Test
    fun shortAxisKeepsTheWholeBlurAndMatchesTheFullSizeMask() {
        // A 48.dp plane is too short for caps on y: that axis keeps the whole blurred extent.
        val short = sizeOf(356.dp, 48.dp)
        assertMaskSize("48.dp plane key mask", Case(short, PillShape, Key).mask(), 186, 159)
        assertMaskSize("48.dp plane ambient mask", Case(short, PillShape, Ambient).mask(), 346, 195)
        val key = error(Case(short, PillShape, Key))
        assertTrue("48.dp plane key layer: max error ${key.max}/255", key.max <= 1)
        val ambient = error(Case(short, PillShape, Ambient))
        assertTrue("48.dp plane ambient layer: max error ${ambient.max}/255", ambient.max <= 5)
    }

    private fun Bitmap.bytes() = ByteBuffer.allocate(allocationByteCount).also { copyPixelsToBuffer(it) }.array()

    @Test
    fun capsDoNotDependOnTheSurfaceHeight() {
        // 825 and 826 px: one px apart, so the ambient mask's end edge lands on both parities.
        val width = sizeOf(376.7.dp, 300.dp).width
        val tall = with(PhoneDensity) { 300.dp.roundToPx() }
        for (layer in listOf(Key, Ambient)) {
            val first = Case(IntSize(width, tall), DockedShape, layer).mask().bitmap
            val second = Case(IntSize(width, tall + 1), DockedShape, layer).mask().bitmap
            assertEquals("mask width at both heights", first.width, second.width)
            assertEquals("mask height at both heights", first.height, second.height)
            assertArrayEquals("mask bytes at $tall and ${tall + 1} px, blur ${layer.blur}", first.bytes(), second.bytes())
        }
    }

    /** Updates [mask] for [case] and checks its pixels against a fresh mask of the same case. */
    private fun updateTo(label: String, mask: FloatShadowMask, case: Case, built: Boolean) {
        val rebuilt = mask.update(case.size, case.radii, case.shape.smoothing, case.layer, PhoneDensity)
        if (built) assertTrue("$label builds", rebuilt) else assertFalse("$label is served from the cache", rebuilt)
        assertArrayEquals("$label pixels", drawMask(case, case.mask()).alphas(), drawMask(case, mask).alphas())
    }

    @Test
    fun twoSlotsSwapOnAReturnToThePreviousKeyAndEvictTheOlderOne() {
        val size = sizeOf(376.7.dp, 600.dp)
        // Mask sizes run docked > plane > floating-bottom, so each slot's first bitmap fits what lands in it later.
        val plane = Case(size, PlaneShape, Key)
        val docked = Case(size, DockedShape, Key)
        val lower = Case(size, SquircleShape(28.dp, 28.dp, 20.dp, 20.dp), Key)
        val mask = FloatShadowMask()
        val bitmaps = Collections.newSetFromMap(IdentityHashMap<Bitmap, Boolean>())
        for ((label, case, built) in listOf(
            Triple("first plane key", plane, true),
            Triple("docked key", docked, true),
            Triple("plane key again", plane, false),
            Triple("docked key again", docked, false),
            Triple("third key", lower, true),
            Triple("plane key after the third", plane, true),
        )) {
            updateTo(label, mask, case, built)
            bitmaps += mask.bitmap
        }
        assertEquals("distinct mask bitmaps across the sequence", 2, bitmaps.size)
    }

    @Test
    fun shadowShapeOverrideMirrorsUnequalBottomCornersInRightToLeft() {
        val size = sizeOf(376.7.dp, 600.dp)
        // Bottom-end 37.8.dp, bottom-start 28.dp: physically bottom-right in LTR, bottom-left in RTL.
        val uneven = SquircleShape(28.dp, 28.dp, 37.8.dp, 28.dp)
        val mirrored = SquircleShape(28.dp, 28.dp, 28.dp, 37.8.dp)
        val plane = Case(size, DockedShape, Key)
        fun overridden(direction: LayoutDirection): IntArray {
            val mask = FloatShadowMask()
            assertTrue(
                "a fresh mask builds on its first update in $direction",
                mask.update(size, plane.radii, uneven.smoothing, Key, PhoneDensity, direction, uneven),
            )
            return drawMask(plane, mask).alphas()
        }
        val ltr = overridden(LayoutDirection.Ltr)
        val rtl = overridden(LayoutDirection.Rtl)
        assertArrayEquals("LTR override against its own contour", drawMask(plane, Case(size, uneven, Key).mask()).alphas(), ltr)
        assertArrayEquals("RTL override against the mirrored contour", drawMask(plane, Case(size, mirrored, Key).mask()).alphas(), rtl)
        assertFalse("LTR and RTL overrides drew the same corners", ltr.contentEquals(rtl))
    }
}
