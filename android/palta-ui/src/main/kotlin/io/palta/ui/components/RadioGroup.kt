package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutModifier
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

enum class RadioGroupStyle { Segmented, List }

/**
 * The group has no label parameter. Place a visible label above it, such as a [Section] header.
 * When [selected] is not in [options], no option is shown as selected.
 *
 * [RadioGroupStyle.Segmented] places two to five options side by side on one track.
 *
 * [RadioGroupStyle.List] draws one full-width row per option with hairlines between them and no surface of its own.
 * Place it directly in a [Section] without outer padding or offsets, beside other rows if needed, or in a [Sheet] or
 * [AlertDialog] body. In a [Sheet] or [AlertDialog], the pressed fill and focus ring reach 12.dp past the row's sides,
 * so do not clip its container. All rows are composed at once, so keep a list to about 50 options.
 *
 * [optionDetail] returns a second line for an option in a list, or null for none. Setting it makes every row taller,
 * so rows with and without a detail have the same minimum height.
 *
 * @throws IllegalArgumentException if [options] has duplicates or is empty, or, for [RadioGroupStyle.Segmented],
 * if it does not have two to five items or [optionDetail] is set.
 */
@Composable
fun <T> RadioGroup(
    options: List<T>,
    selected: T,
    onSelect: (T) -> Unit,
    optionLabel: (T) -> String,
    modifier: Modifier = Modifier,
    style: RadioGroupStyle = RadioGroupStyle.Segmented,
    enabled: Boolean = true,
    optionDetail: ((T) -> String?)? = null,
) {
    when (style) {
        RadioGroupStyle.Segmented -> {
            require(options.size in 2..5) { "A segmented RadioGroup needs two to five options" }
            require(optionDetail == null) { "RadioGroup optionDetail needs RadioGroupStyle.List" }
        }
        RadioGroupStyle.List -> require(options.isNotEmpty()) { "RadioGroup needs at least one option" }
    }
    require(options.distinct().size == options.size) { "RadioGroup options must be distinct" }
    val selectedIndex = options.indexOf(selected)
    val haptics = rememberPaltaHaptics()
    val select = { option: T ->
        haptics.perform(PaltaHaptic.SegmentTick)
        onSelect(option)
    }
    when (style) {
        RadioGroupStyle.Segmented -> Segmented(options, selectedIndex, optionLabel, modifier, enabled, select)
        RadioGroupStyle.List -> RadioList(options, selectedIndex, optionLabel, optionDetail, modifier, enabled, select)
    }
}

@Composable
private fun <T> RadioList(
    options: List<T>,
    selectedIndex: Int,
    optionLabel: (T) -> String,
    optionDetail: ((T) -> String?)?,
    modifier: Modifier,
    enabled: Boolean,
    onSelect: (T) -> Unit,
) {
    val groupSlot = remember { SectionSlot() }
    val count = options.size
    Layout(
        modifier = modifier.sectionSlot(groupSlot).selectableGroup()
            .semantics { collectionInfo = CollectionInfo(count, 1) },
        content = {
            options.forEachIndexed { index, option ->
                key(option) {
                    val source = remember { MutableInteractionSource() }
                    val selected = index == selectedIndex
                    RowLayout(
                        modifier = Modifier,
                        target = Modifier
                            .selectable(
                                selected, interactionSource = source, indication = null,
                                enabled = enabled, role = Role.RadioButton,
                                onClick = { if (!selected) onSelect(option) },
                            )
                            .semantics { collectionItemInfo = CollectionItemInfo(index, 1, 0, 1) },
                        source = source,
                        title = optionLabel(option),
                        subtitle = optionDetail?.invoke(option),
                        icon = null,
                        status = null,
                        thumbnail = null,
                        enabled = enabled,
                        compact = optionDetail == null,
                        emphasis = false,
                        control = { RadioVisual(selected, enabled) },
                    )
                }
            }
        },
    ) { children, bounds ->
        val width = if (bounds.hasBoundedWidth) bounds.maxWidth else bounds.minWidth
        val rowBounds = Constraints.fixedWidth(width)
        val rows = children.map { it.measure(rowBounds) }
        layout(width, rows.sumOf { it.height }) {
            var y = 0
            rows.forEachIndexed { index, row ->
                val slot = children[index].parentData as SectionSlot
                slot.parent = groupSlot
                slot.offsetInParent = y
                slot.dividerAbove = index > 0
                row.place(0, y)
                y += row.height
            }
        }
    }
}

/** A circle with the size, edge and disabled colors of [CheckboxVisual]. */
@Composable
private fun RadioVisual(selected: Boolean, enabled: Boolean) {
    val colors = PaltaTheme.colors
    val motion = PaltaTheme.motion
    val target = if (selected) 1f else 0f
    val fill = remember { Animatable(target) }
    val dot = remember { Animatable(target) }
    val latestTarget = rememberUpdatedState(target)
    // Each change animates in a child coroutine, so a dot that turns back midway keeps its velocity.
    LaunchedEffect(dot) {
        snapshotFlow { latestTarget.value }.collect { next ->
            if (dot.targetValue != next) {
                launch { fill.animateTo(next, tween(CheckboxMillis, easing = motion.pressReleaseEasing)) }
                launch { dot.animateTo(next, motion.release.toSpringSpec(visibilityThreshold = 0.001f)) }
            }
        }
    }
    Spacer(
        Modifier.size(22.dp).drawBehind {
            val radius = size.minDimension / 2
            val on = if (enabled) colors.switchTrackOn else lerp(colors.switchTrackOn, colors.group, 0.6f)
            drawCircle(on, radius, alpha = fill.value)
            val edge = 1.5.dp.toPx()
            val strength = if (enabled) 1f else 0.5f
            drawCircle(colors.borderFocus, radius - edge / 2, alpha = strength * (1f - fill.value), style = Stroke(edge))
            val mark = if (enabled) colors.switchThumb else lerp(colors.switchThumb, colors.group, 0.45f)
            // The spring goes past both ends, and a radius cannot be negative.
            drawCircle(mark, 4.dp.toPx() * dot.value.coerceAtLeast(0f))
        },
    )
}

@Composable
private fun <T> Segmented(
    options: List<T>,
    selectedIndex: Int,
    optionLabel: (T) -> String,
    modifier: Modifier,
    enabled: Boolean,
    onSelect: (T) -> Unit,
) {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.inner)
    val track = SquircleShape(PaltaTheme.shapes.control)
    val text = PaltaTheme.typography.subheadStrong.copy(textAlign = TextAlign.Center, textDirection = TextDirection.Content)
    val motion = PaltaTheme.motion
    val position = remember(options, selectedIndex >= 0) { Animatable(selectedIndex.coerceAtLeast(0).toFloat()) }
    val latestIndex = rememberUpdatedState(selectedIndex)
    // Launch each snapshotFlow update in a child coroutine to preserve spring velocity mid-slide.
    LaunchedEffect(position) {
        snapshotFlow { latestIndex.value }.collect { index ->
            if (index >= 0 && position.targetValue != index.toFloat()) {
                launch { position.animateTo(index.toFloat(), motion.glide.toSpringSpec(visibilityThreshold = 0.001f)) }
            }
        }
    }
    val count = options.size
    Layout(
        modifier = modifier.selectableGroup()
            .semantics { collectionInfo = CollectionInfo(1, count) }
            .disabledOpacity(enabled)
            .squircleSurface(track, { colors.track })
            .padding(4.dp),
        content = {
            options.forEachIndexed { index, option ->
                val source = remember { MutableInteractionSource() }
                val selected = index == selectedIndex
                Box(
                    Modifier.focusRing(source, shape, PaltaFocusRingPlacement.Inner)
                        .selectable(
                            selected, interactionSource = source, indication = null,
                            enabled = enabled, role = Role.RadioButton,
                            onClick = { if (!selected) onSelect(option) },
                        )
                        .semantics { collectionItemInfo = CollectionItemInfo(0, 1, index, 1) }
                        .then(SegmentLayout),
                    contentAlignment = Alignment.Center,
                ) {
                    BasicText(
                        optionLabel(option), Modifier.fillMaxWidth(), style = text, overflow = TextOverflow.Ellipsis,
                        color = {
                            val weight = if (selectedIndex < 0) 0f else (1f - abs(position.value - index)).coerceIn(0f, 1f)
                            lerp(colors.inkMuted, colors.inkStrong, weight)
                        },
                    )
                }
            }
            if (selectedIndex >= 0) {
                Spacer(Modifier.squircleSurface(shape, { colors.thumb }) { if (enabled) thumbShadow else emptyList() })
            }
        },
    ) { children, bounds ->
        var pad = 12.dp.roundToPx()
        val natural = IntArray(count) { children[it].maxIntrinsicWidth(Constraints.Infinity) + 2 * pad }
        val ideal = natural.max() * count
        val width = bounds.constrainWidth(ideal)
        var wrap = false
        val weights = when {
            ideal <= width -> IntArray(count) { 1 }
            natural.sum() <= width -> natural
            else -> {
                val words = IntArray(count) { children[it].minIntrinsicWidth(Constraints.Infinity) }
                val twoLines = IntArray(count) { i ->
                    children[i].twoLineWidth(words[i], natural[i] - 2 * pad)
                }
                val required = twoLines.sum()
                if (required + count * 2 * pad > width) pad = 6.dp.roundToPx()
                wrap = required + count * 2 * pad <= width
                val widths = if (wrap) twoLines else words
                IntArray(count) { widths[it] + 2 * pad }
            }
        }
        val total = weights.sum()
        val edges = IntArray(count + 1)
        var cumulative = 0
        for (i in weights.indices) {
            cumulative += weights[i]
            edges[i + 1] = (width.toDouble() * cumulative / total).roundToInt()
        }
        fun segmentWidth(i: Int) = edges[i + 1] - edges[i]
        fun labelWidth(i: Int) = (segmentWidth(i) - 2 * pad).coerceAtLeast(0)

        val tallest = weights.indices.maxOf { i ->
            children[i].minIntrinsicHeight(if (wrap) labelWidth(i) else Constraints.Infinity)
        }
        val height = bounds.constrainHeight(maxOf(32.dp.roundToPx(), tallest + 12.dp.roundToPx()))
        val segments = List(count) { i ->
            children[i].measure(Constraints(labelWidth(i), segmentWidth(i), minOf(tallest, height), height))
        }
        val direction = layoutDirection
        layout(width, height) {
            if (selectedIndex >= 0) {
                val pos = position.value.coerceIn(0f, (count - 1).toFloat())
                val from = pos.toInt()
                val to = minOf(from + 1, count - 1)
                val fraction = pos - from
                val start = edges[from] + (edges[to] - edges[from]) * fraction
                val span = segmentWidth(from) + (segmentWidth(to) - segmentWidth(from)) * fraction
                val thumb = children.last().measure(Constraints.fixed(span.roundToInt(), height))
                thumb.placeRelativeWithLayer(0, 0) {
                    translationX = if (direction == LayoutDirection.Ltr) start else -start
                }
            }
            segments.forEachIndexed { i, segment -> segment.placeRelative(edges[i], 0) }
        }
    }
}

private fun IntrinsicMeasurable.twoLineWidth(longestWord: Int, fullWidth: Int): Int {
    val maxHeight = 2 * minIntrinsicHeight(Constraints.Infinity)
    if (minIntrinsicHeight(longestWord) <= maxHeight) return longestWord
    var low = longestWord + 1
    var high = fullWidth
    while (low < high) {
        val mid = low + (high - low) / 2
        if (minIntrinsicHeight(mid) <= maxHeight) high = mid else low = mid + 1
    }
    return low
}

// The minimum bounds describe the label area. The focus ring and touch target fill the maximum bounds.
private object SegmentLayout : LayoutModifier {
    override fun IntrinsicMeasureScope.minIntrinsicWidth(measurable: IntrinsicMeasurable, height: Int) =
        measurable.minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(measurable: IntrinsicMeasurable, height: Int) =
        measurable.maxIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(measurable: IntrinsicMeasurable, width: Int) =
        measurable.minIntrinsicHeight(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(measurable: IntrinsicMeasurable, width: Int) =
        measurable.maxIntrinsicHeight(width)

    override fun MeasureScope.measure(measurable: Measurable, constraints: Constraints): MeasureResult {
        val label = measurable.measure(Constraints.fixed(constraints.minWidth, constraints.minHeight))
        return layout(constraints.maxWidth, constraints.maxHeight) {
            label.placeRelative((constraints.maxWidth - label.width) / 2, (constraints.maxHeight - label.height) / 2)
        }
    }
}
