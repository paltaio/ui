package io.palta.ui.gallery

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import io.palta.ui.components.ListRow
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.ToastHostState
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme

internal enum class CornerMode(val key: String, val label: String) {
    Squircle("squircle", "Squircle"),
    Rounded("rounded", "Rounded");

    val subtitle get() = "200 planes, $key fill"
}

internal class PhoneSettings {
    var scanOnOpen by mutableStateOf(true)
    var preferWifi by mutableStateOf(false)
}

@Composable
internal fun SettingsRoute(
    list: LazyListState,
    scroll: Int,
    phone: PhoneSettings,
    appearance: PaltaAppearance,
    accent: PaltaAccent,
    onAppearanceChange: (PaltaAppearance) -> Unit,
    onAccentChange: (PaltaAccent) -> Unit,
    mode: CornerMode,
    onModeChange: (CornerMode) -> Unit,
    toast: ToastHostState,
    onBack: () -> Unit,
    onOpenKit: () -> Unit,
    onOpenBenchmark: () -> Unit,
) {
    InitialScroll(list, scroll)
    val copy = rememberCopy(toast)
    Screen(
        "Settings", Modifier.route("settings", ""),
        subtitle = "This phone, version 0.4.1", onBack = onBack, backLabel = "Back to boxes", listState = list,
    ) {
        item {
            Section(header = "Appearance") {
                Setting("Theme") {
                    RadioGroup(PaltaAppearance.entries, appearance, onAppearanceChange, { it.name }, Modifier.fillMaxWidth())
                }
                Separator(Modifier.padding(start = 16.dp))
                Setting("Accent") {
                    FlowRow(
                        Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        for (swatch in PaltaAccent.entries) {
                            PaltaTheme(appearance, swatch) {
                                Swatch(swatch.name, accent == swatch) { onAccentChange(swatch) }
                            }
                        }
                    }
                }
            }
        }
        item {
            Section(header = "This phone") {
                ListRow(
                    "Phone key", subtitle = "7f3a 91c2 0d4e 58b1", leadingIcon = PaltaIcons.Key,
                    onClick = { copy("Phone key", "7f3a 91c2 0d4e 58b1") },
                )
                ListRow(
                    "Scan when the app opens", phone.scanOnOpen, { phone.scanOnOpen = it },
                    leadingIcon = PaltaIcons.Bluetooth, emphasis = false,
                )
                ListRow(
                    "Use Wi-Fi when possible", phone.preferWifi, { phone.preferWifi = it },
                    subtitle = "Falls back to Bluetooth when the box is not on this network.",
                    leadingIcon = PaltaIcons.Wifi, emphasis = false,
                )
            }
        }
        item {
            Section(header = "Gallery") {
                ListRow(
                    "Component kit", subtitle = "All palta-ui components at phone sizes",
                    leadingIcon = PaltaIcons.Layers, onClick = onOpenKit,
                )
                Separator(Modifier.padding(start = 16.dp))
                Setting("Corner shape") {
                    RadioGroup(CornerMode.entries, mode, onModeChange, { it.label }, Modifier.fillMaxWidth())
                }
                Separator(Modifier.padding(start = 54.dp))
                ListRow(
                    "Corner benchmark", subtitle = mode.subtitle, leadingIcon = PaltaIcons.Cpu, onClick = onOpenBenchmark,
                )
            }
        }
        item {
            Section(header = "About") {
                ListRow("App version", value = "0.4.1 (412)", compact = true, emphasis = false)
                ListRow("Protocol", value = "3", compact = true, emphasis = false)
            }
        }
    }
}

@Composable
private fun Setting(label: String, content: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        BasicText(label, style = PaltaTheme.typography.bodyStrong, color = { colors.inkStrong })
        content()
    }
}

@Composable
private fun Swatch(label: String, selected: Boolean, select: () -> Unit) {
    val colors = PaltaTheme.colors
    val source = remember { MutableInteractionSource() }
    val press = rememberPaltaPressState()
    Box(
        Modifier.size(44.dp).semantics { contentDescription = label }
            .focusRing(source, SquircleShape(22.dp))
            .pressFeedback(source, press, 0.94f)
            .selectable(selected, source, indication = null, role = Role.RadioButton, onClick = select)
            .then(if (selected) Modifier.border(2.dp, colors.accent, CircleShape) else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.size(if (selected) 32.dp else 34.dp).background(colors.accent, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            if (selected) PaltaIcon(PaltaIcons.Check, null, size = 18.dp, tint = { colors.onAccent })
        }
    }
}

@Composable
internal fun CornerBenchmark(mode: CornerMode, onModeChange: (CornerMode) -> Unit, onBack: () -> Unit) {
    val colors = PaltaTheme.colors
    val radius = PaltaTheme.shapes.plane
    val plane = remember(radius) { SquircleShape(radius) }
    val rounded = remember(radius) { RoundedCornerShape(radius) }
    val painter = rememberVectorPainter(PaltaIcons.Cube)
    val tint = remember(colors.inkMuted) { ColorFilter.tint(colors.inkMuted) }
    val title = PaltaTheme.typography.bodyStrong.copy(color = colors.inkStrong)
    val subtitle = PaltaTheme.typography.secondary.copy(color = colors.inkMuted)
    val fill = when (mode) {
        CornerMode.Squircle -> Modifier.squircleSurface(plane, { colors.group })
        CornerMode.Rounded -> Modifier.background(colors.group, rounded)
    }
    val row = Modifier.fillMaxWidth().padding(top = 12.dp).then(fill)
        .heightIn(min = 88.dp).padding(horizontal = 16.dp, vertical = 8.dp)
    val icon = Modifier.size(22.dp)
    Screen(
        "Corner benchmark", Modifier.route("squircle-ab", mode.key), subtitle = mode.subtitle,
        onBack = onBack, backLabel = "Back to settings",
    ) {
        item {
            RadioGroup(
                CornerMode.entries, mode, onModeChange, { it.label },
                Modifier.fillMaxWidth().padding(top = 8.dp, bottom = 4.dp),
            )
        }
        items(200, key = { it }, contentType = { "plane" }) { index ->
            Row(row, horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
                Image(painter, null, icon, colorFilter = tint)
                Column {
                    BasicText("Box ${index + 1}", style = title)
                    BasicText("Rack ${index / 10 + 1}, slot ${index % 10 + 1}", style = subtitle)
                }
            }
        }
    }
}
