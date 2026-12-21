package io.palta.ui.foundation

import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.LinearGradientShader
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.PaintingStyle
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.LocalPaltaColors
import kotlin.math.min

fun Modifier.specularRim(shape: SquircleShape): Modifier = specularRim(FixedSquircle(shape))

internal fun Modifier.specularRim(shape: () -> SquircleShape): Modifier = then(RimElement(shape))

private data class RimElement(val shape: () -> SquircleShape) : ModifierNodeElement<RimNode>() {
    override fun create() = RimNode(shape)
    override fun update(node: RimNode) {
        node.shape = shape
    }
}

private class RimNode(var shape: () -> SquircleShape) :
    Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    private val contour by lazy(LazyThreadSafetyMode.NONE) { SquirclePath() }
    private val paint = Paint().apply { style = PaintingStyle.Stroke }
    private var top = Color.Unspecified
    private var edge = Color.Unspecified
    private var shaderHeight = 0f
    private var shaderDensity = 0f

    override fun ContentDrawScope.draw() {
        drawContent()
        val colors = currentValueOf(LocalPaltaColors)
        val width = 1.dp.roundToPx().coerceAtLeast(1).toFloat()
        if (size.minDimension <= width) return
        if (contour.update(this, shape(), -width / 2f)) paint.strokeWidth = width
        if (top != colors.rimTop || edge != colors.rimEdge || shaderHeight != size.height || shaderDensity != density) {
            top = colors.rimTop
            edge = colors.rimEdge
            shaderHeight = size.height
            shaderDensity = density
            paint.shader = LinearGradientShader(
                Offset.Zero, Offset(0f, min(size.height, 24.dp.toPx())), listOf(top, edge),
            )
        }
        drawContext.canvas.drawPath(contour.path, paint)
    }
}
