package io.palta.ui.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ListRow
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.Section
import io.palta.ui.components.Switch
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
private fun TogglePage(route: String, content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxSize().semantics { contentDescription = "route:$route" }
            .verticalScroll(rememberScrollState()).padding(16.dp),
    ) { content() }
}

@Composable
private fun Example(header: String, content: @Composable () -> Unit) {
    Section(header = header) { Box(Modifier.padding(16.dp)) { content() } }
}

@Composable
internal fun SwitchRoute(appearance: PaltaAppearance) {
    TogglePage("switch") {
        Example("Standalone") {
            Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Row {
                    CaptionedSwitch("Run pihole", false)
                    CaptionedSwitch("Run jellyfin", true)
                    CaptionedSwitch("Run nginx", false, loading = true)
                }
                Row {
                    CaptionedSwitch("Run kodi-screen", true, loading = true)
                    CaptionedSwitch("Run unbound", false, enabled = false)
                    CaptionedSwitch("Run syncthing", true, enabled = false)
                }
            }
        }
        Example("Accents") {
            Row {
                for (accent in PaltaAccent.entries) {
                    PaltaTheme(appearance, accent) {
                        CaptionedSwitch("${accent.name} accent", true, caption = accent.name)
                    }
                }
            }
        }
        var boot by remember { mutableStateOf(true) }
        var screen by remember { mutableStateOf(false) }
        Section(header = "Rows") {
            ListRow("Starts at boot", boot, { boot = it }, compact = true, emphasis = false)
            ListRow(
                "Screen access", screen, { screen = it }, emphasis = false,
                subtitle = "The container can draw on the screen and use the GPU.",
            )
            ListRow("Privileged", true, {}, enabled = false, emphasis = false)
            ListRow("Host network", false, {}, enabled = false, emphasis = false)
        }
        Example("Motion") {
            SwitchMotion()
        }
    }
}

@Composable
private fun SwitchMotion() {
    val colors = PaltaTheme.colors
    val scope = rememberCoroutineScope()
    var watchdog by remember { mutableStateOf(false) }
    var running by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    if (loading) {
        LaunchedEffect(Unit) {
            delay(900)
            running = !running
            loading = false
        }
    }
    val spacing = Arrangement.spacedBy(16.dp)
    Column(verticalArrangement = spacing) {
        Row(horizontalArrangement = spacing, verticalAlignment = Alignment.CenterVertically) {
            Switch(watchdog, { watchdog = it }, "Run watchdog")
            Button(
                "Toggle twice", size = ButtonSize.Small,
                onClick = {
                    scope.launch {
                        watchdog = !watchdog
                        delay(120)
                        watchdog = !watchdog
                    }
                },
            )
        }
        Row(horizontalArrangement = spacing, verticalAlignment = Alignment.CenterVertically) {
            val label = "Start with loading"
            Switch(running, { loading = true }, label, loading = loading)
            BasicText(label, style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
        }
    }
}

@Composable
private fun RowScope.CaptionedSwitch(
    description: String,
    initial: Boolean,
    enabled: Boolean = true,
    loading: Boolean = false,
    caption: String? = null,
) {
    val colors = PaltaTheme.colors
    var checked by remember { mutableStateOf(initial) }
    val state = if (checked) "on" else "off"
    Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
        Switch(checked, { checked = it }, description, enabled = enabled, loading = loading)
        BasicText(
            caption ?: when {
                loading -> "Loading $state"
                !enabled -> "Disabled $state"
                checked -> "On"
                else -> "Off"
            },
            Modifier.padding(top = 6.dp), style = PaltaTheme.typography.secondary.copy(textAlign = TextAlign.Center),
            color = { colors.inkMuted },
        )
    }
}

@Composable
internal fun RadioGroupRoute(appearance: PaltaAppearance, onAppearanceChange: (PaltaAppearance) -> Unit) {
    val sections = listOf("Status", "Containers", "System")
    TogglePage("radio-group") {
        Choices("Box section", sections)
        Example("Theme") {
            RadioGroup(PaltaAppearance.entries, appearance, onAppearanceChange, { it.name }, Modifier.fillMaxWidth())
        }
        Choices("Two options", listOf("Wi-Fi", "Bluetooth"))
        Choices("Four options", listOf("Boxes", "Detail", "Kit", "Settings"))
        Choices("Disabled", sections, enabled = false)
        Choices("Long labels", listOf("Everything", "Only containers", "Only the system"))
    }
}

@Composable
private fun Choices(header: String, options: List<String>, enabled: Boolean = true) {
    var selected by remember { mutableStateOf(options.first()) }
    Example(header) {
        RadioGroup(options, selected, { selected = it }, { it }, Modifier.fillMaxWidth(), enabled = enabled)
    }
}
