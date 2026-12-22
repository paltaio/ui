package io.palta.ui.gallery

import androidx.activity.BackEventCompat
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertDialog
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.DropdownMenu
import io.palta.ui.components.DropdownMenuItem
import io.palta.ui.components.Field
import io.palta.ui.components.Input
import io.palta.ui.components.ListRow
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.delay

private const val RestartTitle = "Restart living-room-tv?"
internal const val RestartBody = "The screen goes dark for about a minute. Running containers stop and start again."

private enum class DialogExample(val key: String, val title: String, val body: String?, val confirm: String) {
    Restart("restart", RestartTitle, RestartBody, "Restart"),
    Forget(
        "forget", "Forget living-room-tv?",
        "This phone deletes its saved key for the box. Connecting again asks you to check the key on the box screen.",
        "Forget",
    ),
    Rename("rename", "Rename box", null, "Save"),
    Containers("containers", "Containers to stop", "These stop while the box restarts and start again after.", "Restart"),
    LongText(
        "long",
        "Restart living-room-tv now and stop every container on it, then check the update slot and the boot trials once it is up?",
        "The screen goes dark for about a minute while the box restarts. Running containers stop first and start " +
            "again in the order they were added. If the update on slot B fails to start, the box goes back to slot A " +
            "and keeps the version it has now. Phones paired with this box reconnect on their own once it is back. " +
            "Kiosk screens show the boot logo until the first container draws. Logs from before the restart stay on " +
            "the box for seven days and can be saved from the menu on this screen. Restart only when nobody is " +
            "watching a screen on this box, since playback stops at once and does not resume later on.\n\n" +
            "Containers that keep data on the box write it out before they stop. A container that does not stop " +
            "within thirty seconds is stopped anyway, and anything it had not written yet is lost. Check the logs " +
            "of slow containers before you restart if they hold data you need, and save the logs first if you " +
            "want to compare them with the ones written after the restart.\n\n" +
            "The box keeps its address on the local network, so bookmarks and paired phones keep working. If the " +
            "network changed while it was off, the box asks for a new address and this phone finds it again on " +
            "its own within a minute. Until then the box shows as offline here, and its containers show as stopped " +
            "even when they are already running again.",
        "Restart",
    ),
    Rows("rows", "Updates", null, "Save"),
}

private class OverlayExamples(initial: String?, val back: Int?) {
    var active by mutableStateOf(initial)
        private set
    private var events by mutableStateOf(emptyList<String>())
    val readout get() = events.joinToString(", ")

    fun log(event: String) {
        events = events.takeLast(63) + event
    }

    fun open(key: String) {
        log("open $key")
        active = key
    }

    fun close(key: String, event: String = "dismiss $key") {
        log(event)
        if (active == key) active = null
    }
}

@Composable
internal fun OverlayRoute(initial: String?, back: Int?) {
    val examples = remember { OverlayExamples(initial, back) }
    val list = rememberLazyListState()
    LaunchedEffect(initial) {
        when (initial) {
            "from-input" -> list.scrollToItem(2)
            "menu-start", "menu-destructive", "menu-long", "menu-bottom" -> list.scrollToItem(3)
        }
    }
    Screen(
        title = "Overlays",
        listState = list,
        modifier = Modifier.semantics {
            contentDescription = "route:overlays"
            stateDescription = examples.readout
        },
        actions = {
            MenuExample("more", examples) { modifier, open ->
                Button("More", open, modifier, ButtonVariant.Ghost, ButtonSize.Icon, PaltaIcons.MoreVertical)
            }
        },
    ) {
        item {
            Section(header = "Dialogs") {
                for (example in DialogExample.entries) {
                    ListRow(example.key, onClick = { examples.open(example.key) })
                }
            }
        }
        item { FromInput(examples) }
        item {
            Column {
                MenuExample("menu-start", examples) { modifier, open ->
                    Button("Sort", open, Modifier.padding(top = 16.dp).then(modifier), size = ButtonSize.Small)
                }
                Section(header = "Menus") {
                    for (key in listOf("menu-destructive", "menu-long", "menu-bottom")) {
                        MenuExample(key, examples) { modifier, open -> ListRow(key, modifier, onClick = open) }
                    }
                }
            }
        }
    }
    for (example in DialogExample.entries) ExampleDialog(example, examples)
}

@Composable
private fun ExampleDialog(example: DialogExample, examples: OverlayExamples) {
    val name = rememberTextFieldState()
    val visible = examples.active == example.key
    var loading by remember { mutableStateOf(false) }
    LaunchedEffect(loading, visible) {
        if (loading && visible) {
            delay(2_000)
            examples.close(example.key, example.confirm)
        }
        loading = false
    }
    AlertDialog(
        visible = visible,
        onDismissRequest = { examples.close(example.key) },
        title = example.title,
        modifier = Modifier.semantics {
            contentDescription = "route:overlays"
            stateDescription = examples.readout
        },
        body = example.body,
        confirmLabel = example.confirm,
        confirmVariant = if (example == DialogExample.Forget) ButtonVariant.Danger else ButtonVariant.Primary,
        confirmEnabled = example != DialogExample.Rename || name.text.isNotEmpty(),
        confirmLoading = loading,
        confirmLoadingLabel = "Restarting",
        onConfirm = {
            if (example == DialogExample.Restart) loading = true else examples.close(example.key, example.confirm)
        },
    ) {
        HoldBack(examples.back)
        when (example) {
            DialogExample.Rename -> {
                val ime = WindowInsets.ime
                val density = LocalDensity.current
                LaunchedEffect(ime, density) {
                    snapshotFlow { ime.getBottom(density) }.collect { examples.log("ime $it") }
                }
                Field("Name", Modifier.padding(top = 16.dp)) { Input(name) }
            }
            DialogExample.Containers -> Column(Modifier.padding(top = 16.dp)) {
                ContainerRow("jellyfin", "Running")
                Separator()
                ContainerRow("kodi-screen", "Running")
                Separator()
                ContainerRow("pihole", "Stopped")
            }
            DialogExample.Rows -> UpdateRows(examples::log)
            else -> Unit
        }
    }
}

@Composable
internal fun UpdateRows(log: (String) -> Unit) {
    var automatic by remember { mutableStateOf(true) }
    Column(Modifier.padding(top = 16.dp)) {
        ListRow("Release channel", value = "Stable", onClick = { log("Release channel") })
        Separator()
        ListRow("Install at night", automatic, { automatic = it })
    }
}

@Composable
private fun ContainerRow(name: String, status: String) {
    val colors = PaltaTheme.colors
    val style = PaltaTheme.typography.body.copy(textDirection = TextDirection.Content)
    Row(
        Modifier.fillMaxWidth().padding(vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        BasicText(name, style = style, color = { colors.inkStrong })
        BasicText(status, style = style, color = { colors.inkMuted })
    }
}

@Composable
private fun FromInput(examples: OverlayExamples) {
    var disabled by remember { mutableStateOf(false) }
    Column {
        Section {
            ListRow("Disable input", disabled, { disabled = it })
        }
        Field("from-input", Modifier.padding(top = 16.dp)) {
            Input(rememberTextFieldState(), enabled = !disabled, trailing = {
                Button(
                    "Help", { examples.open("from-input") }, variant = ButtonVariant.Ghost,
                    size = ButtonSize.Icon, leadingIcon = PaltaIcons.Info,
                )
                AlertDialog(
                    examples.active == "from-input", { examples.close("from-input") }, RestartTitle,
                    "Restart", { examples.close("from-input", "Restart") }, body = RestartBody,
                    confirmEnabled = !disabled,
                ) {
                    HoldBack(examples.back)
                    Input(rememberTextFieldState(), Modifier.padding(top = 16.dp))
                }
            })
        }
    }
}

@Composable
private fun MenuExample(
    key: String,
    examples: OverlayExamples,
    trigger: @Composable (Modifier, () -> Unit) -> Unit,
) {
    var anchor by remember { mutableStateOf(Rect.Zero) }
    trigger(Modifier.onGloballyPositioned { anchor = it.boundsInWindow() }) { examples.open(key) }
    DropdownMenu(examples.active == key && !anchor.isEmpty, { examples.close(key) }, anchor) {
        HoldBack(examples.back)
        when (key) {
            "menu-destructive" -> {
                DropdownMenuItem("Rename", { examples.log("Rename") }, leadingIcon = PaltaIcons.Edit)
                DropdownMenuItem("Restart", { examples.log("Restart") }, leadingIcon = PaltaIcons.Refresh)
                DropdownMenuItem("Forget box", { examples.log("Forget box") }, leadingIcon = PaltaIcons.Delete, destructive = true)
                DropdownMenuItem("Upgrade", {}, leadingIcon = PaltaIcons.Download, enabled = false)
            }
            "menu-long" -> repeat(14) {
                val label = "Container ${it + 1}"
                DropdownMenuItem(label, { examples.log(label) }, leadingIcon = PaltaIcons.Cube)
            }
            else -> {
                DropdownMenuItem("Copy address", { examples.log("Copy address") }, leadingIcon = PaltaIcons.Link)
                DropdownMenuItem("Check for box updates", { examples.log("Check for box updates") }, leadingIcon = PaltaIcons.Download)
                DropdownMenuItem("Save logs", { examples.log("Save logs") }, leadingIcon = PaltaIcons.Layers)
            }
        }
    }
}

@Composable
internal fun HoldBack(percent: Int?) {
    if (percent == null) return
    val dispatcher = LocalOnBackPressedDispatcherOwner.current?.onBackPressedDispatcher ?: return
    LaunchedEffect(dispatcher, percent) {
        dispatcher.dispatchOnBackStarted(BackEventCompat(0f, 0f, 0f, BackEventCompat.EDGE_LEFT))
        dispatcher.dispatchOnBackProgressed(BackEventCompat(0f, 0f, percent / 100f, BackEventCompat.EDGE_LEFT))
    }
}
