package io.palta.ui.gallery

import android.content.ClipData
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertDialog
import io.palta.ui.components.Badge
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.Callout
import io.palta.ui.components.DropdownMenu
import io.palta.ui.components.DropdownMenuItem
import io.palta.ui.components.ListRow
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.Switch
import io.palta.ui.components.ToastHostState
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

@Composable
internal fun DetailRoute(
    box: PairedBox,
    largeTitle: Boolean,
    busy: Boolean,
    scroll: Int,
    overlay: String?,
    show: (String?) -> Unit,
    toast: ToastHostState,
    scope: CoroutineScope,
    onBack: () -> Unit,
    onForget: () -> Unit,
) {
    val list = rememberLazyListState()
    InitialScroll(list, scroll)
    var selected by remember { mutableStateOf(box.containers.firstOrNull()) }
    val dismiss = { show(null) }
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    Screen(
        box.name, Modifier.route("detail", ""),
        subtitle = if (largeTitle) "${box.model}, BoxOS ${box.build}" else null,
        icon = if (largeTitle) box.icon else null,
        largeTitle = largeTitle, onBack = onBack, backLabel = "Back to boxes", listState = list,
        actions = {
            if (box.online) {
                Button(
                    "Refresh status", { toast.show("Status refreshed", PaltaTone.Success) },
                    variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh,
                )
                MoreMenu(box, overlay == "menu", { show("menu") }, dismiss, toast)
            }
        },
    ) {
        item(key = "status") {
            FlowRow(
                Modifier.padding(top = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp),
                itemVerticalAlignment = Alignment.CenterVertically,
            ) {
                StatusBadge(if (box.online) "Online" else "Offline", box.status)
                Badge("Slot ${box.slot}", Modifier.heightIn(min = 26.dp))
            }
        }
        if (!box.online) {
            item {
                Button(
                    "Connect again", { toast.show("Could not reach ${box.name}. Move closer and try again.", PaltaTone.Danger) },
                    Modifier.fillMaxWidth().padding(top = 20.dp), ButtonVariant.Primary, leadingIcon = PaltaIcons.Bluetooth,
                )
                BasicText(
                    "Check that the box is on and within a few meters of this phone.", Modifier.padding(top = 8.dp),
                    style = type.secondary, color = { colors.inkMuted },
                )
                Section(header = "Box") {
                    ListRow("Model", value = box.model, compact = true, emphasis = false)
                    ListRow("Last seen", value = "12 min ago", compact = true, emphasis = false)
                    ListRow("Update", value = "BoxOS 0.4.2 ready", compact = true, emphasis = false)
                }
            }
        } else {
            item(key = "stats") { Stats(box) }
            if (box.update && !box.deferred) item(key = "update") {
                UpdateCallout(
                    onRestart = { show("restart") },
                    onLater = {
                        box.deferred = true
                        toast.show("Update deferred until restart", PaltaTone.Info)
                    },
                )
            }
            item(key = "containers") {
                Section(
                    header = "Containers",
                    actions = {
                        Button(
                            "Add", { toast.show("The catalog loads from the box", PaltaTone.Info) },
                            variant = ButtonVariant.Ghost, size = ButtonSize.Small, leadingIcon = PaltaIcons.Plus,
                        )
                    },
                ) {
                    if (box.containers.isEmpty()) {
                        BasicText("No containers yet.", Modifier.padding(16.dp), style = type.body, color = { colors.inkMuted })
                    }
                    for (ctr in box.containers) {
                        val loading = ctr.loading || (busy && ctr.name == "pihole")
                        val status = when {
                            loading -> if (ctr.running) "stopping" else "starting"
                            ctr.running -> ctr.address
                            else -> "stopped"
                        }
                        ListRow(
                            ctr.name, subtitle = "${ctr.image} ${ctr.version}, $status",
                            leadingIcon = if (ctr.screen) PaltaIcons.Monitor else PaltaIcons.Cube,
                            onClick = {
                                selected = ctr
                                show("container")
                            },
                            actions = { Switch(ctr.running, { ctr.toggle(scope) }, "Run ${ctr.name}", loading = loading) },
                        )
                    }
                }
            }
            item(key = "network") {
                Section(header = "Network") {
                    ListRow("Ethernet", value = box.address, leadingIcon = PaltaIcons.Plug, compact = true, emphasis = false)
                    ListRow("Wi-Fi", value = "Off", leadingIcon = PaltaIcons.Wifi, compact = true, emphasis = false)
                    ListRow("Bluetooth", value = box.bluetooth, leadingIcon = PaltaIcons.Bluetooth, compact = true, emphasis = false)
                }
            }
            item(key = "system") {
                Section(header = "System") {
                    ListRow("Up for", value = box.uptime, leadingIcon = PaltaIcons.Clock, compact = true, emphasis = false)
                    ListRow(
                        "Boot", value = if (box.update) "Trial on next boot" else "Confirmed",
                        leadingIcon = PaltaIcons.ShieldCheck, compact = true, emphasis = false,
                    )
                    ListRow(
                        "Update source", value = "Image default", leadingIcon = PaltaIcons.Globe,
                        onClick = { toast.show("Using the image default", PaltaTone.Info) }, compact = true, emphasis = false,
                    )
                }
            }
        }
        item(key = "actions") {
            SectionLabel("Actions")
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (box.online) Button(
                    "Restart box", { show("restart") }, Modifier.weight(1f), ButtonVariant.Soft, leadingIcon = PaltaIcons.Power,
                )
                Button(
                    "Forget box", { show("forget") }, Modifier.weight(1f), ButtonVariant.DangerSoft, leadingIcon = PaltaIcons.Delete,
                )
            }
        }
    }
    RestartDialog(box.name, overlay == "restart", dismiss, Modifier.route("detail", "")) {
        box.restart()
        toast.show("${box.name} restarted", PaltaTone.Success)
    }
    AlertDialog(
        overlay == "forget", dismiss, "Forget ${box.name}?", "Forget", onForget,
        modifier = Modifier.route("detail", ""), confirmVariant = ButtonVariant.Danger,
        body = "This phone deletes its saved key for the box. Pair again to manage it from this phone.",
    )
    selected?.let { ctr ->
        ContainerSheet(ctr, overlay == "container", toast, dismiss) { box.containers = box.containers - ctr }
    }
}

@Composable
internal fun rememberCopy(toast: ToastHostState): (String, String) -> Unit {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    return { label, value ->
        scope.launch {
            clipboard.setClipEntry(ClipEntry(ClipData.newPlainText(label, value)))
            toast.show("$label copied", PaltaTone.Success)
        }
    }
}

@Composable
private fun MoreMenu(
    box: PairedBox,
    visible: Boolean,
    open: () -> Unit,
    dismiss: () -> Unit,
    toast: ToastHostState,
) {
    var anchor by remember { mutableStateOf(Rect.Zero) }
    val copy = rememberCopy(toast)
    Button(
        "More", open, Modifier.onGloballyPositioned { anchor = it.boundsInWindow() },
        ButtonVariant.Ghost, ButtonSize.Icon, PaltaIcons.MoreVertical,
    )
    DropdownMenu(visible && !anchor.isEmpty, dismiss, anchor, Modifier.route("detail", "")) {
        DropdownMenuItem("Copy address", {
            copy("Address", box.address)
        }, leadingIcon = PaltaIcons.Link)
        DropdownMenuItem("Check for update", {
            toast.show(if (box.update) "BoxOS 0.4.2 is ready" else "No updates available", PaltaTone.Info)
        }, leadingIcon = PaltaIcons.Download)
        DropdownMenuItem("Save logs", { toast.show("Logs saved to Downloads", PaltaTone.Success) }, leadingIcon = PaltaIcons.Layers)
    }
}

@Composable
internal fun RestartDialog(
    name: String,
    visible: Boolean,
    dismiss: () -> Unit,
    modifier: Modifier,
    restart: () -> Unit,
) {
    AlertDialog(
        visible, dismiss, "Restart $name?", "Restart",
        onConfirm = {
            dismiss()
            restart()
        },
        modifier = modifier,
        body = "The screen goes dark for about a minute. Running containers stop and start again.",
    )
}

@Composable
internal fun SectionLabel(label: String) {
    val colors = PaltaTheme.colors
    BasicText(
        label, Modifier.padding(top = 24.dp, bottom = 10.dp).semantics { heading() },
        style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted },
    )
}

@Composable
internal fun UpdateCallout(onRestart: () -> Unit, onLater: () -> Unit) {
    Callout(
        "BoxOS 0.4.2 is ready", modifier = Modifier.padding(top = 12.dp),
        body = "It starts on the next restart. If it fails to start, the box goes back to 0.4.1.",
        tone = PaltaTone.Info, icon = PaltaIcons.Download,
        actions = {
            Button("Restart to update", onRestart, variant = ButtonVariant.Primary, size = ButtonSize.Small)
            Button("Later", onLater, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
        },
    )
}

@Composable
private fun Stats(box: PairedBox) {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.plane)
    Row(
        Modifier.fillMaxWidth().padding(top = 16.dp).height(IntrinsicSize.Min)
            .squircleSurface(shape, { colors.group }) { groupShadow }.specularRim(shape),
    ) {
        Reading(PaltaIcons.Memory, "Memory", box.memory.toString(), "GB", "of 3.8 GB", box.memory / 3.8f)
        Separator(Modifier.padding(vertical = 16.dp), Orientation.Vertical)
        Reading(PaltaIcons.Drive, "Storage", box.storage.toString(), "GB", "free of 29.1 GB", box.storage / 29.1f)
        Separator(Modifier.padding(vertical = 16.dp), Orientation.Vertical)
        val warm = box.temperature >= 60
        Reading(
            PaltaIcons.Thermometer, "CPU", box.temperature.toString(), "C",
            if (warm) "Running warm" else "load ${box.load}", box.temperature / 100f, warm,
        )
    }
}

@Composable
private fun RowScope.Reading(
    icon: ImageVector,
    label: String,
    value: String,
    unit: String,
    caption: String,
    fraction: Float,
    warning: Boolean = false,
) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    Column(
        Modifier.weight(1f).fillMaxHeight().padding(start = 16.dp, top = 14.dp, end = 16.dp, bottom = 16.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            PaltaIcon(icon, null, size = 16.dp, tint = { colors.inkMuted })
            BasicText(label, style = type.secondaryStrong, color = { colors.inkMuted })
        }
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
            BasicText(
                value, Modifier.alignByBaseline(), style = type.headline.copy(fontFeatureSettings = "tnum"),
                color = { colors.inkStrong }, maxLines = 1, softWrap = false,
            )
            BasicText(unit, Modifier.alignByBaseline(), style = type.secondary, color = { colors.inkMuted }, maxLines = 1, softWrap = false)
        }
        BasicText(caption, style = type.secondary, color = { colors.inkMuted })
        Spacer(Modifier.weight(1f))
        Box(Modifier.fillMaxWidth().padding(top = 10.dp).height(4.dp).background(colors.meterTrack, CircleShape)) {
            Box(Modifier.fillMaxWidth(fraction).height(4.dp).background(if (warning) colors.warning.ink else colors.inkDefault, CircleShape))
        }
    }
}
