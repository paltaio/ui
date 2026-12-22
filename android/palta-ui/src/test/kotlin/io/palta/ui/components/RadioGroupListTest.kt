package io.palta.ui.components

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val RadioHost = "radio list"
private const val RowsHost = "list rows"

private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)

/** The "Audio output" options. The last one has no detail. */
internal val AudioOutputs = listOf("HDMI 1", "Optical", "Built-in speakers")

internal fun audioDetail(output: String): String? = when (output) {
    "HDMI 1" -> "Follows the TV volume"
    "Optical" -> "Fixed volume"
    else -> null
}

/**
 * Samples the `22.dp` circle drawn in [pixels] at the end of [row], `16.dp` in from the row's end
 * and centered in its height, in a left-to-right row at [dp] pixels per dp.
 */
internal class RadioProbe(private val pixels: Pixels, row: IntRect, private val dp: Float) {
    private val side = (22 * dp).roundToInt()
    private val left = row.right - (16 * dp).roundToInt() - side
    private val top = row.top + ((row.height - side) / 2f).roundToInt()

    private fun at(x: Float, y: Float): Int = pixels[left + (x * dp).toInt(), top + (y * dp).toInt()]

    /** On the ring at the middle of the top edge. */
    val ring: Int get() = at(11f, 0.75f)

    /** Just inside the ring. */
    val fill: Int get() = at(11f, 2.75f)

    /** Just outside the dot. */
    val besideDot: Int get() = at(11f, 6.25f)

    /** Just inside the dot's edge. */
    val dotEdge: Int get() = at(11f, 7.75f)

    val dot: Int get() = at(11f, 11f)

    /** Outside the circle, but inside a rounded square of the same size. */
    val corner: Int get() = at(2.5f, 2.5f)

    /** Diameter of the dot in dp along the circle's middle row, 0 while it covers less than a pixel. */
    val dotWidth: Float
        get() {
            val span = pixels.thumbOnRow(
                top + side / 2, Carbon.colors.switchThumb, Color(besideDot),
                from = left + (3 * dp).toInt(), until = left + (19 * dp).toInt(),
            )
            return (span?.width ?: 0f) / dp
        }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class RadioGroupListTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()
    private lateinit var view: View
    private var direction by mutableStateOf(LayoutDirection.Ltr)

    private fun px(dp: Float) = dp * compose.density.density

    private fun probe(host: String, label: String) = RadioProbe(
        compose.onNodeWithTag(host).pixels(), compose.rectIn(host, compose.segment(host, label)), compose.density.density,
    )

    @Test
    fun listTakesOneOptionAndTwelve() {
        val inputs = List(12) { "Input ${it + 1}" }
        compose.setContent {
            PaltaTheme {
                Column {
                    RadioGroup(listOf("Optical"), "Optical", {}, { it }, style = RadioGroupStyle.List)
                    RadioGroup(inputs, "Input 12", {}, { it }, style = RadioGroupStyle.List)
                }
            }
        }
        compose.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.RadioButton)).assertCountEquals(13)
    }

    @Test
    fun emptyListThrows() {
        compose.compositionError {
            PaltaTheme { RadioGroup(emptyList(), "Optical", {}, { it }, style = RadioGroupStyle.List) }
        }
    }

    @Test
    fun segmentedWithOptionDetailThrows() {
        val error = compose.compositionError {
            PaltaTheme { RadioGroup(BoxSection, "Status", {}, { it }, optionDetail = { null }) }
        }
        assertTrue("the error names optionDetail: ${error.message}", "optionDetail" in error.message.orEmpty())
    }

    @Test
    fun everyRowIsTallerOnceOptionsHaveDetails() {
        val scales = listOf(1f, 1.3f)
        compose.setContent {
            PaltaTheme {
                Column {
                    for (scale in scales) {
                        CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, scale)) {
                            for (detail in listOf(null, ::audioDetail)) {
                                Box(Modifier.testTag("${detail != null} $scale").width(288.dp)) {
                                    RadioGroup(
                                        AudioOutputs, "Optical", {}, { it }, style = RadioGroupStyle.List, optionDetail = detail,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        fun height(host: String, label: String) = compose.rectIn(host, compose.segment(host, label)).height.toFloat()
        for (output in AudioOutputs) {
            assertEquals("$output without details", px(52f), height("false 1.0", output), 1f)
            assertEquals("$output beside details", px(64f), height("true 1.0", output), 1f)
        }
        assertEquals("Optical at font scale 1.3", px(60f), height("false 1.3", "Optical"), 1f)
        assertEquals("row without its detail at font scale 1.3", px(72f), height("true 1.3", "Built-in speakers"), 1f)
    }

    private var siblings by mutableStateOf(false)

    /** The same options twice in a Section: as a radio list in [RadioHost], and as checkbox rows in [RowsHost]. */
    @Composable
    private fun ListBesideRows() {
        modes.manager = LocalInputModeManager.current
        Column {
            for (host in listOf(RadioHost, RowsHost)) {
                Box(Modifier.testTag(host).background(PaltaTheme.colors.base).padding(8.dp).width(288.dp)) {
                    Section {
                        if (siblings) ListRow("Volume limit", value = "80%")
                        if (host == RadioHost) {
                            RadioGroup(
                                AudioOutputs, "Optical", {}, { it },
                                style = RadioGroupStyle.List, optionDetail = ::audioDetail,
                            )
                        } else {
                            for (output in AudioOutputs) {
                                ListRow(
                                    output, checked = false, onCheckedChange = {}, subtitle = audioDetail(output),
                                    emphasis = false, control = ListRowControl.Checkbox,
                                )
                            }
                        }
                        if (siblings) ListRow("Play a test sound", onClick = {})
                    }
                }
            }
        }
    }

    private fun row(host: String, title: String) =
        compose.onNode(hasText(title) and hasClickAction() and hasAnyAncestor(hasTestTag(host)))

    /** Fails unless [capture] gives the same pixels for both hosts, leaving out the columns the controls sit in. */
    private fun assertDrawnAlike(label: String, capture: (String) -> Pixels) {
        val list = capture(RadioHost)
        val rows = capture(RowsHost)
        assertEquals("$label: height", rows.height, list.height)
        // The host's 8.dp and the row's 16.dp are after the 22.dp control.
        val controls = list.width - px(47f).toInt()..list.width - px(23f).toInt()
        for (y in 0 until list.height) {
            for (x in 0 until list.width) {
                if (x in controls || channelDistance(list[x, y], Color(rows[x, y])) <= 2) continue
                throw AssertionError("$label at ($x, $y): ${hex(list[x, y])} in the radio list, ${hex(rows[x, y])} in the rows")
            }
        }
    }

    private fun assertHeldRowsDrawnAlike(placement: String) {
        for (output in listOf(AudioOutputs.first(), AudioOutputs.last())) {
            assertDrawnAlike("$placement, $output held") { host ->
                val target = row(host, output)
                compose.holdPress(target)
                val pixels = compose.onNodeWithTag(host).pixels()
                val held = compose.rectIn(host, target)
                compose.release(target)
                assertPixel("$placement, $output held in $host", pixels, held.left + px(8f).toInt(), held.center.y, Carbon.colors.pressed)
                pixels
            }
        }
    }

    @Test
    fun listInASectionDrawsLikeItsRows() {
        compose.setContent { PaltaTheme { ListBesideRows() } }
        compose.waitForIdle()
        assertDrawnAlike("alone") { compose.onNodeWithTag(it).pixels() }
        assertHeldRowsDrawnAlike("alone")

        compose.runOnIdle { siblings = true }
        compose.waitForIdle()
        assertDrawnAlike("between rows") { compose.onNodeWithTag(it).pixels() }
        assertHeldRowsDrawnAlike("between rows")

        compose.runOnIdle { siblings = false }
        compose.enterKeyboardMode(modes)
        for (output in listOf(AudioOutputs.first(), AudioOutputs.last())) {
            assertDrawnAlike("alone, $output focused") { host ->
                row(host, output).requestFocus()
                compose.waitForIdle()
                row(host, output).assertIsFocused()
                compose.onNodeWithTag(host).pixels()
            }
        }
    }

    /**
     * In both directions, titles, circles and the hairlines between options start [insetDp] from [host]'s edges, and
     * the hairlines end [hairlineEndDp] from the far edge. The list draws nothing else on [surface].
     */
    private fun assertInsetsAndHairlines(host: String, insetDp: Float, hairlineEndDp: Float, surface: Color) {
        val inset = px(insetDp).roundToInt()
        // Starts inside an overlay's rim.
        val rim = px(4f).roundToInt()
        val line = px(1f).roundToInt()
        val hairline = Carbon.colors.hairline.compositeOver(surface)
        for (side in LayoutDirection.entries) {
            compose.runOnIdle { direction = side }
            compose.waitForIdle()
            val label = "$host $side"
            val pixels = compose.onNodeWithTag(host).pixels()
            val middle = pixels.width / 2
            // Each of these is its own inverse: it turns a column into a distance from that side, and back.
            fun start(x: Int) = if (side == LayoutDirection.Ltr) x else pixels.width - 1 - x
            fun end(x: Int) = pixels.width - 1 - start(x)
            val first = compose.rectIn(host, compose.segment(host, AudioOutputs[0]))
            val second = compose.rectIn(host, compose.segment(host, AudioOutputs[1]))

            val letters = first.center.y - px(5f).toInt()..first.center.y + px(5f).toInt()
            val title = checkNotNull(pixels.inkColumn(letters, start(rim), middle, surface)) { "$label has no title" }
            assertNear("$label title start", inset, start(title), tolerance = px(4f).toInt())

            val y = second.center.y
            val outer = checkNotNull(pixels.inkColumn(y..y, end(rim), middle, surface)) { "$label has no circle" }
            val inner = checkNotNull(pixels.inkColumn(y..y, middle, end(rim), surface)) { "$label has no circle" }
            assertNear("$label circle end", inset, end(outer))
            assertNear("$label circle width", px(22f).roundToInt(), abs(outer - inner) + 1)

            for (x in listOf(start(inset + 1), end(px(hairlineEndDp + 2f).roundToInt()))) {
                assertColumn("$label hairline", pixels, x, second.top, line, hairline)
            }
            assertPixel("$label before the hairline", pixels, start(inset - 2), second.top, surface)
            assertPixel("$label above the hairline", pixels, middle, second.top - 1, surface)
            assertPixel("$label under the hairline", pixels, middle, second.top + line, surface)
            assertColumn("$label top of the first row", pixels, middle, first.top, px(6f).toInt(), surface)
        }
    }

    @Composable
    private fun PlainList() =
        RadioGroup(AudioOutputs, AudioOutputs[0], {}, { it }, style = RadioGroupStyle.List)

    @Test
    fun standaloneListDrawsInsetHairlinesOnItsBackdrop() {
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme { Box(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.base)) { PlainList() } }
            }
        }
        assertInsetsAndHairlines(Host, insetDp = 16f, hairlineEndDp = 0f, Carbon.colors.base)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun listInAnOverlayBodyStartsAndEndsAtItsPadding() {
        val h = OverlayHandles()
        var overlay by mutableStateOf(RowOverlay.Sheet)
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme { overlay.Show(visible = true, h) { PlainList() } }
            }
        }
        for (next in RowOverlay.entries) {
            compose.runOnIdle { overlay = next }
            compose.waitForIdle()
            assertInsetsAndHairlines(PlaneTag, insetDp = 20f, hairlineEndDp = 20f, Carbon.colors.raised)
        }
    }

    @Test
    fun circlesShowTheirStateAndDisabledOnesMatchCheckboxRows() {
        compose.setContent {
            Column {
                for (look in Looks) {
                    PaltaTheme(look) {
                        Box(Modifier.testTag("$look").width(288.dp)) {
                            Section {
                                RadioGroup(listOf("HDMI 1", "Optical"), "HDMI 1", {}, { it }, style = RadioGroupStyle.List)
                                RadioGroup(
                                    listOf("Stereo", "Surround"), "Stereo", {}, { it }, style = RadioGroupStyle.List,
                                    enabled = false, optionDetail = { "$it sound" },
                                )
                                for (checked in listOf(true, false)) {
                                    ListRow(
                                        "Mute", checked = checked, onCheckedChange = {}, enabled = false, compact = true,
                                        modifier = Modifier.testTag("$look $checked"), control = ListRowControl.Checkbox,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        for (look in Looks) {
            val theme = tokensOf(look)
            val colors = theme.colors
            val host = "$look"
            val trackOn = theme.accents.neutral.switchTrackOn

            val on = probe(host, "HDMI 1")
            assertColor("$look selected edge", on.ring, trackOn)
            assertColor("$look selected fill", on.fill, trackOn)
            assertColor("$look fill beside the dot", on.besideDot, trackOn)
            assertColor("$look dot edge", on.dotEdge, colors.switchThumb)
            assertColor("$look dot", on.dot, colors.switchThumb)
            assertColor("$look outside the filled circle", on.corner, colors.group)

            val off = probe(host, "Optical")
            assertColor("$look ring", off.ring, colors.borderFocus.compositeOver(colors.group))
            assertColor("$look inside the ring", off.fill, colors.group)
            assertColor("$look center without a dot", off.dot, colors.group)
            assertColor("$look outside the ring", off.corner, colors.group)

            val pixels = compose.onNodeWithTag(host).pixels()
            fun checkbox(checked: Boolean) =
                CheckboxProbe(pixels, compose.boundsIn(host, "$look $checked"), compose.density.density)
            val disabledOn = probe(host, "Stereo")
            assertColor("$look disabled fill", disabledOn.fill, Color(checkbox(true).fill))
            assertColor("$look disabled dot", disabledOn.dot, Color(checkbox(true).mark))
            assertColor("$look disabled ring", probe(host, "Surround").ring, Color(checkbox(false).ring))
            for ((text, ink) in listOf("Surround" to colors.inkFaint, "Surround sound" to colors.inkMuted)) {
                assertInk("$look disabled $text", pixels, compose.rectIn(host, compose.segmentLabel(host, text)), colors.group, ink)
            }
        }
    }

    private fun assertSelected(label: String, output: String, expected: Boolean) {
        compose.segment(Host, output).assert(SemanticsMatcher.expectValue(SemanticsProperties.Selected, expected))
        assertEquals("$label: $output filled", expected, channelDistance(probe(Host, output).fill, Carbon.colors.group) > 3)
    }

    @Test
    fun rowSelectsOnceWithTheSegmentTickAndWaitsForSelected() {
        var selected by mutableStateOf("HDMI 1")
        var enabled by mutableStateOf(true)
        val calls = mutableListOf<String>()
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.group)) {
                    RadioGroup(
                        AudioOutputs, selected, { calls += it }, { it }, style = RadioGroupStyle.List, enabled = enabled,
                    )
                }
            }
        }
        compose.waitForIdle()
        val tick = if (Build.VERSION.SDK_INT >= 34) HapticFeedbackConstants.SEGMENT_TICK else HapticFeedbackConstants.CLOCK_TICK

        compose.markHaptics(view)
        compose.segment(Host, "Optical").performTouchInput { click(Offset(width - 27.dp.toPx(), centerY)) }
        compose.letPressFade()
        assertEquals("a tap on Optical's circle", listOf("Optical"), calls)
        assertEquals("tap haptic on SDK ${Build.VERSION.SDK_INT}", tick, compose.lastHaptic(view))
        assertSelected("before selected changes", "Optical", false)

        compose.runOnIdle { selected = "Optical" }
        compose.letPressFade()
        assertSelected("once selected changes", "Optical", true)
        assertSelected("once selected changes", "HDMI 1", false)

        compose.markHaptics(view)
        compose.segment(Host, "Optical").performTouchInput { click() }
        compose.letPressFade()
        assertEquals("a tap on the selected row", listOf("Optical"), calls)
        assertEquals("haptic from a tap on the selected row", NoHaptic, compose.lastHaptic(view))

        compose.runOnIdle { enabled = false }
        compose.waitForIdle()
        compose.segment(Host, "HDMI 1").performTouchInput { click() }
        compose.letPressFade()
        assertEquals("a tap while disabled", listOf("Optical"), calls)
        assertEquals("haptic from a tap while disabled", NoHaptic, compose.lastHaptic(view))

        compose.runOnIdle { enabled = true }
        compose.enterKeyboardMode(modes)
        val speakers = compose.segment(Host, "Built-in speakers")
        speakers.requestFocus()
        speakers.performKeyInput { pressKey(Key.Enter) }
        compose.waitForIdle()
        assertEquals("Enter on the focused row", listOf("Optical", "Built-in speakers"), calls)
        assertEquals("Enter haptic on SDK ${Build.VERSION.SDK_INT}", tick, compose.lastHaptic(view))
    }

    @Test
    fun selectionOutsideTheOptionsFillsNoCircleAndStillSelects() {
        val calls = mutableListOf<String>()
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.group)) {
                    RadioGroup(AudioOutputs, "Bluetooth", { calls += it }, { it }, style = RadioGroupStyle.List)
                }
            }
        }
        compose.waitForIdle()
        for (output in AudioOutputs) assertSelected("with Bluetooth selected", output, false)
        compose.segment(Host, "HDMI 1").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("a tap with nothing selected", listOf("HDMI 1"), calls)
    }
}
