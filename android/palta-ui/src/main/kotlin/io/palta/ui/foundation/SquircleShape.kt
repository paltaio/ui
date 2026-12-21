package io.palta.ui.foundation

import androidx.compose.runtime.Immutable
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.toRect
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

@Immutable
class SquircleShape(
    internal val topStart: Dp,
    internal val topEnd: Dp,
    internal val bottomEnd: Dp,
    internal val bottomStart: Dp,
    internal val smoothing: Float = PaltaTokens.smoothing,
) : Shape {
    constructor(radius: Dp, smoothing: Float = PaltaTokens.smoothing) :
        this(radius, radius, radius, radius, smoothing)

    init {
        require(topStart.value.isFinite() && topStart >= 0.dp)
        require(topEnd.value.isFinite() && topEnd >= 0.dp)
        require(bottomEnd.value.isFinite() && bottomEnd >= 0.dp)
        require(bottomStart.value.isFinite() && bottomStart >= 0.dp)
        require(smoothing in 0f..1f)
    }

    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val (tl, tr, br, bl) = resolveRadii(layoutDirection, density)
        if (tl == 0f && tr == 0f && br == 0f && bl == 0f) return Outline.Rectangle(size.toRect())
        if (smoothing == 0f) {
            val budget = size.minDimension / 2f
            fun corner(radius: Float) = CornerRadius(min(radius, budget))
            return Outline.Rounded(RoundRect(size.toRect(), corner(tl), corner(tr), corner(br), corner(bl)))
        }
        return Outline.Generic(Path().apply {
            addSquircle(0f, 0f, size.width, size.height, tl, tr, br, bl, smoothing)
        })
    }

    override fun equals(other: Any?): Boolean = this === other || other is SquircleShape &&
        topStart == other.topStart && topEnd == other.topEnd &&
        bottomEnd == other.bottomEnd && bottomStart == other.bottomStart &&
        smoothing.compareTo(other.smoothing) == 0

    override fun hashCode(): Int {
        var hash = topStart.hashCode()
        hash = 31 * hash + topEnd.hashCode()
        hash = 31 * hash + bottomEnd.hashCode()
        hash = 31 * hash + bottomStart.hashCode()
        return 31 * hash + smoothing.hashCode()
    }
}

internal data class FixedSquircle(private val shape: SquircleShape) : () -> SquircleShape {
    override fun invoke() = shape
}

internal data class ResolvedRadii(val tl: Float, val tr: Float, val br: Float, val bl: Float)

internal fun SquircleShape.resolveRadii(layoutDirection: LayoutDirection, density: Density): ResolvedRadii =
    with(density) {
        if (layoutDirection == LayoutDirection.Ltr) {
            ResolvedRadii(topStart.toPx(), topEnd.toPx(), bottomEnd.toPx(), bottomStart.toPx())
        } else {
            ResolvedRadii(topEnd.toPx(), topStart.toPx(), bottomStart.toPx(), bottomEnd.toPx())
        }
    }

internal class SquircleCorner(
    val r: Float, val s: Float, val p: Float,
    val a: Float, val b: Float, val c: Float, val d: Float,
    val arc: Float, val alpha: Float,
)

internal fun cornerSmoothing(r: Double, smoothing: Float, budget: Float): Double =
    if (r == 0.0) 0.0 else min(smoothing.toDouble(), budget / r - 1).coerceIn(0.0, 1.0)

internal fun squircleCorner(radius: Float, smoothing: Float, budget: Float): SquircleCorner {
    val r = min(radius, budget).toDouble()
    val s = cornerSmoothing(r, smoothing, budget)
    if (s == 0.0) return SquircleCorner(r.toFloat(), 0f, r.toFloat(), 0f, 0f, 0f, 0f, 90f, 0f)
    val p = min((1 + s) * r, budget.toDouble())
    val arc = 90 * (1 - s)
    val chord = sin(Math.toRadians(arc / 2)) * r * sqrt(2.0)
    val alpha = (90 - arc) / 2
    val beta = Math.toRadians(45 * s)
    val c = r * tan(Math.toRadians(alpha / 2)) * cos(beta)
    val d = c * tan(beta)
    val b = (p - chord - c - d) / 3
    return SquircleCorner(
        r.toFloat(), s.toFloat(), p.toFloat(), (2 * b).toFloat(), b.toFloat(),
        c.toFloat(), d.toFloat(), arc.toFloat(), alpha.toFloat(),
    )
}

// (dx, dy) points along the incoming edge. Its clockwise normal points along the outgoing edge.
private fun Path.corner(x: Float, y: Float, dx: Float, dy: Float, corner: SquircleCorner) {
    with(corner) {
        lineTo(x - dx * p, y - dy * p)
        if (r == 0f) return
        val nx = -dy
        val ny = dx
        val first = p - a
        val second = first - b
        val end = second - c
        // Strictly clockwise turns at the joins keep the path convex for Skia's GPU renderers.
        val eps = min(b * 0.1f, max(1e-3f, r * 1e-4f))
        val secondCw = second + eps
        val arcStartX = x - dx * end + nx * d
        val arcStartY = y - dy * end + ny * d
        val arcEndX = x - dx * d + nx * end
        val arcEndY = y - dy * d + ny * end
        if (s > 0f) {
            cubicTo(
                x - dx * first, y - dy * first,
                x - dx * secondCw, y - dy * secondCw,
                arcStartX, arcStartY,
            )
        }
        if (arc > 0f) {
            val k = (4.0 / 3.0) * tan(Math.toRadians(arc.toDouble() / 4.0)) * r.toDouble()
            val alphaRad = Math.toRadians(alpha.toDouble())
            val tx = (cos(alphaRad) * k).toFloat()
            val ty = (sin(alphaRad) * k).toFloat()
            cubicTo(
                arcStartX + dx * tx + nx * ty, arcStartY + dy * tx + ny * ty,
                arcEndX - dx * ty - nx * tx, arcEndY - dy * ty - ny * tx,
                arcEndX, arcEndY,
            )
        }
        if (s > 0f) {
            cubicTo(
                x + nx * secondCw, y + ny * secondCw,
                x + nx * first, y + ny * first,
                x + nx * p, y + ny * p,
            )
        }
    }
}

internal fun Path.addSquircle(
    left: Float, top: Float, right: Float, bottom: Float,
    tl: Float, tr: Float, br: Float, bl: Float, smoothing: Float,
    budget: Float = min(right - left, bottom - top) / 2f,
) {
    if (budget <= 0f) return
    val start = squircleCorner(tl, smoothing, budget)
    fun resolve(radius: Float) = if (radius == tl) start else squircleCorner(radius, smoothing, budget)
    moveTo(left + start.p, top)
    corner(right, top, 1f, 0f, resolve(tr))
    corner(right, bottom, 0f, 1f, resolve(br))
    corner(left, bottom, -1f, 0f, resolve(bl))
    corner(left, top, 0f, -1f, start)
    close()
}

internal class SquirclePath {
    val path = newPath()
    private var size = Size.Unspecified
    private var direction: LayoutDirection? = null
    private var density = 0f
    private var shape: SquircleShape? = null
    private var offset = 0f
    lateinit var radii: ResolvedRadii
        private set

    fun update(scope: DrawScope, shape: SquircleShape, offset: Float = 0f): Boolean {
        if (size == scope.size && direction == scope.layoutDirection && density == scope.density &&
            this.shape == shape && this.offset == offset
        ) return false
        size = scope.size
        direction = scope.layoutDirection
        density = scope.density
        this.shape = shape
        this.offset = offset
        radii = shape.resolveRadii(scope.layoutDirection, scope)
        build(path, offset, 0f, 0f)
        return true
    }

    fun build(target: Path, offset: Float, x: Float, y: Float) {
        target.rewind()
        if (size.width + 2 * offset <= 0f || size.height + 2 * offset <= 0f) return
        fun adjust(radius: Float) = if (radius > 0f) (radius + offset).coerceAtLeast(0f) else 0f
        FoundationDrawStats.pathBuilds++
        target.addSquircle(
            x - offset, y - offset, x + size.width + offset, y + size.height + offset,
            adjust(radii.tl), adjust(radii.tr), adjust(radii.br), adjust(radii.bl), checkNotNull(shape).smoothing,
        )
    }
}
