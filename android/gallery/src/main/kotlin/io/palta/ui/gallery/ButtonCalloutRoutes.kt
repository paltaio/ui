package io.palta.ui.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.Callout
import io.palta.ui.components.PaltaTone
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.delay

private val ButtonSpacing = Arrangement.spacedBy(8.dp)

@Composable
private fun Examples(route: String, content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxSize().semantics { contentDescription = "route:$route" }
            .verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(32.dp),
    ) { content() }
}

@Composable
private fun Buttons(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    FlowRow(modifier, horizontalArrangement = ButtonSpacing, verticalArrangement = ButtonSpacing) { content() }
}

@Composable
private fun LoadingExample(
    label: String,
    modifier: Modifier = Modifier,
    size: ButtonSize = ButtonSize.Default,
    icon: ImageVector? = null,
) {
    var loading by remember { mutableStateOf(false) }
    if (loading) {
        LaunchedEffect(Unit) {
            delay(2_000)
            loading = false
        }
    }
    Button(
        label, onClick = { loading = true }, modifier = modifier, variant = ButtonVariant.Primary,
        size = size, leadingIcon = icon, loading = loading,
    )
}

@Composable
private fun UpdateActions() {
    Button("Restart to update", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
    Button("Later", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
}

@Composable
internal fun ButtonRoute() {
    Examples("button") {
        Group("Variants") {
            Column(verticalArrangement = ButtonSpacing) {
                Button("Install update", onClick = {}, modifier = Modifier.fillMaxWidth(), variant = ButtonVariant.Primary)
                Row(horizontalArrangement = ButtonSpacing) {
                    Button("Scan again", onClick = {}, modifier = Modifier.weight(1f))
                    Button("Change source", onClick = {}, modifier = Modifier.weight(1f), variant = ButtonVariant.Ghost)
                }
                Row(horizontalArrangement = ButtonSpacing) {
                    Button("Forget box", onClick = {}, modifier = Modifier.weight(1f), variant = ButtonVariant.Danger)
                    Button(
                        "Remove", onClick = {}, modifier = Modifier.weight(1f),
                        variant = ButtonVariant.DangerSoft, leadingIcon = PaltaIcons.Delete,
                    )
                }
            }
        }
        Group("Small") {
            Buttons {
                LoadingExample("Start", size = ButtonSize.Small, icon = PaltaIcons.Play)
                Button("Stop", onClick = {}, size = ButtonSize.Small)
                Button("Upgrade", onClick = {}, size = ButtonSize.Small, enabled = false)
            }
        }
        Group("Icon") {
            Row(horizontalArrangement = ButtonSpacing) {
                Button("Refresh", onClick = {}, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
                Button(
                    "More", onClick = {}, size = ButtonSize.Icon, variant = ButtonVariant.Ghost,
                    leadingIcon = PaltaIcons.MoreVertical,
                )
            }
        }
        Group("States") { ButtonStates() }
        Group("Press scale") {
            Column(verticalArrangement = ButtonSpacing) {
                Button("Scan again", onClick = {})
                Button("Scan again", onClick = {}, modifier = Modifier.fillMaxWidth())
                Button("Refresh", onClick = {}, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
            }
        }
        Group("In a plane") {
            val colors = PaltaTheme.colors
            val shape = SquircleShape(PaltaTheme.shapes.plane)
            Buttons(
                Modifier.fillMaxWidth().squircleSurface(shape, { colors.group }) { groupShadow }
                    .specularRim(shape).padding(16.dp),
            ) { UpdateActions() }
        }
    }
}

@Composable
private fun ButtonStates() {
    Column(verticalArrangement = ButtonSpacing) {
        Buttons {
            Button("Install", onClick = {}, variant = ButtonVariant.Primary, leadingIcon = PaltaIcons.Download, loading = true)
            Button("Install", onClick = {}, variant = ButtonVariant.Primary, loading = true)
            Button("Scan again", onClick = {}, leadingIcon = PaltaIcons.Refresh, loading = true)
            Button("Scan again", onClick = {}, loading = true)
        }
        Buttons {
            Button("Install update", onClick = {}, variant = ButtonVariant.Primary, enabled = false)
            Button("Scan again", onClick = {}, enabled = false)
            Button("Change source", onClick = {}, variant = ButtonVariant.Ghost, enabled = false)
            Button("Forget box", onClick = {}, variant = ButtonVariant.Danger, enabled = false)
            Button("Remove", onClick = {}, variant = ButtonVariant.DangerSoft, enabled = false)
        }
        LoadingExample("Connect", Modifier.fillMaxWidth())
    }
}

@Composable
internal fun CalloutRoute() {
    Examples("callout") {
        Group("Update") {
            Callout(
                "BoxOS 0.4.2 is ready",
                body = "It starts on the next restart.",
                tone = PaltaTone.Info,
                icon = PaltaIcons.Download,
                actions = { UpdateActions() },
            )
        }
        Group("Warning") {
            Callout(
                "Last update rolled back",
                body = "0.4.2 did not start on slot B, so the box went back to 0.4.1 on slot A.",
                tone = PaltaTone.Warning,
            )
        }
        Group("Tones") {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Callout("Bluetooth is off", body = "Turn it on to find boxes nearby.")
                Callout("Paired with living-room-tv", tone = PaltaTone.Success)
                Callout("Could not reach the box", tone = PaltaTone.Danger) {
                    Button("Try again", onClick = {}, size = ButtonSize.Small)
                }
            }
        }
        Group("Title only") { Callout("Scanning for nearby boxes", tone = PaltaTone.Info) }
        Group("Long") {
            Callout(
                "Update failed on living-room-tv",
                body = "The download stopped at 62% when the box lost its connection. It kept 0.4.1 and is still " +
                    "running. Check its network, then try the update again.",
                tone = PaltaTone.Danger,
            ) {
                Button("Try again", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
                Button("View log", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
            }
        }
    }
}
