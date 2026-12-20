package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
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
private fun FiveTones() {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Badge("Signed")
        Badge("Update", tone = PaltaTone.Info)
        Badge("Healthy", tone = PaltaTone.Success)
        Badge("Trial boot", tone = PaltaTone.Warning)
        Badge("Privileged", tone = PaltaTone.Danger)
    }
}

private val OnBase = GoldenGroup("base", "Tones on base") { FiveTones() }

private val OnGroup = GoldenGroup("group", "Tones on group") { GoldenPlane { FiveTones() } }

private val LongLabel = GoldenGroup("long", "Long label") {
    Box(Modifier.width(200.dp)) { Badge("Signed by the release key for this box") }
}

private val BesideText = GoldenGroup("text", "Beside text") {
    val colors = PaltaTheme.colors
    Row {
        BasicText(
            "living-room-tv",
            Modifier.alignByBaseline(),
            style = PaltaTheme.typography.body,
            color = { colors.inkDefault },
        )
        Spacer(Modifier.width(8.dp))
        Badge("Update", Modifier.alignByBaseline(), tone = PaltaTone.Info)
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class BadgeGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "badge")

    private fun everyAppearance(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
    }

    @Test fun onBase() = everyAppearance(OnBase)

    @Test fun onGroup() = everyAppearance(OnGroup)

    @Test fun longLabel() = everyAppearance(LongLabel)

    @Test fun besideText() = everyAppearance(BesideText)

    @Test
    fun rtl() {
        recorder.record(OnBase, "rtl", layoutDirection = LayoutDirection.Rtl)
        recorder.record(LongLabel, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        recorder.record(OnBase, "font2x", scale = 2f)
        recorder.record(LongLabel, "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        recorder.record(OnBase, "320dp")
        recorder.record(LongLabel, "320dp")
    }
}
