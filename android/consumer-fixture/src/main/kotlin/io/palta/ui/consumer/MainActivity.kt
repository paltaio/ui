package io.palta.ui.consumer

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Badge
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.ListRow
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.RadioGroupStyle
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaFontUi
import io.palta.ui.theme.PaltaTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            var appearance by remember { mutableStateOf(PaltaAppearance.Carbon) }
            PaltaTheme(appearance) {
                DevicesScreen(appearance, onAppearanceChange = { appearance = it })
            }
        }
    }
}

@Composable
private fun DevicesScreen(appearance: PaltaAppearance, onAppearanceChange: (PaltaAppearance) -> Unit) {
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
            BasicText(
                text = "Palta UI consumer",
                modifier = Modifier.padding(16.dp),
                style = TextStyle(color = PaltaTheme.colors.inkMuted, fontFamily = PaltaFontUi),
            )
        }
    }
}
