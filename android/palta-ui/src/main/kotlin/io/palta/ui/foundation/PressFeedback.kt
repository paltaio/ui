package io.palta.ui.foundation

import android.view.ViewConfiguration
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.node.LayoutModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.unit.Constraints
import io.palta.ui.theme.defaultMotion
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Stable
class PaltaPressState internal constructor() {
    private val fill = mutableFloatStateOf(0f)
    val progress: Float get() = fill.floatValue
    internal var activeJobs = 0

    internal fun update(value: Float) {
        fill.floatValue = value
    }
}

@Composable
fun rememberPaltaPressState(): PaltaPressState = remember { PaltaPressState() }

fun Modifier.pressFeedback(
    interactionSource: InteractionSource,
    state: PaltaPressState,
    pressedScale: Float = 1f,
): Modifier = then(PressElement(interactionSource, state, pressedScale))

internal fun Modifier.pressFeedback(
    interactionSource: InteractionSource,
    state: PaltaPressState,
    pressedScale: () -> Float,
): Modifier = then(PressElement(interactionSource, state, 1f, pressedScale))

private data class PressElement(
    val source: InteractionSource,
    val state: PaltaPressState,
    val pressedScale: Float,
    val scaleProvider: (() -> Float)? = null,
) : ModifierNodeElement<PressNode>() {
    override fun create() = PressNode(this)
    override fun update(node: PressNode) = node.update(this)
}

private fun CoroutineScope.tracked(state: PaltaPressState, block: suspend CoroutineScope.() -> Unit) =
    launch(start = CoroutineStart.UNDISPATCHED) {
        state.activeJobs++
        try {
            block()
        } finally {
            state.activeJobs--
        }
    }

private class PressNode(private var element: PressElement) : Modifier.Node(), LayoutModifierNode {
    private val activePresses = mutableSetOf<PressInteraction.Press>()
    private var collector: Job? = null
    private var scale by mutableStateOf(Animatable(1f))
    private var holdMillis = 0L

    override fun onAttach() {
        holdMillis = ViewConfiguration.getPressedStateDuration().toLong()
        collectPresses()
    }

    private fun collectPresses() {
        val (source, state, fixedScale, scaleProvider) = element
        val motion = defaultMotion
        val compression = scale
        collector = coroutineScope.tracked(state) {
            val fill = Animatable(0f)
            var pressedScale = fixedScale
            var hold: Job? = null
            var fade: Job? = null
            source.interactions.collect { interaction ->
                val wasPressed = activePresses.isNotEmpty()
                when (interaction) {
                    is PressInteraction.Press -> activePresses.add(interaction)
                    is PressInteraction.Release -> activePresses.remove(interaction.press)
                    is PressInteraction.Cancel -> activePresses.remove(interaction.press)
                }
                if (wasPressed == activePresses.isNotEmpty()) return@collect
                if (!wasPressed) {
                    pressedScale = scaleProvider?.invoke() ?: fixedScale
                    hold?.cancel()
                    fade?.cancel()
                    fill.snapTo(1f)
                    state.update(fill.value)
                    hold = tracked(state) { delay(holdMillis) }
                    if (pressedScale != 1f) tracked(state) {
                        compression.animateTo(pressedScale, tween(90, easing = motion.pressReleaseEasing))
                    }
                } else {
                    if (pressedScale != 1f) tracked(state) {
                        compression.animateTo(1f, motion.release.toSpringSpec())
                    }
                    fade = tracked(state) {
                        hold?.join()
                        fill.animateTo(0f, tween(motion.pressReleaseDurationMillis, easing = motion.pressReleaseEasing)) {
                            state.update(value)
                        }
                    }
                }
            }
        }
    }

    override fun onDetach() = reset()

    private fun reset() {
        collector?.cancel()
        collector = null
        activePresses.clear()
        element.state.update(0f)
        if (scale.value != 1f || scale.isRunning) scale = Animatable(1f)
    }

    fun update(next: PressElement) {
        if (isAttached) reset()
        element = next
        if (isAttached) collectPresses()
    }

    override fun MeasureScope.measure(measurable: Measurable, constraints: Constraints): MeasureResult {
        val child = measurable.measure(constraints)
        return layout(child.width, child.height) {
            if (element.scaleProvider == null && element.pressedScale == 1f) {
                child.place(0, 0)
            } else {
                child.placeWithLayer(0, 0) {
                    scaleX = scale.value
                    scaleY = scaleX
                }
            }
        }
    }
}
