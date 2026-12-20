package io.palta.ui.gallery

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Badge
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.Callout
import io.palta.ui.components.ListRow
import io.palta.ui.components.PageHeader
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme

private fun Modifier.route(name: String, readout: String) = semantics {
    contentDescription = "route:$name"
    stateDescription = readout
}

@Composable
private fun HeaderActions(onAction: (String) -> Unit) {
    Button(
        "Refresh status", onClick = { onAction("Refresh status") }, variant = ButtonVariant.Ghost,
        size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh,
    )
    Button(
        "More", onClick = { onAction("More") }, variant = ButtonVariant.Ghost,
        size = ButtonSize.Icon, leadingIcon = PaltaIcons.MoreVertical,
    )
}

@Composable
internal fun PageHeaderRoute() {
    val colors = PaltaTheme.colors
    var readout by rememberSaveable { mutableStateOf("") }
    var fraction by rememberSaveable { mutableFloatStateOf(1f) }
    val consumed = Modifier.consumeWindowInsets(WindowInsets.safeDrawing)
    Column(Modifier.fillMaxSize().route("page-header", readout).drawBehind { drawRect(colors.base) }) {
        PageHeader("Boxes")
        val actions: @Composable RowScope.() -> Unit = { HeaderActions { readout = it } }
        PageHeader(
            "living-room-tv", consumed, onBack = { readout = "back 2" }, backLabel = "Back to boxes",
            scrollFraction = { 1f }, actions = actions,
        )
        PageHeader(
            "living-room-tv", consumed, onBack = { readout = "back 3" }, backLabel = "Back to boxes",
            titleVisibility = { 0.5f }, scrollFraction = { 0.5f }, actions = actions,
        )
        PageHeader(
            "garage-cam-above-the-side-entrance-door", consumed.width(320.dp),
            onBack = { readout = "back 4" }, backLabel = "Back to boxes", actions = actions,
        )
        PageHeader("kitchen-frame", consumed, titleVisibility = { fraction }, scrollFraction = { fraction })
        Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            for (label in listOf("0", "0.25", "0.5", "1")) {
                Button(label, onClick = { fraction = label.toFloat() }, size = ButtonSize.Small)
            }
        }
    }
}

@Composable
internal fun ScreenRoutes(route: String, largeTitle: Boolean, bottomBar: Boolean, scroll: Int, busy: Boolean) {
    var detail by rememberSaveable { mutableStateOf(route == "detail") }
    var readout by rememberSaveable { mutableStateOf("") }
    val boxes = rememberLazyListState()
    val back = { detail = false }
    BackHandler(enabled = detail, onBack = back)
    if (detail) {
        DetailRoute(
            largeTitle, busy, if (route == "detail") scroll else 0,
            onBack = back,
        )
    } else {
        BoxesRoute(
            Modifier.route("boxes", readout), boxes, largeTitle, bottomBar, if (route == "boxes") scroll else 0,
            onAction = { readout = it },
            onOpen = {
                readout = it
                detail = true
            },
        )
    }
}

@Composable
private fun InitialScroll(list: LazyListState, offset: Int) {
    if (offset <= 0) return
    LaunchedEffect(list, offset) {
        withFrameNanos {}
        if (!list.canScrollBackward) list.scrollToItem(0, offset)
    }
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

@Composable
private fun BoxesRoute(
    modifier: Modifier,
    list: LazyListState,
    largeTitle: Boolean,
    bottomBar: Boolean,
    scroll: Int,
    onAction: (String) -> Unit,
    onOpen: (String) -> Unit,
) {
    InitialScroll(list, scroll)
    val bar: (@Composable RowScope.() -> Unit)? = if (bottomBar) {
        {
            Button(
                "Pair a box", onClick = { onAction("Pair a box") }, modifier = Modifier.weight(1f),
                variant = ButtonVariant.Primary, size = ButtonSize.Default, leadingIcon = PaltaIcons.Plus,
            )
        }
    } else {
        null
    }
    Screen(
        title = "Boxes",
        modifier = modifier,
        largeTitle = largeTitle,
        subtitle = if (largeTitle) "6 online, 2 updates ready" else null,
        listState = list,
        actions = {
            Button(
                "Settings", onClick = { onAction("Settings") }, variant = ButtonVariant.Ghost,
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
                        onClick = { onOpen(box.name) },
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
                        "Scan again", onClick = { onAction("Scan again") }, variant = ButtonVariant.Ghost,
                        size = ButtonSize.Small, leadingIcon = PaltaIcons.Refresh,
                    )
                },
            ) {
                ListRow(
                    "palta-3f2a", subtitle = "Ready to pair", leadingIcon = PaltaIcons.Bluetooth,
                    actions = { Button("Pair", onClick = { onAction("Pair") }, size = ButtonSize.Small) },
                )
                ListRow(
                    "palta-91c0", subtitle = "Paired with another phone", leadingIcon = PaltaIcons.Bluetooth,
                    onClick = {}, enabled = false,
                )
            }
        }
        item(key = "phone") {
            Section(header = "This phone") {
                ListRow(
                    "My code", subtitle = "Key 7f3a 91c2 0d4e", leadingIcon = PaltaIcons.QrCode,
                    onClick = { onAction("My code") },
                )
                ListRow(
                    "Scan a phone's code", subtitle = "Let another phone manage your boxes",
                    leadingIcon = PaltaIcons.Phone, onClick = { onAction("Scan a phone's code") },
                )
            }
        }
    }
}

@Composable
private fun ContainerRow(name: String, started: Boolean, busy: Boolean = false, onAction: (String) -> Unit) {
    var running by rememberSaveable { mutableStateOf(started) }
    ListRow(
        name,
        subtitle = when {
            busy -> "Starting"
            running -> "Running"
            else -> "Stopped"
        },
        leadingIcon = PaltaIcons.Cube,
        leadingStatus = if (running || busy) null else StatusBadgeState.Offline,
        onClick = { onAction(name) },
        actions = { RunSwitch(name, running, busy) { running = it } },
    )
}

@Composable
private fun DetailRoute(largeTitle: Boolean, busy: Boolean, scroll: Int, onBack: () -> Unit) {
    var readout by rememberSaveable { mutableStateOf("") }
    val list = rememberLazyListState()
    InitialScroll(list, scroll)
    Screen(
        title = "living-room-tv",
        modifier = Modifier.route("detail", readout),
        largeTitle = largeTitle,
        subtitle = if (largeTitle) "Box M1, BoxOS 0.4.1" else null,
        icon = if (largeTitle) PaltaIcons.Tv else null,
        onBack = onBack,
        backLabel = "Back to boxes",
        listState = list,
        actions = { HeaderActions { readout = it } },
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
                modifier = Modifier.padding(top = 16.dp),
                body = "It starts on the next restart. If it fails to start, the box goes back to 0.4.1.",
                tone = PaltaTone.Info,
                icon = PaltaIcons.Download,
                actions = {
                    Button(
                        "Restart to update", onClick = { readout = "Restart to update" },
                        variant = ButtonVariant.Primary, size = ButtonSize.Small,
                    )
                    Button("Later", onClick = { readout = "Later" }, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
                },
            )
        }
        item(key = "containers") {
            Section(
                header = "Containers",
                actions = {
                    Button(
                        "Add", onClick = { readout = "Add" }, variant = ButtonVariant.Ghost,
                        size = ButtonSize.Small, leadingIcon = PaltaIcons.Plus,
                    )
                },
            ) {
                ContainerRow("jellyfin", started = true) { readout = it }
                ContainerRow("kodi-screen", started = true) { readout = it }
                ContainerRow("pihole", started = false, busy = busy) { readout = it }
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
                    onClick = { readout = "Update source" }, compact = true, emphasis = false,
                )
            }
        }
        item(key = "actions") {
            Row(Modifier.fillMaxWidth().padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button("Restart box", onClick = { readout = "Restart box" }, modifier = Modifier.weight(1f))
                Button(
                    "Forget box", onClick = { readout = "Forget box" },
                    modifier = Modifier.weight(1f), variant = ButtonVariant.DangerSoft,
                )
            }
        }
    }
}
