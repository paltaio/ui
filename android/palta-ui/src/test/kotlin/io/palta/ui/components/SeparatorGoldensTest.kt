package io.palta.ui.components

import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Lines = GoldenGroup("lines", "Lines") {
    Column {
        Separator()
        Spacer(Modifier.height(16.dp))
        Separator(Modifier.padding(start = 54.dp))
    }
}

private val Or = GoldenGroup("or", "Or") {
    val colors = PaltaTheme.colors
    Row(verticalAlignment = Alignment.CenterVertically) {
        Separator(Modifier.weight(1f))
        BasicText(
            "or enter the code",
            Modifier.padding(horizontal = 12.dp),
            style = PaltaTheme.typography.secondary,
            color = { colors.inkMuted },
        )
        Separator(Modifier.weight(1f))
    }
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier) {
    val colors = PaltaTheme.colors
    Column(modifier.padding(16.dp)) {
        BasicText(label, style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted })
        BasicText(value, style = PaltaTheme.typography.headline, color = { colors.inkStrong })
    }
}

private val Stats = GoldenGroup("stats", "Stats") {
    val colors = PaltaTheme.colors
    val radius = PaltaTheme.shapes.plane
    val shape = remember(radius) { SquircleShape(radius) }
    Row(
        Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .squircleSurface(shape, color = { colors.group })
            .specularRim(shape),
    ) {
        Stat("CPU", "12%", Modifier.weight(1f))
        Separator(Modifier.padding(vertical = 16.dp), orientation = Orientation.Vertical)
        Stat("Memory", "1.4 GB", Modifier.weight(1f))
        Separator(Modifier.padding(vertical = 16.dp), orientation = Orientation.Vertical)
        Stat("Uptime", "3 d", Modifier.weight(1f))
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class SeparatorGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "separator")

    private fun everyAppearance(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
    }

    @Test fun lines() = everyAppearance(Lines)

    @Test fun orRow() = everyAppearance(Or)

    @Test fun stats() = everyAppearance(Stats)

    @Test
    fun rtl() {
        recorder.record(Lines, "rtl", layoutDirection = LayoutDirection.Rtl)
        recorder.record(Or, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        recorder.record(Lines, "320dp")
        recorder.record(Or, "320dp")
    }
}
