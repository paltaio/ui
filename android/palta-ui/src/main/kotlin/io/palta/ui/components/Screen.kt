package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.BringIntoViewSpec
import androidx.compose.foundation.gestures.LocalBringIntoViewSpec
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import androidx.core.view.WindowCompat
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt

internal class ScreenBar {
    var height by mutableIntStateOf(0)
}

internal object ScreenDrawStats {
    var titleVisibility = 0f
    var topFraction = 0f
    var bottomFraction = 0f
    var titleTop = 0
    var titleHeight = 0
}

internal fun largeTitleVisibility(index: Int, offset: Int, titleTop: Int, titleHeight: Int): Float = when {
    index > 0 -> 1f
    titleHeight == 0 -> 0f
    else -> ((offset - titleTop).toFloat() / titleHeight).coerceIn(0f, 1f)
}

internal class ScreenScroll(listState: LazyListState) {
    var listState by mutableStateOf(listState)
    var titleTop by mutableIntStateOf(0)
    var titleHeight by mutableIntStateOf(0)
    var headerHeight by mutableIntStateOf(0)
    var fadeDistance by mutableFloatStateOf(1f)

    fun titleVisibility() = largeTitleVisibility(
        listState.firstVisibleItemIndex, listState.firstVisibleItemScrollOffset, titleTop, titleHeight,
    )

    fun topFraction(): Float = if (listState.firstVisibleItemIndex > 0) 1f
    else (listState.firstVisibleItemScrollOffset.toFloat() / fadeDistance).coerceIn(0f, 1f)

    /** How far content reaches under a bar [barHeightPx] tall at the bottom of the screen. */
    fun bottomFraction(barHeightPx: Int): Float {
        val info = listState.layoutInfo
        val last = info.visibleItemsInfo.lastOrNull() ?: return 0f
        if (last.index < info.totalItemsCount - 1) return 1f
        val hidden = last.offset + last.size - (info.viewportEndOffset - barHeightPx)
        return (hidden.toFloat() / fadeDistance).coerceIn(0f, 1f)
    }
}

private const val SwapMillis = 230

// The tabs fade out over the first 90 ms of the swap, and the bar fades in over the last 160.
internal fun tabsAlpha(swap: Float): Float = (1f - swap * SwapMillis / 90f).coerceIn(0f, 1f)

private fun barAlpha(swap: Float): Float = ((swap * SwapMillis - 70f) / 160f).coerceIn(0f, 1f)

/** The tabs and the bottom bar of a [Screen]. The bar replaces the tabs, or stands alone when not [tabbed]. */
private class ScreenBottom(val tabbed: Boolean, barShown: Boolean) {
    /** 0 while the tabs show, 1 while the bar does. Without tabs it does not follow the bar. */
    val swap = Animatable(if (barShown) 1f else 0f)
    var tabsHeight by mutableIntStateOf(0)
    var barHeight by mutableIntStateOf(0)

    /** The bar shown most recently, kept to fade out after the caller has dropped it. */
    var lastBar: (@Composable RowScope.() -> Unit)? = null

    /** Whether to compose the bar: once the swap to it starts, a frame after the caller adds it. */
    val barStarted by derivedStateOf { !tabbed || swap.targetValue == 1f || swap.value > 0f }
    val barLeaving by derivedStateOf { tabbed && swap.value > 0f }
    val barPlaced by derivedStateOf { !tabbed || barAlpha(swap.value) > 0f }
    val tabsPlaced by derivedStateOf { swap.value < 1f }
    val tabsStaying by derivedStateOf { swap.targetValue == 0f && tabsAlpha(swap.value) > 0f }

    /** Height covered at the bottom of the screen, in px. */
    fun clearance(): Int {
        val extra = barHeight - tabsHeight
        return when {
            !tabbed -> barHeight
            extra > 0 -> tabsHeight + (extra * swap.value).roundToInt()
            else -> tabsHeight
        }
    }
}

/** Keeps focus, touches and accessibility services off a bar that is fading out. */
private val LeavingBar = Modifier.clearAndSetSemantics {}
    .focusProperties { canFocus = false }
    .pointerInput(Unit) {
        awaitPointerEventScope {
            while (true) awaitPointerEvent(PointerEventPass.Initial).changes.forEach { it.consume() }
        }
    }

private class ScreenBottomInsets(
    safe: WindowInsets,
    private val base: WindowInsets,
    private val ime: WindowInsets,
    private val registry: OverlayRegistry?,
) : WindowInsets by safe {
    private var imeCap: Int? = null
    private var lastIme = 0

    override fun getBottom(density: Density): Int {
        val rawIme = ime.getBottom(density)
        if (rawIme == 0) {
            imeCap = null
            lastIme = 0
            return base.getBottom(density)
        }
        // The overlay window can close before its keyboard finishes hiding.
        imeCap = if (registry?.target != null) {
            minOf(imeCap ?: lastIme, rawIme)
        } else {
            imeCap?.let { minOf(it, rawIme) }
        }
        lastIme = imeCap ?: rawIme
        return maxOf(base.getBottom(density), lastIme)
    }
}

private class ScreenPadding(
    private val scroll: ScreenScroll,
    private val bottom: ScreenBottom,
    private val density: Density,
    private val safe: PaddingValues,
    private val bottomInsets: WindowInsets,
) : PaddingValues {
    override fun calculateLeftPadding(layoutDirection: LayoutDirection) = safe.calculateLeftPadding(layoutDirection) + 16.dp
    override fun calculateRightPadding(layoutDirection: LayoutDirection) = safe.calculateRightPadding(layoutDirection) + 16.dp
    override fun calculateTopPadding() = with(density) { scroll.headerHeight.toDp() }
    override fun calculateBottomPadding() = with(density) {
        val covered = bottom.clearance()
        when {
            bottom.tabbed -> maxOf(covered, bottomInsets.getBottom(this)).toDp() + 24.dp
            covered > 0 -> covered.toDp() + 24.dp
            else -> max(48.dp, bottomInsets.getBottom(this).toDp() + 24.dp)
        }
    }
}

/** Scrolls a focused row clear of the header and of whatever covers the bottom of the screen. */
private class ScreenBringIntoViewSpec(
    private val outer: BringIntoViewSpec,
    private val scroll: ScreenScroll,
    private val bottom: ScreenBottom,
    private val density: Density,
    private val bottomInsets: WindowInsets,
) : BringIntoViewSpec {
    override fun calculateScrollDistance(offset: Float, size: Float, containerSize: Float): Float {
        val top = scroll.headerHeight + with(density) { 4.dp.toPx() }
        val covered = top + maxOf(bottom.clearance(), bottomInsets.getBottom(density)) + with(density) { 24.dp.toPx() }
        return outer.calculateScrollDistance(offset - top, size, (containerSize - covered).coerceAtLeast(0f))
    }
}

/** Gives each item [spec] back, so a scroller inside one does not make room for the screen's bars. */
private class ScreenListScope(
    private val list: LazyListScope,
    private val spec: BringIntoViewSpec,
) : LazyListScope {
    override fun item(key: Any?, contentType: Any?, content: @Composable LazyItemScope.() -> Unit) =
        list.item(key, contentType) {
            CompositionLocalProvider(LocalBringIntoViewSpec provides this@ScreenListScope.spec) { content() }
        }

    override fun items(
        count: Int,
        key: ((index: Int) -> Any)?,
        contentType: (index: Int) -> Any?,
        itemContent: @Composable LazyItemScope.(index: Int) -> Unit,
    ) = list.items(count, key, contentType) { index ->
        CompositionLocalProvider(LocalBringIntoViewSpec provides this@ScreenListScope.spec) { itemContent(index) }
    }

    override fun stickyHeader(key: Any?, contentType: Any?, content: @Composable LazyItemScope.(Int) -> Unit) =
        list.stickyHeader(key, contentType) { index ->
            CompositionLocalProvider(LocalBringIntoViewSpec provides this@ScreenListScope.spec) { content(index) }
        }
}

private enum class ScreenKey { LargeTitle }

private enum class ScreenSlot { Header, List, NavTabs, BottomBar }

/**
 * An edge-to-edge list with a pinned [PageHeader] and optional [bottomBar].
 * Enable edge-to-edge drawing and set android:windowSoftInputMode="adjustResize" on the host
 * activity to keep the bottom bar above the screen's keyboard. The [bottomBar] stays
 * pinned when a modal overlay opens its own keyboard.
 * When largeTitle is true, the large title occupies list index 0.
 *
 * [navTabs] holds a [NavTabs]. The keyboard covers the tabs instead of lifting them. A [bottomBar] set at the same
 * time replaces them, such as while the user selects rows, and the two fade as it comes and goes. Put the actions
 * of a screen with tabs in [actions]. With [navTabs] set, the last [bottomBar] stays composed while it fades out
 * after [bottomBar] becomes null, so its lambda should capture immutable values rather than read the nullable state
 * that cleared it.
 *
 * @throws IllegalArgumentException if [subtitle] or [icon] is set without `largeTitle = true`.
 */
@Composable
fun Screen(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    icon: ImageVector? = null,
    largeTitle: Boolean = true,
    onBack: (() -> Unit)? = null,
    backLabel: String = "Back",
    listState: LazyListState = rememberLazyListState(),
    actions: (@Composable RowScope.() -> Unit)? = null,
    bottomBar: (@Composable RowScope.() -> Unit)? = null,
    navTabs: (@Composable () -> Unit)? = null,
    content: LazyListScope.() -> Unit,
) {
    require(largeTitle || (subtitle == null && icon == null)) { "Screen subtitle and icon need largeTitle" }
    val colors = PaltaTheme.colors
    val view = LocalView.current
    LaunchedEffect(view, colors) {
        val window = view.context.findActivity()?.window ?: return@LaunchedEffect
        val bars = WindowCompat.getInsetsController(window, view)
        snapshotFlow { colors.isDark }.collect { dark ->
            bars.isAppearanceLightStatusBars = !dark
            bars.isAppearanceLightNavigationBars = !dark
        }
    }

    val registry = view.context.findActivity()?.window?.decorView?.overlayRegistry()
    val bars = registry?.bars
    val screenBar = remember { ScreenBar() }
    DisposableEffect(bars) {
        bars?.add(screenBar)
        onDispose { bars?.remove(screenBar) }
    }
    // One instance for every list state, so a new one does not replace the list's padding too.
    val scroll = remember { ScreenScroll(listState) }
    scroll.listState = listState
    val density = LocalDensity.current
    val safe = WindowInsets.safeDrawing
    val base = WindowInsets.systemBars.union(WindowInsets.displayCutout)
    val ime = WindowInsets.ime
    val bottomInsets = remember(safe, base, ime, registry) { ScreenBottomInsets(safe, base, ime, registry) }
    // Tabs that arrive or leave start over with the bar fully in or out.
    val bottom = remember(navTabs != null) { ScreenBottom(navTabs != null, bottomBar != null) }
    LaunchedEffect(bottom, bottomBar != null) {
        val swap = bottom.swap
        val target = if (bottomBar != null) 1f else 0f
        if (bottom.tabbed && (swap.value != target || swap.targetValue != target)) {
            swap.animateTo(target, tween(SwapMillis, easing = LinearEasing))
        }
    }
    val bar = when {
        // The caller's own changes, such as rows turning selectable, take up the first frame.
        bottomBar != null -> if (bottom.barStarted) bottomBar else null
        bottom.barLeaving -> bottom.lastBar
        else -> null
    }
    SideEffect {
        if (bottom.tabbed && bottomBar != null) bottom.lastBar = bottomBar
        else if (!bottom.barLeaving) bottom.lastBar = null
    }
    val padding = remember(bottom, density, bottomInsets) {
        ScreenPadding(scroll, bottom, density, safe.asPaddingValues(density), bottomInsets)
    }
    val outerBringIntoView = LocalBringIntoViewSpec.current
    val screenBringIntoView = remember(outerBringIntoView, bottom, density, bottomInsets) {
        ScreenBringIntoViewSpec(outerBringIntoView, scroll, bottom, density, bottomInsets)
    }
    val screenTabs = remember(bottom, base, bottomInsets, density) {
        val reachable = derivedStateOf {
            val height = bottom.tabsHeight
            bottom.tabsStaying && (height == 0 || bottomInsets.getBottom(density) < height)
        }
        ScreenTabs(
            insets = base,
            bottomFraction = { scroll.bottomFraction(bottom.tabsHeight) },
            swap = { bottom.swap.value },
            barMatchesTabsHeight = {
                bottom.barHeight == bottom.tabsHeight && bottomInsets.getBottom(density) == base.getBottom(density)
            },
            reachable = { reachable.value },
        )
    }
    Layout(
        modifier = modifier.fillMaxSize().drawBehind { drawRect(colors.base) },
        content = {
            PageHeader(
                title, Modifier.layoutId(ScreenSlot.Header),
                onBack = onBack, backLabel = backLabel, actions = actions,
                titleVisibility = { if (largeTitle) scroll.titleVisibility() else 1f },
                scrollFraction = { scroll.topFraction() },
            )
            CompositionLocalProvider(LocalBringIntoViewSpec provides screenBringIntoView) {
                LazyColumn(
                    Modifier.layoutId(ScreenSlot.List).fillMaxSize().consumeWindowInsets(WindowInsets.safeDrawing),
                    state = listState, contentPadding = padding,
                ) {
                    if (largeTitle) {
                        item(key = ScreenKey.LargeTitle) { LargeTitle(title, subtitle, icon, scroll) }
                    }
                    with(ScreenListScope(this, outerBringIntoView)) { content() }
                }
            }
            if (navTabs != null) {
                Box(Modifier.layoutId(ScreenSlot.NavTabs)) {
                    CompositionLocalProvider(LocalScreenTabs provides screenTabs, content = navTabs)
                }
            }
            if (bar != null) {
                Row(
                    Modifier.layoutId(ScreenSlot.BottomBar)
                        .then(if (bottomBar == null) LeavingBar else Modifier)
                        .pinnedBar(top = false, insets = bottomInsets) { scroll.bottomFraction(bottom.barHeight) }
                        .padding(vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    content = bar,
                )
            }
        },
    ) { children, bounds ->
        val barBounds = bounds.copy(minHeight = 0)
        val header = children.first { it.layoutId == ScreenSlot.Header }.measure(barBounds)
        val tabs = children.firstOrNull { it.layoutId == ScreenSlot.NavTabs }?.measure(barBounds)
        val actionBar = children.firstOrNull { it.layoutId == ScreenSlot.BottomBar }?.measure(barBounds)
        scroll.headerHeight = header.height
        bottom.tabsHeight = tabs?.height ?: 0
        bottom.barHeight = actionBar?.height ?: 0
        scroll.fadeDistance = 16.dp.toPx()
        val list = children.first { it.layoutId == ScreenSlot.List }.measure(bounds)
        layout(list.width, list.height) {
            screenBar.height = bottom.clearance()
            list.place(0, 0)
            header.place(0, 0)
            if (tabs != null && bottom.tabsPlaced) tabs.place(0, list.height - tabs.height)
            if (actionBar != null && bottom.barPlaced) {
                val y = list.height - actionBar.height
                if (bottom.tabbed) {
                    actionBar.placeWithLayer(0, y) { alpha = barAlpha(bottom.swap.value) }
                } else {
                    actionBar.place(0, y)
                }
            }
        }
    }
}

@Composable
private fun LargeTitle(title: String, subtitle: String?, icon: ImageVector?, scroll: ScreenScroll) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    // Android can break a hyphenated identifier in the middle of a word.
    val breakableTitle = remember(title) { title.replace("-", "-\u200B") }
    Layout(
        content = {
            if (icon != null) PaltaIcon(icon, null, size = 44.dp, tint = { colors.inkStrong })
            BasicText(
                breakableTitle, Modifier.clearAndSetSemantics {},
                style = type.largeTitle.contentAligned(),
                color = { colors.inkStrong },
            )
            if (subtitle != null) {
                BasicText(
                    subtitle, style = type.subhead.contentAligned(),
                    color = { colors.inkMuted },
                )
            }
        },
    ) { children, bounds ->
        var index = 0
        val glyph = if (icon == null) null else children[index++].measure(bounds)
        val text = children[index++].measure(bounds)
        val sub = children.getOrNull(index)?.measure(bounds)
        val inset = 4.dp.roundToPx()
        val top = inset + if (glyph == null) 0 else glyph.height + 12.dp.roundToPx()
        val end = top + text.height
        val subTop = end + if (sub == null) 0 else 2.dp.roundToPx()
        layout(bounds.maxWidth, subTop + (sub?.height ?: 0) + inset) {
            scroll.titleTop = top
            scroll.titleHeight = text.height
            ScreenDrawStats.titleTop = top
            ScreenDrawStats.titleHeight = text.height
            glyph?.placeRelative(0, inset)
            text.placeRelative(0, top)
            sub?.placeRelative(0, subTop)
        }
    }
}
