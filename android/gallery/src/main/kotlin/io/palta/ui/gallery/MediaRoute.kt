package io.palta.ui.gallery

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.ListRow
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.ToastHost
import io.palta.ui.components.rememberToastHostState
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme

private enum class Motif { Horizon, Sun, Diagonal, Split }

private class Asset(
    val title: String,
    val subtitle: String,
    val length: String?,
    val icon: ImageVector,
    val motif: Motif,
    val back: Color,
    val front: Color,
)

private const val Landscape = "Image, 1920 x 1080"
private const val Portrait = "Image, 1080 x 1920"
private const val Video = "Video, 1920 x 1080"
private const val Page = "Web page"

private val Assets = listOf(
    Asset("Lobby welcome", Landscape, "10 s", PaltaIcons.Image, Motif.Horizon, Color(0xFF1F3A5F), Color(0xFFC9553B)),
    Asset("Summer menu", Portrait, "15 s", PaltaIcons.Sun, Motif.Sun, Color(0xFFF4E3C1), Color(0xFFF2B632)),
    Asset("Opening hours", Landscape, "8 s", PaltaIcons.Clock, Motif.Split, Color(0xFF16302B), Color(0xFF2F6B58)),
    Asset("Rooftop at sunset", Video, "0:42", PaltaIcons.Play, Motif.Horizon, Color(0xFF7A2E4D), Color(0xFF3B1C4A)),
    Asset("Price list", Portrait, "20 s", PaltaIcons.Layers, Motif.Diagonal, Color(0xFFE9EEF2), Color(0xFFC3D3DE)),
    Asset("Guest Wi-Fi", Landscape, "12 s", PaltaIcons.Wifi, Motif.Diagonal, Color(0xFF2B4FA8), Color(0xFF1C347A)),
    Asset("Parking map", Landscape, "15 s", PaltaIcons.Scan, Motif.Split, Color(0xFF3C4148), Color(0xFF666D76)),
    Asset("Weather today", Page, "30 s", PaltaIcons.Thermometer, Motif.Sun, Color(0xFFBFE0F2), Color(0xFFFFE08A)),
    Asset("Events this week", Page, "30 s", PaltaIcons.Calendar, Motif.Split, Color(0xFF5A2A82), Color(0xFF8347B5)),
    Asset("Weekend brunch", Portrait, "15 s", PaltaIcons.Image, Motif.Sun, Color(0xFFFBD5C5), Color(0xFFFFF1E6)),
    Asset("Espresso pour", Video, "0:18", PaltaIcons.Play, Motif.Diagonal, Color(0xFF3A2418), Color(0xFF6B4229)),
    Asset("Order by phone", Landscape, "12 s", PaltaIcons.QrCode, Motif.Split, Color(0xFFF7F7F5), Color(0xFFD9DDD3)),
    Asset("Conference rooms", Page, null, PaltaIcons.Monitor, Motif.Horizon, Color(0xFF23506B), Color(0xFF173648)),
    Asset("Airport shuttle", Landscape, "10 s", PaltaIcons.Clock, Motif.Diagonal, Color(0xFFF6C445), Color(0xFFE9AE1E)),
    Asset("Live music", Video, "1:05", PaltaIcons.Sound, Motif.Sun, Color(0xFF35124D), Color(0xFFA2307A)),
    Asset("Happy hour", Portrait, "10 s", PaltaIcons.Image, Motif.Horizon, Color(0xFFB4432C), Color(0xFF7C2A1C)),
    Asset("Visitor check-in", Page, null, PaltaIcons.Kiosk, Motif.Split, Color(0xFF0F5B63), Color(0xFF1C868F)),
    Asset("Fire exits", Landscape, "20 s", PaltaIcons.Warning, Motif.Diagonal, Color(0xFF1E6B3A), Color(0xFF155029)),
    Asset("Coastline aerial", Video, "2:10", PaltaIcons.Play, Motif.Horizon, Color(0xFF2E86A8), Color(0xFF1B5E63)),
    Asset("Security notice", Portrait, "10 s", PaltaIcons.ShieldCheck, Motif.Split, Color(0xFF263238), Color(0xFF455A64)),
    Asset("City guide", Page, "45 s", PaltaIcons.Globe, Motif.Sun, Color(0xFF274690), Color(0xFF4C74C9)),
    Asset("Photo wall", Landscape, "6 s", PaltaIcons.Camera, Motif.Diagonal, Color(0xFFE6D8F0), Color(0xFFD0B8E2)),
    Asset("New arrivals", Portrait, "15 s", PaltaIcons.Cube, Motif.Horizon, Color(0xFFDDE8D3), Color(0xFFB9CFA6)),
    Asset("Closing soon", Landscape, "8 s", PaltaIcons.Power, Motif.Sun, Color(0xFF20242B), Color(0xFF4A3A63)),
)

private fun DrawScope.drawMotif(motif: Motif, front: Color) {
    val side = size.minDimension
    when (motif) {
        Motif.Horizon -> drawRect(front, Offset(0f, side * 0.62f), Size(side, side * 0.38f))
        Motif.Sun -> drawCircle(front, side * 0.36f)
        Motif.Diagonal -> rotate(-35f) {
            drawRect(front, Offset(-side * 0.25f, side * 0.5f), Size(side * 1.5f, side))
        }
        Motif.Split -> drawRect(front, Offset(side * 0.5f, 0f), Size(side * 0.5f, side))
    }
}

@Composable
private fun Preview(asset: Asset) {
    val ink = if (asset.back.luminance() > 0.4f) Color(0xFF22262B) else Color.White
    Box(
        Modifier.fillMaxSize().drawBehind {
            drawRect(asset.back)
            drawMotif(asset.motif, asset.front)
        },
        contentAlignment = Alignment.Center,
    ) { PaltaIcon(asset.icon, null, size = 18.dp, tint = { ink }) }
}

@Composable
internal fun MediaRoute() {
    var opened by rememberSaveable { mutableStateOf("") }
    // Titles of the selected rows, or null outside selection mode.
    var selection by rememberSaveable { mutableStateOf<List<String>?>(null) }
    val toast = rememberToastHostState()
    val selected = selection
    BackHandler(enabled = selected != null) { selection = null }
    val select: (@Composable RowScope.() -> Unit)? = if (selected != null) null else {
        { Button("Select", { selection = emptyList() }, variant = ButtonVariant.Ghost, size = ButtonSize.Small) }
    }
    val bar: (@Composable RowScope.() -> Unit)? = if (selected == null) null else {
        {
            SelectionBar(
                selected.size,
                onClear = { selection = null },
                onAssign = {
                    toast.show("Assigned to living-room-tv", PaltaTone.Success)
                    selection = null
                },
            )
        }
    }
    Box(Modifier.fillMaxSize()) {
        Screen(
            "Content", Modifier.route("media", opened), subtitle = "${Assets.size} items",
            actions = select, bottomBar = bar,
        ) {
            item {
                Section {
                    for (asset in Assets) {
                        val title = asset.title
                        ListRow(
                            title, subtitle = asset.subtitle, value = asset.length,
                            onClick = {
                                val current = selection
                                if (current == null) opened = title
                                else selection = if (title in current) current - title else current + title
                            },
                            thumbnail = { Preview(asset) },
                            selected = selected?.contains(title),
                            onLongClick = { selection = listOf(title) },
                            onLongClickLabel = "Select",
                        )
                    }
                }
            }
        }
        ToastHost(toast, Modifier.fillMaxSize())
    }
}

@Composable
private fun RowScope.SelectionBar(count: Int, onClear: () -> Unit, onAssign: () -> Unit) {
    val colors = PaltaTheme.colors
    Button("Clear", onClear, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Close)
    Box(Modifier.weight(1f)) {
        BasicText(
            "$count selected",
            style = PaltaTheme.typography.bodyStrong.copy(textDirection = TextDirection.Content),
            color = { colors.inkStrong },
        )
    }
    Button("Assign", onAssign, variant = ButtonVariant.Primary, enabled = count > 0)
}
