package io.palta.ui.foundation

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.os.Trace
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
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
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
): Modifier = squircleSurface(FixedSquircle(shape), color, shadow)

internal fun Modifier.squircleSurface(
    shape: () -> SquircleShape,
    color: ColorProducer,
    shadow: (PaltaElevation.() -> List<PaltaShadowLayer>)? = null,
    shadowShape: (() -> SquircleShape)? = null,
    ambientShape: (() -> SquircleShape)? = null,
): Modifier = then(SurfaceElement(shape, color, shadow, shadowShape, ambientShape))

private data class SurfaceElement(
    val shape: () -> SquircleShape,
    val color: ColorProducer,
    val shadow: (PaltaElevation.() -> List<PaltaShadowLayer>)?,
    val shadowShape: (() -> SquircleShape)?,
    val ambientShape: (() -> SquircleShape)?,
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

private data class MaskExtent(var start: Float = 0f, var end: Float = 0f, var extent: Int = 0)

// A collapsed axis keeps both caps fixed to their own edges, even at odd pixel sizes.
private class MaskAxis {
    val source = IntArray(4)
    val target = IntArray(4)
    var count = 0
    val size get() = source[count]

    fun update(key: MaskExtent, low: Float, high: Float, first: Float, last: Float, pad: Int, scale: Float) {
        val origin = floor(low).toInt() - (pad / scale).toInt()
        val limit = ceil(high).toInt() + (pad / scale).toInt()
        val full = (limit - origin) * scale
        val capS = ceil((low - floor(low) + first) * scale).toInt() + 2 * pad
        val capE = ceil((ceil(high) - high + last) * scale).toInt() + 2 * pad
        val collapsed = full > capS + capE + 2
        key.extent = if (collapsed) 0 else limit - origin
        key.start = pad + (low - floor(low)) * scale
        key.end = (if (collapsed) (capS + capE + 2).toFloat() else full) - pad - (ceil(high) - high) * scale
        target[0] = origin
        if (collapsed) {
            count = 3
            source[1] = capS
            source[2] = capS + 2
            source[3] = capS + 2 + capE
            target[1] = origin + (capS / scale).toInt()
            target[2] = limit - (capE / scale).toInt()
            target[3] = limit
        } else {
            count = 1
            source[1] = ceil(full).toInt()
            target[1] = origin + (source[1] / scale).toInt()
        }
    }
}

private data class MaskCorner(var r: Float = 0f, private var s: Float = 0f, var p: Float = 0f) {
    fun update(radius: Float, spread: Float, smoothing: Float, budget: Float) {
        r = if (radius > 0f) (radius + spread).coerceIn(0f, budget) else 0f
        val smooth = cornerSmoothing(r.toDouble(), smoothing, budget)
        s = smooth.toFloat()
        p = minOf((1 + smooth) * r, budget.toDouble()).toFloat()
    }
}

private data class MaskKey(
    var density: Float = 0f,
    var direction: LayoutDirection = LayoutDirection.Ltr,
    var blur: Float = Float.NaN,
    var scale: Float = 0f,
    val tl: MaskCorner = MaskCorner(),
    val tr: MaskCorner = MaskCorner(),
    val br: MaskCorner = MaskCorner(),
    val bl: MaskCorner = MaskCorner(),
    val x: MaskExtent = MaskExtent(),
    val y: MaskExtent = MaskExtent(),
)

private class MaskSlot {
    var key = MaskKey()
    lateinit var bitmap: Bitmap

    fun prepare(width: Int, height: Int): Bitmap {
        if (!::bitmap.isInitialized || bitmap.width < width || bitmap.height < height) {
            bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ALPHA_8)
        }
        return bitmap
    }
}

internal class FloatShadowMask {
    private var active: MaskSlot? = null
    private var previous: MaskSlot? = null
    private var incoming = MaskKey()
    var lastOverride: SquircleShape? = null
        private set
    val bitmap get() = checkNotNull(active).bitmap
    private val canvas = Canvas()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.BLACK }
    private val source = Rect()
    private val destination = Rect()
    private val x = MaskAxis()
    private val y = MaskAxis()
    private val path = newPath()
    private var blurPx = Float.NaN

    fun update(
        size: IntSize,
        radii: ResolvedRadii,
        smoothing: Float,
        layer: PaltaShadowLayer,
        density: Density,
        direction: LayoutDirection = LayoutDirection.Ltr,
        shadowShape: SquircleShape? = null,
    ): Boolean = with(density) {
        lastOverride = shadowShape
        val spread = layer.spread.toPx()
        val budget = minOf(size.width, size.height) / 2f + spread
        val scale = if (layer.blur >= 24.dp) 0.5f else 1f
        val blur = layer.blur.toPx() * scale
        val pad = ceil(1.5f * blur).toInt()
        val key = incoming
        key.density = density.density
        key.direction = direction
        key.scale = scale
        key.blur = blur
        if (shadowShape == null) {
            key.tl.update(radii.tl, spread, smoothing, budget)
            key.tr.update(radii.tr, spread, smoothing, budget)
            key.br.update(radii.br, spread, smoothing, budget)
            key.bl.update(radii.bl, spread, smoothing, budget)
        } else {
            // Resolve directly into the key without allocating radii on a cache hit.
            val ltr = direction == LayoutDirection.Ltr
            with(shadowShape) {
                key.tl.update((if (ltr) topStart else topEnd).toPx(), spread, smoothing, budget)
                key.tr.update((if (ltr) topEnd else topStart).toPx(), spread, smoothing, budget)
                key.br.update((if (ltr) bottomEnd else bottomStart).toPx(), spread, smoothing, budget)
                key.bl.update((if (ltr) bottomStart else bottomEnd).toPx(), spread, smoothing, budget)
            }
        }
        val dx = layer.x.toPx()
        val dy = layer.y.toPx()
        // The stretch destinations follow the current size even on a cache hit.
        x.update(
            key.x, dx - spread, size.width + spread + dx,
            maxOf(key.tl.p, key.bl.p), maxOf(key.tr.p, key.br.p), pad, scale,
        )
        y.update(
            key.y, dy - spread, size.height + spread + dy,
            maxOf(key.tl.p, key.tr.p), maxOf(key.bl.p, key.br.p), pad, scale,
        )
        if (active?.key == key) return false
        val slot = previous ?: MaskSlot()
        previous = active
        active = slot
        if (slot.key == key) return false

        Trace.beginSection("FloatShadowMask.build")
        try {
            if (blurPx != blur) {
                paint.maskFilter = BlurMaskFilter(shadowRadius(blur), BlurMaskFilter.Blur.NORMAL)
                blurPx = blur
            }
            val bitmap = slot.prepare(x.size, y.size)
            canvas.setBitmap(bitmap)
            bitmap.eraseColor(Color.TRANSPARENT)
            path.rewind()
            path.addSquircle(
                key.x.start, key.y.start, key.x.end, key.y.end,
                key.tl.r * scale, key.tr.r * scale, key.br.r * scale, key.bl.r * scale, smoothing, budget * scale,
            )
            canvas.drawPath(path.asAndroidPath(), paint)
            incoming = slot.key
            slot.key = key
            FoundationDrawStats.maskBuilds++
        } finally {
            Trace.endSection()
        }
        true
    }

    fun draw(target: Canvas, tint: Paint) {
        val bitmap = this.bitmap
        for (row in 0 until y.count) {
            for (col in 0 until x.count) {
                source.set(x.source[col], y.source[row], x.source[col + 1], y.source[row + 1])
                destination.set(x.target[col], y.target[row], x.target[col + 1], y.target[row + 1])
                target.drawBitmap(bitmap, source, destination, tint)
            }
        }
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
        val shape = element.shape()
        val useMasks = next.isNotEmpty() && next === elevation.floatShadow
        val geometryChanged = base.update(this, shape) || !layers.sameGeometry(next) || useMasks != usingMasks
        if (geometryChanged) {
            for (i in next.indices) {
                val layer = next[i]
                if (useMasks && !layer.inset && layer.blur > 0.dp) continue
                while (slots.size <= i) slots.add(newPath())
                buildLayer(slots[i], layer)
            }
        }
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
                if (size.minDimension + 2 * layer.spread.toPx() <= 0f) continue
                val ambient = if (layer.blur >= 24.dp) element.ambientShape else null
                val contour = (ambient ?: element.shadowShape)?.invoke()
                if (geometryChanged || mask.lastOverride != contour) {
                    mask.update(
                        IntSize(size.width.roundToInt(), size.height.roundToInt()),
                        base.radii, (contour ?: shape).smoothing, layer, this, layoutDirection, contour,
                    )
                }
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
