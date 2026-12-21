package io.palta.ui.foundation

import androidx.compose.foundation.interaction.FocusInteraction
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.LocalPaltaColors
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

enum class PaltaFocusRingPlacement { Outer, Inner }

fun Modifier.focusRing(
    interactionSource: InteractionSource,
    shape: SquircleShape,
    placement: PaltaFocusRingPlacement = PaltaFocusRingPlacement.Outer,
    danger: Boolean = false,
): Modifier = focusRing(interactionSource, FixedSquircle(shape), placement, danger)

internal fun Modifier.focusRing(
    interactionSource: InteractionSource,
    shape: () -> SquircleShape,
    placement: PaltaFocusRingPlacement = PaltaFocusRingPlacement.Outer,
    danger: Boolean = false,
): Modifier = then(FocusElement(interactionSource, shape, placement, danger))

internal fun interface FocusRingContour {
    fun DrawScope.build(target: Path, offset: Float)
}

internal fun Modifier.focusRing(
    interactionSource: InteractionSource,
    contour: FocusRingContour,
    danger: Boolean = false,
): Modifier = then(FocusElement(interactionSource, null, PaltaFocusRingPlacement.Inner, danger, contour))

private data class FocusElement(
    val source: InteractionSource,
    val shape: (() -> SquircleShape)?,
    val placement: PaltaFocusRingPlacement,
    val danger: Boolean,
    val contour: FocusRingContour? = null,
) : ModifierNodeElement<FocusNode>() {
    override fun create() = FocusNode(this)
    override fun update(node: FocusNode) = node.update(this)
}

private class FocusNode(private var element: FocusElement) :
    Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    private var focused by mutableStateOf(false)
    private var collector: Job? = null
    private val outline by lazy(LazyThreadSafetyMode.NONE) { SquirclePath() }
    private val customPath by lazy(LazyThreadSafetyMode.NONE) { newPath() }
    private var stroke = Stroke()

    override fun onAttach() = collectFocus()

    private fun collectFocus() {
        collector = coroutineScope.launch {
            element.source.interactions.collect {
                when (it) {
                    is FocusInteraction.Focus -> focused = true
                    is FocusInteraction.Unfocus -> focused = false
                }
            }
        }
    }

    override fun onDetach() = reset()

    private fun reset() {
        collector?.cancel()
        collector = null
        focused = false
    }

    fun update(next: FocusElement) {
        val restart = next.source !== element.source
        element = next
        if (restart && isAttached) {
            reset()
            collectFocus()
        }
    }

    override fun ContentDrawScope.draw() {
        drawContent()
        val colors = currentValueOf(LocalPaltaColors)
        if (!focused || currentValueOf(LocalInputModeManager).inputMode != InputMode.Keyboard) return
        val gap = 2.dp.roundToPx()
        val width = gap.coerceAtLeast(1).toFloat()
        if (stroke.width != width) stroke = Stroke(width)
        val offset = when (element.placement) {
            PaltaFocusRingPlacement.Outer -> gap + width / 2f
            PaltaFocusRingPlacement.Inner -> -width / 2f
        }
        val custom = element.contour
        val path = if (custom != null) {
            customPath.rewind()
            with(custom) { build(customPath, offset) }
            customPath
        } else {
            outline.update(this, checkNotNull(element.shape)(), offset)
            outline.path
        }
        drawPath(path, if (element.danger) colors.focusDanger else colors.focus, style = stroke)
    }
}
