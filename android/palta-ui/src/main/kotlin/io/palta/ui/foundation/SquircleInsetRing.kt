package io.palta.ui.foundation

import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.unit.Dp
import kotlin.math.roundToInt

internal fun Modifier.squircleInsetRing(
    shape: SquircleShape,
    width: Dp,
    color: ColorProducer,
): Modifier = then(InsetRingElement(shape, width, color))

private data class InsetRingElement(
    val shape: SquircleShape,
    val width: Dp,
    val color: ColorProducer,
) : ModifierNodeElement<InsetRingNode>() {
    override fun create() = InsetRingNode(this)
    override fun update(node: InsetRingNode) {
        node.element = this
    }
}

private class InsetRingNode(var element: InsetRingElement) :
    Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    private val base by lazy(LazyThreadSafetyMode.NONE) { SquirclePath() }
    private val hole by lazy(LazyThreadSafetyMode.NONE) { newPath() }
    private val ring by lazy(LazyThreadSafetyMode.NONE) { newPath() }
    private var widthPx = 0

    override fun ContentDrawScope.draw() {
        // Cache the contour even when transparent to avoid building paths during a fade.
        val w = element.width.toPx().roundToInt().coerceAtLeast(1)
        if (base.update(this, element.shape) || widthPx != w) {
            widthPx = w
            base.build(hole, -w.toFloat(), 0f, 0f)
            ring.rewind()
            ring.op(base.path, hole, PathOperation.Difference)
        }
        val color = element.color()
        if (color.alpha > 0f) drawPath(ring, color)
        drawContent()
    }
}
