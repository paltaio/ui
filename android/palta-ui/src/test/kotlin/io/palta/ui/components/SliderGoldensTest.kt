package io.palta.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val percent: (Int) -> String = { "$it%" }

private val Sections = GoldenGroup("section", "Slider") {
    Section(header = "Volume") {
        Slider(40, {}, "Volume", valueText = percent, leadingIcon = PaltaIcons.Sound)
        ListRow("Applied level", value = "40%", compact = true, emphasis = false)
    }
    Section(header = "Display brightness") {
        Slider(null, {}, "Brightness", valueText = percent, leadingIcon = PaltaIcons.Sun)
    }
    Section(header = "Limits") {
        Slider(80, {}, "Volume limit", step = 5, valueText = percent)
        Slider(60, {}, "Night ceiling", step = 5, valueText = percent, enabled = false)
    }
}

/** Short enough to fit the page with its text stacked at the largest font scale. */
private val LayoutPage = GoldenGroup("layout", "Slider") {
    Section(header = "Volume") {
        Slider(40, {}, "Volume", valueText = percent, leadingIcon = PaltaIcons.Sound)
        Slider(null, {}, "Volume while the box is asleep")
        ListRow("Applied level", value = "40%", compact = true, emphasis = false)
    }
}

/** The thumb at both ends of the track, and a hairline above a slider with an icon and one without. */
private val Endpoints = GoldenGroup("endpoints", "Slider") {
    Section(header = "Volume") {
        ListRow("Output", value = "HDMI 1")
        Slider(0, {}, "Volume", valueText = percent, leadingIcon = PaltaIcons.Sound)
        Slider(100, {}, "Volume limit", valueText = percent)
    }
}

private val Looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class SliderGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "slider")
    private val modes = InputModes()

    private val focused = GoldenGroup("focused", "Keyboard focus") {
        modes.manager = LocalInputModeManager.current
        Section(header = "Volume") {
            Slider(40, {}, "Volume", valueText = percent)
            Slider(null, {}, "Brightness", valueText = percent)
        }
    }

    @Test
    fun sectionsInEachAppearance() {
        for (look in PaltaAppearance.entries) recorder.record(Sections, look.name.lowercase(), look)
    }

    @Test
    fun thumbAtBothEndsInCarbonAndPaper() {
        for (look in Looks) recorder.record(Endpoints, look.name.lowercase(), look)
    }

    @Test
    fun layoutInRtl() = recorder.record(LayoutPage, "rtl", layoutDirection = LayoutDirection.Rtl)

    @Test
    fun layoutAtFontScaleTwo() = recorder.record(LayoutPage, "font2x", scale = 2f)

    @Test
    @Config(qualifiers = Phone320)
    fun layoutAt320dp() = recorder.record(LayoutPage, "320dp")

    @Test
    fun focusedKnownAndUnknownSliders() {
        for (look in Looks) {
            for ((name, label) in listOf("known" to "Volume", "unknown" to "Brightness")) {
                recorder.record(focused, "${name}_${look.name.lowercase()}", look) {
                    enterKeyboardMode(modes)
                    onNodeWithContentDescription(label).requestFocus()
                    mainClock.advanceTimeByFrame()
                }
            }
        }
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetBodyInCarbonAndPaper() {
        val goldens = OverlayGoldens(compose, "slider")
        val h = OverlayHandles()
        var visible by mutableStateOf(false)
        var appearance by mutableStateOf(PaltaAppearance.Carbon)
        compose.setContent {
            CompositionLocalProvider(LocalDisplayCorners provides PhoneCorners) {
                PaltaTheme(appearance) {
                    OverlayPage(h) {
                        RowOverlay.Sheet.Show(visible, h) {
                            Column(Modifier.padding(top = 16.dp)) {
                                Slider(40, {}, "Volume", valueText = percent, leadingIcon = PaltaIcons.Sound)
                                Slider(80, {}, "Volume limit", step = 5, valueText = percent)
                            }
                        }
                    }
                }
            }
        }
        for (look in Looks) {
            compose.runOnIdle { visible = false }
            compose.waitForIdle()
            compose.runOnIdle {
                appearance = look
                visible = true
            }
            compose.waitForIdle()
            compose.applyNavInsets(h, GestureNav)
            goldens.record("overlay_sheet_${look.name.lowercase()}", look.tokens.colors.raised)
        }
    }
}
