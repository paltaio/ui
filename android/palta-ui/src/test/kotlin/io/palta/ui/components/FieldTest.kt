package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Hint = "Lowercase letters, digits and dashes, up to 32."
private const val ShortHint = "Up to 32 characters."

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class FieldTest {
    private val motion = MutableMotionScale()

    @get:Rule val compose = createComposeRule(motion)

    private fun px(dp: Float) = (dp * compose.density.density).roundToInt()

    /** One line of `secondary` and `secondaryStrong` text: `18.sp`. */
    private fun line() = with(compose.density) { 18.sp.toPx() }

    private fun textIn(host: String, text: String) =
        compose.rectIn(host, compose.onNode(hasText(text) and hasAnyAncestor(hasTestTag(host)), useUnmergedTree = true))

    /** Rows of [pixels] that hold ink in [columns], as a range; null when there is none. */
    private fun Pixels.inkRows(columns: IntRange, rows: IntRange, fill: Color): IntRange? {
        val hits = rows.filter { y -> columns.any { x -> channelDistance(this[x, y], fill) > 40 } }
        return if (hits.isEmpty()) null else hits.first()..hits.last()
    }

    @Composable
    private fun Hosted(tag: String, content: @Composable () -> Unit) {
        val colors = PaltaTheme.colors
        Box(Modifier.testTag(tag).width(256.dp).background(colors.base)) { content() }
    }

    @Test
    fun labelControlAndNotesShareOneStartEdgeAndMirror() {
        compose.setContent {
            PaltaTheme {
                Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            Hosted("$direction hint") {
                                Field("Name", hint = Hint) {
                                    Input(remember { TextFieldState() }, Modifier.testTag("$direction hint control"))
                                }
                            }
                            Hosted("$direction error") {
                                Field("Container name", hint = Hint, error = KitError) {
                                    Input(remember { TextFieldState("Living Room") }, Modifier.testTag("$direction error control"))
                                }
                            }
                            Hosted("$direction label ref") {
                                val colors = PaltaTheme.colors
                                BasicText(
                                    "Name", Modifier.testTag("$direction label ref text"),
                                    style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted },
                                )
                            }
                            Hosted("$direction icon ref") {
                                val colors = PaltaTheme.colors
                                PaltaIcon(PaltaIcons.WarningCircle, null, size = 16.dp, tint = { colors.danger.ink })
                            }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        val base = tokensOf(PaltaAppearance.Carbon).colors.base
        for (direction in LayoutDirection.entries) {
            val rtl = direction == LayoutDirection.Rtl
            val hintHost = "$direction hint"
            val errorHost = "$direction error"
            val width = compose.onNodeWithTag(hintHost).fetchSemanticsNode().size.width
            val labelHeight = compose.boundsIn("$direction label ref", "$direction label ref text").height

            fun startOf(rect: IntRect) = if (rtl) width - rect.right else rect.left

            /** Ink start of rows [rows] in [host], measured from the start side. */
            fun inkStart(host: String, rows: IntRange): Int {
                val pixels = compose.onNodeWithTag(host).pixels()
                val found = if (rtl) pixels.inkColumn(rows, width - 1, -1, base) else pixels.inkColumn(rows, 0, width, base)
                checkNotNull(found) { "no ink in $host rows $rows" }
                return if (rtl) width - 1 - found else found
            }

            val labelRows = 0 until labelHeight
            assertNear("$direction label start", inkStart("$direction label ref", labelRows), inkStart(hintHost, labelRows))
            val refTop = compose.onNodeWithTag("$direction label ref").pixels().inkRows(0 until width, labelRows, base)
            val labelTop = compose.onNodeWithTag(hintHost).pixels().inkRows(0 until width, labelRows, base)
            assertNear("$direction label top", checkNotNull(refTop).first, checkNotNull(labelTop).first)

            val control = compose.boundsIn(hintHost, "$direction hint control")
            assertNear("$direction control top", labelHeight + px(6f), control.top)
            assertNear("$direction control start", 0, startOf(control))
            val hint = textIn(hintHost, Hint)
            assertNear("$direction hint top", control.bottom + px(6f), hint.top)
            assertNear("$direction hint start", 0, startOf(hint))

            compose.onAllNodes(hasText(Hint) and hasAnyAncestor(hasTestTag(errorHost)), useUnmergedTree = true)
                .assertCountEquals(0)
            val errorControl = compose.boundsIn(errorHost, "$direction error control")
            val error = textIn(errorHost, KitError)
            assertNear("$direction error top", errorControl.bottom + px(6f), error.top)
            assertNear("$direction error text start", px(22f), startOf(error))
            val firstLine = error.top..(error.top + ceil(line()).toInt() - 1)
            assertNear("$direction error icon start", inkStart("$direction icon ref", 0 until px(16f)), inkStart(errorHost, firstLine))

            val errorPixels = compose.onNodeWithTag(errorHost).pixels()
            val iconColumns = if (rtl) width - px(16f) until width else 0 until px(16f)
            val iconRows = checkNotNull(errorPixels.inkRows(iconColumns, error.top until error.bottom, base)) { "no error icon" }
            val iconCenter = (iconRows.first + iconRows.last + 1) / 2f
            assertTrue(
                "$direction error icon center $iconCenter is not on the first line's center ${error.top + line() / 2f}",
                abs(iconCenter - (error.top + line() / 2f)) <= 1.5f,
            )

            if (!rtl) {
                val layout = compose.onNode(hasText(KitError) and hasAnyAncestor(hasTestTag(errorHost)), useUnmergedTree = true)
                    .textLayout()
                assertEquals("error lines at 256.dp", 2, layout.lineCount)
                assertEquals("second line start", layout.getLineLeft(0), layout.getLineLeft(1), 1f)
            }
        }
    }

    private fun colors(look: PaltaAppearance) {
        val theme = tokensOf(look)
        val base = theme.colors.base
        val muted = theme.colors.inkMuted.compositeOver(base)
        val danger = theme.tones.danger.ink.compositeOver(base)
        compose.setContent {
            PaltaTheme(look) {
                Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Hosted("hint") { Field("Name", hint = ShortHint) { Input(remember { TextFieldState() }) } }
                    Hosted("error") { Field("Container name", error = KitError) { Input(remember { TextFieldState("Living Room") }) } }
                }
            }
        }
        compose.waitForIdle()
        val width = compose.onNodeWithTag("hint").fetchSemanticsNode().size.width
        val label = IntRect(0, 0, width, ceil(line()).toInt())

        val hintPixels = compose.onNodeWithTag("hint").pixels()
        assertInk("$look label", hintPixels, label, base, muted)
        assertInk("$look hint", hintPixels, textIn("hint", ShortHint), base, muted)

        val errorPixels = compose.onNodeWithTag("error").pixels()
        assertInk("$look label with an error", errorPixels, label, base, danger)
        val error = textIn("error", KitError)
        assertInk("$look error text", errorPixels, error, base, danger)
        assertInk("$look error icon", errorPixels, IntRect(0, error.top, px(16f), error.top + ceil(line()).toInt()), base, danger)
    }

    @Test fun colorsCarbon() = colors(PaltaAppearance.Carbon)

    @Test fun colorsPaper() = colors(PaltaAppearance.Paper)

    @Test
    fun noteHeightAnimatesAndTheLeavingErrorIsNotRead() {
        var error by mutableStateOf<String?>(null)
        compose.setContent {
            PaltaTheme {
                Column(Modifier.padding(24.dp).width(256.dp)) {
                    Field("Name", hint = ShortHint, error = error) { Input(remember { TextFieldState() }) }
                    Box(Modifier.testTag("below").size(8.dp))
                }
            }
        }
        compose.waitForIdle()
        compose.mainClock.autoAdvance = false

        fun top() = compose.onNodeWithTag("below").fetchSemanticsNode().boundsInRoot.top

        fun frames(): List<Float> = (0 until 16).map {
            compose.mainClock.advanceTimeByFrame()
            top()
        }

        fun assertMove(label: String, from: Float, samples: List<Float>, expected: Float) {
            val moves = listOf(from) + samples
            val total = moves.last() - from
            assertEquals("$label total move", expected, total, 1f)
            for (i in 1 until moves.size) {
                val step = (moves[i] - moves[i - 1]) * if (expected > 0) 1 else -1
                assertTrue("$label went back at frame $i: $moves", step >= -0.5f)
                assertTrue("$label jumped at frame $i: $moves", step <= abs(total) * 0.6f)
            }
            val done = samples.indexOfFirst { abs(it - moves.last()) < 0.5f }
            assertTrue("$label took ${done + 1} frames: $moves", done in 0..9)
            assertTrue("$label did not move gradually: $moves", samples.count { abs(it - moves.last()) >= 0.5f && abs(it - from) >= 0.5f } >= 2)
        }

        val rest = top()
        compose.writePaused { error = KitError }
        assertMove("opening the error", rest, frames(), line())
        val open = top()

        compose.writePaused { error = null }
        compose.mainClock.advanceTimeByFrame()
        compose.onAllNodes(hasText(KitError), useUnmergedTree = true).assertCountEquals(0)
        assertMove("closing the error", open, listOf(top()) + frames().dropLast(1), -line())

        compose.writePaused { motion.scaleFactor = 0f }
        compose.writePaused { error = KitError }
        repeat(2) { compose.mainClock.advanceTimeByFrame() }
        assertEquals("box under the Field at reduced motion", open, top(), 0.5f)
    }

    @Test
    fun fieldComposedWithAnErrorIsOpenOnItsFirstFrame() {
        var shown by mutableStateOf(false)
        compose.setContent {
            PaltaTheme {
                Column(Modifier.padding(24.dp).width(256.dp)) {
                    if (shown) {
                        Box(Modifier.testTag("field").fillMaxWidth()) {
                            Field("Container name", error = KitError) { Input(remember { TextFieldState("Living Room") }) }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.mainClock.autoAdvance = false
        compose.writePaused { shown = true }
        compose.mainClock.advanceTimeByFrame()
        val first = compose.onNodeWithTag("field").fetchSemanticsNode().size.height
        compose.mainClock.advanceTimeBy(1_000)
        val settled = compose.onNodeWithTag("field").fetchSemanticsNode().size.height
        assertEquals("height on the first frame", settled, first)
    }
}
