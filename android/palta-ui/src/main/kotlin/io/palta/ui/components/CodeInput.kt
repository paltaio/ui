package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.keyframes
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.placeCursorAtEnd
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.AbsoluteAlignment
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsPropertyReceiver
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.maxTextLength
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import io.palta.ui.foundation.FocusRingContour
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.addSquircle
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filter

internal fun normalizeCode(text: CharSequence): String = buildString {
    for (character in text) {
        val digit = Character.digit(character, 10)
        if (digit >= 0) append(digit.digitToChar())
    }
}

internal class CodeInputTransformation(val length: Int) : InputTransformation {
    override fun SemanticsPropertyReceiver.applySemantics() {
        maxTextLength = length
    }

    override fun TextFieldBuffer.transformInput() {
        // Selection changes also run the filter. Keep ranges intact for the text toolbar.
        if (changes.changeCount == 0) return
        val limit = this@CodeInputTransformation.length
        val text = asCharSequence()
        val inserted = buildString {
            for (i in 0 until changes.changeCount) {
                val range = changes.getRange(i)
                append(text, range.start, range.end)
            }
        }
        val pasted = normalizeCode(inserted)
        val code = if (pasted.length == limit) pasted else normalizeCode(text).take(limit)
        if (!text.contentEquals(code)) replace(0, length, code)
        placeCursorAtEnd()
    }
}

private val CodeKeyboard = KeyboardOptions(
    keyboardType = KeyboardType.Number, imeAction = ImeAction.Done, autoCorrectEnabled = false,
)
private val InvisibleSelection = TextSelectionColors(Color.Transparent, Color.Transparent)
private val CellGap = 8.dp

/**
 * One numeric editor with [length] cells. [Field] supplies its accessible label and error.
 * Outside a [Field], set `hintText` in [modifier]'s semantics. Avoid `contentDescription` on
 * editable text because it can replace the spoken value.
 *
 * @throws IllegalArgumentException if [length] is outside `1..6`.
 */
@Composable
fun CodeInput(
    state: TextFieldState,
    modifier: Modifier = Modifier,
    length: Int = 6,
    invalid: Boolean = false,
    enabled: Boolean = true,
    onKeyboardAction: KeyboardActionHandler? = null,
) {
    require(length in 1..6) { "CodeInput length must be 1..6" }
    val field = LocalFieldSemantics.current
    val invalidNow = invalid || field?.error != null
    val source = remember { MutableInteractionSource() }
    LaunchedEffect(state) {
        snapshotFlow { state.selection }.collect { selection ->
            if (selection.collapsed && selection.start != state.text.length) {
                state.edit { placeCursorAtEnd() }
            }
        }
    }
    CompositionLocalProvider(LocalTextSelectionColors provides InvisibleSelection) {
        BasicTextField(
            state, modifier.fieldSemantics(field), enabled = enabled,
            inputTransformation = remember(length) { CodeInputTransformation(length) },
            textStyle = PaltaTheme.typography.headline.copy(color = Color.Transparent, textDirection = TextDirection.Ltr),
            keyboardOptions = CodeKeyboard, onKeyboardAction = onKeyboardAction,
            lineLimits = TextFieldLineLimits.SingleLine, interactionSource = source,
            cursorBrush = SolidColor(Color.Unspecified),
            decorator = { inner ->
                val maxWidth = 64.dp * length + CellGap * (length - 1)
                Box(Modifier.wrapContentWidth(Alignment.Start).widthIn(max = maxWidth).fillMaxWidth()) {
                    CodeCells(normalizeCode(state.text).take(length), length, source, invalidNow, enabled)
                    Box(
                        Modifier.matchParentSize().graphicsLayer { alpha = 0f },
                        contentAlignment = AbsoluteAlignment.CenterLeft,
                    ) {
                        inner()
                    }
                }
            },
        )
    }
}

@Composable
private fun Modifier.rejectShake(invalid: Boolean): Modifier {
    val current by rememberUpdatedState(invalid)
    val haptics = rememberPaltaHaptics()
    val shake = remember { Animatable(0f) }
    LaunchedEffect(haptics) {
        snapshotFlow { current }.drop(1).filter { it }.collectLatest {
            haptics.perform(PaltaHaptic.Reject)
            shake.snapTo(0f)
            shake.animateTo(0f, keyframes {
                durationMillis = 360
                -6f at 72
                5f at 144
                -3f at 216
                2f at 288
            })
        }
    }
    return graphicsLayer { translationX = shake.value.dp.toPx() }
}

@Composable
private fun CodeCells(
    digits: String,
    length: Int,
    source: MutableInteractionSource,
    invalid: Boolean,
    enabled: Boolean,
) {
    val focused by source.collectIsFocusedAsState()
    val active = minOf(digits.length, length - 1)
    val danger = inputFade(invalid)
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.control)
    val style = PaltaTheme.typography.headline.merge(TextStyle(fontFeatureSettings = "tnum"))
    val lineHeight = with(LocalDensity.current) { PaltaTheme.typography.headline.lineHeight.toDp() }
    val contour = FocusRingContour { target, offset ->
        val gap = CellGap.roundToPx()
        val span = size.width.toInt() + gap
        val left = span * active / length
        val right = span * (active + 1) / length - gap
        val outset = 2.dp.roundToPx() - offset
        val radius = shape.topStart.toPx() + outset
        target.addSquircle(
            left - outset, -outset, right + outset, size.height + outset,
            radius, radius, radius, radius, shape.smoothing,
        )
    }
    Layout(
        modifier = Modifier.fillMaxWidth().height(max(56.dp, lineHeight + 8.dp))
            .clearAndSetSemantics {}.disabledOpacity(enabled).rejectShake(invalid)
            .focusRing(source, contour, danger = invalid),
        content = {
            repeat(length) { index ->
                val selected = enabled && focused && index == active
                val digit = digits.getOrNull(index)
                val caret = if (!selected || digit != null) Modifier else Modifier.drawBehind {
                    val bar = Size(2.dp.toPx(), (lineHeight - 4.dp).toPx())
                    drawRoundRect(
                        colors.inkStrong, topLeft = Offset(center.x - bar.width / 2, center.y - bar.height / 2),
                        size = bar, cornerRadius = CornerRadius(1.dp.toPx()),
                    )
                }
                Box(Modifier.inputWell(shape, selected, danger).then(caret), contentAlignment = Alignment.Center) {
                    if (digit != null) BasicText(digit.toString(), style = style, color = { colors.inkStrong })
                }
            }
        },
    ) { children, bounds ->
        // Split at cumulative pixel boundaries to keep every gap equal, including in RTL.
        val gap = CellGap.roundToPx()
        val span = bounds.maxWidth + gap
        val cells = children.mapIndexed { index, child ->
            val width = span * (index + 1) / length - span * index / length - gap
            child.measure(Constraints.fixed(width.coerceAtLeast(0), bounds.maxHeight))
        }
        layout(bounds.maxWidth, bounds.maxHeight) {
            cells.forEachIndexed { index, cell -> cell.place(span * index / length, 0) }
        }
    }
}
