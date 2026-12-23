package io.palta.ui.components

import android.util.LruCache
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import io.palta.ui.foundation.FocusRingContour
import io.palta.ui.foundation.FoundationDrawStats
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.PaltaPressState
import io.palta.ui.foundation.SquirclePath
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.addSquircle
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.newPath
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.resolveRadii
import io.palta.ui.foundation.squircleCorner
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.theme.LocalPaltaColors
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.roundToInt

/** The control at the end of a [ListRow] that toggles. */
enum class ListRowControl { Switch, Checkbox }

/**
 * A static row, or a button when [onClick] is set. Put non-interactive content in [trailing]
 * and separately named controls in [actions]. Include the status in the title or subtitle.
 * Inside a [Section], use a direct child without outer padding or offsets.
 * In a [Sheet] or [AlertDialog] body, the content lines up with the body's text. The pressed fill and
 * focus ring reach 12.dp past the row's sides, so do not clip its container.
 *
 * [thumbnail] is a decorative 40.dp picture, or 32.dp in a [compact] row, clipped to rounded corners.
 * Use either thumbnails or icons for all rows of one [Section], since their titles start at different places.
 *
 * Set [selected] while the user picks rows, and null otherwise. The row then has a checkbox at its end, and
 * [onClick] flips the selection. [onLongClick] is ignored while [selected] is set.
 *
 * @throws IllegalArgumentException if [leadingStatus] is set without [leadingIcon], [thumbnail] is combined with
 * [leadingIcon], [selected] is set without [onClick] or with [actions], or [onLongClick] is set without [onClick]
 * or a non-blank [onLongClickLabel].
 */
@Composable
fun ListRow(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    value: String? = null,
    leadingIcon: ImageVector? = null,
    leadingStatus: StatusBadgeState? = null,
    onClick: (() -> Unit)? = null,
    enabled: Boolean = true,
    compact: Boolean = false,
    emphasis: Boolean = true,
    destructive: Boolean = false,
    thumbnail: (@Composable () -> Unit)? = null,
    selected: Boolean? = null,
    onLongClick: (() -> Unit)? = null,
    onLongClickLabel: String? = null,
    trailing: (@Composable RowScope.() -> Unit)? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
) {
    require(selected == null || onClick != null) { "ListRow selected needs onClick" }
    require(selected == null || actions == null) { "ListRow cannot combine selected with actions" }
    require(onLongClick == null || onClick != null) { "ListRow onLongClick needs onClick" }
    require(onLongClick == null || !onLongClickLabel.isNullOrBlank()) { "ListRow onLongClick needs onLongClickLabel" }
    val source = if (onClick != null) remember { MutableInteractionSource() } else null
    val target = if (onClick == null) {
        Modifier.semantics(mergeDescendants = true) {}
    } else {
        val haptics = rememberPaltaHaptics()
        val longClick = if (selected == null) onLongClick else null
        Modifier
            .combinedClickable(
                interactionSource = source, indication = null, enabled = enabled,
                role = if (selected == null) Role.Button else Role.Checkbox,
                onLongClickLabel = if (longClick == null) null else onLongClickLabel,
                onLongClick = if (longClick == null) null else {
                    {
                        haptics.perform(PaltaHaptic.LongPress)
                        longClick()
                    }
                },
                hapticFeedbackEnabled = false,
                onClick = {
                    if (selected != null) haptics.perform(PaltaHaptic.Tick)
                    onClick()
                },
            )
            .semantics { if (selected != null) toggleableState = ToggleableState(selected) }
    }
    RowLayout(
        modifier, target, source, title, subtitle, leadingIcon, leadingStatus, thumbnail,
        enabled, compact, emphasis, destructive, value, selected, trailing, actions,
    )
}

/**
 * A single target across the whole row for the switch or checkbox that [control] picks.
 * Loading keeps focus and ignores toggles.
 * Include the status in the title or subtitle. Place directly in a [Section] without outer padding or offsets.
 * In a [Sheet] or [AlertDialog] body, the content lines up with the body's text. The pressed fill and
 * focus ring reach 12.dp past the row's sides, so do not clip its container.
 *
 * [thumbnail] is a decorative 40.dp picture, or 32.dp in a [compact] row, clipped to rounded corners.
 *
 * @throws IllegalArgumentException if [leadingStatus] is set without [leadingIcon], or [thumbnail] is combined
 * with [leadingIcon].
 */
@Composable
fun ListRow(
    title: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    leadingIcon: ImageVector? = null,
    leadingStatus: StatusBadgeState? = null,
    enabled: Boolean = true,
    loading: Boolean = false,
    loadingLabel: String = "Loading",
    compact: Boolean = false,
    emphasis: Boolean = true,
    thumbnail: (@Composable () -> Unit)? = null,
    control: ListRowControl = ListRowControl.Switch,
) {
    val source = remember { MutableInteractionSource() }
    val haptics = rememberPaltaHaptics()
    val target = Modifier
        .toggleable(
            value = checked, interactionSource = source, indication = null,
            enabled = enabled,
            role = when (control) {
                ListRowControl.Switch -> Role.Switch
                ListRowControl.Checkbox -> Role.Checkbox
            },
            onValueChange = {
                if (!loading) {
                    haptics.perform(PaltaHaptic.Tick)
                    onCheckedChange(it)
                }
            },
        )
        .semantics { if (loading) stateDescription = loadingLabel }
    RowLayout(
        modifier, target, source, title, subtitle, leadingIcon, leadingStatus, thumbnail,
        enabled, compact, emphasis,
        control = {
            when (control) {
                ListRowControl.Switch -> SwitchVisual(checked, enabled, loading)
                ListRowControl.Checkbox -> CheckboxVisual(checked, enabled, loading = loading)
            }
        },
    )
}

/** The checkbox a row shows while it can be selected. */
private class RowSelection(selected: Boolean?) {
    /** 0 without the checkbox, 1 with it in place. A row first composed with a selection starts at 1. */
    val shown = Animatable(if (selected == null) 0f else 1f)
    val visible by derivedStateOf { shown.value > 0f }

    /** Whether the row has a place for the checkbox. Without one the checkbox takes no width. */
    var active by mutableStateOf(true)

    /** The last selection, kept while the checkbox leaves. */
    var checked = false

    /** The slot of a text that fills the width. */
    val textSlot = Modifier
        // Gives the text's semantics the bounds of the slot, which the text can reach past.
        .semantics {}
        .layout { measurable, bounds ->
            if (!bounds.hasBoundedWidth) {
                val child = measurable.measure(bounds)
                return@layout layout(child.width, child.height) { child.placeRelative(0, 0) }
            }
            val width = textWidth(measurable, bounds.maxWidth, bounds.maxWidth + checkboxSpace(this@RowSelection))
            val child = measurable.measure(bounds.copy(minWidth = width, maxWidth = width))
            layout(bounds.maxWidth, child.height) { child.placeRelative(0, 0) }
        }
}

/** Width in px that the checkbox and the `16.dp` before it take from the row's content. */
private fun Density.checkboxSpace(selection: RowSelection): Int =
    if (selection.active) (38.dp * selection.shown.value).roundToPx() else 0

/**
 * The width to lay [text] out in when it has [room] beside the checkbox and [full] without it. A text that fits
 * keeps the full width, so it is not laid out again on every frame the checkbox moves.
 */
private fun textWidth(text: IntrinsicMeasurable, room: Int, full: Int): Int =
    if (room < full && text.maxIntrinsicWidth(Constraints.Infinity) <= room) full else room

/** Moves the checkbox of [selection] in or out, and returns whether there is one to show. */
@Composable
private fun showsCheckbox(selection: RowSelection, selected: Boolean?): Boolean {
    val motion = PaltaTheme.motion
    if (selected != null) selection.checked = selected else if (!selection.visible) return false
    val target = if (selected != null) 1f else 0f
    LaunchedEffect(target) {
        if (selection.shown.value != target) {
            selection.shown.animateTo(target, tween(CheckboxMillis, easing = motion.pressReleaseEasing))
        }
    }
    return true
}

@Composable
internal fun RowLayout(
    modifier: Modifier,
    target: Modifier,
    source: MutableInteractionSource?,
    title: String,
    subtitle: String?,
    icon: ImageVector?,
    status: StatusBadgeState?,
    thumbnail: (@Composable () -> Unit)?,
    enabled: Boolean,
    compact: Boolean,
    emphasis: Boolean,
    destructive: Boolean = false,
    value: String? = null,
    selected: Boolean? = null,
    trailing: (@Composable RowScope.() -> Unit)? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
    control: (@Composable () -> Unit)? = null,
) {
    require(status == null || icon != null) { "ListRow leadingStatus needs leadingIcon" }
    require(thumbnail == null || icon == null) { "ListRow cannot combine thumbnail with leadingIcon" }
    val slot = remember { SectionSlot() }
    val rowInset = LocalRowInset.current
    val stacked = LocalDensity.current.fontScale >= 1.3f
    val minimum = (if (compact) 52.dp else 64.dp) + if (stacked) 8.dp else 0.dp
    val press = if (source != null) rememberPaltaPressState() else null
    val feedback = if (source != null && press != null) {
        Modifier.pressFeedback(source, press, pressedScale = 1f)
    } else Modifier
    val ring = if (source != null) {
        Modifier.focusRing(source, contour = remember(slot, rowInset) { RowContour(slot, rowInset) })
    } else Modifier
    val type = PaltaTheme.typography
    val colors = PaltaTheme.colors
    val thumbnailSize = if (compact) 32.dp else 40.dp
    val textStart = rowInset + when {
        icon != null -> 38.dp
        thumbnail != null -> thumbnailSize + 16.dp
        else -> 0.dp
    }
    // Rows with actions have no place for the checkbox, not even while it leaves.
    val selection = remember { RowSelection(selected) }
    selection.active = actions == null
    if (actions != null && selection.visible) {
        // The next selection then moves the checkbox in from the start.
        LaunchedEffect(selection) { selection.shown.snapTo(0f) }
    }
    val selecting = actions == null && showsCheckbox(selection, selected)
    Layout(
        modifier = modifier.sectionSlot(slot).then(RowDrawElement(slot, press, textStart, rowInset)).then(ring),
        content = {
            Row(
                feedback.then(target).padding(
                    start = rowInset, end = if (actions == null) rowInset else 8.dp, top = 10.dp, bottom = 10.dp,
                ).then(if (selecting) Modifier.checkboxSpace(selection) else Modifier),
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    val leadingAlign = if (stacked) Modifier.alignBy { it.measuredHeight / 2 }
                    else Modifier.align(Alignment.CenterVertically)
                    if (thumbnail != null) {
                        Thumbnail(leadingAlign.size(thumbnailSize), thumbnail)
                    } else if (icon != null) {
                        LeadingGlyph(icon, status, leadingAlign, tint = {
                            when {
                                !enabled || status == StatusBadgeState.Offline -> colors.inkFaint
                                destructive -> colors.danger.ink
                                else -> colors.inkDefault
                            }
                        })
                    }
                    val lineCenter = with(LocalDensity.current) { (type.body.lineHeight.toPx() / 2).roundToInt() }
                    val align = if (stacked && (icon != null || thumbnail != null)) Modifier.alignBy { lineCenter }
                    else Modifier.align(Alignment.CenterVertically)
                    Column(align, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        BasicText(
                            title, selection.textSlot,
                            style = (if (emphasis) type.bodyStrong else type.body).contentAligned(),
                            color = {
                                when {
                                    !enabled -> colors.inkFaint
                                    destructive -> colors.danger.ink
                                    else -> colors.inkStrong
                                }
                            },
                            maxLines = if (stacked) 3 else 1, overflow = TextOverflow.Ellipsis,
                        )
                        if (subtitle != null) {
                            BasicText(
                                subtitle, selection.textSlot, style = type.secondary.contentAligned(),
                                color = { colors.inkMuted },
                                maxLines = if (stacked) 4 else 2, overflow = TextOverflow.Ellipsis,
                            )
                        }
                        if (stacked && value != null) RowValue(value, selection, stacked = true)
                        if (stacked && trailing != null) {
                            Row(
                                Modifier.width(IntrinsicSize.Max).padding(top = 8.dp - 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                content = trailing,
                            )
                        }
                    }
                }
                if (!stacked && value != null) RowValue(value, selection, stacked = false)
                if (!stacked && trailing != null) Row(verticalAlignment = Alignment.CenterVertically, content = trailing)
                control?.invoke()
            }
            if (selecting) SelectionCheckbox(selection, selection.checked, enabled)
            if (actions != null) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    content = actions,
                )
            }
        },
    ) { children, bounds ->
        val width = if (bounds.hasBoundedWidth) bounds.maxWidth else bounds.minWidth
        val end = rowInset.roundToPx()
        val last = children.getOrNull(1)?.measure(Constraints(maxWidth = (width - 2 * end).coerceAtLeast(0)))
        val action = if (selecting) null else last
        val checkbox = if (selecting) last else null
        val actionStart = width - end - (action?.width ?: 0)
        val targetWidth = if (action == null) width else (actionStart - 8.dp.roundToPx()).coerceAtLeast(0)
        val actionHeight = (action?.height ?: 0) + 2 * 10.dp.roundToPx()
        val minHeight = bounds.constrainHeight(maxOf(minimum.roundToPx(), actionHeight))
        val body = children.first().measure(Constraints(targetWidth, targetWidth, minHeight, bounds.maxHeight))
        layout(width, body.height) {
            body.placeRelative(0, 0)
            action?.placeRelative(actionStart, (body.height - action.height) / 2)
            checkbox?.placeRelative(
                width - end - checkbox.width, Alignment.CenterVertically.align(checkbox.height, body.height),
            )
        }
    }
}

/** Keeps the end of the row's content clear for the checkbox and the `16.dp` before it. */
private fun Modifier.checkboxSpace(selection: RowSelection) = layout { measurable, bounds ->
    val space = checkboxSpace(selection)
    val child = measurable.measure(bounds.offset(horizontal = -space))
    layout(child.width + space, child.height) { child.placeRelative(0, 0) }
}

/** Composed once it shows, a frame after the row is first selected, when the screen has its own changes to make. */
@Composable
private fun SelectionCheckbox(selection: RowSelection, checked: Boolean, enabled: Boolean) {
    if (selection.visible) {
        CheckboxVisual(checked, enabled, Modifier.checkboxReveal(selection), alpha = { selection.shown.value })
    }
}

/** Cuts off the part of the checkbox that does not fit in [checkboxSpace] yet. */
private fun Modifier.checkboxReveal(selection: RowSelection) = drawWithContent {
    val hidden = size.width - checkboxSpace(selection)
    when {
        hidden <= 0f -> drawContent()
        layoutDirection == LayoutDirection.Ltr -> clipRect(left = hidden) { this@drawWithContent.drawContent() }
        else -> clipRect(right = size.width - hidden) { this@drawWithContent.drawContent() }
    }
}

private val ThumbnailShape = SquircleShape(PaltaTokens.radii.inner)

@Composable
private fun Thumbnail(modifier: Modifier, content: @Composable () -> Unit) {
    Box(modifier.clearAndSetSemantics {}.then(ThumbnailElement), contentAlignment = Alignment.Center) { content() }
}

private data object ThumbnailElement : ModifierNodeElement<ThumbnailNode>() {
    override fun create() = ThumbnailNode()
    override fun update(node: ThumbnailNode) = Unit
}

/** Clips a picture to [ThumbnailShape] over a backing, under a hairline. */
private class ThumbnailNode : Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    override fun ContentDrawScope.draw() {
        val colors = currentValueOf(LocalPaltaColors)
        val paths = ThumbnailEdge.paths(this)
        clipPath(paths.outline) {
            drawRect(colors.control)
            this@draw.drawContent()
            drawPath(paths.ring, colors.hairline)
        }
    }
}

private val ThumbnailEdge = SharedEdge(ThumbnailShape) { hairlinePx() }

/** Paths that every box of one [shape], with four equal corners, shares while its size and density match. */
internal class SharedEdge(private val shape: SquircleShape, private val ringPx: Density.() -> Int) {
    class Paths(val outline: Path, val ring: Path)

    private val cache = LruCache<Pair<Size, Float>, Paths>(4)

    /** The outline of a box the size of [scope], and a ring along the inside of it. */
    fun paths(scope: DrawScope): Paths {
        val key = scope.size to scope.density
        return cache[key] ?: build(scope).also { cache.put(key, it) }
    }

    private fun build(scope: DrawScope): Paths {
        val outline = SquirclePath().apply { update(scope, shape) }
        val hole = newPath()
        outline.build(hole, -scope.ringPx().toFloat(), 0f, 0f)
        return Paths(outline.path, newPath().apply { op(outline.path, hole, PathOperation.Difference) })
    }
}

@Composable
internal fun TextStyle.contentAligned(): TextStyle = copy(
    textAlign = if (LocalLayoutDirection.current == LayoutDirection.Rtl) TextAlign.Right else TextAlign.Left,
    textDirection = TextDirection.Content,
)

@Composable
private fun RowValue(value: String, selection: RowSelection, stacked: Boolean) {
    val colors = PaltaTheme.colors
    val cap = if (stacked) selection.textSlot else Modifier.layout { measurable, bounds ->
        fun cap(width: Int) = (width * 0.6f).roundToInt()
        val child = if (bounds.hasBoundedWidth) {
            val width = textWidth(measurable, cap(bounds.maxWidth), cap(bounds.maxWidth + checkboxSpace(selection)))
            measurable.measure(bounds.copy(maxWidth = width))
        } else {
            measurable.measure(bounds)
        }
        layout(child.width, child.height) { child.place(0, 0) }
    }
    BasicText(
        value, cap, style = PaltaTheme.typography.body.contentAligned(), color = { colors.inkMuted },
        maxLines = if (stacked) 2 else 1, overflow = TextOverflow.Ellipsis,
    )
}

@Composable
private fun LeadingGlyph(icon: ImageVector, status: StatusBadgeState?, modifier: Modifier, tint: ColorProducer) {
    // The element stays without a status, so a row that gains or loses one keeps its modifier chain.
    PaltaIcon(icon, null, modifier.then(StatusMarkElement(status)), tint = tint)
}

private data class StatusMarkElement(val status: StatusBadgeState?) : ModifierNodeElement<StatusMarkNode>() {
    override fun create() = StatusMarkNode(status)
    override fun update(node: StatusMarkNode) {
        node.status = status
    }
}

private class StatusMarkNode(var status: StatusBadgeState?) :
    Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    override fun ContentDrawScope.draw() {
        val tone = when (status) {
            null -> return drawContent()
            StatusBadgeState.Online -> PaltaTone.Success
            StatusBadgeState.Starting -> PaltaTone.Info
            StatusBadgeState.Updating, StatusBadgeState.Degraded -> PaltaTone.Warning
            StatusBadgeState.Failed -> PaltaTone.Danger
            StatusBadgeState.Offline -> null
        }
        val x = if (layoutDirection == LayoutDirection.Ltr) 22.dp.toPx() else size.width - 22.dp.toPx()
        val center = Offset(x, 21.dp.toPx())
        clipPath(statusHole(center), ClipOp.Difference) { this@draw.drawContent() }
        val colors = currentValueOf(LocalPaltaColors)
        val radius = 5.dp.toPx()
        if (tone == null) {
            val width = 1.5.dp.toPx()
            drawCircle(colors.inkFaint, radius - width / 2, center, style = Stroke(width))
        } else {
            drawCircle(colors.toneMark(tone), radius, center)
        }
    }
}

/** Shared by all rows, whose status marks sit in one place for each layout direction. */
private val StatusHoleCache = LruCache<Pair<Offset, Float>, Path>(4)

/** The circle cut out of an icon around the status mark at [center]. */
private fun Density.statusHole(center: Offset): Path {
    val key = center to density
    return StatusHoleCache[key] ?: newPath().also {
        it.addOval(Rect(center, 7.dp.toPx()))
        FoundationDrawStats.pathBuilds++
        StatusHoleCache.put(key, it)
    }
}

private data class RowDrawElement(
    val slot: SectionSlot,
    val press: PaltaPressState?,
    val textStart: Dp,
    val rowInset: Dp,
) : ModifierNodeElement<RowDrawNode>() {
    override fun create() = RowDrawNode(this)
    override fun update(node: RowDrawNode) {
        node.element = this
    }
}

private class RowDrawNode(var element: RowDrawElement) :
    Modifier.Node(), DrawModifierNode, CompositionLocalConsumerModifierNode {
    private val fill by lazy(LazyThreadSafetyMode.NONE) { newPath() }
    private val contour by lazy(LazyThreadSafetyMode.NONE) { RowContour(element.slot, element.rowInset) }
    private var rowSize = Size.Unspecified
    private var planeSize = IntSize.Zero
    private var top = 0
    private var inSection = false
    private var rowInset = Dp.Unspecified
    private var direction: LayoutDirection? = null
    private var scale = 0f

    override fun ContentDrawScope.draw() {
        val colors = currentValueOf(LocalPaltaColors)
        val slot = element.slot
        val progress = element.press?.progress ?: 0f
        if (progress > 0f) {
            val plane = slot.resolvedPlaneSize
            val y = slot.resolvedTop
            val sectioned = slot.resolvedInSection
            if (rowSize != size || planeSize != plane || top != y || inSection != sectioned ||
                rowInset != element.rowInset || direction != layoutDirection || scale != density
            ) {
                rowSize = size
                planeSize = plane
                top = y
                inSection = sectioned
                rowInset = element.rowInset
                direction = layoutDirection
                scale = density
                contour.slot = slot
                contour.rowInset = rowInset
                fill.rewind()
                with(contour) { build(fill, 0f) }
            }
            drawPath(fill, colors.pressed, alpha = progress)
        }
        if (slot.resolvedDividerAbove) {
            val inset = element.textStart.roundToPx().toFloat()
            val x = if (layoutDirection == LayoutDirection.Ltr) inset else 0f
            if (size.width > inset) {
                drawRect(colors.hairline, Offset(x, 0f), Size(size.width - inset, hairlinePx().toFloat()))
            }
        }
        drawContent()
    }
}

private class RowContour(var slot: SectionSlot, var rowInset: Dp) : FocusRingContour {
    private val row by lazy(LazyThreadSafetyMode.NONE) { newPath() }
    private val plane by lazy(LazyThreadSafetyMode.NONE) { newPath() }

    override fun DrawScope.build(target: Path, offset: Float) {
        val box = Rect(-offset, -offset, size.width + offset, size.height + offset)
        val group = slot.resolvedPlaneSize
        val top = slot.resolvedTop.toFloat()
        val bottom = group.height - top
        fun adjust(radius: Float) = (radius + offset).coerceAtLeast(0f)
        FoundationDrawStats.pathBuilds++
        if (!slot.resolvedInSection) {
            if (rowInset == 0.dp) {
                // The content starts at the row's sides, so the shape reaches past them.
                // It stops short of the top and bottom, where a Separator can sit.
                val reach = 12.dp.roundToPx()
                val insetY = minOf(4.dp.roundToPx().toFloat(), size.height / 4f)
                val radius = adjust(PaltaTokens.radii.control.toPx())
                target.addSquircle(
                    box.left - reach, box.top + insetY, box.right + reach, box.bottom - insetY,
                    radius, radius, radius, radius, PaltaTokens.smoothing,
                )
            } else {
                target.addRect(box)
            }
            return
        }
        val (tl, tr, br, bl) = PlaneShape.resolveRadii(layoutDirection, this)
        val budget = minOf(group.width, group.height) / 2f
        val extent = squircleCorner(maxOf(tl, tr, br, bl), PlaneShape.smoothing, budget).p
        if (top >= extent && bottom - size.height >= extent) {
            target.addRect(box)
            return
        }
        row.rewind()
        row.addRect(box)
        plane.rewind()
        plane.addSquircle(
            -offset, -top - offset, group.width + offset, bottom + offset,
            adjust(tl), adjust(tr), adjust(br), adjust(bl), PlaneShape.smoothing,
        )
        target.op(row, plane, PathOperation.Intersect)
    }
}
