package io.palta.ui.components

import android.view.View
import android.view.Window
import android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.activity.compose.PredictiveBackHandler
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.layout.HorizontalAlignmentLine
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measured
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.ParentDataModifierNode
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import androidx.navigationevent.compose.LocalNavigationEventDispatcherOwner
import androidx.navigationevent.findViewTreeNavigationEventDispatcherOwner
import io.palta.ui.R
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.theme.PaltaMotion
import io.palta.ui.theme.PaltaTheme
import kotlin.coroutines.coroutineContext
import kotlin.math.roundToInt
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

internal enum class OverlayKind { Dialog, Sheet, Menu }

// The offscreen layer must include the shadow while its alpha is below one.
internal val ShadowSide = 48.dp
internal val ShadowTop = 36.dp
internal val ShadowBottom = 60.dp
internal val ShadowPadding = Modifier.padding(ShadowSide, ShadowTop, ShadowSide, ShadowBottom)

internal object OverlayDrawStats {
    var presence = 0f
    var back = 0f
    var scrimAlpha = 0f
}

internal fun GraphicsLayerScope.overlayScale(state: OverlayState, start: Float) {
    val presence = state.presence.value
    val back = state.back.value
    OverlayDrawStats.presence = presence
    OverlayDrawStats.back = back
    scaleX = (start + (1f - start) * presence) * (1f - 0.05f * back)
    scaleY = scaleX
    alpha = (presence / 0.4f).coerceIn(0f, 1f)
}

@Stable
internal class OverlayState(
    private val scope: CoroutineScope,
    private val motion: PaltaMotion,
    visible: State<Boolean>,
    private val dismiss: State<() -> Unit>,
) {
    val presence = Animatable(0f)
    val scrim = Animatable(0f)
    val back = Animatable(0f)
    val shown by visible
    val mounted by derivedStateOf { shown || presence.value > 0f || scrim.value > 0f || presence.isRunning }
    var toastDrawn by mutableStateOf(false)
    var exitVelocity = 0f
    private var pending = false

    private fun takeVelocity() = exitVelocity.also { exitVelocity = 0f }

    fun requestDismiss() {
        if (!shown || pending) return
        pending = true
        dismiss.value()
        scope.launch {
            withFrameNanos { }
            pending = false
            if (shown) {
                launch { back.animateTo(0f, motion.sheet.toSpringSpec()) }
                presence.animateTo(1f, motion.sheet.toSpringSpec(), initialVelocity = takeVelocity())
            }
        }
    }

    suspend fun transition(kind: OverlayKind, opening: Boolean) {
        if (!opening && !mounted) {
            back.snapTo(0f)
            return
        }
        // The caller can hide the overlay in the same frame that the spring back to open starts.
        if (!opening) back.stop()
        val target = if (opening) 1f else 0f
        val velocity = takeVelocity()
        if (kind == OverlayKind.Sheet && coroutineContext[MotionDurationScale]?.scaleFactor == 0f) {
            presence.snapTo(target)
            back.snapTo(0f)
            return
        }
        val spec = if (kind == OverlayKind.Sheet) {
            motion.sheet.toSpringSpec<Float>()
        } else if (opening) {
            motion.release.toSpringSpec<Float>()
        } else {
            tween(if (kind == OverlayKind.Dialog) 200 else 220, easing = motion.pressReleaseEasing)
        }
        coroutineScope {
            if (kind == OverlayKind.Dialog) launch {
                scrim.animateTo(target, tween(280, easing = motion.pressReleaseEasing))
                if (!opening) OverlayDrawStats.scrimAlpha = 0f
            }
            if (opening && back.value != 0f) launch { back.animateTo(0f, motion.sheet.toSpringSpec()) }
            // If the caller ignores a dismiss request, requestDismiss replaces this spring while the scrim is still entering.
            launch { presence.animateTo(target, spec, initialVelocity = velocity) }
        }
        if (!opening) back.snapTo(0f)
    }
}

internal class OverlayRegistry {
    val overlays = mutableStateListOf<OverlayState>()
    val hosts = mutableStateListOf<ToastEntry>()
    val bars = mutableStateListOf<ScreenBar>()
    val target get() = overlays.lastOrNull { it.mounted }
    val drawing get() = overlays.lastOrNull { it.mounted && it.toastDrawn }
}

internal fun View.overlayRegistry(): OverlayRegistry {
    val id = R.id.palta_ui_overlay_registry
    return getTag(id) as? OverlayRegistry ?: OverlayRegistry().also { setTag(id, it) }
}

@Composable
internal fun OverlayHost(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    kind: OverlayKind,
    content: @Composable (OverlayState) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val motion = PaltaTheme.motion
    val shown = rememberUpdatedState(visible)
    val dismiss = rememberUpdatedState(onDismissRequest)
    val state = remember { OverlayState(scope, motion, shown, dismiss) }
    LaunchedEffect(visible) { state.transition(kind, visible) }
    if (!state.mounted) return

    val direction = LocalLayoutDirection.current
    val host = LocalView.current.context.findActivity()?.window
    val registry = host?.decorView?.overlayRegistry()
    DisposableEffect(registry, state) {
        registry?.overlays?.add(state)
        onDispose { registry?.overlays?.remove(state) }
    }
    Dialog(
        onDismissRequest = state::requestDismiss,
        properties = DialogProperties(
            dismissOnBackPress = true,
            dismissOnClickOutside = false,
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
            scrimAlpha = 0f,
        ),
    ) {
        val view = LocalView.current
        OverlayWindow(host, state.shown)
        CompositionLocalProvider(
            LocalLayoutDirection provides direction,
            LocalButtonInWell provides false,
            LocalButtonSkipDisabledAlpha provides false,
            LocalFieldSemantics provides null,
            LocalOverlayFooter provides null,
            LocalRowInset provides 16.dp,
            LocalScreenTabs provides null,
            LocalOnBackPressedDispatcherOwner provides checkNotNull(view.findViewTreeOnBackPressedDispatcherOwner()),
            LocalNavigationEventDispatcherOwner provides checkNotNull(view.findViewTreeNavigationEventDispatcherOwner()),
        ) {
            PredictiveBackHandler(enabled = state.shown) { progress ->
                try {
                    progress.collect { state.back.snapTo(it.progress) }
                } catch (cancelled: CancellationException) {
                    if (state.shown) scope.launch { state.back.animateTo(0f, motion.sheet.toSpringSpec()) }
                    throw cancelled
                }
                state.requestDismiss()
            }
            val root = Modifier.fillMaxSize()
            Box(root) {
                Box(if (state.shown) root else root.clearAndSetSemantics {}) { content(state) }
                if (registry != null) OverlayToast(registry, state)
            }
        }
    }
}

@Composable
private fun OverlayWindow(host: Window?, shown: Boolean) {
    val colors = PaltaTheme.colors
    val view = LocalView.current
    val window = (view.parent as? DialogWindowProvider)?.window ?: return
    val focus = LocalFocusManager.current
    val keyboard = LocalSoftwareKeyboardController.current
    fun mirror(dark: Boolean) {
        val bars = WindowCompat.getInsetsController(window, view)
        bars.isAppearanceLightStatusBars = !dark
        bars.isAppearanceLightNavigationBars = !dark
    }
    SideEffect {
        window.setWindowAnimations(0)
        if (host != null) {
            window.isStatusBarContrastEnforced = host.isStatusBarContrastEnforced
            window.isNavigationBarContrastEnforced = host.isNavigationBarContrastEnforced
        }
        mirror(colors.isDark)
        if (shown) window.clearFlags(FLAG_NOT_TOUCHABLE) else window.addFlags(FLAG_NOT_TOUCHABLE)
    }
    LaunchedEffect(window, colors) { snapshotFlow { colors.isDark }.collect { mirror(it) } }
    LaunchedEffect(shown) {
        if (!shown) {
            focus.clearFocus()
            keyboard?.hide()
        }
    }
}

@Stable
internal class OverlayFooter(outerRadius: Dp) {
    var outerRadius by mutableStateOf(outerRadius)
}

internal val LocalOverlayFooter = staticCompositionLocalOf<OverlayFooter?> { null }

internal class FooterSlot {
    var shape: SquircleShape? by mutableStateOf(null)
}

private class FooterData {
    var weight = 0f
    var fill = true
    var alignment: Alignment.Vertical = Alignment.CenterVertically
    var slot: FooterSlot? = null
}

private data class FooterElement(
    val weight: Float? = null,
    val fill: Boolean = true,
    val alignment: Alignment.Vertical? = null,
    val slot: FooterSlot? = null,
) : ModifierNodeElement<FooterNode>() {
    override fun create() = FooterNode(this)
    override fun update(node: FooterNode) {
        node.element = this
    }
}

private class FooterNode(var element: FooterElement) : Modifier.Node(), ParentDataModifierNode {
    override fun Density.modifyParentData(parentData: Any?): Any {
        val data = parentData as? FooterData ?: FooterData()
        element.slot?.let { data.slot = it }
        element.weight?.let {
            data.weight = it
            data.fill = element.fill
        }
        element.alignment?.let { data.alignment = it }
        return data
    }
}

internal fun Modifier.footerSlot(slot: FooterSlot): Modifier = then(FooterElement(slot = slot))

private object FooterRowScope : RowScope {
    override fun Modifier.weight(weight: Float, fill: Boolean): Modifier {
        require(weight > 0f)
        return then(FooterElement(weight.coerceAtMost(Float.MAX_VALUE), fill))
    }

    override fun Modifier.align(alignment: Alignment.Vertical) = then(FooterElement(alignment = alignment))
    override fun Modifier.alignBy(alignmentLine: HorizontalAlignmentLine) = align(Alignment.CenterVertically)
    override fun Modifier.alignByBaseline() = align(Alignment.CenterVertically)
    override fun Modifier.alignBy(alignmentLineBlock: (Measured) -> Int) = align(Alignment.CenterVertically)
}

/** A row of footer buttons. alignBy and alignByBaseline center the button vertically. */
@Composable
internal fun OverlayFooterRow(footer: OverlayFooter, content: @Composable RowScope.() -> Unit) {
    val control = PaltaTheme.shapes.control
    Layout(content = {
        CompositionLocalProvider(LocalOverlayFooter provides footer) { FooterRowScope.content() }
    }) { children, bounds ->
        val gap = 8.dp.roundToPx()
        val data = children.map { it.parentData as? FooterData ?: FooterData() }
        val items = arrayOfNulls<Placeable>(children.size)
        val spacing = gap * (children.size - 1).coerceAtLeast(0)
        var remaining = (bounds.maxWidth - spacing).coerceAtLeast(0)
        var weight = 0.0
        val loose = bounds.copy(minWidth = 0, minHeight = 0)
        for (i in children.indices) {
            if (data[i].weight > 0f && bounds.hasBoundedWidth) {
                weight += data[i].weight
            } else {
                val item = children[i].measure(loose.copy(maxWidth = remaining))
                items[i] = item
                remaining -= item.width
            }
        }
        for (i in children.indices) {
            if (items[i] != null) continue
            val share = (remaining * (data[i].weight / weight)).roundToInt().coerceIn(0, remaining)
            items[i] = children[i].measure(loose.copy(minWidth = if (data[i].fill) share else 0, maxWidth = share))
            remaining -= share
            weight -= data[i].weight
        }
        val height = bounds.constrainHeight(items.maxOfOrNull { checkNotNull(it).height } ?: 0)
        val width = bounds.constrainWidth(spacing + items.sumOf { checkNotNull(it).width })
        layout(width, height) {
            var x = 0
            for (i in items.indices) {
                val item = checkNotNull(items[i])
                val y = data[i].alignment.align(item.height, height)
                val bottom = y + item.height == height
                data[i].slot?.shape = SquircleShape(
                    control, control,
                    if (bottom && x + item.width == width) footer.outerRadius else control,
                    if (bottom && x == 0) footer.outerRadius else control,
                )
                item.placeRelative(x, y)
                x += item.width + gap
            }
        }
    }
}
