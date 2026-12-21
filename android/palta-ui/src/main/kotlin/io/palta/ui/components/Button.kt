package io.palta.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.theme.PaltaColors
import io.palta.ui.theme.PaltaShadowLayer
import io.palta.ui.theme.PaltaTheme

enum class ButtonVariant { Primary, Soft, Ghost, Danger, DangerSoft }

enum class ButtonSize { Default, Small, Icon }

internal val LocalButtonInWell = staticCompositionLocalOf { false }
internal val LocalButtonSkipDisabledAlpha = staticCompositionLocalOf { false }

private val Transparent = ColorProducer { Color.Transparent }

/** @throws IllegalArgumentException if [size] is [ButtonSize.Icon] and [leadingIcon] is null. */
@Composable
fun Button(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    variant: ButtonVariant = ButtonVariant.Soft,
    size: ButtonSize = ButtonSize.Default,
    leadingIcon: ImageVector? = null,
    enabled: Boolean = true,
    loading: Boolean = false,
    loadingLabel: String = "Loading",
) {
    val inWell = LocalButtonInWell.current
    val shapes = PaltaTheme.shapes
    ButtonImpl(
        label, onClick, modifier, variant, size, leadingIcon, enabled, loading, loadingLabel,
        shape = SquircleShape(if (inWell) shapes.inner else shapes.control),
        focusPlacement = if (inWell) PaltaFocusRingPlacement.Inner else PaltaFocusRingPlacement.Outer,
    )
}

private class ButtonScale {
    var value = 1f
}

private class InsetEdges {
    private var source = emptyList<PaltaShadowLayer>()
    private var insets = emptyList<PaltaShadowLayer>()

    fun from(layers: List<PaltaShadowLayer>): List<PaltaShadowLayer> {
        if (source !== layers) {
            source = layers
            insets = layers.filter { it.inset }
        }
        return insets
    }
}

private fun PaltaColors.buttonFill(variant: ButtonVariant, progress: Float): Color = when (variant) {
    ButtonVariant.Primary -> lerp(accent, actionPressed, progress)
    ButtonVariant.Soft -> lerp(control, pressed, progress)
    ButtonVariant.Ghost -> control.copy(alpha = control.alpha * progress)
    ButtonVariant.Danger -> lerp(danger.solid, Color.Black, 0.12f * progress)
    ButtonVariant.DangerSoft -> lerp(danger.tint, danger.fill, progress)
}

@Composable
internal fun ButtonImpl(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier,
    variant: ButtonVariant,
    size: ButtonSize,
    leadingIcon: ImageVector?,
    enabled: Boolean,
    loading: Boolean,
    loadingLabel: String,
    shape: SquircleShape,
    focusPlacement: PaltaFocusRingPlacement = PaltaFocusRingPlacement.Outer,
) {
    val iconOnly = size == ButtonSize.Icon
    require(!iconOnly || leadingIcon != null) { "ButtonSize.Icon needs leadingIcon" }
    val colors = PaltaTheme.colors
    val ink = ColorProducer {
        when (variant) {
            ButtonVariant.Primary -> colors.onAccent
            ButtonVariant.Soft -> colors.inkStrong
            ButtonVariant.Ghost -> colors.inkDefault
            ButtonVariant.Danger -> colors.danger.onSolid
            ButtonVariant.DangerSoft -> colors.danger.ink
        }
    }
    val source = remember { MutableInteractionSource() }
    val press = rememberPaltaPressState()
    val scale = remember { ButtonScale() }
    val interactive by rememberUpdatedState(enabled && !loading)
    val pressedScale = remember { { if (interactive) scale.value else 1f } }
    val insetEdges = if (enabled) null else remember { InsetEdges() }
    val skipDisabledAlpha = LocalButtonSkipDisabledAlpha.current
    val opacity = if (enabled || skipDisabledAlpha) Modifier else Modifier.graphicsLayer {
        alpha = 0.4f
        compositingStrategy = CompositingStrategy.ModulateAlpha
    }
    val slot = if (LocalOverlayFooter.current != null) remember { FooterSlot() } else null
    val contour = remember(slot, shape) { { slot?.shape ?: shape } }
    val root = if (slot == null) modifier else modifier.footerSlot(slot)
    val surface = root.focusRing(source, contour, focusPlacement)
        .then(opacity)
        .pressFeedback(source, press, pressedScale)
        .squircleSurface(
            contour,
            color = { colors.buttonFill(variant, if (interactive) press.progress else 0f) },
            shadow = {
                val layers = when (variant) {
                    ButtonVariant.Primary, ButtonVariant.Danger -> plateEdge
                    ButtonVariant.Soft -> controlEdge
                    ButtonVariant.Ghost, ButtonVariant.DangerSoft -> emptyList()
                }
                insetEdges?.from(layers) ?: layers
            },
        )
        .clickable(source, indication = null, enabled = enabled, role = Role.Button) {
            if (!loading) onClick()
        }
        .semantics {
            if (iconOnly) contentDescription = label
            if (loading) stateDescription = loadingLabel
        }

    val small = size == ButtonSize.Small
    val hasIcon = leadingIcon != null
    val iconSize = when (size) {
        ButtonSize.Default -> 20.dp
        ButtonSize.Small -> 16.dp
        ButtonSize.Icon -> 22.dp
    }
    Layout(
        modifier = surface,
        content = {
            if (!iconOnly) {
                val type = PaltaTheme.typography
                val style = if (small) type.subheadStrong else type.bodyStrong
                BasicText(
                    label, style = style.copy(textDirection = TextDirection.Content, textAlign = TextAlign.Center),
                    color = if (loading && !hasIcon) Transparent else ink,
                    maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
            }
            if (loading) {
                val spinnerSize = when (size) {
                    ButtonSize.Default -> 16.dp
                    ButtonSize.Small -> 14.dp
                    ButtonSize.Icon -> 18.dp
                }
                Spinner(null, size = spinnerSize, color = ink)
            } else if (leadingIcon != null) {
                PaltaIcon(leadingIcon, null, size = iconSize, tint = ink)
            }
        },
    ) { children, bounds ->
        val loose = bounds.copy(minWidth = 0, minHeight = 0)
        val padding = if (small) 14.dp else 18.dp
        val gap = if (small) 6.dp else 8.dp
        val iconSlot = if (hasIcon) iconSize + gap else 0.dp
        val reserved = (padding * 2 + iconSlot).roundToPx()
        val verticalPadding = 12.dp.roundToPx()
        val text = if (iconOnly) null else children.first().measure(
            loose.offset(horizontal = -reserved, vertical = -verticalPadding),
        )
        val glyph = if (hasIcon || loading) children.last().measure(loose) else null
        val naturalWidth = if (text == null) 40.dp.roundToPx() else text.width + reserved
        val minimum = (if (size == ButtonSize.Default) 48.dp else 40.dp).roundToPx()
        val width = bounds.constrainWidth(naturalWidth)
        val height = bounds.constrainHeight(maxOf(minimum, (text?.height ?: 0) + verticalPadding))
        scale.value = when {
            iconOnly -> 0.94f
            bounds.minWidth >= naturalWidth -> 0.985f
            else -> 0.97f
        }
        layout(width, height) {
            val start = (width - naturalWidth) / 2
            if (text != null) {
                val x = (start + (padding + iconSlot).roundToPx()).coerceAtMost(width - text.width)
                text.placeRelative(x, (height - text.height) / 2)
            }
            if (glyph != null) {
                val x = if (iconOnly || !hasIcon || width < reserved) (width - glyph.width) / 2
                else start + (padding + iconSize / 2).roundToPx() - glyph.width / 2
                glyph.placeRelative(x, (height - glyph.height) / 2)
            }
        }
    }
}
