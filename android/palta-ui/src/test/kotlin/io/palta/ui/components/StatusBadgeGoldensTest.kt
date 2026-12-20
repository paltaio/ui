package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Chips(content: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        itemVerticalAlignment = Alignment.CenterVertically,
    ) {
        content()
    }
}

private val States = GoldenGroup("states", "States") {
    GoldenPlane {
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

private val Containers = GoldenGroup("container", "Container states") {
    Chips {
        StatusBadge("Running", StatusBadgeState.Online)
        StatusBadge("Starting", StatusBadgeState.Starting)
        StatusBadge("Stopping", StatusBadgeState.Starting)
        StatusBadge("Stopped", StatusBadgeState.Offline)
        StatusBadge("Failed", StatusBadgeState.Failed)
    }
}

private val InContext = GoldenGroup("context", "In context") {
    val colors = PaltaTheme.colors
    Column {
        BasicText("living-room-tv", style = PaltaTheme.typography.headline, color = { colors.inkStrong })
        Spacer(Modifier.height(8.dp))
        Chips {
            StatusBadge("Online", StatusBadgeState.Online)
            Badge("Slot A")
        }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class StatusBadgeGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "status-badge")

    private fun everyAppearance(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
    }

    @Test fun states() = everyAppearance(States)

    @Test fun containerStates() = everyAppearance(Containers)

    @Test fun inContext() = everyAppearance(InContext)

    @Test fun statesRtl() = recorder.record(States, "rtl", layoutDirection = LayoutDirection.Rtl)

    @Test fun statesAtFontScaleTwo() = recorder.record(States, "font2x", scale = 2f)

    @Test
    @Config(qualifiers = Phone320)
    fun statesAt320dp() = recorder.record(States, "320dp")
}
