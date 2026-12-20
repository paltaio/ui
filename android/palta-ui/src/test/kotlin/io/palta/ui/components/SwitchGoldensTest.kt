package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private class SwitchSpecimen(
    val caption: String,
    val description: String,
    val checked: Boolean,
    val enabled: Boolean = true,
    val loading: Boolean = false,
)

private val Standalone = listOf(
    SwitchSpecimen("Off", "Run pihole", checked = false),
    SwitchSpecimen("On", "Run jellyfin", checked = true),
    SwitchSpecimen("Loading off", "Run nginx", checked = false, loading = true),
    SwitchSpecimen("Loading on", "Run kodi-screen", checked = true, loading = true),
    SwitchSpecimen("Disabled off", "Run unbound", checked = false, enabled = false),
    SwitchSpecimen("Disabled on", "Run syncthing", checked = true, enabled = false),
)

@Composable
private fun Captioned(caption: String, modifier: Modifier = Modifier.width(96.dp), content: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        content()
        Spacer(Modifier.height(6.dp))
        BasicText(caption, style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
    }
}

@Composable
private fun Header(text: String) {
    val colors = PaltaTheme.colors
    BasicText(text, style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted })
    Spacer(Modifier.height(8.dp))
}

/** The standalone states and the on switch in each accent of [look]. */
private fun specimens(look: PaltaAppearance) = GoldenGroup("specimens", "Switch") {
    Header("Standalone")
    GoldenPlane {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            for (row in Standalone.chunked(3)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    for (s in row) {
                        Captioned(s.caption) {
                            Switch(s.checked, {}, s.description, enabled = s.enabled, loading = s.loading)
                        }
                    }
                }
            }
        }
    }
    Spacer(Modifier.height(16.dp))
    Header("Accents")
    GoldenPlane {
        Row {
            for (accent in PaltaAccent.entries) {
                PaltaTheme(look, accent) {
                    Captioned(accent.name, Modifier.weight(1f)) { Switch(true, {}, "${accent.name} accent") }
                }
            }
        }
    }
}

/** An off and an on switch, for the pressed and focused states. */
@Composable
private fun StatePair() {
    GoldenPlane {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Captioned("Off") { Switch(false, {}, "Run pihole") }
            Captioned("On") { Switch(true, {}, "Run jellyfin") }
        }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class SwitchGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "switch")
    private val modes = InputModes()

    private val pressed = GoldenGroup("pressed", "Pressed") { StatePair() }
    private val focused = GoldenGroup("focused", "Keyboard focus") {
        modes.manager = LocalInputModeManager.current
        StatePair()
    }

    private fun states(look: PaltaAppearance) {
        val name = look.name.lowercase()
        for ((state, description) in listOf("off" to "Run pihole", "on" to "Run jellyfin")) {
            recorder.record(pressed, "${state}_$name", look) {
                holdPress(onNode(hasContentDescription(description)))
                mainClock.advanceTimeBy(200)
            }
            compose.onNode(hasContentDescription(description)).performTouchInput { up() }
        }
        recorder.record(focused, name, look) {
            enterKeyboardMode(modes)
            onNode(hasContentDescription("Run pihole")).requestFocus()
            mainClock.advanceTimeByFrame()
        }
    }

    @Test
    fun specimensInEachAppearance() {
        for (look in PaltaAppearance.entries) recorder.record(specimens(look), look.name.lowercase(), look)
    }

    @Test
    fun specimensInRtl() {
        recorder.record(specimens(PaltaAppearance.Carbon), "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test fun statesCarbon() = states(PaltaAppearance.Carbon)

    @Test fun statesGraphite() = states(PaltaAppearance.Graphite)

    @Test fun statesPaper() = states(PaltaAppearance.Paper)
}
