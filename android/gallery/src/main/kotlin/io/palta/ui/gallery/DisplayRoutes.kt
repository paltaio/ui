package io.palta.ui.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Badge
import io.palta.ui.components.Meter
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Spinner
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme
import java.util.Locale

@Composable
internal fun DisplayRoute(route: String) {
    Column(
        Modifier.fillMaxSize().semantics { contentDescription = "route:$route" }
            .verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(32.dp),
    ) {
        when (route) {
            "spinner" -> Spinners()
            "meter" -> Meters()
            "badge" -> Badges()
            "status-badge" -> StatusBadges()
        }
    }
}

@Composable
private fun Plane(content: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.plane)
    Column(
        Modifier.fillMaxWidth().squircleSurface(shape, { colors.group }).specularRim(shape).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) { content() }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Spinners() {
    val colors = PaltaTheme.colors
    Group("Sizes") {
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            for (size in listOf(12, 13, 14, 16, 18)) Spinner(null, size = size.dp)
        }
    }
    Group("Colors") {
        FlowRow(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Spinner(null)
            Spinner(null, color = { colors.inkStrong })
            Spinner(null, color = { colors.accent })
            Spinner(null, color = { colors.inkDefault })
            for (tone in listOf(colors.info, colors.success, colors.warning, colors.danger)) {
                Spinner(null, color = { if (colors.isDark) tone.solid else tone.inkMuted })
            }
        }
    }
    Group("With text") {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
            Spinner(null)
            BasicText("Checking for an update", style = PaltaTheme.typography.subhead, color = { colors.inkMuted })
        }
    }
    Group("Standalone") { Spinner("Loading boxes") }
}

@Composable
private fun Meters() {
    Group("Download") {
        Plane { Download() }
    }
    Group("Tones") {
        Plane {
            Meter(0.62f, "Memory", valueText = "2.5 of 4 GB")
            Meter(0.91f, "Storage", valueText = "Almost full", tone = PaltaTone.Warning)
            Meter(0.08f, "Errors", tone = PaltaTone.Danger)
            Meter(1f, "Checks", tone = PaltaTone.Success)
        }
    }
    Group("Edges") {
        Plane {
            Meter(0f, "Empty")
            Meter(0.002f, "Just started")
            Meter(1f, "Full")
            Meter(Float.NaN, "No reading")
        }
    }
    Group("Long text") {
        Plane { Meter(0.42f, "Downloading the update for living-room-tv", valueText = downloadProgressText(42)) }
    }
}

internal fun downloadProgressText(percent: Int): String =
    String.format(Locale.US, "%.1f of 145.8 MB", 145.8 * percent / 100)

@Composable
private fun Download() {
    var percent by remember { mutableIntStateOf(42) }
    Meter(percent / 100f, "Downloading", valueText = downloadProgressText(percent))
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.control)
    val source = remember { MutableInteractionSource() }
    BasicText(
        "Step",
        modifier = Modifier.focusRing(source, shape)
            .squircleSurface(shape, { colors.control })
            .clickable(interactionSource = source, indication = null, role = Role.Button) {
                percent = if (percent + 17 > 100) 0 else percent + 17
            }
            .padding(horizontal = 16.dp, vertical = 10.dp),
        style = PaltaTheme.typography.bodyStrong,
        color = { colors.inkStrong },
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun Chips(itemVerticalAlignment: Alignment.Vertical = Alignment.Top, content: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        itemVerticalAlignment = itemVerticalAlignment,
    ) {
        content()
    }
}

@Composable
internal fun BadgeTones() {
    Chips {
        Badge("Signed")
        Badge("Update", tone = PaltaTone.Info)
        Badge("Healthy", tone = PaltaTone.Success)
        Badge("Trial boot", tone = PaltaTone.Warning)
        Badge("Privileged", tone = PaltaTone.Danger)
    }
}

@Composable
private fun Badges() {
    val colors = PaltaTheme.colors
    Group("Tones on base") { BadgeTones() }
    Group("Tones on group") { Plane { BadgeTones() } }
    Group("Long label") {
        Box(Modifier.width(200.dp)) { Badge("Signed by the release key for this box") }
    }
    Group("Beside text") {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            BasicText(
                "living-room-tv",
                Modifier.weight(1f, fill = false).alignByBaseline(),
                style = PaltaTheme.typography.body,
                color = { colors.inkDefault },
            )
            Badge("Update", Modifier.alignByBaseline(), tone = PaltaTone.Info)
        }
    }
}

@Composable
private fun StatusBadges() {
    val colors = PaltaTheme.colors
    Group("States") {
        Plane {
            Chips {
                StatusBadge("Online", StatusBadgeState.Online)
                StatusBadge("Offline", StatusBadgeState.Offline)
                StatusBadge("Connecting", StatusBadgeState.Starting)
                StatusBadge("Restarting", StatusBadgeState.Updating)
                StatusBadge("Failed", StatusBadgeState.Failed)
                StatusBadge("Trial boot", StatusBadgeState.Degraded)
            }
        }
    }
    Group("Container states") {
        Chips {
            StatusBadge("Running", StatusBadgeState.Online)
            StatusBadge("Starting", StatusBadgeState.Starting)
            StatusBadge("Stopping", StatusBadgeState.Starting)
            StatusBadge("Stopped", StatusBadgeState.Offline)
            StatusBadge("Failed", StatusBadgeState.Failed)
        }
    }
    Group("In context") {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            BasicText("living-room-tv", style = PaltaTheme.typography.headline, color = { colors.inkStrong })
            Chips(itemVerticalAlignment = Alignment.CenterVertically) {
                StatusBadge("Online", StatusBadgeState.Online)
                Badge("Slot A")
            }
        }
    }
}
