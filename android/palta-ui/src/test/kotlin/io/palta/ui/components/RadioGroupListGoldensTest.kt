package io.palta.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@Composable
private fun AudioOutputList() = RadioGroup(
    AudioOutputs, "Optical", {}, { it }, style = RadioGroupStyle.List, optionDetail = ::audioDetail,
)

private val Sections = GoldenGroup("section", "Radio list") {
    Section(header = "Audio output") {
        ListRow("Volume limit", value = "80%", compact = true, emphasis = false)
        AudioOutputList()
        ListRow("Play a test sound", onClick = {}, compact = true, emphasis = false)
    }
    Section(header = "Resolution") {
        RadioGroup(listOf("Automatic", "1080p", "4K"), "Automatic", {}, { it }, style = RadioGroupStyle.List)
    }
    Section(header = "Channels") {
        RadioGroup(
            listOf("Stereo", "Surround"), "Stereo", {}, { it }, style = RadioGroupStyle.List, enabled = false,
            optionDetail = { if (it == "Stereo") "Set by the site owner" else null },
        )
    }
}

/** Titles and details that wrap on a narrow screen or at a large font scale. */
private val LayoutPage = GoldenGroup("layout", "Radio list") {
    Section(header = "Audio output") {
        ListRow("Volume limit", value = "80%", compact = true, emphasis = false)
        RadioGroup(
            listOf("Built-in speakers and headphone jack", "Optical"), "Optical", {}, { it }, style = RadioGroupStyle.List,
            optionDetail = { if (it == "Optical") "Fixed volume" else "Turns off while headphones are plugged in" },
        )
    }
}

private val Looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class RadioGroupListGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "radio-group-list")
    private val modes = InputModes()

    private val focused = GoldenGroup("focused", "Keyboard focus") {
        modes.manager = LocalInputModeManager.current
        Section(header = "Audio output") { AudioOutputList() }
    }

    @Test
    fun sectionsInEachAppearance() {
        for (look in PaltaAppearance.entries) recorder.record(Sections, look.name.lowercase(), look)
    }

    @Test
    fun layoutInRtl() = recorder.record(LayoutPage, "rtl", layoutDirection = LayoutDirection.Rtl)

    @Test
    fun layoutAtFontScaleTwo() = recorder.record(LayoutPage, "font2x", scale = 2f)

    @Test
    @Config(qualifiers = Phone320)
    fun layoutAt320dp() = recorder.record(LayoutPage, "320dp")

    @Test
    fun focusedFirstAndLastRows() {
        for (look in Looks) {
            for ((name, output) in listOf("first" to AudioOutputs.first(), "last" to AudioOutputs.last())) {
                recorder.record(focused, "${name}_${look.name.lowercase()}", look) {
                    enterKeyboardMode(modes)
                    onNodeWithText(output).requestFocus()
                    mainClock.advanceTimeByFrame()
                }
            }
        }
    }

    @Test
    @Config(qualifiers = Phone412)
    fun overlayBodiesInCarbonAndPaper() {
        val goldens = OverlayGoldens(compose, "radio-group-list")
        val h = OverlayHandles()
        var visible by mutableStateOf(false)
        var overlay by mutableStateOf(RowOverlay.Sheet)
        var appearance by mutableStateOf(PaltaAppearance.Carbon)
        compose.setContent {
            CompositionLocalProvider(LocalDisplayCorners provides PhoneCorners) {
                PaltaTheme(appearance) {
                    OverlayPage(h) {
                        overlay.Show(visible, h) {
                            Column(Modifier.padding(top = 16.dp)) {
                                RadioGroup(
                                    listOf("Automatic", "Ethernet", "Wi-Fi"), "Automatic", {}, { it },
                                    style = RadioGroupStyle.List,
                                    optionDetail = { if (it == "Automatic") "Uses Ethernet when it is plugged in" else null },
                                )
                            }
                        }
                    }
                }
            }
        }
        for (next in RowOverlay.entries) {
            for (look in Looks) {
                compose.runOnIdle { visible = false }
                compose.waitForIdle()
                compose.runOnIdle {
                    overlay = next
                    appearance = look
                    visible = true
                }
                compose.waitForIdle()
                compose.applyNavInsets(h, GestureNav)
                goldens.record("overlay_${next.key}_${look.name.lowercase()}", look.tokens.colors.raised)
            }
        }
    }
}
