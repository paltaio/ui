package io.palta.ui.components

import android.content.res.Configuration
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val CarbonGroup = PaltaTokens.carbon.colors.group
private val CarbonTrack = PaltaTokens.carbon.colors.meterTrack.compositeOver(CarbonGroup)
private val CarbonNeutralFill = PaltaTokens.carbon.accents.neutral.accent

/** A meter [width] wide inside a `group` host [hostWidth] wide, so paint past the track's end shows. */
@Composable
private fun MeterHost(tag: String, width: Int, hostWidth: Int = width, meter: @Composable (Modifier) -> Unit) {
    Box(Modifier.testTag(tag).width(hostWidth.dp).background(CarbonGroup)) { meter(Modifier.width(width.dp)) }
}

@Composable
private fun WithLocale(locale: Locale, content: @Composable () -> Unit) {
    val configuration = Configuration(LocalConfiguration.current).apply { setLocale(locale) }
    CompositionLocalProvider(LocalConfiguration provides configuration, content = content)
}

private fun percent(locale: Locale, fraction: Double): String =
    NumberFormat.getPercentInstance(locale).apply { maximumFractionDigits = 0 }.format(fraction)

/** One-line size in pixels of a label and a value drawn in the meter's text styles. */
private class OneLine {
    var labelWidth = 0
    var labelHeight = 0
    var valueWidth = 0
}

@Composable
private fun MeasureOneLine(label: String, value: String, into: OneLine) {
    val typography = PaltaTheme.typography
    Column(Modifier.wrapContentWidth(unbounded = true)) {
        BasicText(
            label,
            style = typography.secondary,
            onTextLayout = {
                into.labelWidth = it.size.width
                into.labelHeight = it.size.height
            },
        )
        BasicText(
            value,
            style = typography.secondaryStrong.copy(fontFeatureSettings = "tnum"),
            onTextLayout = { into.valueWidth = it.size.width },
        )
    }
}

@Composable
private fun FontScaleTwo(content: @Composable () -> Unit) {
    val density = LocalDensity.current
    CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f), content = content)
}

private class ValueInk(val left: Int, val bottom: Int)

private fun Pixels.valueInk(lineBottom: Int): ValueInk {
    var left = width
    var bottom = -1
    for (y in 0 until lineBottom) {
        for (x in 0 until width) {
            if (((this[x, y] shr 8) and 0xFF) > 0xC8) {
                if (x < left) left = x
                if (y > bottom) bottom = y
            }
        }
    }
    check(bottom >= 0) { "no value text found above the bar" }
    return ValueInk(left, bottom)
}

/** Label ink: off the backdrop by more than `40` per channel and no brighter than `inkMuted`. */
private fun Pixels.isLabel(x: Int, y: Int): Boolean =
    channelDistance(this[x, y], CarbonGroup) > 40 && ((this[x, y] shr 8) and 0xFF) <= 0xC8

/** Bounds of the label ink above [lineBottom] and left of [until]; right and bottom are inclusive. */
private fun Pixels.labelInk(lineBottom: Int, until: Int): IntRect {
    var left = width
    var top = lineBottom
    var right = -1
    var bottom = -1
    for (y in 0 until lineBottom) {
        for (x in 0 until until) {
            if (isLabel(x, y)) {
                if (x < left) left = x
                if (x > right) right = x
                if (y < top) top = y
                if (y > bottom) bottom = y
            }
        }
    }
    check(bottom >= 0) { "no label pixels" }
    return IntRect(left, top, right, bottom)
}

/** Count of pixels brighter than any label pixel in each column from the first such column on. */
private fun Pixels.brightColumns(rows: Int = height): List<Int> {
    val counts = (0 until width).map { x -> (0 until rows).count { y -> ((this[x, y] shr 8) and 0xFF) > 0xC8 } }
    val first = counts.indexOfFirst { it > 0 }
    check(first >= 0) { "no bright ink" }
    return counts.drop(first).dropLastWhile { it == 0 }
}

private fun profileDistance(a: List<Int>, b: List<Int>): Int =
    (0 until maxOf(a.size, b.size)).sumOf { abs(a.getOrElse(it) { 0 } - b.getOrElse(it) { 0 }) }

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class MeterTest {
    @get:Rule val compose = createComposeRule()

    private fun px(dp: Float) = dp * compose.density.density

    /** First row below the text line: just above the bar, whose half thickness is `3.dp`. */
    private fun lineBottom(pixels: Pixels) = pixels.barRow(CarbonGroup) - px(4f).toInt()

    /** Fill length in pixels across the meter's own width, and past its end up to the host's edge. */
    private fun fill(tag: String, meterWidth: Int): Pair<Float, Float> {
        val pixels = compose.onNodeWithTag(tag).pixels()
        val row = pixels.barRow(CarbonGroup)
        val end = px(meterWidth.toFloat()).toInt()
        return pixels.fillLength(row, CarbonNeutralFill, CarbonTrack, until = end) to
            pixels.fillLength(row, CarbonNeutralFill, CarbonTrack, from = end)
    }

    @Test
    fun fillCoversTheClampedFractionWithAMinimumDot() {
        val values = listOf(0.5f, 0f, 0.002f, 1.5f, Float.NaN, Float.POSITIVE_INFINITY)
        compose.setContent {
            PaltaTheme {
                Column {
                    values.forEachIndexed { index, value ->
                        MeterHost("meter-$index", width = 300, hostWidth = 340) { Meter(value, "Value $index", it) }
                    }
                }
            }
        }
        val track = px(300f)
        val (half, halfPast) = fill("meter-0", 300)
        assertEquals("fill of 0.5", track / 2, half, 1f)
        assertEquals("fill past the track at 0.5", 0f, halfPast, 0.5f)
        assertEquals("fill of 0", 0f, fill("meter-1", 300).first, 0.5f)
        assertEquals("fill of 0.002, one dot", px(6f), fill("meter-2", 300).first, 1f)
        val (over, overPast) = fill("meter-3", 300)
        assertEquals("fill of 1.5", track, over, 1f)
        assertEquals("fill past the track at 1.5", 0f, overPast, 0.5f)
        assertEquals("fill of NaN", 0f, fill("meter-4", 300).first, 0.5f)
        assertEquals("fill of infinity", 0f, fill("meter-5", 300).first, 0.5f)
    }

    @Test
    fun fillGrowsFromTheRightInRtl() {
        compose.setContent {
            PaltaTheme {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    MeterHost("meter", width = 300) { Meter(0.5f, "Downloading", it) }
                }
            }
        }
        val pixels = compose.onNodeWithTag("meter").pixels()
        val row = pixels.barRow(CarbonGroup)
        val middle = pixels.width / 2
        assertEquals("fill in the left half", 0f, pixels.fillLength(row, CarbonNeutralFill, CarbonTrack, until = middle), 1f)
        assertEquals(
            "fill in the right half",
            px(150f),
            pixels.fillLength(row, CarbonNeutralFill, CarbonTrack, from = middle),
            1f,
        )
    }

    @Test
    fun fillAndTrackUseTheirTokens() {
        val paper = PaltaTokens.paper.colors
        compose.setContent {
            Column {
                PaltaTheme(PaltaAppearance.Carbon, PaltaAccent.Blue) {
                    MeterHost("carbon", width = 300) { Meter(0.5f, "Memory", it) }
                }
                PaltaTheme(PaltaAppearance.Paper) {
                    Box(Modifier.testTag("paper").width(300.dp).background(paper.group)) {
                        Meter(0.5f, "Storage", tone = PaltaTone.Warning)
                    }
                }
            }
        }
        val carbon = compose.onNodeWithTag("carbon").pixels()
        val carbonRow = carbon.barRow(CarbonGroup)
        assertPixel("Carbon Blue Neutral fill", carbon, carbon.width / 4, carbonRow, Color(0xFF67B0F9))
        assertPixel("Carbon track over group", carbon, carbon.width * 3 / 4, carbonRow, CarbonTrack)

        val light = compose.onNodeWithTag("paper").pixels()
        val lightRow = light.barRow(paper.group)
        assertPixel("Paper Warning fill", light, light.width / 4, lightRow, PaltaTokens.paper.tones.warning.inkMuted)
        assertPixel("Paper track over group", light, light.width * 3 / 4, lightRow, paper.meterTrack.compositeOver(paper.group))
    }

    @Test
    fun meterIsOneNodeNamedByItsLabel() {
        compose.setContent { PaltaTheme { Meter(0.42f, "Downloading", valueText = "61.2 of 145.8 MB") } }
        compose.onNodeWithContentDescription("Downloading")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "61.2 of 145.8 MB"))
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0.42f, 0f..1f)))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.Focused))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.Text))
    }

    @Test
    fun defaultValueTextIsTheLocalePercent() {
        compose.setContent {
            PaltaTheme {
                Column {
                    WithLocale(Locale.US) { Meter(0.42f, "Memory") }
                    WithLocale(Locale.FRANCE) { Meter(0.42f, "Storage") }
                }
            }
        }
        compose.onNodeWithContentDescription("Memory")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "42%"))
        compose.onNodeWithContentDescription("Storage")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, percent(Locale.FRANCE, 0.42)))
    }

    @Test
    fun nanReadsAsZero() {
        compose.setContent { PaltaTheme { WithLocale(Locale.US) { Meter(Float.NaN, "Checks") } } }
        compose.onNodeWithContentDescription("Checks")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(0f, 0f..1f)))
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "0%"))
    }

    // A 320.dp screen less 16.dp margins: the value may take half of 288.dp.
    @Test
    fun longLineCapsTheValueAndWrapsTheLabel() {
        compose.setContent {
            FontScaleTwo {
                PaltaTheme {
                    MeterHost("meter", width = 288) {
                        Meter(0.42f, "Downloading the update for living-room-tv", it, valueText = "61.2 of 145.8 MB")
                    }
                }
            }
        }
        val pixels = compose.onNodeWithTag("meter").pixels()
        val textBottom = lineBottom(pixels)
        val value = pixels.valueInk(textBottom)
        assertTrue(
            "value starts ${pixels.width - value.left} px from the end, over 144.dp",
            pixels.width - value.left <= px(144f) + 2,
        )

        val label = pixels.labelInk(textBottom, until = value.left - 2)
        val line = px(36f)
        assertTrue("label spans ${label.bottom - label.top + 1} px, over 2 lines", label.bottom - label.top + 1 <= 2 * line)

        val gap = (value.left - px(11f).toInt() until value.left - 2)
        for (y in 0 until textBottom) {
            for (x in gap) assertTrue("label ink at ($x, $y) inside the 12.dp gap", !pixels.isLabel(x, y))
        }

        // The first line's first glyph, "D", stands on the label's first baseline: follow its stem down.
        val firstLine = label.top until label.top + (line / 2).toInt()
        val stemLeft = (label.left..label.right).first { x -> firstLine.any { pixels.isLabel(x, it) } }
        val stem = stemLeft..stemLeft + 3
        var stemBottom = firstLine.first { y -> stem.any { pixels.isLabel(it, y) } }
        while (stem.any { pixels.isLabel(it, stemBottom + 1) }) stemBottom++
        assertTrue(
            "value baseline row ${value.bottom} against the label's $stemBottom",
            abs(value.bottom - stemBottom) <= 2,
        )
    }

    @Test
    fun wrappedLabelFlushesToStartEdgeInRtl() {
        val line = OneLine()
        compose.setContent {
            PaltaTheme {
                Column {
                    MeasureOneLine("Downloading the update for living-room-tv", "61.2 of 145.8 MB", line)
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        MeterHost("meter", width = 288) {
                            Meter(0.42f, "Downloading the update for living-room-tv", it, valueText = "61.2 of 145.8 MB")
                        }
                    }
                }
            }
        }
        val pixels = compose.onNodeWithTag("meter").pixels()
        val textBottom = lineBottom(pixels)
        var top = textBottom
        var bottom = -1
        var right = -1
        for (y in 0 until textBottom) {
            for (x in 0 until pixels.width) {
                if (pixels.isLabel(x, y)) {
                    if (y < top) top = y
                    if (y > bottom) bottom = y
                    if (x > right) right = x
                }
            }
        }
        check(bottom >= 0) { "no label pixels" }
        assertTrue("label ink spans ${bottom - top + 1} px, one ${line.labelHeight} px line", bottom - top + 1 > line.labelHeight)
        val gap = pixels.width - 1 - right
        assertTrue("label ink ends $gap px from the meter's right edge, over 4.dp", gap <= px(4f))
    }

    /** Asserts the meter tagged [tag] is one line wide and its full fill spans that width. */
    private fun assertOneLineWide(tag: String, line: OneLine) {
        val pixels = compose.onNodeWithTag(tag).pixels()
        val expected = line.labelWidth + px(12f) + line.valueWidth
        assertEquals("meter width against label + 12.dp + value", expected, pixels.width.toFloat(), 2f)
        val full = pixels.fillLength(pixels.barRow(CarbonGroup), CarbonNeutralFill, CarbonTrack)
        assertEquals("fill of 1 across the meter", pixels.width.toFloat(), full, 2f)
    }

    @Test
    fun intrinsicWidthIsTheLineOnOneLine() {
        val line = OneLine()
        compose.setContent {
            PaltaTheme {
                Column {
                    MeasureOneLine("Downloading", "61.2 of 145.8 MB", line)
                    Box(Modifier.testTag("meter").width(IntrinsicSize.Max).background(CarbonGroup)) {
                        Meter(1f, "Downloading", valueText = "61.2 of 145.8 MB")
                    }
                }
            }
        }
        assertOneLineWide("meter", line)
    }

    @Test
    fun horizontalScrollGivesTheLineOnOneLine() {
        val line = OneLine()
        compose.setContent {
            PaltaTheme {
                Column {
                    MeasureOneLine("Downloading", "61.2 of 145.8 MB", line)
                    Row(Modifier.horizontalScroll(rememberScrollState())) {
                        Box(Modifier.testTag("meter").background(CarbonGroup)) {
                            Meter(1f, "Downloading", valueText = "61.2 of 145.8 MB")
                        }
                    }
                }
            }
        }
        assertOneLineWide("meter", line)
    }

    // 328.dp is a 360.dp screen less 16.dp margins.
    @Test
    fun shortLabelLeavesTheLongValueWhole() {
        val line = OneLine()
        compose.setContent {
            FontScaleTwo {
                PaltaTheme {
                    Column {
                        MeasureOneLine("Update", "61.2 of 145.8 MB", line)
                        MeterHost("meter", width = 328) { Meter(0.42f, "Update", it, valueText = "61.2 of 145.8 MB") }
                    }
                }
            }
        }
        val pixels = compose.onNodeWithTag("meter").pixels()
        val textBottom = lineBottom(pixels)
        val value = pixels.valueInk(textBottom)
        val shown = pixels.width - value.left
        assertTrue("value takes $shown px, not over half of 328.dp", shown > px(164f))
        assertEquals("value ink against its one-line width", line.valueWidth.toFloat(), shown.toFloat(), px(2f))
        val label = pixels.labelInk(textBottom, until = value.left - 2)
        assertTrue("label ends at ${label.right}, within 12.dp of the value at ${value.left}", label.right < value.left - px(10f))
    }

    @Test
    fun oneWordLabelStaysOnOneLineAtFontScaleTwo() {
        val line = OneLine()
        compose.setContent {
            FontScaleTwo {
                PaltaTheme {
                    Column {
                        MeasureOneLine("Downloading", "61.2 of 145.8 MB", line)
                        MeterHost("meter", width = 328) { Meter(0.42f, "Downloading", it, valueText = "61.2 of 145.8 MB") }
                    }
                }
            }
        }
        val pixels = compose.onNodeWithTag("meter").pixels()
        val textBottom = lineBottom(pixels)
        val value = pixels.valueInk(textBottom)
        val label = pixels.labelInk(textBottom, until = value.left - 2)
        val span = label.bottom - label.top + 1
        assertTrue("label ink spans $span px, over one ${line.labelHeight} px line", span <= line.labelHeight)
    }

    @Test
    fun valueKeepsItsReadingOrderInRtl() {
        val value = "61.2 of 145.8 MB"
        @Composable
        fun Reference(tag: String, direction: TextDirection) {
            val colors = PaltaTheme.colors
            Box(Modifier.testTag(tag).background(CarbonGroup)) {
                BasicText(
                    value,
                    style = PaltaTheme.typography.secondaryStrong.copy(fontFeatureSettings = "tnum", textDirection = direction),
                    color = { colors.inkStrong },
                )
            }
        }
        compose.setContent {
            PaltaTheme {
                Column {
                    Reference("ltr", TextDirection.Ltr)
                    Reference("rtl", TextDirection.Rtl)
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        MeterHost("meter", width = 300) { Meter(0.42f, "Downloading", it, valueText = value) }
                    }
                }
            }
        }
        val ltr = compose.onNodeWithTag("ltr").pixels().brightColumns()
        val rtl = compose.onNodeWithTag("rtl").pixels().brightColumns()
        val pixels = compose.onNodeWithTag("meter").pixels()
        val shown = pixels.brightColumns(rows = lineBottom(pixels))
        val asWritten = profileDistance(shown, ltr)
        val reordered = profileDistance(shown, rtl)
        assertTrue("value ink differs from \"$value\" by $asWritten, from its RTL reorder by $reordered", asWritten < reordered)
    }

    @Test
    fun valueUsesTabularFigures() {
        compose.setContent {
            PaltaTheme {
                Column {
                    MeterHost("zeros", width = 300) { Meter(0.5f, "Load", it, valueText = "0000000") }
                    MeterHost("ones", width = 300) { Meter(0.5f, "Load", it, valueText = "0111110") }
                }
            }
        }
        fun valueLeft(tag: String): Int {
            val pixels = compose.onNodeWithTag(tag).pixels()
            return pixels.valueInk(lineBottom(pixels)).left
        }
        assertEquals("value start with ones against zeros", valueLeft("zeros").toFloat(), valueLeft("ones").toFloat(), 1f)
    }
}
