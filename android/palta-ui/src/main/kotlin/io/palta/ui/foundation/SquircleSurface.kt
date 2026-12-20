package io.palta.ui.foundation

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.asAndroidPath
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.LocalPaltaElevation
import io.palta.ui.theme.PaltaElevation
import io.palta.ui.theme.PaltaShadowLayer
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sign

fun Modifier.squircleSurface(
    shape: SquircleShape,
    color: ColorProducer,
    shadow: (PaltaElevation.() -> List<PaltaShadowLayer>)? = null,
): Modifier = then(SurfaceElement(shape, color, shadow))

private data class SurfaceElement(
    val shape: SquircleShape,
    val color: ColorProducer,
    val shadow: (PaltaElevation.() -> List<PaltaShadowLayer>)?,
) : ModifierNodeElement<SurfaceNode>() {
    override fun create() = SurfaceNode(this)
    override fun update(node: SurfaceNode) {
        node.element = this
    }
}

private fun List<PaltaShadowLayer>.sameGeometry(other: List<PaltaShadowLayer>): Boolean =
    this === other || size == other.size && indices.all { index ->
        val a = this[index]
        val b = other[index]
        a.inset == b.inset && a.x == b.x && a.y == b.y && a.blur == b.blur && a.spread == b.spread
    }

// CSS uses half the blur as sigma. HWUI adds 0.5 to the scaled radius.
private fun shadowRadius(blurPx: Float) = ((blurPx / 2f - 0.5f) / 0.57735f).coerceAtLeast(0.001f)

private class FloatShadowMask {
    private lateinit var bitmap: Bitmap
    private val canvas = Canvas()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.BLACK }
    private val source = Rect()
    private val destination = Rect()
    private var blurPx = Float.NaN
    private var pad = 0

    fun update(path: Path, blur: Float, geometryChanged: Boolean) {
        if (!geometryChanged && blurPx == blur) return
        FoundationDrawStats.maskBuilds++
        if (blurPx != blur) {
            val sigma = (blur / 2f).coerceAtLeast(0.5f)
            pad = ceil(3f * sigma).toInt().coerceAtLeast(2)
            paint.maskFilter = BlurMaskFilter(shadowRadius(blur), BlurMaskFilter.Blur.NORMAL)
            blurPx = blur
        }
        val bounds = path.getBounds()
        destination.set(
            floor(bounds.left).toInt() - pad, floor(bounds.top).toInt() - pad,
            ceil(bounds.right).toInt() + pad, ceil(bounds.bottom).toInt() + pad,
        )
        val width = destination.width()
        val height = destination.height()
        source.set(0, 0, width, height)
        if (!::bitmap.isInitialized || bitmap.width < width || bitmap.height < height) {
            bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ALPHA_8)
            canvas.setBitmap(bitmap)
        }
        bitmap.eraseColor(Color.TRANSPARENT)
        canvas.save()
        canvas.translate(-destination.left.toFloat(), -destination.top.toFloat())
        canvas.drawPath(path.asAndroidPath(), paint)
        canvas.restore()
    }

    fun draw(target: Canvas, tint: Paint) {
        target.drawBitmap(bitmap, source, destination, tint)
    }
}

private class SurfaceNode(var element: SurfaceElement) :
    Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    private val base by lazy(LazyThreadSafetyMode.NONE) { SquirclePath() }
    private val scratch by lazy(LazyThreadSafetyMode.NONE) { newPath() }
    private val slots = mutableListOf<Path>()
    private var layers = emptyList<PaltaShadowLayer>()
    private val paint by lazy(LazyThreadSafetyMode.NONE) {
        Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.TRANSPARENT }
    }
    private var usingMasks = false
    private val masks by lazy(LazyThreadSafetyMode.NONE) { mutableListOf<FloatShadowMask>() }
    private val tint by lazy(LazyThreadSafetyMode.NONE) {
        Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    }

    private fun DrawScope.buildLayer(slot: Path, layer: PaltaShadowLayer) {
        fun Dp.pixels(): Float {
            val px = toPx()
            if (px == 0f || layer.blur > 0.dp) return px
            return sign(px) * abs(px).roundToInt().coerceAtLeast(1)
        }
        val x = layer.x.pixels()
        val y = layer.y.pixels()
        val spread = layer.spread.pixels()
        if (layer.inset) {
            base.build(scratch, -spread, x, y)
            slot.rewind()
            slot.op(base.path, scratch, PathOperation.Difference)
        } else {
            base.build(slot, spread, x, y)
        }
    }

    override fun ContentDrawScope.draw() {
        val elevation = currentValueOf(LocalPaltaElevation)
        val next = element.shadow?.invoke(elevation).orEmpty()
        val geometryChanged = base.update(this, element.shape) || !layers.sameGeometry(next)
        if (geometryChanged) {
            for (i in next.indices) {
                if (i == slots.size) slots.add(newPath())
                buildLayer(slots[i], next[i])
            }
        }
        val useMasks = next.isNotEmpty() && next === elevation.floatShadow
        val rebuildMasks = geometryChanged || !usingMasks
        usingMasks = useMasks
        layers = next
        for (i in layers.indices.reversed()) {
            val layer = layers[i]
            if (layer.inset) continue
            if (layer.blur <= 0.dp) {
                drawPath(slots[i], layer.color)
            } else if (useMasks) {
                while (masks.size <= i) masks.add(FloatShadowMask())
                val mask = masks[i]
                mask.update(slots[i], layer.blur.toPx(), rebuildMasks)
                tint.color = layer.color.toArgb()
                mask.draw(drawContext.canvas.nativeCanvas, tint)
            } else {
                paint.setShadowLayer(shadowRadius(layer.blur.toPx()), 0f, 0f, layer.color.toArgb())
                drawContext.canvas.nativeCanvas.drawPath(slots[i].asAndroidPath(), paint)
            }
        }
        val fill = element.color()
        if (fill.alpha > 0f) drawPath(base.path, fill)
        for (i in layers.indices.reversed()) {
            val layer = layers[i]
            if (layer.inset) drawPath(slots[i], layer.color)
        }
        drawContent()
    }
}
