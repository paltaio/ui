package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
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

internal class ScreenScroll(val listState: LazyListState) {
    var titleTop by mutableIntStateOf(0)
    var titleHeight by mutableIntStateOf(0)
    var headerHeight by mutableIntStateOf(0)
    var bottomBarHeight by mutableIntStateOf(0)
    var fadeDistance by mutableFloatStateOf(1f)

    fun titleVisibility() = largeTitleVisibility(
        listState.firstVisibleItemIndex, listState.firstVisibleItemScrollOffset, titleTop, titleHeight,
    )

    fun topFraction(): Float = if (listState.firstVisibleItemIndex > 0) 1f
    else (listState.firstVisibleItemScrollOffset.toFloat() / fadeDistance).coerceIn(0f, 1f)

    fun bottomFraction(): Float {
        val info = listState.layoutInfo
        val last = info.visibleItemsInfo.lastOrNull() ?: return 0f
        if (last.index < info.totalItemsCount - 1) return 1f
        val hidden = last.offset + last.size - (info.viewportEndOffset - bottomBarHeight)
        return (hidden.toFloat() / fadeDistance).coerceIn(0f, 1f)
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
    private val density: Density,
    private val safe: PaddingValues,
    private val bottomInsets: WindowInsets,
) : PaddingValues {
    override fun calculateLeftPadding(layoutDirection: LayoutDirection) = safe.calculateLeftPadding(layoutDirection) + 16.dp
    override fun calculateRightPadding(layoutDirection: LayoutDirection) = safe.calculateRightPadding(layoutDirection) + 16.dp
    override fun calculateTopPadding() = with(density) { scroll.headerHeight.toDp() }
    override fun calculateBottomPadding() = with(density) {
        val bar = scroll.bottomBarHeight
        if (bar > 0) bar.toDp() + 24.dp else max(48.dp, bottomInsets.getBottom(this).toDp() + 24.dp)
    }
}

private enum class ScreenKey { LargeTitle }

/**
 * An edge-to-edge list with a pinned [PageHeader] and optional [bottomBar].
 * Enable edge-to-edge drawing and set android:windowSoftInputMode="adjustResize" on the host
 * activity to keep the bottom bar above the screen's keyboard. The [bottomBar] stays
 * pinned when a modal overlay opens its own keyboard.
 * When largeTitle is true, the large title occupies list index 0.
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
    val scroll = remember(listState) { ScreenScroll(listState) }
    val density = LocalDensity.current
    val safe = WindowInsets.safeDrawing
    val base = WindowInsets.systemBars.union(WindowInsets.displayCutout)
    val ime = WindowInsets.ime
    val bottomInsets = remember(safe, base, ime, registry) { ScreenBottomInsets(safe, base, ime, registry) }
    val padding = remember(scroll, density, bottomInsets) {
        ScreenPadding(scroll, density, safe.asPaddingValues(density), bottomInsets)
    }
    Layout(
        modifier = modifier.fillMaxSize().drawBehind { drawRect(colors.base) },
        content = {
            PageHeader(
                title, onBack = onBack, backLabel = backLabel, actions = actions,
                titleVisibility = { if (largeTitle) scroll.titleVisibility() else 1f },
                scrollFraction = { scroll.topFraction() },
            )
            LazyColumn(
                Modifier.fillMaxSize().consumeWindowInsets(WindowInsets.safeDrawing),
                state = listState, contentPadding = padding,
            ) {
                if (largeTitle) {
                    item(key = ScreenKey.LargeTitle) { LargeTitle(title, subtitle, icon, scroll) }
                }
                content()
            }
            if (bottomBar != null) {
                Row(
                    Modifier.pinnedBar(top = false, insets = bottomInsets) { scroll.bottomFraction() }
                        .padding(vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    content = bottomBar,
                )
            }
        },
    ) { children, bounds ->
        val barBounds = bounds.copy(minHeight = 0)
        val header = children[0].measure(barBounds)
        val bar = children.getOrNull(2)?.measure(barBounds)
        scroll.headerHeight = header.height
        scroll.bottomBarHeight = bar?.height ?: 0
        scroll.fadeDistance = 16.dp.toPx()
        val list = children[1].measure(bounds)
        layout(list.width, list.height) {
            screenBar.height = bar?.height ?: 0
            list.place(0, 0)
            header.place(0, 0)
            bar?.place(0, list.height - bar.height)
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
