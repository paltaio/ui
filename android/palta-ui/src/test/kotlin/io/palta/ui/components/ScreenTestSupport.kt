package io.palta.ui.components

import android.view.View
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt

/** Robolectric qualifiers for a `412 x 892 dp` phone at density `2.75`. */
internal const val Phone412 = "w412dp-h892dp-440dpi"

/** Window insets a test hands the Compose host view. */
internal data class TestInsets(val status: Dp = 24.dp, val navigation: Dp = 48.dp, val ime: Dp = 0.dp)

/** A phone with a `24.dp` status bar and a `48.dp` three-button navigation bar. */
internal val PhoneInsets = TestInsets()

/** Hands [insets] to [view] as the window would after a layout. */
internal fun dispatchInsets(view: View, insets: TestInsets) {
    val density = view.resources.displayMetrics.density
    fun px(dp: Dp) = (dp.value * density).roundToInt()
    val status = WindowInsetsCompat.Type.statusBars()
    val navigation = WindowInsetsCompat.Type.navigationBars()
    val ime = WindowInsetsCompat.Type.ime()
    val compat = WindowInsetsCompat.Builder()
        .setInsets(status, Insets.of(0, px(insets.status), 0, 0))
        .setInsets(navigation, Insets.of(0, 0, 0, px(insets.navigation)))
        .setInsets(ime, Insets.of(0, 0, 0, px(insets.ime)))
        .setVisible(status or navigation or ime, true)
        .build()
    ViewCompat.dispatchApplyWindowInsets(view, compat)
}

/** Dispatches [insets] to [view] and runs one frame so layout reads them. */
internal fun ComposeTestRule.applyInsets(view: View, insets: TestInsets) {
    runOnIdle {
        dispatchInsets(view, insets)
        Snapshot.sendApplyNotifications()
    }
    mainClock.advanceTimeByFrame()
}

/** Scrolls [list] by [px] as a drag would, runs one frame, and returns the pixels the list took. */
internal fun ComposeTestRule.scrollList(list: LazyListState, px: Float): Float {
    val consumed = runOnIdle { list.dispatchRawDelta(px) }
    mainClock.advanceTimeByFrame()
    return consumed
}

/** Scrolls [list] to its end. */
internal fun ComposeTestRule.scrollToEnd(list: LazyListState) {
    while (scrollList(list, 100_000f) > 0f) {}
    runOnIdle {
        val info = list.layoutInfo
        check(info.visibleItemsInfo.last().index == info.totalItemsCount - 1) { "the last item is not laid out" }
    }
}

/** Bottom edge, in root px, of the last item laid out; the list sits at the root's top. */
internal fun LazyListState.lastItemBottom(): Int {
    val info = layoutInfo
    val last = info.visibleItemsInfo.last()
    return info.beforeContentPadding + last.offset + last.size
}

/** What a composed gallery screen hands back to the test. */
internal class ScreenHandles {
    lateinit var view: View
    lateinit var list: LazyListState

    /** Height in px of one line of the large title style, set by [MeasureTitleLine]. */
    var titleLine = 0
    private val taps = HashMap<String, Int>()

    fun tap(name: String) {
        taps.merge(name, 1, Int::plus)
    }

    fun tapsOf(name: String) = taps[name] ?: 0
}

/** Measures one line of the large title style at the composition's density into [h]; draws nothing. */
@Composable
internal fun MeasureTitleLine(h: ScreenHandles) {
    val measurer = rememberTextMeasurer()
    h.titleLine = measurer.measure("Boxes", PaltaTheme.typography.largeTitle).size.height
}

private class PairedBox(
    val name: String,
    val subtitle: String,
    val icon: ImageVector,
    val status: StatusBadgeState,
    val update: Boolean = false,
)

private val PairedBoxes = listOf(
    PairedBox("living-room-tv", "Online, 2 of 3 running", PaltaIcons.Tv, StatusBadgeState.Online, update = true),
    PairedBox("studio-display", "Online, 1 running", PaltaIcons.Monitor, StatusBadgeState.Online),
    PairedBox("lab-kiosk", "Offline, seen 12 min ago", PaltaIcons.Kiosk, StatusBadgeState.Offline, update = true),
    PairedBox("garage-cam", "Online, 1 of 2 running", PaltaIcons.Camera, StatusBadgeState.Online),
    PairedBox("hall-sign", "Online, 1 running", PaltaIcons.Kiosk, StatusBadgeState.Online),
    PairedBox("kitchen-frame", "Online, 1 running", PaltaIcons.Image, StatusBadgeState.Online),
    PairedBox("office-tv", "Online, nothing running", PaltaIcons.Tv, StatusBadgeState.Online),
)

/** The Boxes screen as the gallery shows it. Paired rows and "My code" count their taps in [h]. */
@Composable
internal fun BoxesScreen(h: ScreenHandles, bottomBar: Boolean = true) {
    h.view = LocalView.current
    val list = rememberLazyListState().also { h.list = it }
    val bar: (@Composable RowScope.() -> Unit)? = if (bottomBar) {
        {
            Button(
                "Pair a box", onClick = {}, modifier = Modifier.weight(1f),
                variant = ButtonVariant.Primary, leadingIcon = PaltaIcons.Plus,
            )
        }
    } else {
        null
    }
    Screen(
        title = "Boxes",
        subtitle = "6 online, 2 updates ready",
        listState = list,
        actions = {
            Button(
                "Settings", onClick = {}, variant = ButtonVariant.Ghost,
                size = ButtonSize.Icon, leadingIcon = PaltaIcons.Settings,
            )
        },
        bottomBar = bar,
    ) {
        item(key = "paired") {
            Section(header = "Paired with this phone") {
                for (box in PairedBoxes) {
                    ListRow(
                        box.name, subtitle = box.subtitle, leadingIcon = box.icon, leadingStatus = box.status,
                        onClick = { h.tap(box.name) },
                        trailing = if (box.update) ({ Badge("Update", tone = PaltaTone.Info) }) else null,
                    )
                }
            }
        }
        item(key = "nearby") {
            Section(
                header = "Nearby",
                actions = {
                    Button(
                        "Scan again", onClick = {}, variant = ButtonVariant.Ghost,
                        size = ButtonSize.Small, leadingIcon = PaltaIcons.Refresh,
                    )
                },
            ) {
                ListRow(
                    "palta-3f2a", subtitle = "Ready to pair", leadingIcon = PaltaIcons.Bluetooth,
                    actions = { Button("Pair", onClick = {}, size = ButtonSize.Small) },
                )
                ListRow(
                    "palta-91c0", subtitle = "Paired with another phone", leadingIcon = PaltaIcons.Bluetooth,
                    onClick = {}, enabled = false,
                )
            }
        }
        item(key = "phone") {
            Section(header = "This phone") {
                ListRow("My code", subtitle = "Key 7f3a 91c2 0d4e", leadingIcon = PaltaIcons.QrCode, onClick = { h.tap("My code") })
                ListRow(
                    "Scan a phone's code", subtitle = "Let another phone manage your boxes",
                    leadingIcon = PaltaIcons.Phone, onClick = {},
                )
            }
        }
    }
}

@Composable
private fun ContainerRow(name: String, subtitle: String, running: Boolean) {
    ListRow(
        name, subtitle = subtitle, leadingIcon = PaltaIcons.Cube,
        leadingStatus = if (running) null else StatusBadgeState.Offline,
        onClick = {},
        actions = { TestActionSwitch(checked = running, onCheckedChange = {}, description = "Run $name") },
    )
}

/** The detail screen's two header actions. */
@Composable
internal fun HeaderActions() {
    Button("Refresh status", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
    Button("More", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.MoreVertical)
}

/** The living-room-tv detail screen as the gallery shows it, at rest. */
@Composable
internal fun DetailScreen(h: ScreenHandles) {
    h.view = LocalView.current
    val list = rememberLazyListState().also { h.list = it }
    Screen(
        title = "living-room-tv",
        subtitle = "Box M1, BoxOS 0.4.1",
        icon = PaltaIcons.Tv,
        onBack = {},
        backLabel = "Back to boxes",
        listState = list,
        actions = { HeaderActions() },
    ) {
        item(key = "status") {
            FlowRow(
                Modifier.padding(top = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                StatusBadge("Online", StatusBadgeState.Online)
                Badge("Slot A")
            }
        }
        item(key = "update") {
            Callout(
                "BoxOS 0.4.2 is ready",
                Modifier.padding(top = 16.dp),
                body = "It starts on the next restart. If it fails to start, the box goes back to 0.4.1.",
                tone = PaltaTone.Info,
                icon = PaltaIcons.Download,
                actions = {
                    Button("Restart to update", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
                    Button("Later", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
                },
            )
        }
        item(key = "containers") {
            Section(
                header = "Containers",
                actions = {
                    Button("Add", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small, leadingIcon = PaltaIcons.Plus)
                },
            ) {
                ContainerRow("jellyfin", "Running", running = true)
                ContainerRow("kodi-screen", "Running", running = true)
                ContainerRow("pihole", "Stopped", running = false)
            }
        }
        item(key = "network") {
            Section(header = "Network") {
                ListRow("Ethernet", value = "192.0.2.143", leadingIcon = PaltaIcons.Plug, compact = true, emphasis = false)
                ListRow("Wi-Fi", value = "Off", leadingIcon = PaltaIcons.Wifi, compact = true, emphasis = false)
                ListRow(
                    "Bluetooth", value = "00:00:5E:00:53:07", leadingIcon = PaltaIcons.Bluetooth,
                    compact = true, emphasis = false,
                )
            }
        }
        item(key = "system") {
            Section(header = "System") {
                ListRow("Up for", value = "6 d 14 h", leadingIcon = PaltaIcons.Clock, compact = true, emphasis = false)
                ListRow("Boot", value = "Trial on next boot", leadingIcon = PaltaIcons.ShieldCheck, compact = true, emphasis = false)
                ListRow(
                    "Update source", value = "Image default", leadingIcon = PaltaIcons.Globe,
                    onClick = {}, compact = true, emphasis = false,
                )
            }
        }
        item(key = "actions") {
            Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button("Restart box", onClick = {}, modifier = Modifier.weight(1f))
                Button("Forget box", onClick = {}, modifier = Modifier.weight(1f), variant = ButtonVariant.DangerSoft)
            }
        }
    }
}

private const val SpecimenTag = "bleed-specimen"

/**
 * One full-bleed golden page drawn on `base` with no margin. A [fullScreen] page captures the whole
 * window; otherwise only its content, laid out at full width, is captured.
 */
internal class BleedPage(val key: String, val fullScreen: Boolean = true, val content: @Composable () -> Unit)

/**
 * Records `src/test/screenshots/<component>_<page>_<variant>.png` for pages that own the window edge
 * to edge. The clock stays paused; [record]'s `act` runs `100 ms` after the page was composed and
 * before the capture, to scroll or focus part of it.
 */
internal class BleedRecorder(private val compose: ComposeContentTestRule, private val component: String) {
    private var page by mutableStateOf<BleedPage?>(null)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var fontScale by mutableFloatStateOf(1f)
    private var generation by mutableIntStateOf(0)
    private var started = false

    /** The Compose host view, for insets and draw passes. */
    lateinit var view: View
        private set

    fun record(
        page: BleedPage,
        variant: String,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        accentColor: PaltaAccent = PaltaAccent.Neutral,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        scale: Float = 1f,
        insets: TestInsets? = null,
        act: (ComposeContentTestRule.() -> Unit)? = null,
    ) {
        fun select() {
            this.page = page
            appearance = look
            accent = accentColor
            direction = layoutDirection
            fontScale = scale
        }
        if (!started) {
            select()
            compose.mainClock.autoAdvance = false
            compose.setContent {
                view = LocalView.current
                key(generation) {
                    val density = LocalDensity.current
                    CompositionLocalProvider(
                        LocalLayoutDirection provides direction,
                        LocalDensity provides Density(density.density, fontScale),
                    ) {
                        PaltaTheme(appearance, accent) { this.page?.let { BleedContent(it) } }
                    }
                }
            }
            started = true
        } else {
            compose.runOnIdle {
                select()
                generation++
                // With the clock paused, the first swap after setContent is otherwise not applied
                // before the next frame, and the capture shows the previous page.
                Snapshot.sendApplyNotifications()
            }
        }
        compose.mainClock.advanceTimeByFrame()
        // A new page asks the window for insets again; the dispatch has to come after that.
        if (insets != null) compose.applyInsets(view, insets)
        compose.mainClock.advanceTimeBy(100)
        if (insets != null) compose.applyInsets(view, insets)
        act?.invoke(compose)
        val node = if (page.fullScreen) compose.onRoot() else compose.onNodeWithTag(SpecimenTag)
        node.captureRoboImage("src/test/screenshots/${component}_${page.key}_$variant.png")
    }
}

@Composable
private fun BleedContent(page: BleedPage) {
    val colors = PaltaTheme.colors
    Box(Modifier.fillMaxSize().drawBehind { drawRect(colors.base) }) {
        if (page.fullScreen) {
            page.content()
        } else {
            Column(Modifier.fillMaxWidth().testTag(SpecimenTag)) { page.content() }
        }
    }
}
