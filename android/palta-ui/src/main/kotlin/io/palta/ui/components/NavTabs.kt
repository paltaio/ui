package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.SubcomposeLayout
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleInsetRing
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

enum class NavTabsStyle { Docked, Floating }

/** What [NavTabs] reads from the [Screen] around it. */
internal class ScreenTabs(
    /** The system bars and the display cutout, without the keyboard. */
    val insets: WindowInsets,
    /** How far content reaches under the tabs, from 0 to 1. */
    val bottomFraction: () -> Float,
    /** 0 while the tabs show, 1 while the bottom bar has replaced them. */
    val swap: () -> Float,
    /** Whether the bottom bar covers exactly the tabs. */
    val barMatchesTabsHeight: () -> Boolean,
    val reachable: () -> Boolean,
)

internal val LocalScreenTabs = staticCompositionLocalOf<ScreenTabs?> { null }

@Composable
private fun standaloneTabs(): ScreenTabs {
    val insets = WindowInsets.systemBars.union(WindowInsets.displayCutout)
    return remember(insets) { ScreenTabs(insets, { 0f }, { 0f }, { false }, { true }) }
}

private val IconSize = 22.dp
private val LabelGap = 2.dp
private val LabelPadding = 4.dp
private val CellPadding = 7.dp
private val DockGap = 12.dp
private val FadeHeight = 24.dp

/**
 * The app's top-level destinations, along the bottom of the window. Pass it to the navTabs parameter of [Screen],
 * and use one [Screen] for every tab, changing its title, list state and content, so the tabs stay in place.
 * Outside a [Screen], place it at the bottom of the window.
 *
 * [NavTabsStyle.Docked] is a full-width bar. [NavTabsStyle.Floating] is a dock over the content, and touches beside it
 * reach the content.
 *
 * Three or four tabs with one-word labels fit best. Labels stay on one line: when one is too wide, all of them
 * shrink together, down to 11.dp, and are then cut short.
 *
 * When [selected] is not in [tabs], no tab is shown as selected. Set [selectedTabIcon] to a filled version of each
 * icon, so the selected tab does not stand out by color alone. [onReselect] runs on a tap on the selected tab.
 *
 * @throws IllegalArgumentException if [tabs] does not have two to five items or has duplicates.
 */
@Composable
fun <T> NavTabs(
    tabs: List<T>,
    selected: T,
    onSelect: (T) -> Unit,
    tabLabel: (T) -> String,
    tabIcon: (T) -> ImageVector,
    modifier: Modifier = Modifier,
    style: NavTabsStyle = NavTabsStyle.Docked,
    selectedTabIcon: ((T) -> ImageVector)? = null,
    onReselect: (() -> Unit)? = null,
) {
    require(tabs.size in 2..5) { "NavTabs needs two to five tabs" }
    require(tabs.distinct().size == tabs.size) { "NavTabs tabs must be distinct" }
    val colors = PaltaTheme.colors
    val shapes = PaltaTheme.shapes
    val screen = LocalScreenTabs.current ?: standaloneTabs()
    val haptics = rememberPaltaHaptics()
    val floating = style == NavTabsStyle.Floating
    // The tabs are composed while the bar is measured. They read the selection and the callbacks from state,
    // so a new selection recomposes only the two tabs it changes and leaves the measured bar alone.
    val selectedIndex = rememberUpdatedState(tabs.indexOf(selected))
    val select = rememberUpdatedState<(Int) -> Unit> { index -> onSelect(tabs[index]) }
    val reselect = rememberUpdatedState(onReselect)
    val position = pillPosition(tabs, selectedIndex)

    val items = keepEqual(tabs.map { NavTab(it, tabLabel(it), tabIcon(it), selectedTabIcon?.invoke(it)) })
    val labels = keepEqual(items.map { it.label })
    val text = PaltaTheme.typography.secondaryStrong
        .copy(textAlign = TextAlign.Center, textDirection = TextDirection.Content)
    val measurer = rememberTextMeasurer()
    fun widestLabel(style: TextStyle) =
        labels.maxOf { measurer.measure(it, style, softWrap = false, maxLines = 1).size.width }
    val widest = remember(measurer, labels, text) { widestLabel(text) }

    val row: @Composable (Modifier, TextStyle) -> Unit = { rowModifier, labelStyle ->
        TabRow(
            items, selectedIndex, position, labelStyle,
            shape = SquircleShape(if (floating) shapes.plane else shapes.control),
            reachable = screen.reachable,
            onTap = { index ->
                if (index == selectedIndex.value) {
                    reselect.value?.invoke()
                } else {
                    haptics.perform(PaltaHaptic.SegmentTick)
                    select.value(index)
                }
            },
            modifier = rowModifier,
        )
    }

    val dockHeight = remember { mutableIntStateOf(0) }
    val backdrop = if (floating) {
        Modifier.drawWithCache {
            val top = -FadeHeight.toPx()
            val base = colors.base
            val fade = Brush.verticalGradient(
                0f to base.copy(alpha = 0f), 0.5f to base.copy(alpha = 0.85f), 1f to base,
                startY = top, endY = dockHeight.intValue.toFloat(),
            )
            val area = Size(size.width, size.height - top)
            onDrawBehind { drawRect(fade, Offset(0f, top), area, alpha = 1f - screen.swap()) }
        }
    } else {
        Modifier.pointerInput(Unit) {}.drawBehind {
            val shown = tabsAlpha(screen.swap())
            // A bar of the same height fades in over an opaque surface, so the two never both show through.
            val surface = if (screen.barMatchesTabsHeight()) 1f else shown
            drawPinnedSurface(colors, screen.bottomFraction(), top = false, alpha = surface, edgeAlpha = shown)
        }
    }
    SubcomposeLayout(
        modifier.fillMaxWidth()
            .semantics {
                isTraversalGroup = true
                traversalIndex = 1f
            }
            .then(backdrop)
            .windowInsetsPadding(screen.insets.only(WindowInsetsSides.Bottom + WindowInsetsSides.Horizontal)),
    ) { bounds ->
        val width = bounds.maxWidth
        val pad = (if (floating) 6.dp else 8.dp).roundToPx()
        val margin = if (floating) 32.dp.roundToPx() else 0
        val widestCell = 120.dp.roundToPx()
        val ideal = if (floating) (widest + 24.dp.roundToPx()).coerceIn(88.dp.roundToPx(), widestCell) else widestCell
        val cellWidth = minOf((width - margin - 2 * pad) / items.size, ideal).coerceAtLeast(0)
        val labelStyle = fitLabels(text, widest, cellWidth - 2 * LabelPadding.roundToPx(), ::widestLabel)
        // Rounded once, so docked tabs are exactly as tall as a bottom bar of one button.
        val content = (CellPadding * 2 + IconSize + LabelGap).toPx() + labelStyle.lineHeight.toPx()
        val cellHeight = maxOf(56.dp.roundToPx(), content.roundToInt())
        val rowWidth = cellWidth * items.size
        if (floating) {
            val dockWidth = rowWidth + 2 * pad
            val height = cellHeight + 2 * pad
            dockHeight.intValue = height
            val side = ShadowSide.roundToPx()
            val top = ShadowTop.roundToPx()
            // The layer that fades the dock has to hold its shadow, so it is larger than the space the dock takes.
            val dock = subcompose(Unit) {
                Box(
                    Modifier.graphicsLayer { alpha = tabsAlpha(screen.swap()) }.then(ShadowPadding),
                    propagateMinConstraints = true,
                ) {
                    row(
                        Modifier.pointerInput(Unit) {}
                            .squircleSurface(FloatingShape, { colors.raised }, { floatShadow })
                            .specularRim(FloatingShape)
                            .padding(6.dp)
                            // Keeps a color change in the tabs from redrawing the dock and its shadow.
                            .graphicsLayer {},
                        labelStyle,
                    )
                }
            }.single().measure(Constraints.fixed(dockWidth + 2 * side, height + top + ShadowBottom.roundToPx()))
            layout(width, height + DockGap.roundToPx()) {
                dock.place((width - dockWidth) / 2 - side, -top)
            }
        } else {
            val cells = subcompose(Unit) { row(Modifier.graphicsLayer { alpha = tabsAlpha(screen.swap()) }, labelStyle) }
                .single().measure(Constraints.fixed(rowWidth, cellHeight))
            layout(width, cellHeight + 2 * pad) { cells.place((width - rowWidth) / 2, pad) }
        }
    }
}

private data class NavTab(val key: Any?, val label: String, val icon: ImageVector, val selectedIcon: ImageVector?)

/** The list from the last composition while it equals [list], so what reads it is not composed again. */
@Composable
private fun <T> keepEqual(list: List<T>): List<T> = remember(list) { list }

/** The index the pill is drawn at. It glides to each new [selected] index and starts at the first valid one. */
@Composable
private fun pillPosition(tabs: List<*>, selected: State<Int>): Animatable<Float, *> {
    val motion = PaltaTheme.motion
    val position = remember(tabs, selected.value >= 0) { Animatable(selected.value.coerceAtLeast(0).toFloat()) }
    // Launch each snapshotFlow update in a child coroutine to preserve spring velocity mid-glide.
    LaunchedEffect(position) {
        snapshotFlow { selected.value }.collect { index ->
            if (index >= 0 && position.targetValue != index.toFloat()) {
                launch { position.animateTo(index.toFloat(), motion.glide.toSpringSpec(visibilityThreshold = 0.001f)) }
            }
        }
    }
    return position
}

/** [style] shrunk until a label [widest] px wide in it fits in [room] px, but not below 11.dp. */
private fun Density.fitLabels(style: TextStyle, widest: Int, room: Int, measure: (TextStyle) -> Int): TextStyle {
    if (widest <= room) return style
    val full = style.fontSize.toPx()
    val floor = minOf(11.dp.toPx(), full)
    var size = full * room / widest
    while (true) {
        size = maxOf(size, floor)
        val next = style.copy(fontSize = size.toSp(), lineHeight = (style.lineHeight.toPx() * size / full).toSp())
        // Text does not shrink in exact proportion to its size, so the first guess can be a little too wide.
        if (size == floor || measure(next) <= room) return next
        size -= 0.5f
    }
}

@Composable
private fun TabRow(
    tabs: List<NavTab>,
    selectedIndex: State<Int>,
    position: Animatable<Float, *>,
    labelStyle: TextStyle,
    shape: SquircleShape,
    reachable: () -> Boolean,
    onTap: (Int) -> Unit,
    modifier: Modifier,
) {
    val colors = PaltaTheme.colors
    val count = tabs.size
    Layout(
        modifier = modifier.selectableGroup().semantics {
            collectionInfo = CollectionInfo(1, count)
            if (!reachable()) hideFromAccessibility()
        },
        content = {
            tabs.forEachIndexed { index, tab ->
                key(tab.key) {
                    TabCell(
                        tab.label, tab.icon, tab.selectedIcon, index, index == selectedIndex.value,
                        weight = { if (selectedIndex.value < 0) 0f else (1f - abs(position.value - index)).coerceIn(0f, 1f) },
                        labelStyle, shape, reachable, onTap = { onTap(index) },
                    )
                }
            }
            if (selectedIndex.value >= 0) {
                Spacer(
                    Modifier.squircleSurface(shape, { colors.accentSoft })
                        .squircleInsetRing(shape, 1.dp) { colors.hairline },
                )
            }
        },
    ) { children, bounds ->
        val cellWidth = bounds.maxWidth / count
        val cell = Constraints.fixed(cellWidth, bounds.maxHeight)
        val placeables = children.map { it.measure(cell) }
        val direction = layoutDirection
        layout(bounds.maxWidth, bounds.maxHeight) {
            // The pill is the last child, but goes under the tabs.
            placeables.getOrNull(count)?.placeRelativeWithLayer(0, 0) {
                val x = position.value.coerceIn(0f, (count - 1).toFloat()) * cellWidth
                translationX = if (direction == LayoutDirection.Ltr) x else -x
            }
            for (index in 0 until count) placeables[index].placeRelative(index * cellWidth, 0)
        }
    }
}

@Composable
private fun TabCell(
    label: String,
    icon: ImageVector,
    selectedIcon: ImageVector?,
    index: Int,
    selected: Boolean,
    weight: () -> Float,
    labelStyle: TextStyle,
    shape: SquircleShape,
    reachable: () -> Boolean,
    onTap: () -> Unit,
) {
    val colors = PaltaTheme.colors
    val source = remember { MutableInteractionSource() }
    val press = rememberPaltaPressState()
    fun iconInk() = lerp(lerp(colors.inkMuted, colors.inkStrong, press.progress), colors.accent, weight())
    Column(
        Modifier.focusRing(source, shape, PaltaFocusRingPlacement.Inner)
            .pressFeedback(source, press)
            .squircleSurface(shape, {
                val fill = colors.pressed
                fill.copy(alpha = fill.alpha * press.progress * (1f - weight()))
            })
            .focusProperties { if (!reachable()) canFocus = false }
            .selectable(
                selected, interactionSource = source, indication = null, role = Role.Tab,
                onClick = { if (reachable()) onTap() },
            )
            .semantics {
                collectionItemInfo = CollectionItemInfo(0, 1, index, 1)
                if (!reachable()) hideFromAccessibility()
            },
        verticalArrangement = Arrangement.spacedBy(LabelGap, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (selectedIcon == null) {
            PaltaIcon(icon, null, size = IconSize, tint = { iconInk() })
        } else {
            Box {
                // Each icon stays opaque for half of the change, so their shared outline never dims.
                PaltaIcon(icon, null, size = IconSize, tint = {
                    iconInk().let { it.copy(alpha = it.alpha * (2f * (1f - weight())).coerceAtMost(1f)) }
                })
                PaltaIcon(selectedIcon, null, size = IconSize, tint = {
                    iconInk().let { it.copy(alpha = it.alpha * (2f * weight()).coerceAtMost(1f)) }
                })
            }
        }
        BasicText(
            label, Modifier.padding(horizontal = LabelPadding), style = labelStyle,
            color = { lerp(colors.inkMuted, colors.inkStrong, maxOf(weight(), press.progress)) },
            maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis,
        )
    }
}
