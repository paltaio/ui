package io.palta.ui.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.Callout
import io.palta.ui.components.CodeInput
import io.palta.ui.components.Field
import io.palta.ui.components.Input
import io.palta.ui.components.ListRow
import io.palta.ui.components.Meter
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.Sheet
import io.palta.ui.components.Spinner
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.components.ToastHostState
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.delay

@Composable
internal fun KitRoute(toast: ToastHostState, onBack: () -> Unit) {
    var dialog by remember { mutableStateOf(false) }
    var sheet by remember { mutableStateOf(false) }
    var connecting by remember { mutableStateOf(false) }
    if (connecting) LaunchedEffect(Unit) {
        delay(1800)
        connecting = false
        toast.show("Connected", PaltaTone.Success)
    }
    fun info(message: String) = toast.show(message, PaltaTone.Info)
    Screen(
        "Kit", Modifier.route("kit", ""),
        subtitle = "palta-ui components at phone sizes", onBack = onBack, backLabel = "Back to settings",
    ) {
        item {
            KitSection("Button") {
                Button("Install update", { dialog = true }, Modifier.fillMaxWidth(), ButtonVariant.Primary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button("Scan again", { info("No new boxes found") }, Modifier.weight(1f))
                    Button("Change source", { info("Using the image default") }, Modifier.weight(1f), ButtonVariant.Ghost)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button("Forget box", { info("Box forgotten") }, Modifier.weight(1f), ButtonVariant.Danger)
                    Button(
                        "Remove", { info("Container removed") }, Modifier.weight(1f),
                        ButtonVariant.DangerSoft, leadingIcon = PaltaIcons.Delete,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        "Start", { info("Container started") }, variant = ButtonVariant.Primary,
                        size = ButtonSize.Small, leadingIcon = PaltaIcons.Play,
                    )
                    Button("Stop", { info("Container stopped") }, size = ButtonSize.Small)
                    Button("Upgrade", {}, size = ButtonSize.Small, enabled = false)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button("Refresh", { info("Status refreshed") }, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
                    Button("More", { sheet = true }, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.MoreVertical)
                }
                Button(
                    "Connect", { connecting = true }, Modifier.fillMaxWidth(), ButtonVariant.Primary,
                    loading = connecting, loadingLabel = "Connecting",
                )
            }
        }
        item {
            KitSection("Input and field") {
                Field("Name", hint = "Lowercase letters, digits and dashes, up to 32.") {
                    Input(rememberTextFieldState(), placeholder = "living-room-tv")
                }
                Field("Wi-Fi password") {
                    Input(rememberTextFieldState("hallway-router-5g"), leadingIcon = PaltaIcons.Wifi, password = true)
                }
                val name = rememberTextFieldState("Living Room")
                val allowed = remember { Regex("[a-z0-9-]+") }
                val error = if (allowed.matches(name.text) && name.text.toString() != "screen") {
                    null
                } else {
                    "Use lowercase letters, digits and dashes. \"screen\" is reserved."
                }
                Field("Container name", error = error) { Input(name) }
                Field("6-digit code", hint = "Shown on the box screen") { CodeInput(rememberTextFieldState()) }
            }
        }
        item {
            var boot by rememberSaveable { mutableStateOf(true) }
            var screen by rememberSaveable { mutableStateOf(false) }
            Section(header = "Switch") {
                ListRow("Starts at boot", boot, { boot = it }, compact = true, emphasis = false)
                ListRow(
                    "Screen access", screen, { screen = it }, emphasis = false,
                    subtitle = "The container can draw on the screen and use the GPU.",
                )
                ListRow("Privileged", true, {}, enabled = false, emphasis = false, subtitle = "On, set when the container was created.")
                ListRow("Host network", false, {}, enabled = false, emphasis = false, subtitle = "Off, set when the container was created.")
            }
        }
        item {
            Section(header = "List row") {
                ListRow(
                    "Wi-Fi", value = "hallway-5g", leadingIcon = PaltaIcons.Wifi, compact = true, emphasis = false,
                    onClick = { info("Connected to hallway-5g") },
                )
                ListRow(
                    "Phones", value = "2", leadingIcon = PaltaIcons.Phone, compact = true, emphasis = false,
                    onClick = { info("2 paired phones") },
                )
                ListRow("Forget box", leadingIcon = PaltaIcons.Delete, compact = true, destructive = true, onClick = { info("Box forgotten") })
            }
        }
        item {
            KitSection("Badge and status") {
                BadgeTones()
                Chips {
                    StatusBadge("Online", StatusBadgeState.Online)
                    StatusBadge("Offline", StatusBadgeState.Offline)
                    StatusBadge("Connecting", StatusBadgeState.Starting)
                    StatusBadge("Restarting", StatusBadgeState.Updating)
                    StatusBadge("Failed", StatusBadgeState.Failed)
                }
            }
        }
        item {
            KitSection("Segmented control") {
                var selection by rememberSaveable { mutableStateOf("Status") }
                RadioGroup(listOf("Status", "Containers", "System"), selection, { selection = it }, { it }, Modifier.fillMaxWidth())
            }
        }
        item {
            SectionLabel("Callout")
            UpdateCallout({ dialog = true }, { info("Update deferred until restart") })
            Callout(
                "Last update rolled back", Modifier.padding(top = 12.dp),
                body = "0.4.2 did not start on slot B, so the box went back to 0.4.1 on slot A.", tone = PaltaTone.Warning,
            )
        }
        item {
            KitSection("Progress and spinner") {
                var percent by rememberSaveable { mutableIntStateOf(42) }
                Meter(percent / 100f, "Downloading", valueText = downloadProgressText(percent))
                Button("Step", { percent = if (percent == 100) 0 else minOf(100, percent + 10) }, size = ButtonSize.Small)
                val colors = PaltaTheme.colors
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    Spinner(null)
                    BasicText("Checking for an update", style = PaltaTheme.typography.subhead, color = { colors.inkMuted })
                }
            }
        }
        item {
            KitSection("Dialog, sheet and toast") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button("Dialog", { dialog = true }, Modifier.weight(1f), size = ButtonSize.Small)
                    Button("Sheet", { sheet = true }, Modifier.weight(1f), size = ButtonSize.Small)
                    Button("Toast", { toast.show("Address copied", PaltaTone.Success) }, Modifier.weight(1f), size = ButtonSize.Small)
                }
            }
        }
    }
    RestartDialog("living-room-tv", dialog, { dialog = false }, Modifier.route("kit", "")) {
        toast.show("living-room-tv restarted", PaltaTone.Success)
    }
    Sheet(sheet, { sheet = false }, title = "Network", subtitle = "living-room-tv") {
        KeyValue("Ethernet", "192.0.2.143")
        Separator()
        KeyValue("Wi-Fi", "Off")
        Separator()
        KeyValue("Bluetooth", "00:00:5E:00:53:07")
    }
}

@Composable
private fun KitSection(title: String, content: @Composable () -> Unit) {
    Section(header = title) {
        Column(Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            content()
        }
    }
}
