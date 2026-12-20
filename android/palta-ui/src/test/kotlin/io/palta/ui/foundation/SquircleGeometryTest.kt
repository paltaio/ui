package io.palta.ui.foundation

import android.graphics.PathMeasure
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Canvas
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asAndroidPath
import androidx.compose.ui.graphics.drawscope.CanvasDrawScope
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaShapes
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Tolerance = 1e-3f

private class Sample(val x: Float, val y: Float, val degrees: Double)

/** Position and tangent angle every [step] px of length along the first contour of [path]. */
private fun samples(path: android.graphics.Path, step: Float = 0.25f): List<Sample> {
    val measure = PathMeasure(path, false)
    val pos = FloatArray(2)
    val tan = FloatArray(2)
    val count = (measure.length / step).toInt()
    return List(count + 1) { index ->
        measure.getPosTan(index * step, pos, tan)
        Sample(pos[0], pos[1], Math.toDegrees(atan2(tan[1].toDouble(), tan[0].toDouble())))
    }
}

/**
 * The x range of the longest straight segment of [path] on the line `y = [y]`. Curves are
 * flattened to short segments, so the longest one is the edge between two corners.
 */
private fun straightEdge(path: android.graphics.Path, y: Float): ClosedFloatingPointRange<Float> {
    // Triples of (fraction, x, y), one per segment end.
    val points = path.approximate(0.1f)
    var edge: ClosedFloatingPointRange<Float>? = null
    for (i in 3 until points.size step 3) {
        val x0 = points[i - 2]
        val x1 = points[i + 1]
        if (points[i - 1] != y || points[i + 2] != y) continue
        val run = min(x0, x1)..max(x0, x1)
        if (edge == null || run.endInclusive - run.start > edge.endInclusive - edge.start) edge = run
    }
    return checkNotNull(edge) { "no straight segment on y = $y" }
}

/** Records the on-curve and control points passed to it, in order. */
private class PointRecorder(path: Path = Path()) : Path by path {
    val points = mutableListOf<Pair<Float, Float>>()

    override fun rewind() = points.clear()

    override fun moveTo(x: Float, y: Float) {
        points.add(x to y)
    }

    override fun lineTo(x: Float, y: Float) {
        points.add(x to y)
    }

    override fun cubicTo(x1: Float, y1: Float, x2: Float, y2: Float, x3: Float, y3: Float) {
        points.add(x1 to y1)
        points.add(x2 to y2)
        points.add(x3 to y3)
    }
}

/**
 * The first point at which the closed polygon through [points] turns counterclockwise, or null.
 * Follows Skia's convexity check in float math: zero-length edges are skipped and a straight
 * turn keeps the previous edge.
 */
private fun firstCounterclockwiseTurn(points: List<Pair<Float, Float>>): String? {
    val edges = mutableListOf<Triple<Float, Float, Int>>()
    for (i in points.indices) {
        val (x0, y0) = points[i]
        val (x1, y1) = points[(i + 1) % points.size]
        val dx = x1 - x0
        val dy = y1 - y0
        if (dx != 0f || dy != 0f) edges.add(Triple(dx, dy, (i + 1) % points.size))
    }
    var previous = edges.last()
    for (edge in edges) {
        val cross = previous.first * edge.second - previous.second * edge.first
        if (cross < 0f) return "point ${previous.third} at ${points[previous.third]}, cross $cross"
        if (cross != 0f) previous = edge
    }
    return null
}

private fun outlinePath(shape: SquircleShape, size: Size, direction: LayoutDirection, density: Density) =
    (shape.createOutline(size, direction, density) as Outline.Generic).path.asAndroidPath()

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class SquircleGeometryTest {
    private val density = Density(2.75f)

    private fun assertCorner(
        corner: SquircleCorner,
        r: Float,
        s: Float,
        p: Float,
        a: Float,
        b: Float,
        c: Float,
        d: Float,
        arc: Float,
        alpha: Float,
    ) {
        assertEquals("r", r, corner.r, Tolerance)
        assertEquals("s", s, corner.s, Tolerance)
        assertEquals("p", p, corner.p, Tolerance)
        assertEquals("a", a, corner.a, Tolerance)
        assertEquals("b", b, corner.b, Tolerance)
        assertEquals("c", c, corner.c, Tolerance)
        assertEquals("d", d, corner.d, Tolerance)
        assertEquals("arc", arc, corner.arc, Tolerance)
        assertEquals("alpha", alpha, corner.alpha, Tolerance)
    }

    @Test
    fun cornerMatchesReferenceValues() {
        assertCorner(
            squircleCorner(100f, 0.6f, 200f),
            r = 100f, s = 0.6f, p = 160f, a = 56.0053f, b = 28.0026f, c = 21.3912f, d = 10.8993f,
            arc = 36f, alpha = 27f,
        )
    }

    @Test
    fun shortBudgetLowersSmoothing() {
        assertCorner(
            squircleCorner(100f, 0.6f, 130f),
            r = 100f, s = 0.3f, p = 130f, a = 27.8905f, b = 13.9453f, c = 11.5088f, d = 2.7630f,
            arc = 63f, alpha = 13.5f,
        )
    }

    @Test
    fun radiusAboveBudgetBecomesACircularQuarter() {
        assertCorner(
            squircleCorner(100f, 0.6f, 80f),
            r = 80f, s = 0f, p = 80f, a = 0f, b = 0f, c = 0f, d = 0f, arc = 90f, alpha = 0f,
        )
    }

    @Test
    fun zeroSmoothingIsACircularQuarter() {
        assertCorner(
            squircleCorner(100f, 0f, 200f),
            r = 100f, s = 0f, p = 100f, a = 0f, b = 0f, c = 0f, d = 0f, arc = 90f, alpha = 0f,
        )
    }

    private fun referenceSquircle(): Path =
        Path().apply { addSquircle(0f, 0f, 400f, 400f, 100f, 100f, 100f, 100f, 0.6f) }

    @Test
    fun pathFillsTheBoxAndStartsAfterTheTopLeftCorner() {
        val path = referenceSquircle()
        val bounds = path.getBounds()
        assertEquals(0f, bounds.left, Tolerance)
        assertEquals(0f, bounds.top, Tolerance)
        assertEquals(400f, bounds.right, Tolerance)
        assertEquals(400f, bounds.bottom, Tolerance)

        val first = samples(path.asAndroidPath()).first()
        assertEquals(160f, first.x, Tolerance)
        assertEquals(0f, first.y, Tolerance)
    }

    @Test
    fun arcLiesOnTheCornerCircleAndTheContourHasNoKinks() {
        val all = samples(referenceSquircle().asAndroidPath())

        val onArc = all.filter { it.x in 345.409f..389.0907f && it.y in 10.9093f..54.591f }
        val arcLength = 100.0 * Math.toRadians(36.0)
        assertTrue(
            "expected at least one arc sample per px of arc length, got ${onArc.size}",
            onArc.size >= arcLength.toInt(),
        )
        for (sample in onArc) {
            val distance = hypot(sample.x - 300.0, sample.y - 100.0)
            assertEquals("distance from the corner center at (${sample.x}, ${sample.y})", 100.0, distance, 0.1)
        }

        all.zipWithNext().forEachIndexed { index, (before, after) ->
            var turn = abs(after.degrees - before.degrees)
            if (turn > 180.0) turn = 360.0 - turn
            assertTrue(
                "tangent turns $turn degrees between samples $index and ${index + 1} at (${after.x}, ${after.y})",
                turn <= 2.0,
            )
        }
    }

    @Test
    fun eachCornerUsesItsOwnRadius() {
        val shape = SquircleShape(28.dp, 28.dp, 17.8.dp, 17.8.dp)
        val width = with(density) { 360.dp.toPx() }
        val height = with(density) { 300.dp.toPx() }
        val path = outlinePath(shape, Size(width, height), LayoutDirection.Ltr, density)
        val budget = min(width, height) / 2f
        fun extent(radius: Dp) = squircleCorner(with(density) { radius.toPx() }, 0.6f, budget).p

        val top = straightEdge(path, 0f)
        val bottom = straightEdge(path, height)
        assertEquals("top-left extent", extent(28.dp), top.start, Tolerance)
        assertEquals("top-right extent", extent(28.dp), width - top.endInclusive, Tolerance)
        assertEquals("bottom-right extent", extent(17.8.dp), width - bottom.endInclusive, Tolerance)
        assertEquals("bottom-left extent", extent(17.8.dp), bottom.start, Tolerance)
    }

    @Test
    fun startCornerFollowsLayoutDirection() {
        val shape = SquircleShape(28.dp, 0.dp, 0.dp, 0.dp)
        val size = Size(with(density) { 200.dp.toPx() }, with(density) { 120.dp.toPx() })
        val extent = squircleCorner(with(density) { 28.dp.toPx() }, 0.6f, size.minDimension / 2f).p

        val ltr = straightEdge(outlinePath(shape, size, LayoutDirection.Ltr, density), 0f)
        assertEquals("Ltr top-left is curved", extent, ltr.start, Tolerance)
        assertEquals("Ltr top-right is sharp", size.width, ltr.endInclusive, Tolerance)

        val rtl = straightEdge(outlinePath(shape, size, LayoutDirection.Rtl, density), 0f)
        assertEquals("Rtl top-left is sharp", 0f, rtl.start, Tolerance)
        assertEquals("Rtl top-right is curved", size.width - extent, rtl.endInclusive, Tolerance)
    }

    private fun contour(radius: Dp, width: Dp, height: Dp, offset: Float): List<Pair<Float, Float>> {
        val squircle = SquirclePath()
        val size = with(density) { Size(width.toPx(), height.toPx()) }
        CanvasDrawScope().draw(density, LayoutDirection.Ltr, Canvas(ImageBitmap(1, 1)), size) {
            squircle.update(this, SquircleShape(radius))
        }
        return PointRecorder().also { squircle.build(it, offset, 0f, 0f) }.points
    }

    @Test
    fun everyContourTurnsOnlyClockwise() {
        val shapes = PaltaShapes()
        val ambient = with(density) { (-8).dp.toPx() }
        val cases = listOf(
            Triple(shapes.inner, 40.dp, 32.dp),
            Triple(shapes.switchTrack, 52.dp, 26.dp),
            Triple(shapes.control, 48.dp, 48.dp),
            Triple(shapes.menuItem, 240.dp, 48.dp),
            Triple(shapes.plane, 200.dp, 120.dp),
            Triple(shapes.toast, 320.dp, 56.dp),
            Triple(shapes.floating, 320.dp, 240.dp),
        )
        for ((radius, width, height) in cases) {
            for (offset in listOf(0f, -1.5f, ambient, 9f)) {
                val points = contour(radius, width, height, offset)
                assertTrue("$radius on $width x $height, offset $offset has no contour", points.size > 4)
                val turn = firstCounterclockwiseTurn(points)
                assertEquals("$radius on $width x $height, offset $offset turns counterclockwise", null, turn)
            }
        }
    }

    @Test
    fun outlineKindFollowsRadiiAndSmoothing() {
        val size = Size(300f, 200f)
        assertTrue(SquircleShape(0.dp).createOutline(size, LayoutDirection.Ltr, density) is Outline.Rectangle)
        assertTrue(SquircleShape(14.dp, smoothing = 0f).createOutline(size, LayoutDirection.Ltr, density) is Outline.Rounded)
        assertTrue(SquircleShape(14.dp).createOutline(size, LayoutDirection.Ltr, density) is Outline.Generic)
    }

    @Test
    fun equalityComparesRadiiAndSmoothing() {
        val uniform = SquircleShape(14.dp)
        val explicit = SquircleShape(14.dp, 14.dp, 14.dp, 14.dp, 0.6f)
        assertEquals(uniform, explicit)
        assertEquals(uniform.hashCode(), explicit.hashCode())
        assertNotEquals(uniform, SquircleShape(14.dp, smoothing = 0.5f))
        assertNotEquals(uniform, SquircleShape(14.dp, 14.dp, 14.dp, 10.dp))
    }

    @Test
    fun invalidArgumentsThrowAtConstruction() {
        assertThrows(IllegalArgumentException::class.java) { SquircleShape((-1).dp) }
        assertThrows(IllegalArgumentException::class.java) { SquircleShape(Dp.Unspecified) }
        assertThrows(IllegalArgumentException::class.java) { SquircleShape(14.dp, smoothing = 1.1f) }
    }
}
