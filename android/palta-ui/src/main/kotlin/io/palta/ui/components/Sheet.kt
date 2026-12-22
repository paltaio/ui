package io.palta.ui.components

import android.view.RoundedCorner
import android.view.View
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.tappableElement
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusTargetModifierNode
import androidx.compose.ui.focus.Focusability
import androidx.compose.ui.focus.getFocusedRect
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.node.DelegatingNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.relocation.bringIntoView
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.dismiss
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.lerp
import androidx.compose.ui.unit.max
import androidx.compose.ui.unit.min
import androidx.compose.ui.unit.offset
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.sqrt
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.launch

internal fun interface DisplayCorners {
    fun bottomRadii(view: View): IntArray?
}

private object RootWindowInsetsCorners : DisplayCorners {
    override fun bottomRadii(view: View): IntArray? {
        val insets = view.rootWindowInsets ?: return null
        return intArrayOf(
            insets.getRoundedCorner(RoundedCorner.POSITION_BOTTOM_LEFT)?.radius ?: 0,
            insets.getRoundedCorner(RoundedCorner.POSITION_BOTTOM_RIGHT)?.radius ?: 0,
        )
    }
}

internal val LocalDisplayCorners = staticCompositionLocalOf<DisplayCorners> { RootWindowInsetsCorners }

internal object SheetDrawStats {
    var bottomGap = 0
    var bottomStartRadius = 0f
    var bottomEndRadius = 0f
    var translationY = 0f
    var scrimAlpha = 0f
}

private data class BodyFocus(val sheet: SheetLayout) : ModifierNodeElement<BodyFocusNode>() {
    override fun create() = BodyFocusNode(sheet)
    override fun update(node: BodyFocusNode) {
        node.sheet = sheet
    }
}

private class BodyFocusNode(sheet: SheetLayout) : DelegatingNode() {
    private val target = delegate(FocusTargetModifierNode(Focusability.Never))
    var sheet = sheet
        set(value) {
            if (field.focusTarget === target) field.focusTarget = null
            field = value
            if (isAttached) value.focusTarget = target
        }

    override fun onAttach() {
        sheet.focusTarget = target
    }

    override fun onDetach() {
        if (sheet.focusTarget === target) sheet.focusTarget = null
    }
}

private class SheetLayout {
    var shape by mutableStateOf(FloatingShape)
    var shadowShape by mutableStateOf(FloatingShape)
    val footer = OverlayFooter(PaltaTokens.radii.control)
    var headerHeight by mutableIntStateOf(0)
    var footerHeight by mutableIntStateOf(0)
    var clearance by mutableIntStateOf(0)
    var travel by mutableFloatStateOf(1f)
    val drag = Animatable(0f)
    var raw = 0f
    var focusTarget: FocusTargetModifierNode? = null
}

/**
 * Keep the sheet composed and change [visible] to open or close it. Dragging down,
 * tapping the scrim, back, Escape and the [dismissLabel] action call [onDismissRequest].
 * Predictive back requires android:enableOnBackInvokedCallback="true" in the host app manifest.
 *
 * The body starts directly under the header. Give the first child its own top padding,
 * for example 12.dp for a status badge or 16.dp for a column of rows with [Separator]s.
 * In [footer], use one or two equally weighted buttons. alignBy and alignByBaseline center them.
 *
 * @throws IllegalArgumentException if [subtitle] is set without [title].
 */
@Composable
fun Sheet(
    visible: Boolean,
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    title: String? = null,
    subtitle: String? = null,
    dismissLabel: String = "Dismiss",
    footer: (@Composable RowScope.() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    require(title != null || subtitle == null) { "Sheet subtitle needs a title" }
    OverlayHost(visible, onDismissRequest, OverlayKind.Sheet) { state ->
        val sheet = remember { SheetLayout() }
        val colors = PaltaTheme.colors
        val view = LocalView.current
        val corners = LocalDisplayCorners.current
        val safe = WindowInsets.safeDrawing
        val nav = WindowInsets.navigationBars
        val tappable = WindowInsets.tappableElement
        val ime = WindowInsets.ime
        val floating = PaltaTheme.shapes.floating
        val control = PaltaTheme.shapes.control
        Box(Modifier.fillMaxSize().drawBehind {
            val opacity = (state.presence.value - sheet.drag.value.coerceAtLeast(0f) / sheet.travel)
                .coerceIn(0f, 1f) * (1f - 0.5f * state.back.value)
            SheetDrawStats.scrimAlpha = opacity
            OverlayDrawStats.scrimAlpha = opacity
            drawRect(colors.scrim, alpha = opacity)
        }.pointerInput(state) {
            awaitEachGesture {
                val down = awaitFirstDown()
                down.consume()
                while (true) {
                    val change = awaitPointerEvent().changes.singleOrNull() ?: break
                    if (change.isConsumed || (change.position - down.position).getDistance() > viewConfiguration.touchSlop) break
                    if (!change.pressed) {
                        change.consume()
                        state.requestDismiss()
                        break
                    }
                }
            }
        })

        // Both modes keep the same group key when the keyboard changes the height in one frame.
        fun interior(pin: Boolean): @Composable () -> Unit = {
            SheetInterior(state, sheet, modifier, title, subtitle, dismissLabel, pin, footer, content)
        }
        val pinned = interior(true)
        val scrolling = interior(false)
        val root = if (title == null) Modifier else Modifier.semantics { paneTitle = title }
        SubcomposeLayout(root.fillMaxSize()) { bounds ->
            val edge = 8.dp.roundToPx()
            val left = safe.getLeft(this, layoutDirection) + edge
            val right = safe.getRight(this, layoutDirection) + edge
            val available = (bounds.maxWidth - left - right).coerceAtLeast(0)
            val width = minOf(available, 560.dp.roundToPx())
            val gap = edge + maxOf(ime.getBottom(this), tappable.getBottom(this))
            val height = (bounds.maxHeight - safe.getTop(this) - 16.dp.roundToPx() - gap).coerceAtLeast(0)
            val lift = if (width != bounds.maxWidth - 2 * edge) 1f
                else ((gap - edge) / 8.dp.toPx()).coerceIn(0f, 1f)
            val radii = corners.bottomRadii(view)
            fun dockedRadius(index: Int): Dp {
                val px = radii?.getOrNull(index) ?: 0
                return if (px <= 0) floating else max(24.dp, px.toDp() - 8.dp)
            }
            val startIndex = if (layoutDirection == LayoutDirection.Ltr) 0 else 1
            val dockedStart = dockedRadius(startIndex)
            val dockedEnd = dockedRadius(1 - startIndex)
            val start = lerp(dockedStart, floating, lift)
            val end = lerp(dockedEnd, floating, lift)
            val padding = lerp(max(20.dp, nav.getBottom(this).toDp() - 8.dp), 20.dp, lift)
            sheet.clearance = padding.roundToPx() - 20.dp.roundToPx()
            val header = if (title == null) 0 else sheet.headerHeight
            val actions = if (footer == null) 0 else maxOf(sheet.footerHeight, 88.dp.roundToPx())
            val pin = height >= 24.dp.roundToPx() + header + actions + 48.dp.roundToPx()
            val plane = subcompose(Unit, if (pin) pinned else scrolling).single()
                .measure(Constraints(width, width, maxHeight = height))
            layout(bounds.maxWidth, bounds.maxHeight) {
                if (sheet.shape.bottomStart != start || sheet.shape.bottomEnd != end) {
                    sheet.shape = SquircleShape(floating, floating, end, start)
                }
                val nextShadow = if (lift < 0.5f) SquircleShape(floating, floating, dockedEnd, dockedStart) else FloatingShape
                if (sheet.shadowShape != nextShadow) sheet.shadowShape = nextShadow
                sheet.footer.outerRadius = max(control, min(start, end) - 20.dp)
                sheet.travel = plane.height + gap + 48.dp.toPx()
                SheetDrawStats.bottomGap = gap
                SheetDrawStats.bottomStartRadius = start.value
                SheetDrawStats.bottomEndRadius = end.value
                plane.place(left + (available - width) / 2, bounds.maxHeight - gap - plane.height)
            }
        }
    }
}

@Composable
private fun SheetInterior(
    state: OverlayState,
    sheet: SheetLayout,
    modifier: Modifier,
    title: String?,
    subtitle: String?,
    dismissLabel: String,
    pinned: Boolean,
    footer: (@Composable RowScope.() -> Unit)?,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    val scroll = rememberScrollState()
    // When the scroll container moves, the new one has no previous viewport to compare.
    LaunchedEffect(pinned) {
        val target = sheet.focusTarget ?: return@LaunchedEffect
        if (target.focusState.hasFocus) target.bringIntoView { target.getFocusedRect() }
    }
    val contour = remember(sheet) { { sheet.shape } }
    val clearance = Modifier.layout { child, bounds ->
        val extra = sheet.clearance.coerceAtMost(bounds.maxHeight)
        val item = child.measure(bounds.offset(vertical = -extra))
        layout(item.width, item.height + extra) { item.place(0, 0) }
    }
    Box(
        Modifier.graphicsLayer {
            val presence = state.presence.value
            val back = state.back.value
            transformOrigin = TransformOrigin(0.5f, 1f)
            translationY = (1f - presence.coerceAtLeast(0f)) * sheet.travel + sheet.drag.value
            scaleX = 1f - 0.05f * back
            scaleY = scaleX
            SheetDrawStats.translationY = translationY
            OverlayDrawStats.presence = presence
            OverlayDrawStats.back = back
        }.then(modifier)
            .squircleSurface(
                contour, { colors.raised }, { floatShadow },
                shadowShape = { sheet.shadowShape }, ambientShape = { FloatingShape },
            )
            .semantics {
                dismiss(dismissLabel) {
                    state.requestDismiss()
                    true
                }
            }
            // Empty areas of the plane shield the scrim without consuming child gestures.
            .pointerInput(Unit) {},
        propagateMinConstraints = true,
    ) {
        Column(Modifier.graphicsLayer { shape = contour(); clip = true }.specularRim(contour)) {
            Spacer(Modifier.fillMaxWidth().height(24.dp).clearAndSetSemantics {}.drawBehind {
                val grip = Size(36.dp.toPx(), 4.dp.toPx())
                drawRoundRect(colors.inkFaint, center - Offset(grip.width / 2, grip.height / 2), grip, CornerRadius(2.dp.toPx()))
            })
            Column(if (pinned) Modifier else Modifier.verticalScroll(scroll)) {
                if (title != null) {
                    Column(Modifier.onSizeChanged { sheet.headerHeight = it.height }.padding(horizontal = 20.dp, vertical = 4.dp)) {
                        BasicText(
                            title, Modifier.semantics { heading() },
                            style = type.headline.contentAligned().copy(lineBreak = LineBreak.Heading),
                            color = { colors.inkStrong },
                        )
                        if (subtitle != null) {
                            BasicText(
                                subtitle, Modifier.padding(top = 2.dp),
                                style = type.subhead.contentAligned().copy(lineBreak = LineBreak.Heading),
                                color = { colors.inkMuted },
                            )
                        }
                    }
                }
                val body = if (pinned) Modifier.weight(1f, fill = false).verticalScroll(scroll) else Modifier
                Column(
                    body.fillMaxWidth().then(BodyFocus(sheet))
                        .then(if (footer == null) clearance else Modifier)
                        .padding(start = 20.dp, end = 20.dp, bottom = 20.dp),
                ) { CompositionLocalProvider(LocalRowInset provides 0.dp) { content() } }
                if (footer != null) {
                    Column(
                        Modifier.fillMaxWidth().onSizeChanged { sheet.footerHeight = it.height }
                            .drawBehind { drawRect(colors.hairline, size = Size(size.width, hairlinePx().toFloat())) }
                            .then(clearance).padding(20.dp),
                    ) { OverlayFooterRow(sheet.footer, footer) }
                }
            }
        }
        DragRegion(state, sheet, pinned && title != null)
    }
}

@Composable
private fun DragRegion(state: OverlayState, sheet: SheetLayout, header: Boolean) {
    val scope = rememberCoroutineScope()
    val density = LocalDensity.current
    val spring = PaltaTheme.motion.sheet
    val drag = sheet.drag
    val draggable = rememberDraggableState { delta ->
        sheet.raw += delta
        val value = if (sheet.raw >= 0f) sheet.raw else with(density) { (-2f * sqrt(-sheet.raw.toDp().value)).dp.toPx() }
        scope.launch(start = CoroutineStart.UNDISPATCHED) { drag.snapTo(value) }
    }
    Spacer(
        Modifier.layout { child, bounds ->
            val expand = 12.dp.roundToPx()
            val height = 24.dp.roundToPx() + if (header) sheet.headerHeight else 0
            val item = child.measure(Constraints.fixed(bounds.maxWidth, expand + height))
            layout(item.width, height) { item.place(0, -expand) }
        }.draggable(
            draggable, Orientation.Vertical, enabled = state.shown, startDragImmediately = false,
            onDragStarted = {
                drag.stop()
                val offset = drag.value
                sheet.raw = if (offset >= 0f) offset else -offset * offset / (4f * density.density)
            },
            onDragStopped = { velocity ->
                val distance = drag.value / density.density
                if (state.shown && (distance > 120f || distance > 24f && velocity > 500f * density.density)) {
                    state.presence.snapTo(state.presence.value - drag.value / sheet.travel)
                    drag.snapTo(0f)
                    state.exitVelocity = -velocity / sheet.travel
                    state.requestDismiss()
                } else {
                    scope.launch {
                        if (coroutineContext[MotionDurationScale]?.scaleFactor == 0f) drag.snapTo(0f)
                        else drag.animateTo(0f, spring.toSpringSpec(), velocity)
                    }
                }
            },
        ),
    )
}
