package io.palta.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Paired = GoldenGroup("paired", "Paired") { PairedSection() }
private val Nearby = GoldenGroup("nearby", "Nearby") { NearbySections() }
private val Toggles = GoldenGroup("switch", "Switch") { SwitchSection() }
private val Network = GoldenGroup("network", "Network") { NetworkSection() }
private val Containers = GoldenGroup("containers", "Containers") { ContainersSection() }
private val OnlyRow = GoldenGroup("only-row", "Only row and footer") { UpdateSourceSection() }

private val Standalone = GoldenGroup("standalone", "Standalone") {
    val colors = PaltaTheme.colors
    val shape = remember { SquircleShape(28.dp) }
    Column {
        ListRow(
            "living-room-tv",
            subtitle = "Online, 2 of 3 running",
            leadingIcon = PaltaIcons.Tv,
            leadingStatus = StatusBadgeState.Online,
            onClick = {},
        )
        Spacer(Modifier.height(16.dp))
        Box(Modifier.fillMaxWidth().squircleSurface(shape, color = { colors.raised }).padding(vertical = 12.dp)) {
            ListRow(
                "studio-display",
                subtitle = "Online",
                leadingIcon = PaltaIcons.Monitor,
                leadingStatus = StatusBadgeState.Online,
                onClick = {},
            )
        }
    }
}

private val LongText = GoldenGroup("long", "Long text") {
    Section(header = "Long text") {
        ListRow(
            "palta-living-room-television-display-controller-unit-0001-ab",
            subtitle = "Online for 3 days. Two of three containers run. An update is ready to install.",
            value = "sha256:9f86d081884c7d659a2feaa0c55ad015a",
            leadingIcon = PaltaIcons.Tv,
            onClick = {},
        )
    }
}

private val Loading = GoldenGroup("loading", "Loading") {
    Section(header = "Loading") {
        ListRow("Watchdog", checked = false, onCheckedChange = {}, loading = true)
        ListRow(
            "nginx",
            leadingIcon = PaltaIcons.Cube,
            onClick = {},
            actions = {
                TestActionSwitch(checked = false, onCheckedChange = {}, description = "Run nginx", loading = true)
            },
        )
    }
}

private val Disabled = GoldenGroup("disabled", "Disabled") {
    Section(header = "Disabled") {
        ListRow(
            "palta-91c0",
            subtitle = "Paired with another phone",
            leadingIcon = PaltaIcons.Bluetooth,
            onClick = {},
            enabled = false,
        )
        ListRow("Privileged", checked = true, onCheckedChange = {}, enabled = false)
        ListRow("Host network", checked = false, onCheckedChange = {}, enabled = false)
        ListRow("Forget box", leadingIcon = PaltaIcons.Delete, onClick = {}, enabled = false, destructive = true)
    }
}

/** Pages SectionGoldensTest records in every appearance; the Paper violet accent is recorded here. */
private val SharedGroups = listOf(Paired, Nearby, Toggles, Network, Containers, OnlyRow)

/** Groups recorded in RTL, at double font scale and at `320.dp`, which SectionGoldensTest does not do for them. */
private val LayoutGroups = listOf(Toggles, Containers, LongText)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class ListRowGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "list-row")
    private val modes = InputModes()

    private fun focusable(key: String, content: @Composable () -> Unit) = GoldenGroup(key, "Keyboard focus") {
        modes.manager = LocalInputModeManager.current
        content()
    }

    private fun everyLook(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        recorder.record(group, "carbon-blue", accentColor = PaltaAccent.Blue)
        recorder.record(group, "paper-violet", PaltaAppearance.Paper, PaltaAccent.Violet)
    }

    private fun states(look: PaltaAppearance) {
        val name = look.name.lowercase()
        val pressedRows = listOf(
            Triple(GoldenGroup("pressed", "Pressed") { PairedSection() }, "living-room-tv", "clickable"),
            Triple(GoldenGroup("pressed", "Pressed") { SwitchSection() }, "Screen access", "toggle"),
        )
        for ((page, title, kind) in pressedRows) {
            recorder.record(page, "${kind}_$name", look) { holdPress(onNodeWithText(title)) }
            compose.onNodeWithText(title).performTouchInput { up() }
        }
        recorder.record(focusable("focused") { PairedSection() }, "clickable_$name", look) {
            enterKeyboardMode(modes)
            onNodeWithText("living-room-tv").requestFocus()
            mainClock.advanceTimeByFrame()
        }
        recorder.record(focusable("focused") { SwitchSection() }, "toggle_$name", look) {
            enterKeyboardMode(modes)
            onNodeWithText("Screen access").requestFocus()
            mainClock.advanceTimeByFrame()
        }
        recorder.record(focusable("focused") { ContainersSection() }, "action_$name", look) {
            enterKeyboardMode(modes)
            onNode(hasContentDescription("Run jellyfin")).requestFocus()
            mainClock.advanceTimeByFrame()
        }
        recorder.record(Loading, name, look)
        recorder.record(Disabled, name, look)
    }

    @Test
    fun sharedGroupsInPaperViolet() {
        for (group in SharedGroups) recorder.record(group, "paper-violet", PaltaAppearance.Paper, PaltaAccent.Violet)
    }

    @Test fun standalone() = everyLook(Standalone)

    @Test fun longText() = everyLook(LongText)

    @Test
    fun rtl() {
        for (group in LayoutGroups) recorder.record(group, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        for (group in LayoutGroups) recorder.record(group, "font2x", scale = 2f)
    }

    @Test
    fun fontScaleOnePointThree() {
        recorder.record(Paired, "font1_3x", scale = 1.3f)
        recorder.record(Network, "font1_3x", scale = 1.3f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (group in LayoutGroups) recorder.record(group, "320dp")
    }

    @Test fun statesCarbon() = states(PaltaAppearance.Carbon)

    @Test fun statesGraphite() = states(PaltaAppearance.Graphite)

    @Test fun statesPaper() = states(PaltaAppearance.Paper)
}
