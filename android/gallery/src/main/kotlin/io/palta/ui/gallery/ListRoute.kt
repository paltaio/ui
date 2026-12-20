package io.palta.ui.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Badge
import io.palta.ui.components.ListRow
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.Spinner
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme

@Composable
internal fun ListRoute() {
    val colors = PaltaTheme.colors
    val floating = SquircleShape(PaltaTheme.shapes.floating)
    var looking by rememberSaveable { mutableStateOf(true) }
    LazyColumn(
        Modifier.fillMaxSize().semantics { contentDescription = "route:list" },
        contentPadding = PaddingValues(16.dp),
    ) {
        item { Paired() }
        item { Nearby(looking = looking) }
        item { Nearby(looking = false, onScan = { looking = !looking }) }
        item { Toggles() }
        item { Network() }
        item { Containers() }
        item {
            Section(header = "Update source", footer = "Boxes check this address for BoxOS updates once a day.") {
                ListRow("Release channel", value = "Stable", leadingIcon = PaltaIcons.Download, onClick = {})
            }
        }
        item {
            Section(header = "Wi-Fi") {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Caption("Pick the network the box joins. It stays on Ethernet while Wi-Fi is off.")
                }
                ListRow("palta-home", subtitle = "Saved", leadingIcon = PaltaIcons.Wifi, onClick = {})
                ListRow("Other network", leadingIcon = PaltaIcons.Plus, onClick = {})
            }
        }
        item {
            Section(
                header = "Boxes paired with this phone and seen on the nearby networks",
                headerAside = "Scanning nearby",
            ) {
                ListRow("palta-3f2a", subtitle = "Ready to pair", leadingIcon = PaltaIcons.Bluetooth, onClick = {})
            }
        }
        item {
            Column(Modifier.padding(top = 16.dp)) {
                Group("Standalone") {
                    ListRow(
                        "living-room-tv", subtitle = "Online, 2 of 3 running",
                        leadingIcon = PaltaIcons.Tv, leadingStatus = StatusBadgeState.Online, onClick = {},
                    )
                    Box(Modifier.squircleSurface(floating, { colors.raised }).padding(vertical = 12.dp)) {
                        ListRow(
                            "studio-display", subtitle = "Online", leadingIcon = PaltaIcons.Monitor,
                            leadingStatus = StatusBadgeState.Online, onClick = {},
                        )
                    }
                }
            }
        }
        item {
            Section(header = "Long text") {
                ListRow(
                    "palta-living-room-television-display-controller-unit-0001-ab",
                    subtitle = "Online for 3 days. Two of three containers run. An update is ready to install.",
                    value = "sha256:9f86d081884c7d659a2feaa0c55ad015a",
                    leadingIcon = PaltaIcons.Tv, onClick = {},
                )
            }
        }
        item { Separators() }
    }
}

@Composable
private fun Paired() {
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    Section(header = "Paired with this phone", footer = selected) {
        ListRow(
            "living-room-tv", subtitle = "Online, 2 of 3 running",
            leadingIcon = PaltaIcons.Tv, leadingStatus = StatusBadgeState.Online,
            onClick = { selected = "living-room-tv" }, trailing = { Badge("Update", tone = PaltaTone.Info) },
        )
        ListRow(
            "studio-display", subtitle = "Online", leadingIcon = PaltaIcons.Monitor,
            leadingStatus = StatusBadgeState.Online, onClick = { selected = "studio-display" },
        )
        ListRow(
            "lab-kiosk", subtitle = "Offline, seen 12 min ago",
            leadingIcon = PaltaIcons.Kiosk, leadingStatus = StatusBadgeState.Offline,
            onClick = { selected = "lab-kiosk" }, trailing = { Badge("Update", tone = PaltaTone.Info) },
        )
        ListRow(
            "garage-cam", subtitle = "Connecting", leadingIcon = PaltaIcons.Camera,
            leadingStatus = StatusBadgeState.Starting, onClick = { selected = "garage-cam" },
        )
    }
}

@Composable
private fun Nearby(looking: Boolean, onScan: (() -> Unit)? = null) {
    var paired by rememberSaveable { mutableStateOf(false) }
    Section(
        header = "Nearby",
        headerAside = if (looking) "Looking" else null,
        actions = if (onScan == null) null else {
            { ActionButton("Scan again", PaltaIcons.Refresh, onScan) }
        },
    ) {
        ListRow(
            "palta-3f2a", subtitle = if (paired) "Paired" else "Ready to pair", leadingIcon = PaltaIcons.Bluetooth,
            actions = { ActionButton(if (paired) "Unpair" else "Pair") { paired = !paired } },
        )
        ListRow(
            "palta-91c0", subtitle = "Paired with another phone", leadingIcon = PaltaIcons.Bluetooth,
            onClick = {}, enabled = false,
        )
    }
}

@Composable
private fun Toggles() {
    var boot by rememberSaveable { mutableStateOf(true) }
    var screen by rememberSaveable { mutableStateOf(false) }
    Section(header = "Switch") {
        ListRow("Starts at boot", boot, { boot = it }, compact = true, emphasis = false)
        ListRow(
            "Screen access", screen, { screen = it }, emphasis = false,
            subtitle = "The container can draw on the screen and use the GPU.",
        )
        ListRow("Privileged", true, {}, enabled = false, emphasis = false)
        ListRow("Host network", false, {}, enabled = false, emphasis = false)
        ListRow("Watchdog", false, {}, loading = true, emphasis = false)
    }
}

@Composable
private fun Network() {
    Section(header = "Network") {
        ListRow("Ethernet", value = "192.0.2.143", leadingIcon = PaltaIcons.Plug, compact = true, emphasis = false)
        ListRow("Wi-Fi", value = "Off", leadingIcon = PaltaIcons.Wifi, compact = true, emphasis = false)
        ListRow(
            "Bluetooth", value = "00:00:5E:00:53:07", leadingIcon = PaltaIcons.Bluetooth,
            compact = true, emphasis = false,
        )
        ListRow("Forget box", leadingIcon = PaltaIcons.Delete, onClick = {}, compact = true, destructive = true)
    }
}

@Composable
private fun Containers() {
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    Section(
        header = "Containers", footer = selected,
        actions = { ActionButton("Add", PaltaIcons.Plus) { selected = "Add container" } },
    ) {
        for (name in listOf("jellyfin", "kodi-screen", "pihole", "nginx")) {
            val busy = name == "nginx"
            var running by rememberSaveable { mutableStateOf(name != "pihole" && !busy) }
            ListRow(
                name,
                subtitle = if (busy) null else if (running) "Running" else "Stopped",
                leadingIcon = if (name == "kodi-screen") PaltaIcons.Monitor else PaltaIcons.Cube,
                leadingStatus = if (!running && !busy) StatusBadgeState.Offline else null,
                onClick = { selected = name },
                trailing = if (!busy) null else {
                    {
                        Spinner(null, size = 14.dp)
                        Spacer(Modifier.width(6.dp))
                        Caption("Starting")
                    }
                },
                actions = { RunSwitch(name, running, busy) { running = it } },
            )
        }
    }
}

@Composable
private fun ActionButton(label: String, icon: ImageVector? = null, onClick: () -> Unit) {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.control)
    val source = remember { MutableInteractionSource() }
    val press = rememberPaltaPressState()
    Row(
        Modifier.heightIn(min = 40.dp).focusRing(source, shape).pressFeedback(source, press, 0.97f)
            .squircleSurface(
                shape,
                color = { lerp(if (icon == null) colors.control else Color.Transparent, colors.pressed, press.progress) },
                shadow = { if (icon == null) controlEdge else emptyList() },
            )
            .clickable(source, indication = null, role = Role.Button, onClick = onClick)
            .padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) PaltaIcon(icon, null, size = 16.dp)
        BasicText(label, style = PaltaTheme.typography.subheadStrong, color = {
            if (icon == null) colors.inkStrong else colors.inkDefault
        })
    }
}

@Composable
internal fun RunSwitch(name: String, running: Boolean, busy: Boolean, onChange: (Boolean) -> Unit) {
    val colors = PaltaTheme.colors
    val track = SquircleShape(PaltaTheme.shapes.switchTrack)
    val source = remember { MutableInteractionSource() }
    val haptics = rememberPaltaHaptics()
    Box(
        Modifier.size(46.dp, 26.dp).focusRing(source, track)
            .toggleable(running, source, indication = null, role = Role.Switch) {
                if (!busy) {
                    haptics.perform(PaltaHaptic.Tick)
                    onChange(it)
                }
            }
            .semantics {
                contentDescription = "Run $name"
                if (busy) stateDescription = "Loading"
            }
            .squircleSurface(track, color = {
                when {
                    busy -> lerp(colors.switchOff, colors.switchTrackOn, 0.55f)
                    running -> colors.switchTrackOn
                    else -> colors.switchOff
                }
            }).padding(horizontal = 3.dp),
        contentAlignment = if (running) Alignment.CenterEnd else Alignment.CenterStart,
    ) {
        Box(
            Modifier.size(20.dp).squircleSurface(SquircleShape(10.dp), { colors.switchThumb }) { switchThumbShadow },
            contentAlignment = Alignment.Center,
        ) {
            if (busy) Spinner(null, size = 13.dp, color = { if (colors.isDark) colors.thumb else colors.inkMuted })
        }
    }
}

@Composable
private fun Caption(text: String, modifier: Modifier = Modifier) {
    val colors = PaltaTheme.colors
    BasicText(text, modifier, style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
}

@Composable
private fun Separators() {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.plane)
    Column(Modifier.padding(top = 16.dp)) {
        Group("Separator") {
            Separator()
            Separator(Modifier.padding(start = 54.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Separator(Modifier.weight(1f))
                Caption("or enter the code", Modifier.padding(horizontal = 12.dp))
                Separator(Modifier.weight(1f))
            }
            Row(
                Modifier.fillMaxWidth().height(IntrinsicSize.Min)
                    .squircleSurface(shape, { colors.group }) { groupShadow }.specularRim(shape),
            ) {
                Stat("CPU", "12%", Modifier.weight(1f))
                Separator(Modifier.padding(vertical = 16.dp), Orientation.Vertical)
                Stat("Memory", "1.4 GB", Modifier.weight(1f))
                Separator(Modifier.padding(vertical = 16.dp), Orientation.Vertical)
                Stat("Uptime", "3 d", Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier) {
    val colors = PaltaTheme.colors
    Column(modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        BasicText(label, style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted })
        BasicText(value, style = PaltaTheme.typography.headline, color = { colors.inkStrong })
    }
}
