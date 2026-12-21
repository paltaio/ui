package io.palta.ui.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicSecureTextField
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldDecorator
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.squircleInsetRing
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme

private val PasswordOptions = KeyboardOptions(autoCorrectEnabled = false, keyboardType = KeyboardType.Password)

@Composable
internal fun inputFade(active: Boolean): State<Float> = animateFloatAsState(
    if (active) 1f else 0f, tween(120, easing = PaltaTheme.motion.pressReleaseEasing),
)

internal fun Modifier.disabledOpacity(enabled: Boolean): Modifier = if (enabled) this else graphicsLayer {
    alpha = 0.4f
    compositingStrategy = CompositingStrategy.ModulateAlpha
}

@Composable
internal fun Modifier.inputWell(
    shape: SquircleShape,
    focused: Boolean,
    danger: State<Float>,
    readOnly: Boolean = false,
): Modifier {
    val colors = PaltaTheme.colors
    val lift = inputFade(focused)
    // Skia can antialias a filled path into the adjacent pixel outside the well.
    return drawWithContent { clipRect { this@drawWithContent.drawContent() } }
        .squircleSurface(shape, { if (readOnly) Color.Transparent else colors.field })
        .squircleInsetRing(shape, 1.dp) {
            val rest = colors.border
            rest.copy(alpha = rest.alpha * (1f - maxOf(lift.value, danger.value)))
        }
        .squircleInsetRing(shape, 1.5.dp) {
            val edge = lerp(colors.borderFocus, colors.danger.solid, danger.value)
            edge.copy(alpha = edge.alpha * maxOf(lift.value, danger.value))
        }
}

/**
 * Single-line text field. [Field] supplies the accessible label and error. Outside a [Field],
 * set `hintText` in [modifier]'s semantics. Avoid `contentDescription` on editable text because
 * it can replace the spoken value.
 */
@Composable
fun Input(
    state: TextFieldState,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    leadingIcon: ImageVector? = null,
    trailing: (@Composable RowScope.() -> Unit)? = null,
    enabled: Boolean = true,
    readOnly: Boolean = false,
    invalid: Boolean = false,
    password: Boolean = false,
    showPasswordLabel: String = "Show password",
    hidePasswordLabel: String = "Hide password",
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    onKeyboardAction: KeyboardActionHandler? = null,
    inputTransformation: InputTransformation? = null,
) {
    val field = LocalFieldSemantics.current
    val invalidNow = invalid || field?.error != null
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    val shape = SquircleShape(PaltaTheme.shapes.control)
    var revealed by rememberSaveable(password) { mutableStateOf(false) }
    val well = modifier.focusRing(source, shape, danger = invalidNow)
        .disabledOpacity(enabled)
        .inputWell(shape, enabled && focused, inputFade(invalidNow), readOnly)
        .fieldSemantics(field)
    val decorator = TextFieldDecorator { inner ->
        val colors = PaltaTheme.colors
        val lineHeight = with(LocalDensity.current) { PaltaTheme.typography.body.lineHeight.toDp() }
        val end = if (password || trailing != null) 4.dp else 14.dp
        Row(
            Modifier.fillMaxWidth().heightIn(min = max(48.dp, lineHeight + 16.dp))
                .padding(start = 14.dp, end = end),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (leadingIcon != null) {
                PaltaIcon(leadingIcon, null, size = 20.dp, tint = { colors.inkMuted })
            }
            Box(
                Modifier.weight(1f).padding(vertical = 8.dp),
                contentAlignment = Alignment.CenterStart, propagateMinConstraints = true,
            ) {
                if (placeholder != null && state.text.isEmpty()) {
                    BasicText(
                        placeholder, Modifier.clearAndSetSemantics {},
                        style = PaltaTheme.typography.body.contentAligned(), color = { colors.inkMuted },
                        maxLines = 1, overflow = TextOverflow.Ellipsis,
                    )
                }
                inner()
            }
            CompositionLocalProvider(
                LocalButtonInWell provides true,
                LocalButtonSkipDisabledAlpha provides !enabled,
            ) {
                trailing?.invoke(this)
                if (password) {
                    Button(
                        if (revealed) hidePasswordLabel else showPasswordLabel,
                        onClick = { revealed = !revealed },
                        variant = ButtonVariant.Ghost, size = ButtonSize.Icon,
                        leadingIcon = if (revealed) PaltaIcons.EyeOff else PaltaIcons.Eye,
                        enabled = enabled,
                    )
                }
            }
        }
    }
    InputEditor(
        state, well, source, decorator, enabled, readOnly, password, revealed,
        keyboardOptions, onKeyboardAction, inputTransformation,
    )
}

@Composable
private fun InputEditor(
    state: TextFieldState,
    modifier: Modifier,
    source: MutableInteractionSource,
    decorator: TextFieldDecorator,
    enabled: Boolean,
    readOnly: Boolean,
    password: Boolean,
    revealed: Boolean,
    keyboardOptions: KeyboardOptions,
    onKeyboardAction: KeyboardActionHandler?,
    inputTransformation: InputTransformation?,
) {
    val colors = PaltaTheme.colors
    val style = PaltaTheme.typography.body.contentAligned().copy(
        color = if (readOnly) colors.inkDefault else colors.inkStrong,
    )
    val cursor = SolidColor(colors.inkStrong)
    val selection = TextSelectionColors(colors.accent, colors.accent.copy(alpha = 0.32f))
    CompositionLocalProvider(LocalTextSelectionColors provides selection) {
        if (password) {
            BasicSecureTextField(
                state, modifier, enabled = enabled, readOnly = readOnly,
                inputTransformation = inputTransformation, textStyle = style,
                keyboardOptions = PasswordOptions.merge(keyboardOptions), onKeyboardAction = onKeyboardAction,
                interactionSource = source, cursorBrush = cursor, decorator = decorator,
                textObfuscationMode = if (revealed) TextObfuscationMode.Visible else TextObfuscationMode.System,
            )
        } else {
            BasicTextField(
                state, modifier, enabled = enabled, readOnly = readOnly,
                inputTransformation = inputTransformation, textStyle = style,
                keyboardOptions = keyboardOptions, onKeyboardAction = onKeyboardAction,
                interactionSource = source, cursorBrush = cursor, decorator = decorator,
                lineLimits = TextFieldLineLimits.SingleLine,
            )
        }
    }
}
