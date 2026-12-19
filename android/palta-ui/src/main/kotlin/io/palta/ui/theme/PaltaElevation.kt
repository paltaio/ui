package io.palta.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.structuralEqualityPolicy
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import io.palta.ui.tokens.PaltaTokens

@Immutable
class PaltaShadowLayer internal constructor(
    val x: Dp,
    val y: Dp,
    val blur: Dp,
    val spread: Dp,
    val inset: Boolean,
    val color: Color,
)

private fun List<PaltaTokens.Layer>.toLayers(): List<PaltaShadowLayer> = buildList(size) {
    for (layer in this@toLayers) {
        add(with(layer) { PaltaShadowLayer(x, y, blur, spread, inset, color) })
    }
}

private class Shadows(tokens: PaltaTokens.Elevation) {
    val controlEdge = tokens.controlEdge.toLayers()
    val plateEdge = tokens.plateEdge.toLayers()
    val thumbShadow = tokens.thumbShadow.toLayers()
    val switchThumbShadow = tokens.switchThumbShadow.toLayers()
    val groupShadow = tokens.groupShadow.toLayers()
    val floatShadow = tokens.floatShadow.toLayers()
}

private val shadows = PaltaAppearance.entries.associateWith { Shadows(it.tokens.elevation) }

private fun shadowState(layers: List<PaltaShadowLayer>) =
    mutableStateOf(layers, structuralEqualityPolicy())

@Stable
class PaltaElevation private constructor(initial: Shadows) {
    internal constructor(appearance: PaltaAppearance) : this(shadows.getValue(appearance))

    private val controlEdgeState = shadowState(initial.controlEdge)
    private val plateEdgeState = shadowState(initial.plateEdge)
    private val thumbShadowState = shadowState(initial.thumbShadow)
    private val switchThumbShadowState = shadowState(initial.switchThumbShadow)
    private val groupShadowState = shadowState(initial.groupShadow)
    private val floatShadowState = shadowState(initial.floatShadow)

    val controlEdge: List<PaltaShadowLayer> by controlEdgeState
    val plateEdge: List<PaltaShadowLayer> by plateEdgeState
    val thumbShadow: List<PaltaShadowLayer> by thumbShadowState
    val switchThumbShadow: List<PaltaShadowLayer> by switchThumbShadowState
    val groupShadow: List<PaltaShadowLayer> by groupShadowState
    val floatShadow: List<PaltaShadowLayer> by floatShadowState

    internal fun update(appearance: PaltaAppearance) {
        val next = shadows.getValue(appearance)
        controlEdgeState.value = next.controlEdge
        plateEdgeState.value = next.plateEdge
        thumbShadowState.value = next.thumbShadow
        switchThumbShadowState.value = next.switchThumbShadow
        groupShadowState.value = next.groupShadow
        floatShadowState.value = next.floatShadow
    }
}
