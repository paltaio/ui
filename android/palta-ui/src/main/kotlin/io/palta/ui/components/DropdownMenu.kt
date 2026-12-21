package io.palta.ui.components

import android.view.View
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.dismiss
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.roundToInt

private val ItemShape = SquircleShape(PaltaTokens.radii.menuItem)

internal class DropdownMenuScope(dismiss: State<() -> Unit>) {
    val onDismissRequest by dismiss
}

internal val LocalDropdownMenu = staticCompositionLocalOf<DropdownMenuScope?> { null }

internal fun menuAnchorInDialog(anchor: Rect, hostOrigin: Offset, dialogOrigin: Offset): Rect =
    anchor.translate(hostOrigin - dialogOrigin)

private fun View.windowOrigin(): Offset {
    val screen = IntArray(2)
    val window = IntArray(2)
    getLocationOnScreen(screen)
    getLocationInWindow(window)
    return Offset((screen[0] - window[0]).toFloat(), (screen[1] - window[1]).toFloat())
}

/**
 * Keep the menu composed while changing [visible]. Pass the opener's bounds in window pixels,
 * captured with `Modifier.onGloballyPositioned { anchor = it.boundsInWindow() }`.
 * Choosing an item, pressing outside, back and Escape request dismissal.
 * Predictive back requires android:enableOnBackInvokedCallback="true" in the host app manifest.
 */
@Composable
fun DropdownMenu(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    anchorBounds: Rect,
    modifier: Modifier = Modifier,
    content: @Composable ColumnScope.() -> Unit,
) {
    val host = LocalView.current
    val anchor by rememberUpdatedState(anchorBounds)
    val dismiss = rememberUpdatedState(onDismissRequest)
    OverlayHost(visible, onDismissRequest, OverlayKind.Menu) { state ->
        val scope = remember { DropdownMenuScope(dismiss) }
        val origin = remember(host) { host.windowOrigin() }
        var dialogOrigin by remember { mutableStateOf(Offset.Zero) }
        var pivot by remember { mutableStateOf(TransformOrigin.Center) }
        val safe = WindowInsets.safeDrawing
        val colors = PaltaTheme.colors
        val modes = LocalInputModeManager.current
        val focus = remember { FocusRequester() }
        LaunchedEffect(state.shown) {
            if (state.shown && modes.inputMode == InputMode.Keyboard) focus.requestFocus()
        }
        Box(Modifier.fillMaxSize().pointerInput(state) {
            awaitEachGesture {
                awaitFirstDown().consume()
                state.requestDismiss()
            }
        })
        Layout(
            modifier = Modifier.fillMaxSize().onPlaced { dialogOrigin = it.positionOnScreen() },
            content = {
                val layer = Modifier.graphicsLayer {
                    transformOrigin = pivot
                    overlayScale(state, 0.92f)
                }.then(ShadowPadding)
                Box(layer, propagateMinConstraints = true) {
                    CompositionLocalProvider(LocalDropdownMenu provides scope) {
                        Column(
                            modifier.semantics {
                                isTraversalGroup = true
                                dismiss {
                                    state.requestDismiss()
                                    true
                                }
                            }.squircleSurface(FloatingShape, { colors.raised }, { floatShadow })
                                .clip(FloatingShape)
                                .specularRim(FloatingShape)
                                .verticalScroll(rememberScrollState())
                                .focusRequester(focus)
                                .padding(8.dp),
                            content = content,
                        )
                    }
                }
            },
        ) { children, bounds ->
            val rect = menuAnchorInDialog(anchor, origin, dialogOrigin)
            val margin = 16.dp.roundToPx()
            val gap = 4.dp.roundToPx()
            val left = safe.getLeft(this, layoutDirection) + margin
            val right = (bounds.maxWidth - safe.getRight(this, layoutDirection) - margin).coerceAtLeast(left)
            val top = safe.getTop(this) + margin
            val bottom = (bounds.maxHeight - safe.getBottom(this) - margin).coerceAtLeast(top)
            val below = (rect.bottom.roundToInt() + gap).coerceIn(top, bottom)
            val above = (rect.top.roundToInt() - gap).coerceIn(top, bottom)
            val child = children.single()
            val maxWidth = minOf(280.dp.roundToPx(), right - left)
            val side = ShadowSide.roundToPx()
            val bleedTop = ShadowTop.roundToPx()
            val bleedH = 2 * side
            val bleedV = bleedTop + ShadowBottom.roundToPx()
            val width = (child.maxIntrinsicWidth(Constraints.Infinity) - bleedH)
                .coerceIn(minOf(200.dp.roundToPx(), maxWidth), maxWidth)
            val wrapper = child.measure(
                Constraints(width + bleedH, width + bleedH, maxHeight = maxOf(bottom - below, above - top) + bleedV),
            )
            val planeHeight = wrapper.height - bleedV
            val xLeft = rect.left.roundToInt()
            val xRight = rect.right.roundToInt() - width
            val rtl = layoutDirection == LayoutDirection.Rtl
            val range = left..right - width
            val alignRight = if (rtl) xRight in range else xLeft !in range
            val x = (if (alignRight) xRight else xLeft).coerceIn(range)
            val flip = planeHeight > bottom - below
            val y = if (flip) above - planeHeight else below
            layout(bounds.maxWidth, bounds.maxHeight) {
                pivot = TransformOrigin(
                    (side + if (alignRight) width else 0) / wrapper.width.toFloat(),
                    (bleedTop + if (flip) planeHeight else 0) / wrapper.height.toFloat(),
                )
                wrapper.place(x - side, y - bleedTop)
            }
        }
    }
}

/** In a [DropdownMenu], choosing this item calls [onClick] before requesting dismissal. */
@Composable
fun DropdownMenuItem(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    leadingIcon: ImageVector? = null,
    destructive: Boolean = false,
    enabled: Boolean = true,
) {
    val menu = LocalDropdownMenu.current
    val colors = PaltaTheme.colors
    val source = remember { MutableInteractionSource() }
    val press = rememberPaltaPressState()
    fun ink(icon: Boolean) = when {
        !enabled -> colors.inkFaint
        destructive -> colors.danger.ink
        icon -> colors.inkDefault
        else -> colors.inkStrong
    }
    Row(
        modifier.fillMaxWidth()
            .focusRing(source, ItemShape, PaltaFocusRingPlacement.Inner)
            .pressFeedback(source, press, pressedScale = 1f)
            .squircleSurface(ItemShape, color = {
                colors.pressed.copy(alpha = if (enabled) colors.pressed.alpha * press.progress else 0f)
            })
            .clickable(source, indication = null, enabled = enabled, role = Role.Button) {
                onClick()
                menu?.onDismissRequest?.invoke()
            }
            .heightIn(min = 48.dp)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leadingIcon != null) PaltaIcon(leadingIcon, null, size = 20.dp, tint = { ink(true) })
        BasicText(
            label,
            style = PaltaTheme.typography.body.contentAligned().copy(lineBreak = LineBreak.Heading),
            color = { ink(false) },
            maxLines = 2, overflow = TextOverflow.Ellipsis,
        )
    }
}
