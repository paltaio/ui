package io.palta.ui.components

import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.pixels
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme

/** Test tag on [NavTabs], through its `modifier`, and on the whole [TabbedScreen]. */
private const val TabsTag = "nav-tabs"
internal const val TabbedHost = "tabbed-host"

/** Description of the control that fills [TabbedScreen]'s bottom bar. */
internal const val BarAction = "Assign"

/** Fill of the `24.dp` square at the start of [TabbedScreen]'s bottom bar, a color no theme uses. */
internal val BarMarker = Color(0xFFFF00FF)

/** The gallery's media destinations, then two more for bars of five tabs. */
internal enum class MediaTab(val label: String, val icon: ImageVector, val selectedIcon: ImageVector) {
    Tvs("TVs", PaltaIcons.Tv, PaltaIcons.TvFill),
    Content("Content", PaltaIcons.Layers, PaltaIcons.LayersFill),
    Schedules("Schedules", PaltaIcons.Calendar, PaltaIcons.CalendarFill),
    Links("Links", PaltaIcons.Link, PaltaIcons.LinkFill),
    Settings("Settings", PaltaIcons.Settings, PaltaIcons.SettingsFill),
}

/** A glyph that fills its whole box, so any pixel of it shows the icon's color unmixed. */
private val SolidIcon = ImageVector.Builder("solid", 24.dp, 24.dp, 24f, 24f).apply {
    path(fill = SolidColor(Color.Black)) {
        moveTo(0f, 0f)
        horizontalLineTo(24f)
        verticalLineTo(24f)
        horizontalLineTo(0f)
        close()
    }
}.build()

/** The state of one [TabbedScreen], what it hands back to the test, and every callback in order. */
internal class TabbedHandles(
    style: NavTabsStyle = NavTabsStyle.Docked,
    count: Int = 3,
    selected: MediaTab = MediaTab.Tvs,
) {
    lateinit var view: View
    lateinit var list: LazyListState
    val modes = InputModes()
    val toasts = ToastHostState()

    val tabs = MediaTab.entries.take(count)
    var style by mutableStateOf(style)
    var selected by mutableStateOf(selected)

    /** Whether the screen has tabs, and whether it shows its bottom bar. */
    var tabbed by mutableStateOf(true)
    var selecting by mutableStateOf(false)

    /** Height of the bar's control; the bar adds `12.dp` above and below it and the bottom inset. */
    var barContent by mutableStateOf(48.dp)

    /** Whether the list holds clickable rows or one tall empty item. */
    var rows by mutableStateOf(true)
    var solidIcons = false

    val barFocus = FocusRequester()
    var barFocused = false
    var barsComposed = 0

    /** `select Content`, `reselect`, `row 3` or [BarAction]. */
    val log = mutableListOf<String>()

    /** What the screen reports to a toast host as covered at its bottom, in px. */
    val clearance: Int get() = view.rootView.overlayRegistry().bars.single().height
}

@Composable
internal fun MediaTabs(h: TabbedHandles) {
    NavTabs(
        tabs = h.tabs,
        selected = h.selected,
        onSelect = {
            h.log += "select ${it.label}"
            h.selected = it
        },
        tabLabel = { it.label },
        tabIcon = { if (h.solidIcons) SolidIcon else it.icon },
        modifier = Modifier.testTag(TabsTag),
        style = h.style,
        selectedTabIcon = { if (h.solidIcons) SolidIcon else it.selectedIcon },
        onReselect = { h.log += "reselect" },
    )
}

/** A bar with nothing in it that builds a path or a shadow mask. */
@Composable
private fun RowScope.PlainBar(h: TabbedHandles) {
    DisposableEffect(h) {
        h.barsComposed++
        onDispose { h.barsComposed-- }
    }
    Box(Modifier.size(24.dp).background(BarMarker))
    Box(
        Modifier.weight(1f).height(h.barContent)
            .focusRequester(h.barFocus)
            .onFocusChanged { h.barFocused = it.isFocused }
            .clickable(role = Role.Button) { h.log += BarAction }
            .semantics { contentDescription = BarAction },
    )
}

/** One [Screen] with tabs, a bottom bar while selecting, and a toast host over it, as [h] says. */
@Composable
internal fun TabbedScreen(h: TabbedHandles, bar: @Composable RowScope.() -> Unit = { PlainBar(h) }) {
    h.view = LocalView.current
    h.modes.manager = LocalInputModeManager.current
    val list = rememberLazyListState().also { h.list = it }
    Box(Modifier.testTag(TabbedHost).fillMaxSize()) {
        Screen(
            title = "Media",
            listState = list,
            bottomBar = if (h.selecting) bar else null,
            navTabs = if (h.tabbed) {
                { MediaTabs(h) }
            } else {
                null
            },
        ) {
            if (h.rows) {
                item(key = "rows") {
                    Section { for (n in 0 until 24) ListRow("Row $n", onClick = { h.log += "row $n" }) }
                }
            } else {
                item(key = "blank") { Spacer(Modifier.height(2000.dp)) }
            }
        }
        ToastHost(h.toasts, Modifier.fillMaxSize())
    }
}

/** Shows [content] around [h]'s screen with a phone's bars and lets it settle. */
internal fun ComposeContentTestRule.showTabbed(
    h: TabbedHandles,
    appearance: PaltaAppearance = PaltaAppearance.Carbon,
    content: @Composable () -> Unit = { TabbedScreen(h) },
) {
    setContent { PaltaTheme(appearance, content = content) }
    waitForIdle()
    applyInsets(h.view, PhoneInsets)
    waitForIdle()
}

internal fun isTab(tab: MediaTab): SemanticsMatcher =
    hasText(tab.label) and SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab)

internal fun ComposeTestRule.tab(tab: MediaTab): SemanticsNodeInteraction = onNode(isTab(tab))

internal fun ComposeTestRule.tabBounds(tab: MediaTab): Rect = tab(tab).fetchSemanticsNode().boundsInRoot

/** The node that groups the tabs: the closest one above them. */
private fun ComposeTestRule.tabRow(): SemanticsNode =
    checkNotNull(tab(MediaTab.Tvs).fetchSemanticsNode().parent) { "the tabs have no node above them" }

/** Bounds of the whole [NavTabs], insets included. */
internal fun ComposeTestRule.tabsSlot(): Rect = onNodeWithTag(TabsTag).fetchSemanticsNode().boundsInRoot

internal fun ComposeTestRule.hostBounds(): Rect = onNodeWithTag(TabbedHost).fetchSemanticsNode().boundsInRoot

internal fun ComposeTestRule.px(dp: Float): Float = dp * density.density

/** The pixels of the whole [TabbedScreen]. */
internal fun ComposeTestRule.shot(): Pixels = onNodeWithTag(TabbedHost).pixels()

/** Taps [point] on the screen, whatever takes the touch there. */
internal fun ComposeTestRule.tapAt(point: Offset) {
    onRoot().performTouchInput { click(point) }
    waitForIdle()
}

/** Whether the tab row and each tab carry the hidden property; fails when they disagree. */
internal fun ComposeTestRule.tabsHidden(h: TabbedHandles): Boolean {
    val nodes = listOf("tab row" to tabRow()) + h.tabs.map { it.label to tab(it).fetchSemanticsNode() }
    val hidden = nodes.map { (name, node) -> name to (SemanticsProperties.HideFromAccessibility in node.config) }
    check(hidden.map { it.second }.distinct().size == 1) { "only some nodes are hidden from accessibility: $hidden" }
    return hidden.first().second
}

/** Runs frames with the clock paused until [done] holds. */
internal fun ComposeTestRule.framesUntil(label: String, done: () -> Boolean) {
    repeat(40) {
        mainClock.advanceTimeByFrame()
        waitForIdle()
        if (done()) return
    }
    throw AssertionError("$label did not happen in 40 frames")
}

/** True while a recomposer has work queued, a frame awaiter included. */
internal fun ComposeTestRule.framesPending(): Boolean = runOnIdle {
    val recomposers = Recomposer.runningRecomposers.value
    check(recomposers.isNotEmpty()) { "no running recomposer" }
    recomposers.any { it.hasPendingWork }
}
