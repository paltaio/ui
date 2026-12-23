package io.palta.ui.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ListRow
import io.palta.ui.components.ListRowControl
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.RadioGroupStyle
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Sheet
import io.palta.ui.components.Slider
import io.palta.ui.components.ToastHost
import io.palta.ui.components.rememberToastHostState
import io.palta.ui.icons.PaltaIcons

private val AudioOutputs = listOf("HDMI 1", "Optical", "Built-in speakers")
private val ChannelModes = listOf("Stereo", "Surround")
private val InputSources = listOf("HDMI 1", "HDMI 2", "USB-C")

@Composable
internal fun ControlsRoute() {
    val toast = rememberToastHostState()
    var inputSource by rememberSaveable { mutableStateOf("HDMI 1") }
    var showInputSheet by rememberSaveable { mutableStateOf(false) }
    Box(Modifier.fillMaxSize()) {
        Screen("Controls", Modifier.route("controls", ""), subtitle = "living-room-tv") {
            item { VolumeSettings() }
            item { BrightnessSettings() }
            item { LimitSettings() }
            item { AudioSettings(onTest = { toast.show("Test sound sent to $it") }) }
            item {
                Section(header = "Channels", footer = "Set by the site owner") {
                    RadioGroup(ChannelModes, "Stereo", {}, { it }, style = RadioGroupStyle.List, enabled = false)
                }
            }
            item {
                Section(header = "Display") {
                    ListRow("Input source", value = inputSource, onClick = { showInputSheet = true })
                }
            }
            // Last, since its loading row animates for as long as it is on screen.
            item { PlaybackSettings() }
        }
        Sheet(showInputSheet, { showInputSheet = false }, title = "Input source") {
            RadioGroup(
                InputSources, inputSource, { inputSource = it }, { it }, Modifier.padding(top = 16.dp),
                style = RadioGroupStyle.List,
            )
        }
        ToastHost(toast, Modifier.fillMaxSize())
    }
}

private val percent: (Int) -> String = { "$it%" }

/** The box reports its level, so a new one applies when the finger lifts. */
@Composable
private fun VolumeSettings() {
    var applied by rememberSaveable { mutableIntStateOf(40) }
    var draft by rememberSaveable { mutableIntStateOf(applied) }
    Section(header = "Volume") {
        Slider(
            draft, { draft = it }, "Volume", onValueChangeFinished = { applied = it },
            valueText = percent, leadingIcon = PaltaIcons.Sound,
        )
        ListRow("Applied level", value = percent(applied), compact = true, emphasis = false)
    }
}

/** The TV takes a level but never reports one, so the slider starts unknown and the button applies it. */
@Composable
private fun BrightnessSettings() {
    var draft by rememberSaveable { mutableStateOf<Int?>(null) }
    var lastSet by rememberSaveable { mutableStateOf<Int?>(null) }
    Section(header = "Display brightness") {
        Slider(draft, { draft = it }, "Brightness", valueText = percent, leadingIcon = PaltaIcons.Sun)
        ListRow(
            "Last set", value = lastSet?.let(percent) ?: "Not set", compact = true, emphasis = false,
            actions = { Button("Set", { lastSet = draft }, size = ButtonSize.Small, enabled = draft != null) },
        )
    }
}

@Composable
private fun LimitSettings() {
    var limit by rememberSaveable { mutableIntStateOf(80) }
    Section(header = "Limits") {
        Slider(limit, { limit = it }, "Volume limit", step = 5, valueText = percent)
        Slider(60, {}, "Night ceiling", step = 5, valueText = percent, enabled = false)
    }
}

@Composable
private fun AudioSettings(onTest: (output: String) -> Unit) {
    var output by rememberSaveable { mutableStateOf("HDMI 1") }
    Section(header = "Audio output") {
        RadioGroup(
            AudioOutputs, output, { output = it }, { it }, style = RadioGroupStyle.List,
            optionDetail = {
                when (it) {
                    "HDMI 1" -> "Follows the TV volume"
                    "Optical" -> "Fixed volume"
                    else -> "Turns off while headphones are plugged in"
                }
            },
        )
        ListRow("Play a test sound", onClick = { onTest(output) })
    }
}

@Composable
private fun PlaybackSettings() {
    var autoPlay by rememberSaveable { mutableStateOf(true) }
    var shuffle by rememberSaveable { mutableStateOf(false) }
    var lockVolume by rememberSaveable { mutableStateOf(true) }
    var sync by rememberSaveable { mutableStateOf(false) }
    Section(header = "Playback") {
        ListRow(
            "Auto-play on boot", autoPlay, { autoPlay = it },
            subtitle = "Starts the last playlist when the screen turns on", control = ListRowControl.Checkbox,
        )
        ListRow("Shuffle", shuffle, { shuffle = it }, control = ListRowControl.Checkbox)
        ListRow(
            "Lock volume", lockVolume, { lockVolume = it },
            subtitle = "Set by the site owner", enabled = false, control = ListRowControl.Checkbox,
        )
        ListRow(
            "Sync playlist", sync, { sync = it },
            subtitle = "Checking for a newer playlist", loading = true, control = ListRowControl.Checkbox,
        )
    }
}
