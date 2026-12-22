package io.palta.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens

internal val FloatingShape = SquircleShape(PaltaTokens.radii.floating)

/**
 * Keep the dialog in composition and change [visible] to run both transitions.
 * [onConfirm] leaves the dialog open until the caller hides it. Cancel, back and Escape
 * call [onDismissRequest]. Tapping the scrim does nothing.
 * Predictive back requires android:enableOnBackInvokedCallback="true" in the host app manifest.
 *
 * [content] follows the body directly. Give the first child 16.dp of top padding.
 * Place rows directly on the dialog surface with a [Separator] between them.
 */
@Composable
fun AlertDialog(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    title: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    modifier: Modifier = Modifier,
    body: String? = null,
    dismissLabel: String = "Cancel",
    confirmVariant: ButtonVariant = ButtonVariant.Primary,
    confirmEnabled: Boolean = true,
    confirmLoading: Boolean = false,
    confirmLoadingLabel: String = "Loading",
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    OverlayHost(visible, onDismissRequest, OverlayKind.Dialog) { state ->
        val colors = PaltaTheme.colors
        val type = PaltaTheme.typography
        val footer = remember { OverlayFooter(PaltaTokens.radii.control) }
        val cancel = remember { FocusRequester() }
        val modes = LocalInputModeManager.current
        DialogLayout(state, modifier, title, body = {
            BasicText(
                title, Modifier.semantics { heading() },
                style = type.headline.contentAligned().copy(lineBreak = LineBreak.Heading),
                color = { colors.inkStrong },
            )
            if (body != null) {
                BasicText(
                    body, Modifier.padding(top = 8.dp),
                    style = type.body.contentAligned().copy(lineBreak = LineBreak.Paragraph),
                    color = { colors.inkMuted },
                )
            }
            if (content != null) CompositionLocalProvider(LocalRowInset provides 0.dp) { content() }
        }) {
            Column(Modifier.drawBehind {
                drawRect(colors.hairline, size = Size(size.width, hairlinePx().toFloat()))
            }.padding(20.dp)) {
                OverlayFooterRow(footer) {
                    Button(dismissLabel, onDismissRequest, Modifier.weight(1f).focusRequester(cancel))
                    Button(
                        confirmLabel, onConfirm, Modifier.weight(1f), variant = confirmVariant,
                        enabled = confirmEnabled, loading = confirmLoading, loadingLabel = confirmLoadingLabel,
                    )
                }
            }
            LaunchedEffect(state.shown) {
                if (state.shown && modes.inputMode == InputMode.Keyboard) cancel.requestFocus()
            }
        }
    }
}

@Composable
private fun DialogLayout(
    state: OverlayState,
    modifier: Modifier,
    title: String,
    body: @Composable ColumnScope.() -> Unit,
    footer: @Composable () -> Unit,
) {
    val colors = PaltaTheme.colors
    val safe = WindowInsets.safeDrawing
    var footerHeight by remember { mutableIntStateOf(0) }
    var pivot by remember { mutableStateOf(TransformOrigin.Center) }
    val layer = Modifier.graphicsLayer {
        transformOrigin = pivot
        overlayScale(state, 0.95f)
    }.then(ShadowPadding)
    // Both layouts need the same composition key to keep focus and remembered input state.
    fun interior(pin: Boolean): @Composable () -> Unit = {
        DialogInterior(layer, modifier, pin, body, footer) { footerHeight = it }
    }
    val pinned = interior(true)
    val scrolling = interior(false)
    SubcomposeLayout(
        Modifier.fillMaxSize().semantics { paneTitle = title }.drawBehind {
            val opacity = state.scrim.value * (1f - 0.5f * state.back.value)
            OverlayDrawStats.scrimAlpha = opacity
            drawRect(colors.scrim, alpha = opacity)
        },
    ) { bounds ->
        val left = safe.getLeft(this, layoutDirection)
        val top = safe.getTop(this)
        val width = bounds.maxWidth - left - safe.getRight(this, layoutDirection)
        val height = bounds.maxHeight - top - safe.getBottom(this)
        val margin = 48.dp.roundToPx()
        val w = (width - margin).coerceIn(0, 340.dp.roundToPx())
        val h = (height - margin).coerceAtLeast(0)
        val minBodyHeight = 48.dp.roundToPx()
        val pinFooter = h >= maxOf(footerHeight, 88.dp.roundToPx()) + minBodyHeight
        val side = ShadowSide.roundToPx()
        val bleedTop = ShadowTop.roundToPx()
        val bleedH = 2 * side
        val bleedV = bleedTop + ShadowBottom.roundToPx()
        val wrapper = subcompose(Unit, if (pinFooter) pinned else scrolling).single()
            .measure(Constraints(w + bleedH, w + bleedH, maxHeight = h + bleedV))
        val planeW = wrapper.width - bleedH
        val planeH = wrapper.height - bleedV
        layout(bounds.maxWidth, bounds.maxHeight) {
            pivot = TransformOrigin(0.5f, (bleedTop + planeH / 2f) / wrapper.height)
            wrapper.place(left + (width - planeW) / 2 - side, top + (height - planeH) / 2 - bleedTop)
        }
    }
}

@Composable
private fun DialogInterior(
    layer: Modifier,
    modifier: Modifier,
    pinned: Boolean,
    body: @Composable ColumnScope.() -> Unit,
    footer: @Composable () -> Unit,
    onFooterHeight: (Int) -> Unit,
) {
    val colors = PaltaTheme.colors
    val scroll = rememberScrollState()
    val surface = modifier
        .squircleSurface(FloatingShape, { colors.raised }, { floatShadow })
        .clip(FloatingShape)
        .specularRim(FloatingShape)
    Box(layer, propagateMinConstraints = true) {
        Column(if (pinned) surface else surface.verticalScroll(scroll)) {
            val main = if (pinned) Modifier.weight(1f, fill = false).verticalScroll(scroll) else Modifier
            Column(
                main.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 20.dp),
                content = body,
            )
            Column(Modifier.onSizeChanged { onFooterHeight(it.height) }) { footer() }
        }
    }
}
