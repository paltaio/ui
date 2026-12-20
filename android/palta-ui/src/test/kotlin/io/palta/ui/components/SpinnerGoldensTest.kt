package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.text.BasicText
import androidx.compose.ui.Alignment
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

private val Sizes = GoldenGroup("sizes", "Sizes") {
    Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
        for (size in listOf(12, 13, 14, 16, 18)) Spinner(null, size = size.dp)
    }
}

@OptIn(ExperimentalLayoutApi::class)
private val Colors = GoldenGroup("colors", "Colors") {
    val colors = PaltaTheme.colors
    FlowRow(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Spinner(null)
        Spinner(null, color = { colors.inkStrong })
        Spinner(null, color = { colors.accent })
        for (tone in PaltaTone.entries) Spinner(null, color = { colors.toneMark(tone) })
    }
}

private val WithText = GoldenGroup("text", "With text") {
    val colors = PaltaTheme.colors
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
        Spinner(null)
        BasicText("Checking for an update", style = PaltaTheme.typography.subhead, color = { colors.inkMuted })
    }
}

private val Standalone = GoldenGroup("standalone", "Standalone") { Spinner("Loading boxes") }

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class SpinnerGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "spinner")

    private fun everyAppearance(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
    }

    @Test fun sizes() = everyAppearance(Sizes)

    @Test fun colors() = everyAppearance(Colors)

    @Test fun withText() = everyAppearance(WithText)

    @Test fun standalone() = everyAppearance(Standalone)

    @Test fun withTextRtl() = recorder.record(WithText, "rtl", layoutDirection = LayoutDirection.Rtl)

    @Test fun withTextAtFontScaleTwo() = recorder.record(WithText, "font2x", scale = 2f)

    @Test
    @Config(qualifiers = Phone320)
    fun withTextAt320dp() = recorder.record(WithText, "320dp")
}
