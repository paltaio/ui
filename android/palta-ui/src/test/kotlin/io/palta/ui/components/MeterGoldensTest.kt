package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Download = GoldenGroup("download", "Download") {
    GoldenPlane { Meter(0.42f, "Downloading", valueText = "61.2 of 145.8 MB") }
}

private val Tones = GoldenGroup("tones", "Tones") {
    GoldenPlane {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Meter(0.62f, "Memory", valueText = "2.5 of 4 GB")
            Meter(0.91f, "Storage", valueText = "Almost full", tone = PaltaTone.Warning)
            Meter(0.08f, "Errors", tone = PaltaTone.Danger)
            Meter(1f, "Checks", tone = PaltaTone.Success)
        }
    }
}

private val Edges = GoldenGroup("edges", "Edges") {
    GoldenPlane {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Meter(0f, "Empty")
            Meter(0.002f, "Just started")
            Meter(1f, "Full")
            Meter(Float.NaN, "No reading")
        }
    }
}

private val LongText = GoldenGroup("long", "Long text") {
    GoldenPlane { Meter(0.42f, "Downloading the update for living-room-tv", valueText = "61.2 of 145.8 MB") }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class MeterGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "meter")

    private fun everyAppearance(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
    }

    @Test fun download() = everyAppearance(Download)

    @Test fun tones() = everyAppearance(Tones)

    @Test fun edges() = everyAppearance(Edges)

    @Test fun longText() = everyAppearance(LongText)

    @Test
    fun neutralFillTakesTheAccent() {
        recorder.record(Download, "carbon-blue", PaltaAppearance.Carbon, PaltaAccent.Blue)
        recorder.record(Download, "paper-amber", PaltaAppearance.Paper, PaltaAccent.Amber)
    }

    @Test
    fun rtl() {
        recorder.record(Download, "rtl", layoutDirection = LayoutDirection.Rtl)
        recorder.record(LongText, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        recorder.record(Download, "font2x", scale = 2f)
        recorder.record(LongText, "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        recorder.record(Download, "320dp")
        recorder.record(LongText, "320dp")
    }
}
