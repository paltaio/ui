package io.palta.ui.gallery

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import io.palta.ui.components.ListRow
import io.palta.ui.components.ListRowControl
import io.palta.ui.components.Screen
import io.palta.ui.components.Section

@Composable
internal fun ControlsRoute() {
    Screen("Controls", Modifier.route("controls", ""), subtitle = "living-room-tv") {
        item { PlaybackSettings() }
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
