package io.palta.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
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

private val WiFi = GoldenGroup("non-row-first", "Non-row first child") {
    val colors = PaltaTheme.colors
    Section(header = "Wi-Fi") {
        Column(Modifier.padding(16.dp)) {
            BasicText(
                "Pick the network the box joins. It stays on Ethernet while Wi-Fi is off.",
                style = PaltaTheme.typography.secondary,
                color = { colors.inkMuted },
            )
        }
        ListRow("palta-home", subtitle = "Saved", leadingIcon = PaltaIcons.Wifi, onClick = {})
        ListRow("Other network", leadingIcon = PaltaIcons.Plus, onClick = {})
    }
}

private val LongHeader = GoldenGroup("long-header", "Long header") {
    Section(header = "Boxes paired with this phone and seen on the nearby networks", headerAside = "Scanning nearby") {
        ListRow("palta-3f2a", subtitle = "Ready to pair", leadingIcon = PaltaIcons.Bluetooth, onClick = {})
    }
}

private val LayoutGroups = listOf(Paired, Nearby, Network, LongHeader)

/** Row title to its position name, over a three-row and a one-row plane. */
private val Pressed = listOf("living-room-tv" to "first", "studio-display" to "middle", "garage-cam" to "last", "Release channel" to "only")
private val Focused = listOf("living-room-tv" to "first", "garage-cam" to "last", "Release channel" to "only")

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class SectionGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "section")
    private val modes = InputModes()

    private fun positions(key: String) = GoldenGroup(key, "Row positions") {
        modes.manager = LocalInputModeManager.current
        PairedSection()
        UpdateSourceSection()
    }

    private fun everyLook(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        recorder.record(group, "carbon-blue", accentColor = PaltaAccent.Blue)
    }

    private fun pressed(look: PaltaAppearance) {
        val page = positions("pressed")
        for ((title, position) in Pressed) {
            recorder.record(page, "${position}_${look.name.lowercase()}", look) { holdPress(onNodeWithText(title)) }
            compose.onNodeWithText(title).performTouchInput { up() }
        }
    }

    private fun focused(look: PaltaAppearance) {
        val page = positions("focused")
        for ((title, position) in Focused) {
            recorder.record(page, "${position}_${look.name.lowercase()}", look) {
                enterKeyboardMode(modes)
                onNodeWithText(title).requestFocus()
                mainClock.advanceTimeByFrame()
            }
        }
    }

    @Test fun paired() = everyLook(Paired)

    @Test fun nearby() = everyLook(Nearby)

    @Test fun toggles() = everyLook(Toggles)

    @Test fun network() = everyLook(Network)

    @Test fun containers() = everyLook(Containers)

    @Test fun onlyRow() = everyLook(OnlyRow)

    @Test fun nonRowFirstChild() = everyLook(WiFi)

    @Test fun longHeader() = everyLook(LongHeader)

    @Test
    fun rtl() {
        for (group in LayoutGroups) recorder.record(group, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        for (group in LayoutGroups) recorder.record(group, "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (group in LayoutGroups) recorder.record(group, "320dp")
    }

    @Test fun pressedCarbon() = pressed(PaltaAppearance.Carbon)

    @Test fun pressedGraphite() = pressed(PaltaAppearance.Graphite)

    @Test fun pressedPaper() = pressed(PaltaAppearance.Paper)

    @Test fun focusedCarbon() = focused(PaltaAppearance.Carbon)

    @Test fun focusedGraphite() = focused(PaltaAppearance.Graphite)

    @Test fun focusedPaper() = focused(PaltaAppearance.Paper)
}
