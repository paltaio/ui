package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.platform.LocalAccessibilityManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withTimeoutOrNull

internal class ToastMessage(val id: Long, val text: String, val tone: PaltaTone, val durationMillis: Long) {
    var announced by mutableStateOf(false)
}

internal class ToastEntry(val state: ToastHostState)

internal object ToastDrawStats {
    private val log = lazy { mutableListOf<Pair<Long, Int>>() }
    val draws by log

    fun record(window: Int) {
        if (log.isInitialized()) draws.add(System.nanoTime() to window)
    }
}

/** Holds one visible message and the three most recent waiting messages. */
@Stable
class ToastHostState {
    private var nextId = 0L
    internal var current by mutableStateOf<ToastMessage?>(null)
        private set
    internal var pending by mutableStateOf(emptyList<ToastMessage>())
        private set
    internal val presence = Animatable(0f)
    internal var leaving by mutableStateOf(false)
    internal var activeJobs = 0

    /**
     * Queues [message] from any thread. Describe the result in words because the icon is decorative.
     * @throws IllegalArgumentException if [durationMillis] is zero or negative.
     */
    @Synchronized
    fun show(message: String, tone: PaltaTone = PaltaTone.Neutral, durationMillis: Long = 3_000L) {
        require(durationMillis > 0) { "durationMillis must be positive" }
        val next = ToastMessage(nextId++, message, tone, durationMillis)
        if (current == null) current = next else pending = pending.takeLast(2) + next
    }

    @Synchronized
    fun dismissCurrent() {
        if (current != null) leaving = true
    }

    @Synchronized
    internal fun advance() {
        current = pending.firstOrNull()
        pending = pending.drop(1)
        leaving = false
    }
}

@Composable
fun rememberToastHostState(): ToastHostState = remember { ToastHostState() }

/**
 * Place `ToastHost(state, Modifier.fillMaxSize())` last in a full-window Box.
 * Without an Activity, use a separate state per host.
 */
@Composable
fun ToastHost(state: ToastHostState, modifier: Modifier = Modifier) {
    val registry = LocalView.current.context.findActivity()?.window?.decorView?.overlayRegistry()
    val entry = remember(state) { ToastEntry(state) }
    DisposableEffect(registry, entry) {
        registry?.hosts?.add(entry)
        onDispose { registry?.hosts?.remove(entry) }
    }
    val driver by remember(registry, entry) {
        derivedStateOf { registry == null || (registry.hosts.lastOrNull { it.state === state } ?: entry) === entry }
    }
    val motion = PaltaTheme.motion
    val manager = LocalAccessibilityManager.current
    LaunchedEffect(state, driver) {
        if (!driver) return@LaunchedEffect
        while (true) {
            snapshotFlow { state.current != null }.first { it }
            state.activeJobs++
            try {
                while (true) {
                    val message = state.current ?: break
                    state.leaving = false
                    if (state.presence.value != 1f) state.presence.animateTo(1f, motion.release.toSpringSpec())
                    val timeout = manager?.calculateRecommendedTimeoutMillis(
                        message.durationMillis, containsIcons = message.tone != PaltaTone.Neutral,
                        containsText = true, containsControls = false,
                    ) ?: message.durationMillis
                    withTimeoutOrNull(timeout) { snapshotFlow { state.leaving }.first { it } }
                    state.leaving = true
                    state.presence.animateTo(0f, tween(220, easing = motion.pressReleaseEasing))
                    state.advance()
                }
            } finally {
                state.activeJobs--
            }
        }
    }
    ToastLayer(state, registry, modifier, entry)
}

@Composable
internal fun OverlayToast(registry: OverlayRegistry, overlay: OverlayState) {
    val host = registry.hosts.lastOrNull() ?: return
    val target = registry.target === overlay
    if (!target && registry.drawing !== overlay) return
    DisposableEffect(overlay) { onDispose { overlay.toastDrawn = false } }
    LaunchedEffect(overlay) { withFrameNanos { overlay.toastDrawn = true } }
    ToastLayer(host.state, registry, Modifier.fillMaxSize(), overlay = overlay)
}

@Composable
private fun ToastLayer(
    state: ToastHostState,
    registry: OverlayRegistry?,
    modifier: Modifier,
    entry: ToastEntry? = null,
    overlay: OverlayState? = null,
) {
    val safe = WindowInsets.safeDrawing
    val nav = WindowInsets.navigationBars
    val ime = WindowInsets.ime
    val message = state.current ?: return
    if (entry != null && registry?.drawing != null) return
    val target = registry?.target === overlay
    val plane: @Composable () -> Unit = { ToastPlane(state, message, target) }
    // Registration changes during apply. Select the surviving host before this frame is placed.
    SubcomposeLayout(modifier.semantics {
        isTraversalGroup = true
        traversalIndex = 1f
    }) { bounds ->
        if (entry != null && registry != null && registry.hosts.lastOrNull() !== entry) {
            return@SubcomposeLayout layout(bounds.maxWidth, bounds.maxHeight) {}
        }
        val margin = 28.dp.roundToPx()
        val left = safe.getLeft(this, layoutDirection) + margin
        val right = safe.getRight(this, layoutDirection) + margin
        val width = (bounds.maxWidth - left - right).coerceAtLeast(0)
        val bar = registry?.bars?.lastOrNull()?.height ?: 0
        val gap = maxOf(maxOf(nav.getBottom(this), ime.getBottom(this)) + margin, bar + 16.dp.roundToPx())
        val side = ShadowSide.roundToPx()
        val item = subcompose(Unit, plane).single().measure(Constraints.fixedWidth(width + 2 * side))
        layout(bounds.maxWidth, bounds.maxHeight) {
            item.place(left - side, bounds.maxHeight - gap - item.height + ShadowBottom.roundToPx())
        }
    }
}

private class ToastLine {
    var center = 0
}

@Composable
private fun ToastPlane(state: ToastHostState, message: ToastMessage, target: Boolean) {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.toast)
    val window = System.identityHashCode(LocalView.current.rootView)
    val line = remember { ToastLine() }
    val icon = when (message.tone) {
        PaltaTone.Info -> PaltaIcons.Info
        PaltaTone.Success -> PaltaIcons.CheckCircle
        PaltaTone.Warning -> PaltaIcons.Warning
        PaltaTone.Danger -> PaltaIcons.WarningCircle
        PaltaTone.Neutral -> null
    }
    val announce = remember(message, target) { target && !message.announced }
    if (announce) SideEffect { message.announced = true }
    Box(
        Modifier.graphicsLayer {
            val presence = state.presence.value
            transformOrigin = TransformOrigin(0.5f, 1f - ShadowBottom.toPx() / size.height)
            translationY = (1f - presence) * 20.dp.toPx()
            scaleX = 0.97f + 0.03f * presence
            scaleY = scaleX
            alpha = (presence / 0.4f).coerceIn(0f, 1f)
        }.then(ShadowPadding),
        propagateMinConstraints = true,
    ) {
        Box(
            Modifier.semantics(mergeDescendants = true) {
                if (announce) liveRegion = LiveRegionMode.Polite
            }.drawBehind { ToastDrawStats.record(window) }
                .squircleSurface(shape, { colors.raised }, { floatShadow })
                .specularRim(shape)
                .heightIn(min = 48.dp)
                .padding(start = if (icon == null) 20.dp else 16.dp, end = 20.dp, top = 12.dp, bottom = 12.dp),
            contentAlignment = Alignment.Center,
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (icon != null) {
                    PaltaIcon(
                        icon, null, Modifier.alignBy { (it.measuredHeight + 1) / 2 },
                        size = 20.dp, tint = { colors.toneMark(message.tone) },
                    )
                }
                val align = if (icon == null) Modifier else Modifier.alignBy { line.center }
                BasicText(
                    message.text, Modifier.weight(1f).then(align),
                    style = PaltaTheme.typography.subhead.contentAligned().copy(lineBreak = LineBreak.Paragraph),
                    color = { colors.inkStrong },
                    onTextLayout = { line.center = ((it.getLineTop(0) + it.getLineBottom(0)) / 2).roundToInt() },
                )
            }
        }
    }
}
