package io.palta.ui.theme

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private fun goldenPath(name: String): String = "src/test/screenshots/$name.png"

private const val WrappingSample = "Aa 0123 The quick brown fox jumps over the lazy dog"

private val CellInset = 4.dp

private class Swatch(val name: String, val color: (PaltaColors) -> Color)

private val Roles = listOf(
    Swatch("base") { it.base },
    Swatch("group") { it.group },
    Swatch("raised") { it.raised },
    Swatch("control") { it.control },
    Swatch("pressed") { it.pressed },
    Swatch("track") { it.track },
    Swatch("thumb") { it.thumb },
    Swatch("field") { it.field },
    Swatch("inkStrong") { it.inkStrong },
    Swatch("inkDefault") { it.inkDefault },
    Swatch("inkMuted") { it.inkMuted },
    Swatch("inkFaint") { it.inkFaint },
    Swatch("hairline") { it.hairline },
    Swatch("border") { it.border },
    Swatch("borderFocus") { it.borderFocus },
    Swatch("rimTop") { it.rimTop },
    Swatch("rimEdge") { it.rimEdge },
    Swatch("meterTrack") { it.meterTrack },
    Swatch("switchOff") { it.switchOff },
    Swatch("switchOffEdge") { it.switchOffEdge },
    Swatch("switchThumb") { it.switchThumb },
    Swatch("switchTrackOn") { it.switchTrackOn },
    Swatch("accent") { it.accent },
    Swatch("onAccent") { it.onAccent },
    Swatch("actionPressed") { it.actionPressed },
    Swatch("accentSoft") { it.accentSoft },
    Swatch("focus") { it.focus },
    Swatch("focusDanger") { it.focusDanger },
    Swatch("scrim") { it.scrim },
    Swatch("shadowKey") { it.shadowKey },
    Swatch("shadowAmbient") { it.shadowAmbient },
)

private class ToneOf(val name: String, val read: (PaltaColors) -> PaltaToneColors)

private class ToneRole(val name: String, val read: (PaltaToneColors) -> Color)

private val Tones = listOf(
    ToneOf("neutral") { it.neutral },
    ToneOf("info") { it.info },
    ToneOf("success") { it.success },
    ToneOf("warning") { it.warning },
    ToneOf("danger") { it.danger },
)

private val ToneRoles = listOf(
    ToneRole("tint") { it.tint },
    ToneRole("ink") { it.ink },
    ToneRole("inkMuted") { it.inkMuted },
    ToneRole("edge") { it.edge },
    ToneRole("fill") { it.fill },
    ToneRole("fillPress") { it.fillPress },
    ToneRole("solid") { it.solid },
    ToneRole("onSolid") { it.onSolid },
)

private val ToneSwatches = Tones.flatMap { tone ->
    ToneRoles.map { role -> Swatch("${tone.name}.${role.name}") { role.read(tone.read(it)) } }
}

@Composable
private fun Page(content: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    Box(Modifier.fillMaxSize().drawBehind { drawRect(colors.base) }) { content() }
}

@Composable
private fun Cell(swatch: Swatch, modifier: Modifier) {
    val colors = PaltaTheme.colors
    val label = PaltaTheme.typography.secondary.copy(fontSize = 9.sp, lineHeight = 12.sp)
    Column(modifier.height(40.dp).padding(horizontal = CellInset)) {
        Box(
            Modifier
                .fillMaxWidth()
                .height(24.dp)
                .drawBehind { drawRect(swatch.color(colors)) }
                .border(1.dp, colors.inkFaint),
        )
        BasicText(
            text = swatch.name,
            style = label,
            color = { colors.inkMuted },
            maxLines = 1,
            overflow = TextOverflow.Clip,
        )
    }
}

@Composable
private fun SwatchGrid(swatches: List<Swatch>) {
    Column {
        for (row in swatches.chunked(4)) {
            Row(Modifier.fillMaxWidth()) {
                for (swatch in row) Cell(swatch, Modifier.weight(1f))
                repeat(4 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

@Composable
private fun SwatchSheet() {
    val colors = PaltaTheme.colors
    val heading = PaltaTheme.typography.subheadStrong
    Column(Modifier.padding(horizontal = 8.dp, vertical = 12.dp)) {
        BasicText("Roles", style = heading, color = { colors.inkStrong }, modifier = Modifier.padding(horizontal = CellInset))
        SwatchGrid(Roles)
        BasicText(
            "Tones",
            style = heading,
            color = { colors.inkStrong },
            modifier = Modifier.padding(start = CellInset, end = CellInset, top = 8.dp),
        )
        SwatchGrid(ToneSwatches)
    }
}

@Composable
private fun Specimen(sample: String = "Aa 0123") {
    val colors = PaltaTheme.colors
    val typography = PaltaTheme.typography
    val direction = if (LocalLayoutDirection.current == LayoutDirection.Rtl) {
        TextDirection.Rtl
    } else {
        TextDirection.Unspecified
    }
    val styles = listOf(
        "largeTitle" to typography.largeTitle,
        "headline" to typography.headline,
        "title" to typography.title,
        "body" to typography.body,
        "bodyStrong" to typography.bodyStrong,
        "subhead" to typography.subhead,
        "subheadStrong" to typography.subheadStrong,
        "secondary" to typography.secondary,
        "secondaryStrong" to typography.secondaryStrong,
        "mono" to typography.mono,
    )
    val label = typography.secondary.copy(fontSize = 9.sp, lineHeight = 12.sp, textDirection = direction)
    Column(Modifier.padding(16.dp)) {
        for ((name, style) in styles) {
            Column(Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(8.dp).drawBehind { drawRect(colors.accent) })
                    Spacer(Modifier.width(8.dp))
                    BasicText(name, style = label, color = { colors.inkMuted })
                }
                BasicText(
                    text = sample,
                    modifier = Modifier.padding(start = 16.dp),
                    style = style.copy(textAlign = TextAlign.Start, textDirection = direction),
                    color = { colors.inkStrong },
                )
            }
        }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = "w392dp-h872dp-440dpi")
class PaltaThemeGoldensTest {
    @get:Rule val compose = createComposeRule()

    private fun golden(
        name: String,
        appearance: PaltaAppearance,
        accent: PaltaAccent,
        content: @Composable () -> Unit,
    ) {
        compose.setContent { PaltaTheme(appearance, accent) { Page(content) } }
        compose.waitForIdle()
        compose.onRoot().captureRoboImage(goldenPath(name))
    }

    private fun id(appearance: PaltaAppearance, accent: PaltaAccent) =
        "${appearance.name.lowercase()}_${accent.name.lowercase()}"

    private fun specimen(appearance: PaltaAppearance, accent: PaltaAccent) =
        golden("theme_specimen_${id(appearance, accent)}", appearance, accent) { Specimen() }

    private fun swatches(appearance: PaltaAppearance, accent: PaltaAccent) =
        golden("theme_swatches_${id(appearance, accent)}", appearance, accent) { SwatchSheet() }

    @Test fun specimenCarbonNeutral() = specimen(PaltaAppearance.Carbon, PaltaAccent.Neutral)

    @Test fun specimenGraphiteNeutral() = specimen(PaltaAppearance.Graphite, PaltaAccent.Neutral)

    @Test fun specimenPaperNeutral() = specimen(PaltaAppearance.Paper, PaltaAccent.Neutral)

    @Test fun specimenCarbonIndigo() = specimen(PaltaAppearance.Carbon, PaltaAccent.Indigo)

    @Test fun specimenPaperIndigo() = specimen(PaltaAppearance.Paper, PaltaAccent.Indigo)

    @Test fun specimenCarbonAmber() = specimen(PaltaAppearance.Carbon, PaltaAccent.Amber)

    @Test fun specimenPaperAmber() = specimen(PaltaAppearance.Paper, PaltaAccent.Amber)

    @Test fun swatchesCarbonNeutral() = swatches(PaltaAppearance.Carbon, PaltaAccent.Neutral)

    @Test fun swatchesGraphiteNeutral() = swatches(PaltaAppearance.Graphite, PaltaAccent.Neutral)

    @Test fun swatchesPaperNeutral() = swatches(PaltaAppearance.Paper, PaltaAccent.Neutral)

    @Test fun swatchesCarbonIndigo() = swatches(PaltaAppearance.Carbon, PaltaAccent.Indigo)

    @Test fun swatchesPaperIndigo() = swatches(PaltaAppearance.Paper, PaltaAccent.Indigo)

    @Test fun swatchesCarbonAmber() = swatches(PaltaAppearance.Carbon, PaltaAccent.Amber)

    @Test fun swatchesPaperAmber() = swatches(PaltaAppearance.Paper, PaltaAccent.Amber)

    @Test
    fun specimenCarbonAtFontScaleTwo() =
        golden("theme_specimen_carbon_neutral_font_scale_2", PaltaAppearance.Carbon, PaltaAccent.Neutral) {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
                Specimen()
            }
        }

    @Test
    fun specimenCarbonRtl() =
        golden("theme_specimen_carbon_neutral_rtl", PaltaAppearance.Carbon, PaltaAccent.Neutral) {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { Specimen() }
        }

    @Test
    @Config(qualifiers = "w320dp-h872dp-440dpi")
    fun specimenCarbonAt320dp() =
        golden("theme_specimen_carbon_neutral_w320", PaltaAppearance.Carbon, PaltaAccent.Neutral) {
            Specimen(sample = WrappingSample)
        }
}
