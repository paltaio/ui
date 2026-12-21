package io.palta.ui.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertDialog
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.CodeInput
import io.palta.ui.components.Field
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Separator
import io.palta.ui.components.Sheet
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.components.ToastHostState
import io.palta.ui.icons.PaltaIcons
import kotlinx.coroutines.delay

@Composable
internal fun PairSheet(visible: Boolean, ime: Boolean, dismiss: () -> Unit, paired: () -> Unit) {
    var scanning by remember { mutableStateOf(false) }
    val code = remember { TextFieldState() }
    val focus = remember { FocusRequester() }
    var error by remember(code.text, visible) { mutableStateOf<String?>(null) }
    fun submitPair() {
        if (scanning || !visible) return
        val digits = code.text.toString()
        when {
            digits.length < 6 -> error = "Enter all 6 digits."
            digits != PairCode -> error = "Wrong code. Check the box screen and try again."
            else -> paired()
        }
    }
    LaunchedEffect(visible, scanning) {
        if (visible && scanning) {
            delay(900)
            paired()
        }
        if (!visible) code.clearText()
        scanning = false
    }
    Sheet(
        visible, dismiss, Modifier.route("boxes", ""), "Pair a box", "Use the code on the box screen",
        footer = {
            Button("Pair", ::submitPair, Modifier.weight(1f), ButtonVariant.Primary, enabled = !scanning)
        },
    ) {
        if (ime && visible) FocusWhenWindowReady(focus)
        PairFields(scanning, { scanning = true }) {
            Field(
                "6-digit code", hint = "Shown on the box screen after you hold its button for 2 seconds.", error = error,
            ) {
                CodeInput(code, Modifier.focusRequester(focus), onKeyboardAction = { submitPair() })
            }
        }
    }
}

@Composable
internal fun ContainerSheet(
    container: Container,
    visible: Boolean,
    toast: ToastHostState,
    dismiss: () -> Unit,
    remove: () -> Unit,
) {
    var confirming by remember(container) { mutableStateOf(false) }
    var restarting by remember(container) { mutableStateOf(false) }
    LaunchedEffect(visible, restarting) {
        if (visible && restarting) {
            delay(900)
            container.running = true
            dismiss()
            toast.show("${container.name} restarted", PaltaTone.Success)
        }
        restarting = false
    }
    val signed = if (container.signed) "signed" else "unsigned"
    Sheet(
        visible, dismiss, Modifier.route("detail", ""), container.name, "${container.image} ${container.version}, $signed",
        footer = {
            Button(
                "Remove", { confirming = true }, Modifier.weight(1f), ButtonVariant.DangerSoft,
                leadingIcon = PaltaIcons.Delete, enabled = !restarting && !container.loading,
            )
            Button(
                "Restart", { restarting = true }, Modifier.weight(1f), ButtonVariant.Soft,
                leadingIcon = PaltaIcons.Refresh, enabled = !container.loading, loading = restarting,
            )
        },
    ) {
        val status = Modifier.padding(top = 12.dp)
        when {
            restarting -> StatusBadge("Restarting", StatusBadgeState.Updating, status)
            container.loading -> StatusBadge(if (container.running) "Stopping" else "Starting", StatusBadgeState.Starting, status)
            container.running -> StatusBadge("Running", StatusBadgeState.Online, status)
            else -> StatusBadge("Stopped", StatusBadgeState.Offline, status)
        }
        Column(Modifier.padding(top = 12.dp)) {
            KeyValue("Address", if (container.running) container.address else "None")
            Separator()
            KeyValue("Port forward", container.port)
            Separator()
            KeyValue("Starts at boot", if (container.startAtBoot) "On" else "Off")
            Separator()
            KeyValue("Host access", if (container.screen) "Screen" else "None")
        }
        val log = when {
            !container.running -> "12:41:03  Container stopped"
            container.name == "jellyfin" ->
                "12:41:03  Jellyfin version: 10.10.3\n12:41:05  Hardware decoder found: rkmpp\n" +
                    "12:41:07  Startup complete 0:00:04.21\n12:52:30  Scan finished: 1284 items"
            else -> "12:40:58  Container started\n12:41:02  Network up, address assigned\n12:41:06  Ready"
        }
        ContainerOutputBlock(log) { toast.show("Output saved to Downloads", PaltaTone.Success) }
    }
    AlertDialog(
        confirming, { confirming = false }, "Remove ${container.name}?", "Remove",
        onConfirm = {
            confirming = false
            dismiss()
            remove()
            toast.show("${container.name} removed", PaltaTone.Success)
        },
        body = "The container and its data will be deleted from this box.",
        confirmVariant = ButtonVariant.Danger,
    )
}
