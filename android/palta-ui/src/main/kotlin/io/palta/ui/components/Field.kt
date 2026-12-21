package io.palta.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.dp
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt

internal data class FieldSemantics(val label: String, val error: String?)

internal val LocalFieldSemantics = staticCompositionLocalOf<FieldSemantics?> { null }

internal fun Modifier.fieldSemantics(field: FieldSemantics?): Modifier =
    if (field == null) this else semantics {
        hintText = field.label
        field.error?.let { error(it) }
    }

private data class FieldNote(val text: String, val isError: Boolean)

private val Balanced = LineBreak(
    strategy = LineBreak.Strategy.Balanced,
    strictness = LineBreak.Strictness.Default,
    wordBreak = LineBreak.WordBreak.Default,
)

internal class FirstLine {
    var center = 0
}

/**
 * Labels one [Input] or [CodeInput]. An [error] replaces the [hint] and marks the control invalid.
 * Other content gets only a visual label and must provide its own accessible name.
 */
@Composable
fun Field(
    label: String,
    modifier: Modifier = Modifier,
    hint: String? = null,
    error: String? = null,
    content: @Composable () -> Unit,
) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    val easing = PaltaTheme.motion.pressReleaseEasing
    val isError = error != null
    val note = (error ?: hint)?.let { FieldNote(it, isError) }
    Column(modifier.fillMaxWidth()) {
        BasicText(
            label, Modifier.clearAndSetSemantics {}.padding(bottom = 6.dp),
            style = type.secondaryStrong.contentAligned().copy(lineBreak = Balanced),
            color = { if (isError) colors.danger.ink else colors.inkMuted },
        )
        CompositionLocalProvider(LocalFieldSemantics provides FieldSemantics(label, error), content = content)
        AnimatedContent(
            targetState = note,
            modifier = Modifier.fillMaxWidth(),
            transitionSpec = {
                fadeIn(tween(140)) togetherWith fadeOut(tween(90)) using
                    SizeTransform(clip = true) { _, _ -> tween(140, easing = easing) }
            },
        ) { line ->
            if (line != null) {
                val firstLine = remember(line) { FirstLine() }
                val semantics = when {
                    line != note -> Modifier.clearAndSetSemantics {}
                    line.isError -> Modifier.semantics { liveRegion = LiveRegionMode.Polite }
                    else -> Modifier
                }
                Row(
                    Modifier.fillMaxWidth().padding(top = 6.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    if (line.isError) {
                        PaltaIcon(
                            PaltaIcons.WarningCircle, null,
                            Modifier.alignBy { (it.measuredHeight + 1) / 2 },
                            size = 16.dp, tint = { colors.danger.ink },
                        )
                    }
                    BasicText(
                        line.text, semantics.alignBy { firstLine.center },
                        style = type.secondary.contentAligned().copy(lineBreak = Balanced),
                        color = { if (line.isError) colors.danger.ink else colors.inkMuted },
                        onTextLayout = {
                            firstLine.center = ((it.getLineTop(0) + it.getLineBottom(0)) / 2).roundToInt()
                        },
                    )
                }
            }
        }
    }
}
