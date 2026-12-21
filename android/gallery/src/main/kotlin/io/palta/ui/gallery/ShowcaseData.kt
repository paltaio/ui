package io.palta.ui.gallery

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.vector.ImageVector
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.icons.PaltaIcons
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

internal class Container(
    val name: String,
    val version: String,
    val address: String,
    val image: String = name,
    val port: String = "None",
    val screen: Boolean = false,
    val startAtBoot: Boolean = true,
    val signed: Boolean = true,
) {
    var running by mutableStateOf(startAtBoot)
    var loading by mutableStateOf(false)
        private set

    fun toggle(scope: CoroutineScope) {
        if (loading) return
        loading = true
        scope.launch {
            delay(900)
            running = !running
            loading = false
        }
    }
}

internal class PairedBox(
    val name: String,
    val icon: ImageVector,
    val address: String,
    val bluetooth: String,
    uptime: String,
    val memory: Float,
    val storage: Float,
    val temperature: Int,
    val load: String,
    val model: String = "Box M1",
    val online: Boolean = true,
    build: String = "0.4.2",
    update: Boolean = false,
    containers: List<Container> = emptyList(),
) {
    var build by mutableStateOf(build)
        private set
    var update by mutableStateOf(update)
        private set
    var uptime by mutableStateOf(uptime)
        private set

    fun restart() {
        uptime = "1 min"
        if (update) {
            build = "0.4.2"
            update = false
        }
    }

    val status get() = if (online) StatusBadgeState.Online else StatusBadgeState.Offline
    val slot get() = if (build == "0.4.1") "A" else "B"
    var containers by mutableStateOf(containers)
    var deferred by mutableStateOf(false)
    val subtitle get() = when {
        !online -> "Offline, seen 12 min ago"
        containers.isEmpty() -> "Online, no containers"
        else -> "Online, ${containers.count { it.running }} of ${containers.size} running"
    }
}

internal const val PairCode = "482193"
internal const val PairTarget = "palta-3f2a"

internal fun nearbyBox() = PairedBox(
    PairTarget, PaltaIcons.Tv, "192.0.2.188", "00:00:5E:00:53:06", "4 min", 0.4f, 28.1f, 40, "0.12",
)

internal fun pairedBoxes() = listOf(
    PairedBox(
        "living-room-tv", PaltaIcons.Tv, "192.0.2.143", "00:00:5E:00:53:07", "6 d 14 h", 1.4f, 17.8f, 52, "0.42",
        build = "0.4.1", update = true,
        containers = listOf(
            Container("jellyfin", "10.10.3", "192.0.2.12", port = "TCP 8096 to 8096"),
            Container("kodi-screen", "21.1", "192.0.2.13", image = "kodi", screen = true),
            Container("pihole", "2024.07.0", "192.0.2.14", port = "UDP 53 to 53", startAtBoot = false),
        ),
    ),
    PairedBox(
        "studio-display", PaltaIcons.Monitor, "192.0.2.151", "00:00:5E:00:53:14", "2 d 3 h", 0.8f, 23.5f, 48, "0.18",
        model = "Box S2", containers = listOf(Container("signage", "131.0", "192.0.2.10", "chromium-kiosk", screen = true)),
    ),
    PairedBox(
        "lab-kiosk", PaltaIcons.Kiosk, "", "", "", 0f, 0f, 0, "", online = false, build = "0.4.1", update = true,
    ),
    PairedBox(
        "garage-cam", PaltaIcons.Camera, "192.0.2.162", "00:00:5E:00:53:21", "19 d 7 h", 2.2f, 6.0f, 63, "1.02",
        model = "Box S2", build = "0.4.1",
        containers = listOf(
            Container("frigate", "0.14.1", "192.0.2.20", port = "TCP 5000 to 5000"),
            Container("mosquitto", "2.0.20", "192.0.2.21", port = "TCP 1883 to 1883", startAtBoot = false),
        ),
    ),
    PairedBox(
        "hall-sign", PaltaIcons.Kiosk, "192.0.2.170", "00:00:5E:00:53:3B", "41 min", 0.6f, 25.8f, 44, "0.09",
        containers = listOf(Container("menu-board", "131.0", "192.0.2.30", "chromium-kiosk", screen = true)),
    ),
    PairedBox(
        "kitchen-frame", PaltaIcons.Image, "192.0.2.175", "00:00:5E:00:53:40", "8 d 22 h", 0.5f, 27.2f, 41, "0.05",
        model = "Box S2",
        containers = listOf(Container("photo-frame", "1.0.2", "192.0.2.40", "immich-frame", screen = true, signed = false)),
    ),
    PairedBox(
        "office-tv", PaltaIcons.Tv, "192.0.2.181", "00:00:5E:00:53:58", "3 h 12 min", 1.1f, 21.0f, 51, "0.31",
        build = "0.4.1",
    ),
)
