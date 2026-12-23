package io.palta.ui.consumer

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Badge
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.ListRow
import io.palta.ui.components.ListRowControl
import io.palta.ui.components.NavTabs
import io.palta.ui.components.NavTabsStyle
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.RadioGroupStyle
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Sheet
import io.palta.ui.components.Slider
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaFontUi
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            var appearance by remember { mutableStateOf(PaltaAppearance.Carbon) }
            var showMedia by rememberSaveable { mutableStateOf(false) }
            PaltaTheme(appearance) {
                if (showMedia) {
                    MediaScreen(onBack = { showMedia = false })
                } else {
                    DevicesScreen(
                        appearance, onAppearanceChange = { appearance = it },
                        onOpenMedia = { showMedia = true },
                    )
                }
            }
        }
    }
}

@Composable
private fun DevicesScreen(
    appearance: PaltaAppearance,
    onAppearanceChange: (PaltaAppearance) -> Unit,
    onOpenMedia: () -> Unit,
) {
    var syncing by remember { mutableStateOf(false) }
    var automatic by remember { mutableStateOf(true) }
    var interval by remember { mutableIntStateOf(30) }
    Screen(
        title = "Devices",
        subtitle = if (syncing) "Syncing" else "2 devices",
        actions = {
            Button(
                "Sync devices", onClick = { syncing = true }, variant = ButtonVariant.Ghost,
                size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh,
            )
        },
        bottomBar = {
            Button(
                if (syncing) "Stop sync" else "Sync now", onClick = { syncing = !syncing },
                modifier = Modifier.weight(1f), variant = ButtonVariant.Primary,
            )
        },
    ) {
        item {
            Section(header = "Paired") {
                ListRow(
                    title = "Living room",
                    subtitle = "Android TV",
                    value = "0.4.1",
                    leadingIcon = PaltaIcons.Tv,
                    onClick = { syncing = true },
                    trailing = { Badge("Update", tone = PaltaTone.Info) },
                )
                ListRow("Front desk", subtitle = "Kiosk", leadingIcon = PaltaIcons.Kiosk) {
                    Button("Sync", onClick = { syncing = true }, size = ButtonSize.Small)
                }
            }
        }
        item {
            Section(header = "Automatic sync") {
                ListRow(
                    "Sync on Wi-Fi", automatic, { automatic = it },
                    subtitle = "Every $interval minutes",
                    leadingIcon = PaltaIcons.Wifi,
                    loading = syncing,
                    loadingLabel = "Syncing",
                )
                RadioGroup(
                    options = listOf(15, 30, 60),
                    selected = interval,
                    onSelect = { interval = it },
                    optionLabel = { "$it min" },
                    modifier = Modifier.fillMaxWidth().padding(16.dp),
                    enabled = automatic,
                )
            }
        }
        item {
            Section(header = "Appearance") {
                RadioGroup(
                    PaltaAppearance.entries, appearance, onAppearanceChange, { it.name },
                    Modifier.fillMaxWidth().padding(16.dp),
                    style = RadioGroupStyle.Segmented,
                    enabled = true,
                )
            }
        }
        item {
            Section(header = "Media") {
                ListRow(
                    "Content and playback",
                    onClick = onOpenMedia,
                    trailing = { PaltaIcon(PaltaIcons.CaretRight, null) },
                )
            }
        }
        item {
            BasicText(
                text = "Palta UI consumer",
                modifier = Modifier.padding(16.dp),
                style = TextStyle(color = PaltaTheme.colors.inkMuted, fontFamily = PaltaFontUi),
            )
        }
    }
}

private enum class MediaTab(val label: String, val icon: ImageVector, val selectedIcon: ImageVector) {
    Content("Content", PaltaIcons.Layers, PaltaIcons.LayersFill),
    Schedule("Schedule", PaltaIcons.Calendar, PaltaIcons.CalendarFill),
    Publish("Publish", PaltaIcons.Deploy, PaltaIcons.DeployFill),
    Settings("Settings", PaltaIcons.Settings, PaltaIcons.SettingsFill),
}

private class MediaItem(val title: String, val kind: String, val icon: ImageVector)

private val MediaItems = listOf(
    MediaItem("Lobby welcome", "Image", PaltaIcons.ImageFill),
    MediaItem("City guide", "Web page", PaltaIcons.LinkFill),
    MediaItem("Live channel", "TV input", PaltaIcons.TvFill),
)

private val InputSources = listOf("HDMI 1", "HDMI 2", "USB-C")

private val percent: (Int) -> String = { "$it%" }

private fun List<String>.toggle(title: String) = if (title in this) this - title else this + title

@Composable
private fun MediaScreen(onBack: () -> Unit) {
    var tab by rememberSaveable { mutableStateOf(MediaTab.Content) }
    var tabsStyle by rememberSaveable { mutableStateOf(NavTabsStyle.Docked) }
    var live by rememberSaveable { mutableStateOf(listOf("Lobby welcome")) }
    // Titles of the selected rows, or null while the user is not selecting.
    var selection by rememberSaveable { mutableStateOf<List<String>?>(null) }
    var inputSource by rememberSaveable { mutableStateOf(InputSources.first()) }
    var showInputs by rememberSaveable { mutableStateOf(false) }
    val lists = MediaTab.entries.map { rememberLazyListState() }
    val list = lists[tab.ordinal]
    val scope = rememberCoroutineScope()
    val selected = selection
    val back = { if (selection != null) selection = null else onBack() }
    BackHandler(onBack = back)
    Screen(
        title = tab.label,
        onBack = back,
        listState = list,
        navTabs = {
            NavTabs(
                tabs = MediaTab.entries,
                selected = tab,
                onSelect = { tab = it },
                tabLabel = { it.label },
                tabIcon = { it.icon },
                style = tabsStyle,
                selectedTabIcon = { it.selectedIcon },
                onReselect = { scope.launch { list.animateScrollToItem(0) } },
            )
        },
        bottomBar = if (selected != null) {
            {
                Button(
                    "Clear selection", onClick = { selection = null }, variant = ButtonVariant.Ghost,
                    size = ButtonSize.Icon, leadingIcon = PaltaIcons.Close,
                )
                Button(
                    "Publish ${selected.size}",
                    onClick = {
                        live = (live + selected).distinct()
                        selection = null
                    },
                    modifier = Modifier.weight(1f), variant = ButtonVariant.Primary,
                    leadingIcon = PaltaIcons.Deploy, enabled = selected.isNotEmpty(),
                )
            }
        } else null,
    ) {
        // A key for each tab keeps its saved state while another tab shows.
        item(key = tab.name) {
            when (tab) {
                MediaTab.Content -> ContentSection(
                    live, selected,
                    onClick = { title ->
                        if (selected == null) live = live.toggle(title) else selection = selected.toggle(title)
                    },
                    onLongClick = { selection = listOf(it) },
                )
                MediaTab.Schedule -> ScheduleSection()
                MediaTab.Publish -> PublishSection()
                MediaTab.Settings -> SettingsSections(
                    tabsStyle, onTabsStyleChange = { tabsStyle = it },
                    inputSource, onOpenInputs = { showInputs = true },
                )
            }
        }
    }
    Sheet(showInputs, onDismissRequest = { showInputs = false }, title = "Input source") {
        RadioGroup(
            options = InputSources,
            selected = inputSource,
            onSelect = { inputSource = it },
            optionLabel = { it },
            modifier = Modifier.padding(top = 16.dp),
            style = RadioGroupStyle.List,
            optionDetail = { if (it == "USB-C") "Also charges the connected device" else null },
        )
    }
}

@Composable
private fun ContentSection(
    live: List<String>,
    selected: List<String>?,
    onClick: (String) -> Unit,
    onLongClick: (String) -> Unit,
) {
    Section(header = "Library", footer = "Tap to publish or withdraw. Touch and hold to select.") {
        for (item in MediaItems) {
            ListRow(
                title = item.title,
                subtitle = item.kind,
                value = if (item.title in live) "Live" else null,
                onClick = { onClick(item.title) },
                thumbnail = { MediaThumbnail(item.icon) },
                selected = selected?.contains(item.title),
                onLongClick = { onLongClick(item.title) },
                onLongClickLabel = "Select",
            )
        }
    }
}

@Composable
private fun MediaThumbnail(icon: ImageVector) {
    val colors = PaltaTheme.colors
    PaltaIcon(
        icon, null, Modifier.fillMaxSize().background(colors.info.fill).wrapContentSize(),
        size = 18.dp, tint = { colors.info.ink },
    )
}

@Composable
private fun ScheduleSection() {
    Section(header = "This week") {
        ListRow("Morning loop", subtitle = "Every day, 07:00 to 11:00", leadingIcon = PaltaIcons.Calendar)
        ListRow("Lunch menu", subtitle = "Monday to Friday, 11:00 to 15:00", leadingIcon = PaltaIcons.Calendar)
    }
}

@Composable
private fun PublishSection() {
    var livingRoom by rememberSaveable { mutableStateOf(true) }
    var nearby by rememberSaveable { mutableStateOf(false) }
    var publishing by rememberSaveable { mutableStateOf(false) }
    Section(header = "Screens") {
        ListRow(
            "Living room", livingRoom, { livingRoom = it },
            subtitle = if (publishing) "Publishing" else "Ready",
            leadingIcon = PaltaIcons.Tv,
            loading = publishing,
            loadingLabel = "Publishing",
            control = ListRowControl.Checkbox,
        )
        ListRow(
            "Include nearby screens", nearby, { nearby = it },
            leadingIcon = PaltaIcons.Search,
            control = ListRowControl.Checkbox,
        )
        ListRow("Publish content", leadingIcon = PaltaIcons.Deploy) {
            Button(
                if (publishing) "Stop" else "Start", onClick = { publishing = !publishing },
                size = ButtonSize.Small,
            )
        }
    }
}

@Composable
private fun SettingsSections(
    tabsStyle: NavTabsStyle,
    onTabsStyleChange: (NavTabsStyle) -> Unit,
    inputSource: String,
    onOpenInputs: () -> Unit,
) {
    var volume by rememberSaveable { mutableIntStateOf(40) }
    var appliedVolume by rememberSaveable { mutableIntStateOf(volume) }
    var brightness by rememberSaveable { mutableStateOf<Int?>(null) }
    var output by rememberSaveable { mutableStateOf("Speakers") }
    var expanded by rememberSaveable { mutableStateOf(false) }
    Column {
        Section(header = "Levels") {
            Slider(
                value = volume,
                onValueChange = { volume = it },
                label = "Volume",
                onValueChangeFinished = { appliedVolume = it },
                valueRange = 0..100,
                step = 5,
                valueText = percent,
                leadingIcon = PaltaIcons.Sound,
            )
            Slider(
                value = brightness,
                onValueChange = { brightness = it },
                label = "Brightness",
                valueRange = 10..100,
                step = 10,
                valueText = percent,
                unknownLabel = "Not reported",
                leadingIcon = PaltaIcons.Sun,
            )
            ListRow("Applied volume", value = percent(appliedVolume), compact = true)
        }
        Section(header = "Audio output") {
            RadioGroup(
                options = listOf("Speakers", "Optical"),
                selected = output,
                onSelect = { output = it },
                optionLabel = { it },
                style = RadioGroupStyle.List,
                optionDetail = { if (it == "Optical") "Fixed volume" else "Follows the volume level" },
            )
        }
        Section(header = "Display") {
            ListRow(
                "Advanced",
                leadingIcon = PaltaIcons.Sliders,
                onClick = { expanded = !expanded },
                trailing = { PaltaIcon(if (expanded) PaltaIcons.CaretDown else PaltaIcons.CaretRight, null) },
            )
            if (expanded) ListRow("Input source", value = inputSource, onClick = onOpenInputs)
        }
        Section(header = "Tab bar") {
            RadioGroup(
                options = listOf(NavTabsStyle.Docked, NavTabsStyle.Floating),
                selected = tabsStyle,
                onSelect = onTabsStyleChange,
                optionLabel = { it.name },
                modifier = Modifier.fillMaxWidth().padding(16.dp),
            )
        }
    }
}
