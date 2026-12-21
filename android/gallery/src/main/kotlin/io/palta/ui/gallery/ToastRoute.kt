package io.palta.ui.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.ListRow
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Sheet
import io.palta.ui.components.ToastHost
import io.palta.ui.components.rememberToastHostState

private val Messages = mapOf(
    PaltaTone.Success to "jellyfin restarted",
    PaltaTone.Info to "Restarting. Back in about a minute.",
    PaltaTone.Warning to "Update paused while the box is busy",
    PaltaTone.Danger to "Could not reach living-room-tv",
    PaltaTone.Neutral to "Copied",
)

private const val LongMessage =
    "living-room-tv restarted and the three containers are running again. jellyfin, kodi-screen and pihole " +
        "answered their health checks in the first minute of uptime"

@Composable
internal fun ToastRoute(initial: String?) {
    val state = rememberToastHostState()
    var visible by remember { mutableStateOf(false) }
    LaunchedEffect(initial) {
        val tone = Messages.keys.firstOrNull { it.name.equals(initial, ignoreCase = true) }
        if (tone != null) state.show(Messages.getValue(tone), tone, 60_000L)
    }
    Box(Modifier.fillMaxSize().semantics { contentDescription = "route:toast" }) {
        Screen("Toast", bottomBar = {
            Button(
                "Show toast", { state.show(Messages.getValue(PaltaTone.Success), PaltaTone.Success) },
                Modifier.weight(1f), ButtonVariant.Primary,
            )
        }) {
            item {
                Section {
                    for ((tone, message) in Messages) {
                        ListRow(tone.name, onClick = { state.show(message, tone) })
                    }
                    ListRow("Long", onClick = { state.show(LongMessage, PaltaTone.Success) })
                    ListRow("Burst", onClick = { for (i in 1..5) state.show("Burst $i of 5") })
                    ListRow("From a sheet", onClick = { visible = true })
                }
            }
        }
        Sheet(visible, { visible = false }, title = "Output") {
            Button(
                "Save output", { state.show("Output saved to Downloads", PaltaTone.Success) },
                Modifier.fillMaxWidth().padding(top = 16.dp),
            )
        }
        ToastHost(state, Modifier.fillMaxSize())
    }
}
