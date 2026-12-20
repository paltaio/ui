package io.palta.ui.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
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

/** One group under its header, on a `group` plane. */
@Composable
private fun SegmentedSpecimen(
    header: String,
    options: List<String>,
    selected: String,
    enabled: Boolean = true,
) {
    val colors = PaltaTheme.colors
    BasicText(header, style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted })
    Spacer(Modifier.height(8.dp))
    GoldenPlane { RadioGroup(options, selected, {}, { it }, Modifier.fillMaxWidth(), enabled = enabled) }
    Spacer(Modifier.height(16.dp))
}

/** Two, three and four options, the disabled group and the long labels. */
private val Specimens = GoldenGroup("specimens", "Radio group") {
    SegmentedSpecimen("Box section", BoxSection, "Status")
    SegmentedSpecimen("Two options", listOf("Wi-Fi", "Bluetooth"), "Wi-Fi")
    SegmentedSpecimen("Four options", listOf("Boxes", "Detail", "Kit", "Settings"), "Kit")
    SegmentedSpecimen("Disabled", BoxSection, "Containers", enabled = false)
    SegmentedSpecimen("Long labels", LongLabels, "Everything")
}

/** The groups whose layout changes with direction, width and font scale. */
private val LayoutPage = GoldenGroup("layout", "Radio group") {
    SegmentedSpecimen("Box section", BoxSection, "Status")
    SegmentedSpecimen("Long labels", LongLabels, "Everything")
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class RadioGroupGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "radio-group")
    private val modes = InputModes()

    private val focused = GoldenGroup("focused", "Keyboard focus") {
        modes.manager = LocalInputModeManager.current
        SegmentedSpecimen("Box section", BoxSection, "Status")
    }

    @Test
    fun specimensInEachAppearance() {
        for (look in PaltaAppearance.entries) recorder.record(Specimens, look.name.lowercase(), look)
    }

    @Test
    fun layoutInRtl() = recorder.record(LayoutPage, "rtl", layoutDirection = LayoutDirection.Rtl)

    @Test
    fun layoutAtFontScaleTwo() = recorder.record(LayoutPage, "font2x", scale = 2f)

    @Test
    @Config(qualifiers = Phone320)
    fun layoutAt320dp() = recorder.record(LayoutPage, "320dp")

    @Test
    fun focusedSegmentInEachAppearance() {
        for (look in PaltaAppearance.entries) {
            recorder.record(focused, look.name.lowercase(), look) {
                enterKeyboardMode(modes)
                onNodeWithText("Containers").requestFocus()
                mainClock.advanceTimeByFrame()
            }
        }
    }
}
