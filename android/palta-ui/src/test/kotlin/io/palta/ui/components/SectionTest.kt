package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.movableContentOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcons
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
private const val Footer = "Boxes check in once a day."
private const val LongHeader = "Boxes paired with this phone and seen on the nearby networks"
private const val LongAside = "Scanning nearby for boxes that have not been paired with any phone so far today."

private val PlaneShape = SquircleShape(22.dp)
private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Base = Carbon.colors.base
private val Group = Carbon.colors.group
private val Pressed = Carbon.colors.pressed
private val Ring = Carbon.accents.neutral.focus.compositeOver(Group)

/** Ring stroke at density 2.75: `2.dp` rounds to 6 px. */
private const val K = 6

/** Shift of the channel that separates [Pressed] from [Group] most. */
private val FillChannel = intArrayOf(0, 8, 16).maxBy {
    abs(((Pressed.toArgb() shr it) and 0xFF) - ((Group.toArgb() shr it) and 0xFF))
}

private fun channel(argb: Int) = (argb shr FillChannel) and 0xFF

private fun isRing(argb: Int) = channelDistance(argb, Ring) <= 16

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SectionTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    private fun textBounds(text: String): Rect =
        compose.onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot

    private fun plane(first: String, last: String): IntRect {
        val top = compose.boundsIn(Host, first)
        val bottom = compose.boundsIn(Host, last)
        return IntRect(top.left, top.top, bottom.right, bottom.bottom)
    }

    private fun mask(plane: IntRect) = PlaneMask(plane.width, plane.height, compose.density.density)

    /** First and last row of a three-row plane, and an only row, on Carbon `base`. */
    private fun showCornerRows() {
        compose.setContent {
            modes.manager = LocalInputModeManager.current
            PaltaTheme {
                Column(Modifier.testTag(Host).background(Base)) {
                    Box(Modifier.width(288.dp)) {
                        Section {
                            ListRow("first", Modifier.testTag("first"), onClick = {})
                            ListRow("middle", Modifier.testTag("middle"), onClick = {})
                            ListRow("last", Modifier.testTag("last"), onClick = {})
                        }
                    }
                    Box(Modifier.width(288.dp)) {
                        Section { ListRow("only", Modifier.testTag("only"), onClick = {}) }
                    }
                }
            }
        }
        compose.waitForIdle()
    }

    @Test
    fun headerPlaneAndFooterShareOneStartEdge() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("full").width(288.dp)) {
                        Section(header = "Paired with this phone", headerAside = "Looking", footer = Footer) {
                            ListRow("A", Modifier.testTag("a"), onClick = {})
                            ListRow("B", onClick = {})
                            ListRow("C", Modifier.testTag("c"), onClick = {})
                        }
                    }
                    Box(Modifier.testTag("bare").width(288.dp)) {
                        Section { ListRow("D", Modifier.testTag("d"), onClick = {}) }
                    }
                }
            }
        }
        val full = bounds("full")
        val header = textBounds("Paired with this phone")
        val first = bounds("a")
        val last = bounds("c")
        val footer = textBounds(Footer)
        assertEquals("header text top", px(16f) + (px(32f) - header.height) / 2f, header.top - full.top, 1f)
        assertEquals("plane top", px(52f), first.top - full.top, 1f)
        assertEquals("plane height", px(192f), last.bottom - first.top, 1f)
        assertEquals("footer gap", px(8f), footer.top - last.bottom, 1f)
        assertEquals("header start", full.left, header.left, 1f)
        assertEquals("plane start", full.left, first.left, 1f)
        assertEquals("footer start", full.left, footer.left, 1f)
        assertEquals("plane top without a header", px(16f), bounds("d").top - bounds("bare").top, 1f)
    }

    @Test
    fun planeIsTheSquircleWithItsRimOverThePressedFirstRowAndPaperShadow() {
        val paper = tokensOf(PaltaAppearance.Paper).colors
        compose.setContent {
            Column {
                PaltaTheme {
                    val colors = PaltaTheme.colors
                    Box(Modifier.testTag(Host).background(Base)) {
                        Box(Modifier.width(288.dp)) {
                            Section {
                                ListRow("A", Modifier.testTag("a"), onClick = {})
                                ListRow("B", onClick = {})
                                ListRow("C", Modifier.testTag("c"), onClick = {})
                            }
                        }
                    }
                    Box(Modifier.testTag("reference").background(Base)) {
                        Box(
                            Modifier
                                .padding(top = 16.dp)
                                .size(288.dp, 192.dp)
                                .squircleSurface(PlaneShape, color = { colors.group })
                                .specularRim(PlaneShape),
                        )
                    }
                }
                PaltaTheme(PaltaAppearance.Paper) {
                    Box(Modifier.testTag("paper").background(paper.base).padding(bottom = 8.dp)) {
                        Box(Modifier.width(288.dp)) { Section { ListRow("P", Modifier.testTag("p"), onClick = {}) } }
                    }
                }
            }
        }
        compose.waitForIdle()
        val rest = compose.onNodeWithTag(Host).pixels()
        val reference = compose.onNodeWithTag("reference").pixels()
        val plane = plane("a", "c")
        assertEquals("reference size", reference.width to reference.height, rest.width to rest.height)
        assertPixel("plane center", rest, plane.center.x, plane.center.y, Group)

        // Away from the rows' titles, which start 16.dp in, each corner box shows the plane primitives' pixels.
        val mask = mask(plane)
        val clear = px(16f).toInt() - 2
        for (corner in Corner.entries) {
            for (v in 0 until mask.extent) {
                for (u in 0 until mask.extent) {
                    if (u >= clear && v >= clear) continue
                    val x = plane.left + mask.x(corner, u)
                    val y = plane.top + mask.y(corner, v)
                    assertPixel("$corner corner at ($u, $v)", rest, x, y, Color(reference[x, y]))
                }
            }
        }

        compose.holdPress(compose.onNodeWithTag("a"))
        val pressed = compose.onNodeWithTag(Host).pixels()
        assertPixel(
            "rim over the pressed first row at the top center",
            pressed, plane.center.x, plane.top, Carbon.colors.rimTop.compositeOver(Pressed),
        )
        compose.release(compose.onNodeWithTag("a"))

        val shadowed = compose.onNodeWithTag("paper").pixels()
        val row = compose.boundsIn("paper", "p")
        assertDarker("Paper 1 px below the plane", shadowed, row.center.x, row.bottom, paper.base)
    }

    @Test
    fun pressedFillsFollowThePlaneCorners() {
        showCornerRows()
        val rest = compose.onNodeWithTag(Host).pixels()
        val three = plane("first", "last")
        val single = plane("only", "only")

        val first = pressedCapture("first")
        assertCornerFill("first row", rest, first, three, Corner.TopLeft)
        assertCornerFill("first row", rest, first, three, Corner.TopRight)
        val firstRow = compose.boundsIn(Host, "first")
        assertFillAt("first row, bottom-left", rest, first, three.left, firstRow.bottom - 1, 0.8f)
        assertFillAt("first row, bottom-right", rest, first, three.right - 1, firstRow.bottom - 1, 0.8f)

        val middle = pressedCapture("middle")
        val middleRow = compose.boundsIn(Host, "middle")
        assertFillAt("middle row, left edge", rest, middle, three.left, middleRow.center.y, 0.9f)
        assertFillAt("middle row, right edge", rest, middle, three.right - 1, middleRow.center.y, 0.9f)

        val last = pressedCapture("last")
        assertCornerFill("last row", rest, last, three, Corner.BottomLeft)
        assertCornerFill("last row", rest, last, three, Corner.BottomRight)
        val lastRow = compose.boundsIn(Host, "last")
        assertFillAt("last row, top-left", rest, last, three.left, lastRow.top, 0.8f)
        assertFillAt("last row, top-right", rest, last, three.right - 1, lastRow.top, 0.8f)

        val only = pressedCapture("only")
        for (corner in Corner.entries) assertCornerFill("only row", rest, only, single, corner)
    }

    @Test
    fun keyboardRingStaysInsideThePlaneAndClosesAtEveryCorner() {
        showCornerRows()
        compose.enterKeyboardMode(modes)
        val three = plane("first", "last")
        val single = plane("only", "only")
        val cases = listOf(
            Triple("first", three, listOf(Corner.TopLeft, Corner.TopRight)),
            Triple("last", three, listOf(Corner.BottomLeft, Corner.BottomRight)),
            Triple("only", single, Corner.entries),
        )
        for ((title, plane, corners) in cases) {
            compose.onNodeWithText(title).requestFocus()
            compose.waitForIdle()
            compose.onNodeWithText(title).assertIsFocused()
            val pixels = compose.onNodeWithTag(Host).pixels()
            val row = compose.boundsIn(Host, title)
            assertRingEdges(title, pixels, row)
            val mask = mask(plane)
            for (corner in corners) {
                assertOutsideIsBase("$title ring at $corner", pixels, plane, mask, corner, flankTolerance = 12)
                val t = mask.diagonalEdge(corner) + 2
                val probe = pixels[plane.left + mask.x(corner, t), plane.top + mask.y(corner, t)]
                assertTrue("$title ring 3 px inside the $corner diagonal, got ${hex(probe)}", isRing(probe))
            }
        }
    }

    @Test
    fun hairlinesStartAtTheLowerRowsTextAndMirror() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            Box(Modifier.testTag("$direction").width(288.dp)) {
                                Section {
                                    ListRow("A $direction", Modifier.testTag("a $direction"), leadingIcon = PaltaIcons.Tv)
                                    ListRow("B $direction", Modifier.testTag("b $direction"))
                                    ListRow("C $direction", Modifier.testTag("c $direction"), leadingIcon = PaltaIcons.Tv)
                                }
                            }
                        }
                    }
                }
            }
        }
        val hairline = Carbon.colors.hairline.compositeOver(Group)
        val h = with(compose.density) { 1.dp.roundToPx() }
        for (direction in LayoutDirection.entries) {
            val host = "$direction"
            val pixels = compose.onNodeWithTag(host).pixels()
            val a = compose.boundsIn(host, "a $direction")
            for (y in a.top until a.top + h) {
                assertPixel("only the rim above the first row", pixels, a.center.x, y, Carbon.colors.rimTop.compositeOver(Group))
            }
            for ((tag, insetDp) in listOf("b $direction" to 16f, "c $direction" to 54f)) {
                val row = compose.boundsIn(host, tag)
                val inset = px(insetDp)
                // The plane's rim covers the outermost 3 px at the far edge.
                val line = if (direction == LayoutDirection.Ltr) {
                    (inset + 1f).roundToInt() until row.right - 4
                } else {
                    row.left + 4 until (row.right - inset - 1f).roundToInt()
                }
                val before = if (direction == LayoutDirection.Ltr) {
                    (inset - 2f).roundToInt()
                } else {
                    (row.right - inset + 1f).roundToInt()
                }
                for (x in line) {
                    for (y in row.top until row.top + h) assertPixel("$tag hairline", pixels, x, y, hairline)
                    assertPixel("$tag below its hairline", pixels, x, row.top + h, Group)
                }
                assertPixel("$tag before its inset", pixels, before, row.top, Group)
            }
        }
    }

    @Test
    fun nonRowChildAndWrappedRowGetNoHairlineOrCorners() {
        compose.setContent {
            PaltaTheme {
                Column(Modifier.testTag(Host).background(Base)) {
                    Box(Modifier.width(288.dp)) {
                        Section {
                            Column(Modifier.padding(16.dp)) { BasicText("Pick the network the box joins.") }
                            ListRow("A", Modifier.testTag("a"), onClick = {})
                            Box { ListRow("Y", Modifier.testTag("y"), onClick = {}) }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        val rest = compose.onNodeWithTag(Host).pixels()
        val a = compose.boundsIn(Host, "a")
        val y = compose.boundsIn(Host, "y")
        assertPixel("no hairline above a row after a non-row child", rest, a.center.x, a.top, Group)
        assertPixel("no hairline above a wrapped row", rest, y.center.x, y.top, Group)

        compose.holdPress(compose.onNodeWithTag("y"))
        val pressed = compose.onNodeWithTag(Host).pixels()
        assertPixel("wrapped row fills its bottom-left corner", pressed, y.left, y.bottom - 1, Pressed)
        assertPixel("wrapped row fills its bottom-right corner", pressed, y.right - 1, y.bottom - 1, Pressed)
    }

    @Test
    fun rowMovedOutOfASectionDrawsStandalone() {
        var inside by mutableStateOf(true)
        compose.setContent {
            PaltaTheme {
                val moving = remember { movableContentOf { ListRow("B", Modifier.testTag("b"), onClick = {}) } }
                Column(Modifier.testTag(Host).background(Base)) {
                    Box(Modifier.width(288.dp)) {
                        Section {
                            ListRow("A", onClick = {})
                            if (inside) moving()
                        }
                    }
                    Box(Modifier.width(288.dp)) { if (!inside) moving() }
                }
            }
        }
        compose.waitForIdle()
        val before = compose.boundsIn(Host, "b")
        assertPixel(
            "hairline while inside", compose.onNodeWithTag(Host).pixels(), before.center.x, before.top,
            Carbon.colors.hairline.compositeOver(Group),
        )

        compose.runOnIdle { inside = false }
        compose.waitForIdle()
        val b = compose.boundsIn(Host, "b")
        compose.holdPress(compose.onNodeWithTag("b"))
        val pressed = compose.onNodeWithTag(Host).pixels()
        assertPixel("moved row has no hairline", pressed, b.center.x, b.top, Pressed)
        assertPixel("moved row fills its bottom-left corner", pressed, b.left, b.bottom - 1, Pressed)
        assertPixel("moved row fills its bottom-right corner", pressed, b.right - 1, b.bottom - 1, Pressed)
    }

    @Test
    fun asideWithoutAHeaderThrows() {
        val error = compose.compositionError { PaltaTheme { Section(headerAside = "x") {} } }
        assertEquals("Section headerAside and actions need a header", error.message)
    }

    @Test
    fun headerKeepsHalfTheRowBesideAnEllipsizedAsideAndFullWidthActions() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("section").width(288.dp)) {
                        Section(
                            header = LongHeader,
                            headerAside = LongAside,
                            actions = { TestActionButton("Scan again", onClick = {}) },
                        ) { ListRow("A") }
                    }
                    Box(Modifier.testTag("reference")) { TestActionButton("Scan again", onClick = {}) }
                }
            }
        }
        val aside = compose.onNodeWithText(LongAside, useUnmergedTree = true).textLayout()
        assertEquals("aside lines", 1, aside.lineCount)
        assertTrue("the aside ends in an ellipsis", aside.hasVisualOverflow)
        val header = textBounds(LongHeader)
        assertTrue("header width ${header.width} px under 144.dp", header.width >= px(144f) - 1f)
        fun action(host: String) =
            compose.onNode(hasText("Scan again") and hasAnyAncestor(hasTestTag(host))).fetchSemanticsNode().boundsInRoot
        assertEquals("action width in the header", action("reference").width, action("section").width, 1f)
    }

    @Test
    fun headerWithAnAsideLaysOutInAHorizontallyScrollingRow() {
        compose.setContent {
            PaltaTheme {
                Row(Modifier.horizontalScroll(rememberScrollState())) {
                    Section(header = "Nearby", headerAside = "Looking") { ListRow("A") }
                }
            }
        }
        compose.onNodeWithText("Looking", useUnmergedTree = true).assertExists()
    }

    private fun pressedCapture(tag: String): Pixels {
        val node = compose.onNodeWithTag(tag)
        compose.holdPress(node)
        val pixels = compose.onNodeWithTag(Host).pixels()
        compose.release(node)
        return pixels
    }

    /** Share of the full pressed fill at a pixel, from the pressed and rest captures, against the row's center column. */
    private fun fillFraction(rest: Pixels, pressed: Pixels, x: Int, y: Int, centerX: Int): Float {
        val full = channel(pressed[centerX, y]) - channel(rest[centerX, y])
        check(abs(full) > 8) { "no pressed fill at the center of pixel row $y" }
        return (channel(pressed[x, y]) - channel(rest[x, y])).toFloat() / full
    }

    private fun assertFillAt(label: String, rest: Pixels, pressed: Pixels, x: Int, y: Int, least: Float) {
        val share = fillFraction(rest, pressed, x, y, pressed.width / 2)
        assertTrue("$label at ($x, $y) is $share of the pressed fill", share >= least)
    }

    /**
     * Pixels outside the contour are `base`. Pixels touching it may take [flankTolerance] channels:
     * the ring's contour is the plane's inset by its half width, and stroked back out it overhangs the
     * plane's curve by under 0.04 px, which antialiases a few levels of a high-contrast ring into
     * them. Pixels at least 1 px clear stay within 2 channels.
     */
    private fun assertOutsideIsBase(
        label: String,
        pixels: Pixels,
        plane: IntRect,
        mask: PlaneMask,
        corner: Corner,
        flankTolerance: Int = 2,
    ) {
        for (v in 0 until mask.extent) {
            for (u in 0 until mask.extent) {
                val mx = mask.x(corner, u)
                val my = mask.y(corner, v)
                if (mask.coverage(mx, my) > 0) continue
                val tolerance = if (mask.clearOfContour(mx, my)) 2 else flankTolerance
                assertPixel("$label, outside the plane", pixels, plane.left + mx, plane.top + my, Base, tolerance)
            }
        }
    }

    /**
     * Outside the contour the pixels are `base`; 4.dp in along the diagonal they are the pressed fill;
     * along the curve, scanned across its steeper axis, the fill's half-coverage edge and the plane's stay
     * within 1 px.
     */
    private fun assertCornerFill(label: String, rest: Pixels, pressed: Pixels, plane: IntRect, corner: Corner) {
        val mask = mask(plane)
        val name = "$label $corner"
        assertOutsideIsBase(name, pressed, plane, mask, corner)
        val t = mask.diagonalEdge(corner) + px(4f / 1.4142f).roundToInt()
        assertPixel("$name 4.dp in along the diagonal", pressed, plane.left + mask.x(corner, t), plane.top + mask.y(corner, t), Pressed.compositeOver(Group))

        val centerX = plane.left + plane.width / 2
        fun filled(u: Int, v: Int) =
            fillFraction(rest, pressed, plane.left + mask.x(corner, u), plane.top + mask.y(corner, v), centerX) >= 0.5f
        fun inside(u: Int, v: Int) = mask.coverage(mask.x(corner, u), mask.y(corner, v)) >= 128
        val range = 0 until mask.extent
        for (v in range) {
            val planeEdge = range.firstOrNull { inside(it, v) } ?: continue
            if (planeEdge > v) continue
            val fillEdge = range.firstOrNull { filled(it, v) }
            assertTrue("$name row $v: fill edge $fillEdge, plane edge $planeEdge", fillEdge != null && abs(fillEdge - planeEdge) <= 1)
        }
        for (u in range) {
            val planeEdge = range.firstOrNull { inside(u, it) } ?: continue
            if (planeEdge > u) continue
            val fillEdge = range.firstOrNull { filled(u, it) }
            assertTrue("$name column $u: fill edge $fillEdge, plane edge $planeEdge", fillEdge != null && abs(fillEdge - planeEdge) <= 1)
        }
    }

    /** The ring covers the outermost [K] px inside the row on all four edges, and the next pixel is the plane. */
    private fun assertRingEdges(label: String, pixels: Pixels, row: IntRect) {
        val probes = listOf(
            "left" to { i: Int -> row.left + i to row.center.y },
            "right" to { i: Int -> row.right - 1 - i to row.center.y },
            "top" to { i: Int -> row.center.x to row.top + i },
            "bottom" to { i: Int -> row.center.x to row.bottom - 1 - i },
        )
        for ((edge, at) in probes) {
            for (i in 0 until K) {
                val (x, y) = at(i)
                assertTrue("$label ring ${i}px inside the $edge edge, got ${hex(pixels[x, y])}", isRing(pixels[x, y]))
            }
            val (x, y) = at(K)
            assertTrue("$label no ring ${K}px inside the $edge edge, got ${hex(pixels[x, y])}", !isRing(pixels[x, y]))
        }
    }

    private fun assertDarker(label: String, pixels: Pixels, x: Int, y: Int, than: Color) {
        val darkness = 765 - (than.red + than.green + than.blue) * 255f
        assertTrue(
            "$label at ($x, $y): ${hex(pixels[x, y])} is not darker than ${hex(than.toArgb())}",
            channelDistance(pixels[x, y], than) > 2 && pixels.darkness(x, y) > darkness,
        )
    }
}
