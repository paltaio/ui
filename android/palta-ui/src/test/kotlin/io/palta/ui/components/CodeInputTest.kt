package io.palta.ui.components

import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.returnToTouchMode
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val Slot = "slot"
private const val Code = "code"

/** Ring stroke and gap at density 2.75: `2.dp` rounds to 6px. */
private const val K = 6
private const val G = 6

/** A phone wide enough for a `600.dp` slot. */
private const val Wide = "w720dp-h872dp-440dpi"

private val Named = Modifier.semantics { hintText = "6-digit code" }

/** What the cells draw in one appearance, composited the way they land on `base`. */
private class CellColors(look: PaltaAppearance) {
    private val theme = tokensOf(look)
    val base = theme.colors.base
    val field = theme.colors.field.compositeOver(base)
    val rest = theme.colors.border.compositeOver(field)
    val lift = theme.colors.borderFocus.compositeOver(field)
    val danger = theme.tones.danger.solid.compositeOver(field)
    val focus = theme.accents.neutral.focus.compositeOver(base)
    val focusDanger = theme.colors.focusDanger.compositeOver(base)
    val inkStrong = theme.colors.inkStrong.compositeOver(field)
}

/** Horizontal runs of row [y] that differ from [base] by more than 2 channels: the cells. */
private fun Pixels.cells(y: Int, base: Color, from: Int = 0, until: Int = width): List<IntRange> {
    val runs = mutableListOf<IntRange>()
    var start = -1
    for (x in from until until) {
        val drawn = channelDistance(this[x, y], base) > 2
        if (drawn && start < 0) start = x
        if (!drawn && start >= 0) {
            runs += start until x
            start = -1
        }
    }
    if (start >= 0) runs += start until until
    return runs
}

/** Vertical extent of column [x] that differs from [base], around row [y]. */
private fun Pixels.columnRun(x: Int, y: Int, base: Color): IntRange {
    var top = y
    while (top > 0 && channelDistance(this[x, top - 1], base) > 2) top--
    var bottom = y
    while (bottom < height - 1 && channelDistance(this[x, bottom + 1], base) > 2) bottom++
    return top..bottom
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class CodeInputTest {
    private val motion = MutableMotionScale()

    @get:Rule val compose = createComposeRule(motion)

    private val modes = InputModes()
    private lateinit var view: View

    /** The headline line height in dp at the font scale of the last [geometry] call. */
    private var lineHeight = 0f

    @After
    fun leaveKeyboardMode() {
        if (::view.isInitialized) returnToTouchMode(view)
    }

    private fun px(dp: Float) = (dp * compose.density.density).roundToInt()

    private fun host(look: PaltaAppearance = PaltaAppearance.Carbon, content: @Composable () -> Unit) {
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            PaltaTheme(look) {
                Column(
                    Modifier.testTag(Host).fillMaxWidth().background(PaltaTheme.colors.base).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(32.dp),
                ) { content() }
            }
        }
        compose.waitForIdle()
    }

    private fun hostPixels() = compose.onNodeWithTag(Host).pixels()

    /** The cells of the code input tagged [tag], found on its middle row. */
    private fun cellsOf(pixels: Pixels, tag: String, base: Color): List<IntRect> {
        val box = compose.boundsIn(Host, tag)
        val slot = compose.boundsIn(Host, Slot)
        val runs = pixels.cells(box.center.y, base, slot.left, slot.right)
        return runs.map { run ->
            val column = pixels.columnRun((run.first + run.last) / 2, box.center.y, base)
            IntRect(run.first, column.first, run.last + 1, column.last + 1)
        }
    }

    private fun geometry(width: Int, direction: LayoutDirection = LayoutDirection.Ltr, fontScale: Float = 1f, value: String = "") {
        host {
            CompositionLocalProvider(
                LocalLayoutDirection provides direction,
                LocalDensity provides Density(LocalDensity.current.density, fontScale),
            ) {
                lineHeight = with(LocalDensity.current) { PaltaTheme.typography.headline.lineHeight.toDp() }.value
                Box(Modifier.testTag(Slot).width(width.dp)) { CodeInput(remember { TextFieldState(value) }, Modifier.testTag(Code).then(Named)) }
            }
        }
    }

    @Test
    fun sixCellsShareA256DpRow() {
        geometry(256)
        val c = CellColors(PaltaAppearance.Carbon)
        val cells = cellsOf(hostPixels(), Code, c.base)
        assertEquals("cells", 6, cells.size)
        val slot = compose.boundsIn(Host, Slot)
        assertNear("first cell start", slot.left, cells.first().left)
        for ((i, cell) in cells.withIndex()) {
            assertNear("cell $i width", px(36f), cell.width)
            assertNear("cell $i height", px(56f), cell.height)
            if (i > 0) assertNear("gap before cell $i", px(8f), cell.left - cells[i - 1].right)
        }
    }

    @Test
    @Config(qualifiers = Wide)
    fun cellsCapAt64DpAndStartAtTheStartEdge() {
        val c = CellColors(PaltaAppearance.Carbon)
        geometry(600)
        val cells = cellsOf(hostPixels(), Code, c.base)
        val slot = compose.boundsIn(Host, Slot)
        assertEquals("cells", 6, cells.size)
        for ((i, cell) in cells.withIndex()) assertNear("cell $i width", px(64f), cell.width)
        assertNear("row start", slot.left, cells.first().left)
    }

    @Test
    @Config(qualifiers = Wide)
    fun cappedRowStartsAtTheRightInRtl() {
        val c = CellColors(PaltaAppearance.Carbon)
        geometry(600, LayoutDirection.Rtl)
        val cells = cellsOf(hostPixels(), Code, c.base)
        val slot = compose.boundsIn(Host, Slot)
        assertEquals("cells", 6, cells.size)
        assertNear("row start in RTL", slot.right, cells.last().right)
    }

    @Test
    fun digitsStayInsideTallerCellsAtDoubleFontScale() {
        geometry(256, fontScale = 2f, value = "888888")
        val c = CellColors(PaltaAppearance.Carbon)
        val pixels = hostPixels()
        val cells = cellsOf(pixels, Code, c.base)
        assertEquals("cells", 6, cells.size)
        for ((i, cell) in cells.withIndex()) assertNear("cell $i height", max(px(56f), px(lineHeight + 8f)), cell.height)
        val ring = px(1.5f)
        val box = compose.boundsIn(Host, Code)
        var ink = 0
        for (y in box.top - px(8f) until box.bottom + px(8f)) {
            for (x in 0 until pixels.width) {
                if (channelDistance(pixels[x, y], c.inkStrong) > 40) continue
                ink++
                val inside = cells.any { x in it.left + ring until it.right - ring && y in it.top + ring until it.bottom - ring }
                assertTrue("digit ink at ($x, $y) is outside every cell's inner area", inside)
            }
        }
        assertTrue("no digit drawn", ink > 6 * 20)
    }

    @Test
    fun firstDigitIsInTheLeftmostCellInRtl() {
        geometry(256, LayoutDirection.Rtl, value = "1")
        val c = CellColors(PaltaAppearance.Carbon)
        val pixels = hostPixels()
        val cells = cellsOf(pixels, Code, c.base)
        fun hasInk(cell: IntRect) = (cell.top until cell.bottom).any { y ->
            (cell.left until cell.right).any { x -> channelDistance(pixels[x, y], c.inkStrong) <= 40 }
        }
        assertTrue("the digit is not in the leftmost cell", hasInk(cells.first()))
        assertFalse("the digit is in the rightmost cell", hasInk(cells.last()))
    }

    @Test
    fun lengthAboveSixThrows() {
        val error = compose.compositionError { PaltaTheme { CodeInput(remember { TextFieldState() }, length = 7) } }
        assertEquals("CodeInput length must be 1..6", error.message)
    }

    private fun cellStates(look: PaltaAppearance) {
        val c = CellColors(look)
        host(look) {
            Box(Modifier.testTag(Slot).width(256.dp)) {
                Column(verticalArrangement = Arrangement.spacedBy(32.dp)) {
                    CodeInput(remember { TextFieldState() }, Modifier.testTag("rest").then(Named))
                    CodeInput(remember { TextFieldState("48") }, Modifier.testTag("typing").then(Named))
                    CodeInput(remember { TextFieldState("135790") }, Modifier.testTag("invalid").then(Named), invalid = true)
                }
            }
        }

        fun cellTops(pixels: Pixels, tag: String, cells: List<IntRect>, edge: Color, rows: Int) {
            for ((i, cell) in cells.withIndex()) {
                assertColumn("$look $tag cell $i edge", pixels, cell.center.x, cell.top, rows, edge)
                if (rows == 3) assertPixel("$look $tag cell $i fill under the edge", pixels, cell.center.x, cell.top + 3, c.field)
            }
        }

        // Cells are found before any focus: a keyboard ring around a cell would widen its scanned span.
        val before = hostPixels()
        val typing = cellsOf(before, "typing", c.base)
        val invalid = cellsOf(before, "invalid", c.base)
        cellTops(before, "rest", cellsOf(before, "rest", c.base), c.rest, 3)
        cellTops(before, "typing", typing, c.rest, 3)
        cellTops(before, "invalid", invalid, c.danger, 4)

        compose.onNodeWithTag("typing").performTouchInput { click() }
        compose.waitForIdle()
        compose.onNodeWithTag("typing").assertIsFocused()
        var pixels = hostPixels()
        for ((i, cell) in typing.withIndex()) {
            if (i == 2) {
                assertColumn("$look touch-focused active cell lift", pixels, cell.center.x, cell.top, 4, c.lift)
            } else {
                assertColumn("$look touch-focused cell $i edge", pixels, cell.center.x, cell.top, 3, c.rest)
                assertPixel("$look touch-focused cell $i fill", pixels, cell.center.x, cell.top + 3, c.field)
            }
        }
        val box = compose.boundsIn(Host, "typing")
        for (y in box.top - px(20f) until box.bottom + px(20f)) {
            for (x in 0 until pixels.width) {
                if (typing.any { x in it.left until it.right && y in it.top until it.bottom }) continue
                assertPixel("$look outside the cells after a tap", pixels, x, y, Color(before[x, y]))
            }
        }

        compose.enterKeyboardMode(modes)
        compose.onNodeWithTag("typing").requestFocus()
        compose.waitForIdle()
        pixels = hostPixels()
        for ((i, cell) in typing.withIndex()) {
            val expected = if (i == 2) c.focus else c.base
            assertColumn("$look keyboard ring above cell $i", pixels, cell.center.x, cell.top - G - 1, K, expected, step = -1)
        }

        compose.onNodeWithTag("invalid").requestFocus()
        compose.waitForIdle()
        pixels = hostPixels()
        cellTops(pixels, "invalid", invalid, c.danger, 4)
        for ((i, cell) in invalid.withIndex()) {
            val expected = if (i == 5) c.focusDanger else c.base
            assertColumn("$look danger ring above cell $i", pixels, cell.center.x, cell.top - G - 1, K, expected, step = -1)
        }
    }

    @Test fun cellEdgesLiftAndRingsCarbon() = cellStates(PaltaAppearance.Carbon)

    @Test fun cellEdgesLiftAndRingsPaper() = cellStates(PaltaAppearance.Paper)

    @Test
    fun digitsUseTabularFigures() {
        val c = CellColors(PaltaAppearance.Carbon)
        host {
            Box(Modifier.testTag(Slot).width(256.dp)) { CodeInput(remember { TextFieldState("18") }, Modifier.testTag(Code).then(Named)) }
            val headline = PaltaTheme.typography.headline
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for ((tag, style) in listOf(
                    "tabular" to headline.merge(TextStyle(fontFeatureSettings = "tnum")),
                    "proportional" to headline,
                )) {
                    for (digit in listOf("1", "8")) ReferenceCell("$tag $digit", digit, style)
                }
            }
        }
        val pixels = hostPixels()
        val cells = cellsOf(pixels, Code, c.base)

        /** Ink start of the digit in [area], from its left edge, past the cell's ring. */
        fun inkOffset(area: IntRect, fill: Color): Int {
            val rows = area.top + px(6f) until area.bottom - px(6f)
            val found = checkNotNull(pixels.inkColumn(rows, area.left + px(3f), area.right - px(3f), fill, threshold = 60)) {
                "no digit in $area"
            }
            return found - area.left
        }
        fun reference(tag: String) = inkOffset(compose.boundsIn(Host, tag), c.base)

        check(abs(reference("tabular 1") - reference("proportional 1")) >= 2) {
            "the UI font's default 1 already has the tabular advance, so this check cannot see a missing tnum"
        }
        assertNear("1 in its cell", reference("tabular 1"), inkOffset(cells[0], c.field))
        assertNear("8 in its cell", reference("tabular 8"), inkOffset(cells[1], c.field))
    }

    @Composable
    private fun ReferenceCell(tag: String, digit: String, style: TextStyle) {
        val colors = PaltaTheme.colors
        Box(Modifier.testTag(tag).size(36.dp, 56.dp), contentAlignment = Alignment.Center) {
            BasicText(digit, style = style, color = { colors.inkStrong })
        }
    }

    @Test
    fun caretIsSteadyAndNothingRedrawsWhileWaiting() {
        val c = CellColors(PaltaAppearance.Carbon)
        host { Box(Modifier.testTag(Slot).width(256.dp)) { CodeInput(remember { TextFieldState() }, Modifier.testTag(Code).then(Named)) } }
        compose.onNodeWithTag(Code).performTouchInput { click() }
        compose.waitForIdle()
        compose.mainClock.autoAdvance = false
        compose.mainClock.advanceTimeBy(500)
        val first = hostPixels()
        val cell = cellsOf(first, Code, c.base).first()
        assertPixel("caret in the active empty cell", first, cell.center.x, cell.center.y, c.inkStrong, tolerance = 3)
        compose.drawFrame(view)
        for (frame in 1..125) {
            compose.mainClock.advanceTimeByFrame()
            assertFalse("the window was invalidated at frame $frame", compose.runOnIdle { view.isDirty })
            if (frame % 8 == 0) {
                assertSamePixels("frame $frame", hostPixels(), first)
                compose.drawFrame(view)
            }
        }
    }

    private var invalid by mutableStateOf(false)
    private var tick by mutableIntStateOf(0)
    private var shown by mutableStateOf(true)
    private var lateShown by mutableStateOf(false)
    private val probe by lazy { ShakeProbe(compose, tokensOf(PaltaAppearance.Carbon).colors.base) }

    private fun showShake() {
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                Column(
                    Modifier.testTag(Host).fillMaxWidth().background(PaltaTheme.colors.base).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(32.dp),
                ) {
                    if (shown) {
                        // A new handler on each tick recomposes the code input without changing what it shows.
                        val handler = remember(tick) {
                            object : KeyboardActionHandler {
                                override fun onKeyboardAction(performDefaultAction: () -> Unit) = performDefaultAction()
                            }
                        }
                        Box(Modifier.width(256.dp)) {
                            CodeInput(remember { TextFieldState("135790") }, Modifier.testTag(Code).then(Named), invalid = invalid, onKeyboardAction = handler)
                        }
                    }
                    if (lateShown) {
                        Box(Modifier.width(256.dp)) {
                            CodeInput(remember { TextFieldState("135790") }, Modifier.testTag("late").then(Named), invalid = true)
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.mainClock.autoAdvance = false
        compose.mainClock.advanceTimeBy(500)
        probe.settle()
    }

    /** Checks one shake: extremes of alternating sign near -6, 5, -3 and 2 dp, 72 ms apart, then rest from 360 ms. */
    private fun assertShake(label: String, log: List<Float>) {
        val start = log.indexOfFirst { abs(it) > 0.1f }
        assertTrue("$label: no displacement in $log", start >= 0)
        val extremes = mutableListOf<Pair<Int, Float>>()
        for (i in start until log.size) {
            val v = log[i]
            if (abs(v) < 0.5f) continue
            val last = extremes.lastOrNull()
            if (last == null || (last.second < 0) != (v < 0)) extremes += i to v
            else if (abs(v) > abs(last.second)) extremes[extremes.lastIndex] = i to v
        }
        val expected = listOf(-6f, 5f, -3f, 2f)
        assertEquals("$label: extremes $extremes in $log", expected.size, extremes.size)
        // One frame's travel at the steepest segment, (6 + 5) dp over 72 ms, is about 2.5 dp.
        for ((i, peak) in expected.withIndex()) {
            assertEquals("$label: extreme $i in $log", peak, extremes[i].second, 2.5f)
            if (i > 0) {
                val gap = (extremes[i].first - extremes[i - 1].first) * 16
                assertTrue("$label: extremes $i and ${i - 1} are $gap ms apart in $log", abs(gap - 72) <= 24)
            }
        }
        val end = start - 1 + (360 + 15) / 16 + 1
        for (i in end until log.size) assertTrue("$label: still moving at frame $i: $log", abs(log[i]) < 0.1f)
    }

    @Test
    fun eachRiseShakesOnceWithOneRejectHaptic() {
        showShake()
        compose.markHaptics(view)
        compose.writePaused { invalid = true }
        assertShake("first rise", probe.frames(32))
        assertEquals("haptic for the first rise", HapticFeedbackConstants.REJECT, compose.lastHaptic(view))

        compose.markHaptics(view)
        compose.writePaused { tick++ }
        val still = probe.frames(32)
        assertTrue("moved while staying invalid: $still", still.all { abs(it) < 0.1f })
        assertEquals("haptic while staying invalid", NoHaptic, compose.lastHaptic(view))

        compose.writePaused { invalid = false }
        compose.mainClock.advanceTimeBy(500)
        compose.markHaptics(view)
        compose.writePaused { invalid = true }
        assertShake("second rise", probe.frames(32))
        assertEquals("haptic for the second rise", HapticFeedbackConstants.REJECT, compose.lastHaptic(view))

        compose.markHaptics(view)
        compose.writePaused { lateShown = true }
        compose.mainClock.advanceTimeByFrame()
        val late = ShakeProbe(compose, tokensOf(PaltaAppearance.Carbon).colors.base)
        late.settle("late")
        val lateLog = late.frames(32, "late")
        assertTrue("a code input composed invalid moved: $lateLog", lateLog.all { abs(it) < 0.1f })
        assertEquals("haptic for a code input composed invalid", NoHaptic, compose.lastHaptic(view))
    }

    @Test
    fun reducedMotionShowsNoShakeButStillRejects() {
        showShake()
        compose.writePaused { motion.scaleFactor = 0f }
        compose.markHaptics(view)
        compose.writePaused { invalid = true }
        val log = probe.frames(32)
        assertTrue("moved at reduced motion: $log", log.all { abs(it) < 0.1f })
        assertEquals("haptic at reduced motion", HapticFeedbackConstants.REJECT, compose.lastHaptic(view))
    }

    @Test
    @OptIn(ExperimentalComposeRuntimeApi::class)
    fun removalMidShakeLeavesNoWork() {
        showShake()
        compose.writePaused { invalid = true }
        compose.mainClock.advanceTimeBy(100)
        compose.writePaused { shown = false }
        compose.mainClock.advanceTimeByFrame()
        val busy = compose.runOnIdle { Recomposer.runningRecomposers.value.count { it.hasPendingWork } }
        assertEquals("recomposers with pending work after removal", 0, busy)
        compose.mainClock.advanceTimeBy(2_000)
        compose.waitForIdle()
    }
}

/** Cell 0's left edge on the code input's middle row, in dp from where it rests. */
private class ShakeProbe(private val compose: ComposeContentTestRule, private val base: Color) {
    private var rest = 0

    private fun edge(tag: String): Int {
        val pixels = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, tag)
        return checkNotNull(pixels.cells(box.center.y, base).firstOrNull()) { "no cell drawn for $tag" }.first
    }

    fun settle(tag: String = Code) {
        rest = edge(tag)
    }

    fun offset(tag: String = Code): Float = (edge(tag) - rest) / compose.density.density

    fun frames(count: Int, tag: String = Code): List<Float> = (0 until count).map {
        compose.mainClock.advanceTimeByFrame()
        offset(tag)
    }
}
