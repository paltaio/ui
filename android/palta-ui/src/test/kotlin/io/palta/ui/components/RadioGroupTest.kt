package io.palta.ui.components

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.min
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"

private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)

/** A group on a `group` plane [width] wide, in a box tagged [tag]; its track is tagged "[tag] track". */
@Composable
private fun Plane(
    tag: String,
    options: List<String>,
    selected: String,
    width: Dp,
    enabled: Boolean = true,
    onSelect: (String) -> Unit = {},
) {
    Box(Modifier.testTag(tag).width(width).background(PaltaTheme.colors.group)) {
        RadioGroup(options, selected, onSelect, { it }, Modifier.fillMaxWidth().testTag("$tag track"), enabled = enabled)
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class RadioGroupTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()
    private lateinit var view: View

    private fun px(dp: Float) = dp * compose.density.density

    private fun track(host: String) = compose.rectIn(host, compose.onNodeWithTag("$host track"))

    private fun segmentRect(host: String, label: String) = compose.rectIn(host, compose.segment(host, label))

    /** No Carbon thumb pixel in the rows 1.dp to 4.dp below where the thumb's top sits, above every label. */
    private fun assertNoThumb(host: String) {
        val pixels = compose.onNodeWithTag(host).pixels()
        val track = track(host)
        for (y in track.top + px(5f).toInt() until track.top + px(8f).toInt()) {
            for (x in track.left until track.right) {
                assertTrue(
                    "thumb pixel at ($x, $y): ${hex(pixels[x, y])}",
                    channelDistance(pixels[x, y], Carbon.colors.thumb) > 3,
                )
            }
        }
    }

    @Test
    fun boxSectionSplitsEvenlyAt360AndMirrorsInRtl() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Plane("ltr", BoxSection, "Status", 360.dp)
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        Plane("rtl", BoxSection, "Status", 360.dp)
                    }
                }
            }
        }
        compose.waitForIdle()
        val track = track("ltr")
        assertEquals("track height", px(40f), track.height.toFloat(), 1f)
        val share = px((360f - 8f) / 3f)
        val segments = BoxSection.map { segmentRect("ltr", it) }
        segments.forEachIndexed { index, box ->
            val label = BoxSection[index]
            assertEquals("$label width", share, box.width.toFloat(), 1f)
            assertEquals("$label start", track.left + px(4f) + index * share, box.left.toFloat(), 1f)
        }

        val colors = Carbon.colors
        val pixels = compose.onNodeWithTag("ltr").pixels()
        val first = segments[0]
        val across = checkNotNull(
            pixels.thumbOnRow(first.center.y, colors.thumb, colors.track, from = px(2f).toInt(), until = first.right + px(8f).toInt()),
        ) { "no thumb across the first segment" }
        assertEquals("thumb start", first.left.toFloat(), across.start, 1f)
        assertEquals("thumb end", first.right.toFloat(), across.end, 1f)
        // 20.dp into the segment: past the corner curve and clear of the label.
        val down = checkNotNull(
            pixels.thumbOnColumn(first.left + px(20f).toInt(), colors.thumb, colors.track, from = track.top + px(2f).toInt(), until = track.bottom),
        ) { "no thumb down the first segment" }
        assertEquals("thumb top", first.top.toFloat(), down.start, 1f)
        assertEquals("thumb bottom", first.bottom.toFloat(), down.end, 1f)

        val rtlTrack = track("rtl")
        val rtl = BoxSection.map { segmentRect("rtl", it) }
        assertEquals("RTL first segment end", rtlTrack.right - px(4f), rtl[0].right.toFloat(), 1f)
        assertTrue("RTL order runs right to left: $rtl", rtl[0].left > rtl[1].left && rtl[1].left > rtl[2].left)
    }

    /**
     * The long labels in the group tagged [host] wrap at word boundaries: "Everything" keeps one
     * line, the two labels of several words take two lines with the second starting after a space,
     * no label is cut short or ellipsized, every label stays inside its segment, and the track is the
     * tallest label plus `20.dp`.
     */
    private fun assertLongLabelsWrapAtWords(host: String) {
        var tallest = 0f
        for (label in LongLabels) {
            val node = compose.segmentLabel(host, label)
            val layout = node.textLayout()
            if (' ' in label) {
                assertEquals("$host $label lines", 2, layout.lineCount)
                val start = layout.getLineStart(1)
                assertTrue("$host $label breaks inside a word at $start", label[start - 1].isWhitespace())
            } else {
                assertEquals("$host $label lines", 1, layout.lineCount)
            }
            for (line in 0 until layout.lineCount) {
                assertTrue("$host $label line ${line + 1} is ellipsized", !layout.isLineEllipsized(line))
            }
            assertTrue("$host $label overflows its text box", !layout.hasVisualOverflow)
            val text = compose.rectIn(host, node)
            val box = segmentRect(host, label)
            assertTrue(
                "$host $label text $text leaves its segment $box",
                text.left >= box.left - 1 && text.right <= box.right + 1 && text.top >= box.top - 1 && text.bottom <= box.bottom + 1,
            )
            tallest = maxOf(tallest, node.fetchSemanticsNode().boundsInRoot.height)
        }
        val height = compose.onNodeWithTag("$host track").fetchSemanticsNode().boundsInRoot.height
        assertEquals("$host track height", tallest + px(20f), height, 1f)
    }

    @Test
    fun narrowTracksSizeSegmentsByLabelAndWrapLongLabelsAtWords() {
        compose.setContent {
            PaltaTheme {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Plane("box", BoxSection, "Status", 288.dp)
                    Plane("long 288", LongLabels, "Everything", 288.dp)
                    // The track inside a 320.dp screen's plane: 16.dp margins and 16.dp padding.
                    Plane("long 256", LongLabels, "Everything", 256.dp)
                }
            }
        }
        compose.waitForIdle()
        val widths = BoxSection.map { compose.segment("box", it).fetchSemanticsNode().boundsInRoot.width }
        assertEquals("segment widths sum", px(280f), widths.sum(), 2f)
        assertTrue("Containers is the widest: $widths", widths[1] > widths[0] && widths[1] > widths[2])
        assertEquals("Containers lines", 1, compose.segmentLabel("box", "Containers").textLayout().lineCount)

        assertLongLabelsWrapAtWords("long 288")
        assertLongLabelsWrapAtWords("long 256")
    }

    @Test
    fun longLabelsEllipsizeOnOneLineAtFontScaleTwo() {
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
                PaltaTheme { Plane("long", LongLabels, "Everything", 288.dp) }
            }
        }
        compose.waitForIdle()
        for (label in LongLabels) {
            val node = compose.segmentLabel("long", label)
            val layout = node.textLayout()
            assertEquals("$label lines", 1, layout.lineCount)
            assertTrue("$label ends in an ellipsis", layout.isLineEllipsized(0))
            val text = compose.rectIn("long", node)
            val box = segmentRect("long", label)
            assertTrue(
                "$label text $text leaves its segment $box",
                text.left >= box.left - 1 && text.right <= box.right + 1 && text.top >= box.top - 1 && text.bottom <= box.bottom + 1,
            )
        }
    }

    @Test
    fun thumbTrackAndLabelColorsWithConcentricCornersAndAShadow() {
        compose.setContent {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                for (look in Looks) PaltaTheme(look) { Plane("$look", BoxSection, "Status", 360.dp) }
            }
        }
        compose.waitForIdle()
        val density = compose.density.density
        for (look in Looks) {
            val theme = tokensOf(look)
            val colors = theme.colors
            val host = "$look"
            val pixels = compose.onNodeWithTag(host).pixels()
            val track = track(host)
            val first = segmentRect(host, "Status")
            assertPixel("$look track in the end padding", pixels, track.right - px(2f).toInt(), first.center.y, colors.track)
            assertPixel("$look thumb fill", pixels, first.left + px(6f).toInt(), first.center.y, colors.thumb)

            val inner = PlaneMask(first.width, first.height, density, radiusDp = 10f)
            val outer = PlaneMask(first.width, first.height, density, radiusDp = 14f)
            val probes = (0 until min(first.width, first.height) / 2).filter {
                inner.coverage(it, it) >= 250 && outer.coverage(it, it) <= 5
            }
            assertTrue("$look: no pixel lies inside a 10.dp corner and outside a 14.dp one", probes.isNotEmpty())
            for (t in probes) {
                assertPixel("$look thumb ${t}px along the top-start diagonal", pixels, first.left + t, first.top + t, colors.thumb, tolerance = 3)
            }

            assertDarker("$look 1 px below the thumb", pixels, first.center.x, first.bottom, colors.track)
            if (look == PaltaAppearance.Paper) {
                val ring = theme.elevation.thumbShadow.first().color.compositeOver(colors.track)
                assertPixel("Paper ring 1 px above the thumb", pixels, first.left + px(20f).toInt(), first.top - 1, ring, tolerance = 4)
            }

            assertInk("$look selected label", pixels, compose.rectIn(host, compose.segmentLabel(host, "Status")), colors.thumb, colors.inkStrong)
            for (label in listOf("Containers", "System")) {
                assertInk("$look $label label", pixels, compose.rectIn(host, compose.segmentLabel(host, label)), colors.track, colors.inkMuted)
            }
        }
    }

    @Test
    fun disabledIsTheWholeControlAtFortyPercentWithoutTheThumbShadow() {
        compose.setContent {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                for (look in Looks) PaltaTheme(look) { Plane("$look", BoxSection, "Status", 360.dp, enabled = false) }
            }
        }
        compose.waitForIdle()
        for (look in Looks) {
            val colors = tokensOf(look).colors
            val host = "$look"
            val pixels = compose.onNodeWithTag(host).pixels()
            val first = segmentRect(host, "Status")
            // Each layer drawn at 40% alpha over what is under it.
            val faded = colors.track.copy(alpha = 0.4f).compositeOver(colors.group)
            val thumb = colors.thumb.copy(alpha = 0.4f).compositeOver(faded)
            assertPixel("$look disabled thumb fill", pixels, first.left + px(6f).toInt(), first.center.y, thumb, tolerance = 3)
            assertPixel("$look 1 px below the disabled thumb", pixels, first.center.x, first.bottom, faded, tolerance = 3)
        }
    }

    @Test
    fun tapSelectsOnceWithTheSegmentTickAndWaitsForSelected() {
        var selected by mutableStateOf("Status")
        var enabled by mutableStateOf(true)
        val calls = mutableListOf<String>()
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            PaltaTheme { Plane(Host, BoxSection, selected, 360.dp, enabled = enabled, onSelect = { calls += it }) }
        }
        compose.waitForIdle()
        val tick = if (Build.VERSION.SDK_INT >= 34) HapticFeedbackConstants.SEGMENT_TICK else HapticFeedbackConstants.CLOCK_TICK
        val before = compose.onNodeWithTag(Host).pixels()

        compose.markHaptics(view)
        compose.segment(Host, "System").performTouchInput { click() }
        compose.mainClock.advanceTimeBy(600)
        compose.waitForIdle()
        assertEquals("a tap on System", listOf("System"), calls)
        assertEquals("tap haptic on SDK ${Build.VERSION.SDK_INT}", tick, compose.lastHaptic(view))
        val after = compose.onNodeWithTag(Host).pixels()
        assertSamePixels("unchanged before selected", after, before)

        compose.markHaptics(view)
        compose.segment(Host, "Status").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("a tap on the selected segment", listOf("System"), calls)
        assertEquals("haptic from a tap on the selected segment", NoHaptic, compose.lastHaptic(view))

        compose.markHaptics(view)
        compose.runOnIdle { selected = "System" }
        compose.waitForIdle()
        assertEquals("haptic from a programmatic change", NoHaptic, compose.lastHaptic(view))
        val system = segmentRect(Host, "System")
        assertPixel(
            "thumb under System once selected", compose.onNodeWithTag(Host).pixels(),
            system.left + px(6f).toInt(), system.center.y, Carbon.colors.thumb, tolerance = 3,
        )

        compose.runOnIdle { enabled = false }
        compose.waitForIdle()
        compose.markHaptics(view)
        compose.segment(Host, "Containers").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("a tap while disabled", listOf("System"), calls)
        assertEquals("haptic from a tap while disabled", NoHaptic, compose.lastHaptic(view))

        compose.runOnIdle { enabled = true }
        compose.enterKeyboardMode(modes)
        val containers = compose.segment(Host, "Containers")
        containers.requestFocus()
        compose.markHaptics(view)
        containers.performKeyInput { pressKey(Key.Enter) }
        compose.waitForIdle()
        assertEquals("Enter on the focused segment", listOf("System", "Containers"), calls)
        assertEquals("Enter haptic on SDK ${Build.VERSION.SDK_INT}", tick, compose.lastHaptic(view))
    }

    @Test
    fun oneOptionThrows() {
        compose.compositionError { PaltaTheme { RadioGroup(listOf("Status"), "Status", {}, { it }) } }
    }

    @Test
    fun sixOptionsThrow() {
        val options = listOf("Boxes", "Detail", "Kit", "Settings", "Logs", "Network")
        compose.compositionError { PaltaTheme { RadioGroup(options, "Boxes", {}, { it }) } }
    }

    @Test
    fun duplicateOptionsThrow() {
        compose.compositionError { PaltaTheme { RadioGroup(listOf("Status", "System", "Status"), "System", {}, { it }) } }
    }

    @Test
    fun selectionOutsideTheOptionsHidesTheThumbAndStillSelects() {
        val calls = mutableListOf<String>()
        compose.setContent { PaltaTheme { Plane(Host, BoxSection, "Logs", 360.dp, onSelect = { calls += it }) } }
        compose.waitForIdle()
        assertNoThumb(Host)
        compose.onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.Selected, true)).assertCountEquals(0)
        compose.segment(Host, "Containers").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("a tap with nothing selected", listOf("Containers"), calls)
    }

    @Test
    fun returningFromOutsideTheOptionsShowsTheThumbInPlace() {
        var selected by mutableStateOf("System")
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { Plane(Host, BoxSection, selected, 360.dp) } }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        compose.runOnIdle {
            selected = "Logs"
            // With the clock paused, the write otherwise never reaches the recomposer.
            Snapshot.sendApplyNotifications()
        }
        compose.mainClock.advanceTimeBy(600)
        assertNoThumb(Host)

        val first = segmentRect(Host, "Status")
        val colors = Carbon.colors
        compose.runOnIdle {
            selected = "Status"
            Snapshot.sendApplyNotifications()
        }
        repeat(20) { frame ->
            compose.mainClock.advanceTimeByFrame()
            val pixels = compose.onNodeWithTag(Host).pixels()
            // 4.dp into the thumb: above the labels.
            val span = pixels.thumbOnRow(
                first.top + px(4f).toInt(), colors.thumb, colors.track,
                from = px(4f).toInt(), until = pixels.width - px(4f).toInt(),
            )
            if (span == null) {
                assertTrue("thumb still hidden on frame ${frame + 1} after the return", frame < 2)
            } else {
                assertEquals("thumb middle on frame ${frame + 1} after the return", first.center.x.toFloat(), span.center, 1.5f)
            }
        }
    }
}
