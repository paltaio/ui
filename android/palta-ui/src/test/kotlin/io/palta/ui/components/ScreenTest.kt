package io.palta.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.ResolvedTextDirection
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.ScopeRecorder
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.pixels
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.observeCompositions
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private val Carbon = tokensOf(PaltaAppearance.Carbon).colors

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
@OptIn(ExperimentalComposeRuntimeApi::class)
class ScreenTest {
    @get:Rule val compose = createComposeRule()

    private val h = ScreenHandles()
    private var handles: List<CompositionObserverHandle> = emptyList()

    @After
    fun detach() {
        handles.forEach { it.dispose() }
    }

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(matcher: SemanticsMatcher): Rect = compose.onNode(matcher).fetchSemanticsNode().boundsInRoot

    private fun header() = bounds(SemanticsMatcher.expectValue(SemanticsProperties.TraversalIndex, -1f))

    private fun bar() = bounds(SemanticsMatcher.expectValue(SemanticsProperties.TraversalIndex, 1f))

    private fun row(name: String) = bounds(hasText(name) and hasClickAction())

    private fun show(content: @Composable () -> Unit) {
        compose.setContent {
            PaltaTheme { Box(Modifier.fillMaxSize().testTag(Host)) { content() } }
        }
        compose.waitForIdle()
        compose.applyInsets(h.view, PhoneInsets)
        compose.waitForIdle()
    }

    /** Scrolls until the vertical center of the row named [name] sits at [y] in root px. */
    private fun centerRowAt(name: String, y: Float) {
        repeat(8) {
            // A row the list has composed but not placed in the viewport reports empty bounds.
            val node = compose.onAllNodes(hasText(name) and hasClickAction()).fetchSemanticsNodes().firstOrNull()
            if (node == null || node.boundsInRoot.isEmpty) {
                compose.scrollList(h.list, px(120f))
                return@repeat
            }
            val delta = node.boundsInRoot.center.y - y
            if (abs(delta) < 0.5f) return
            compose.scrollList(h.list, delta)
        }
        assertEquals("$name center", y, row(name).center.y, 0.5f)
    }

    @Test
    fun barsPadForTheInsetsAndTheListClearsThem() {
        var withBar by mutableStateOf(true)
        show {
            MeasureTitleLine(h)
            BoxesScreen(h, bottomBar = withBar)
        }
        val height = bounds(hasTestTag(Host)).height
        compose.drawFrame(h.view)

        assertEquals("header height", px(24f + 56f), header().height, 1f)
        assertEquals("large title top within its item", px(4f).roundToInt(), ScreenDrawStats.titleTop)
        assertEquals(
            "subtitle top",
            header().bottom + ScreenDrawStats.titleTop + h.titleLine + px(2f),
            bounds(hasText("6 online, 2 updates ready")).top,
            1f,
        )
        val first = row("living-room-tv")
        assertEquals("first section start", px(16f), first.left, 1f)
        assertEquals("bar height", px(12f + 48f + 12f + 48f), bar().height, 1f)
        assertEquals("bar top", height - px(120f), bar().top, 1f)
        compose.scrollToEnd(h.list)
        assertEquals("last item bottom with the bar", bar().top - px(24f), h.list.lastItemBottom().toFloat(), 1f)

        compose.applyInsets(h.view, PhoneInsets.copy(ime = 300.dp))
        compose.waitForIdle()
        val withIme = bar()
        assertEquals("bar height over the keyboard", px(12f + 48f + 12f + 300f), withIme.height, 1f)
        assertEquals("bar bottom over the keyboard", height, withIme.bottom, 1f)
        assertEquals("button bottom over the keyboard", withIme.top + px(12f + 48f), bounds(hasText("Pair a box")).bottom, 1f)
        compose.scrollToEnd(h.list)
        assertEquals("last item bottom over the keyboard", withIme.top - px(24f), h.list.lastItemBottom().toFloat(), 1f)

        compose.applyInsets(h.view, PhoneInsets)
        compose.runOnIdle { withBar = false }
        compose.waitForIdle()
        compose.scrollToEnd(h.list)
        assertEquals("last item bottom without a bar", height - px(72f), h.list.lastItemBottom().toFloat(), 1f)
    }

    @Test
    fun headerAndBarFillsFollowTheScrollPosition() {
        show { BoxesScreen(h) }
        fun shot() = compose.onNodeWithTag(Host).pixels()
        fun drawn() = compose.drawFrame(h.view)
        val headerBottom = header().bottom.roundToInt()
        val hairline = Carbon.hairline.compositeOver(Carbon.group)

        drawn()
        assertEquals("header fill at rest", 0f, ScreenDrawStats.topFraction, 0f)
        val rest = shot()
        assertPixel("header surface at rest", rest, 2, 2, Carbon.base)
        assertPixel("header bottom row at rest", rest, 2, headerBottom - 1, Carbon.base)

        compose.scrollList(h.list, px(8f))
        drawn()
        assertEquals("header fill at 8.dp", 0.5f, ScreenDrawStats.topFraction, 1e-3f)
        compose.scrollList(h.list, px(8f))
        drawn()
        assertEquals("header fill at 16.dp", 1f, ScreenDrawStats.topFraction, 0f)
        val scrolled = shot()
        assertPixel("header surface at 16.dp", scrolled, 2, 2, Carbon.group)
        for (row in 1..3) assertPixel("header hairline row $row from the bottom", scrolled, 2, headerBottom - row, hairline)
        while (h.list.firstVisibleItemIndex == 0) compose.scrollList(h.list, px(40f))
        drawn()
        assertEquals("header fill past item 0", 1f, ScreenDrawStats.topFraction, 0f)

        compose.scrollList(h.list, -100_000f)
        drawn()
        assertEquals("bar fill at rest with content beneath", 1f, ScreenDrawStats.bottomFraction, 0f)
        val bar = bar()
        val barTop = bar.top.roundToInt()
        val probe = barTop + px(6f).roundToInt()
        val beneath = shot()
        assertPixel("bar hairline at rest", beneath, 2, barTop, hairline)
        assertPixel("bar surface at rest", beneath, 2, probe, Carbon.group)

        compose.scrollToEnd(h.list)
        // The fill falls over the 16.dp before the content's last row reaches 24.dp above the bar.
        compose.scrollList(h.list, -(px(40f) + 5f))
        drawn()
        val fractions = mutableListOf(ScreenDrawStats.bottomFraction)
        while (compose.scrollList(h.list, 1f) > 0f) {
            drawn()
            fractions += ScreenDrawStats.bottomFraction
        }
        assertEquals("bar fill 40.dp before the end", 1f, fractions.first(), 0f)
        assertEquals("bar fill at the end", 0f, fractions.last(), 0f)
        val step = 1f / px(16f)
        fractions.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("bar fill rose from $a to $b at step $index", b <= a)
            assertTrue("bar fill fell from $a to $b at step $index", a - b <= step + 1e-3f)
        }
        val falling = fractions.count { it > 0f && it < 1f }
        assertTrue("bar fill takes $falling steps between 1 and 0", falling >= px(16f).toInt() - 2)
        val end = shot()
        assertPixel("bar surface at the end", end, 2, probe, Carbon.base)
        assertPixel("no bar hairline at the end", end, 2, barTop, Carbon.base)
    }

    @Test
    fun tapsOnTheBarsNeverReachRowsBeneath() {
        show { BoxesScreen(h) }
        val width = bounds(hasTestTag(Host)).width
        compose.onNode(hasText("living-room-tv") and hasClickAction()).performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("taps on an exposed row", 1, h.tapsOf("living-room-tv"))

        val underBar = bar().top + px(6f)
        centerRowAt("My code", underBar)
        compose.onRoot().performTouchInput { click(Offset(width / 2f, underBar)) }
        compose.waitForIdle()
        assertEquals("taps reaching a row under the bar", 0, h.tapsOf("My code"))

        val underHeader = header().bottom - px(20f)
        centerRowAt("studio-display", underHeader)
        compose.onRoot().performTouchInput { click(Offset(width / 2f, underHeader)) }
        compose.waitForIdle()
        assertEquals("taps reaching a row under the header", 0, h.tapsOf("studio-display"))
    }

    @Test
    fun scrollingRedrawsWithoutRecomposing() {
        val recorder = ScopeRecorder()
        compose.waitForIdle()
        handles = observeCompositions(recorder)
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                recorder.beginLeaves()
                BoxesScreen(h)
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        compose.applyInsets(h.view, PhoneInsets)
        recorder.settle()
        assertTrue("screen scopes recorded: ${recorder.leafScopeCount}", recorder.leafScopeCount >= 20)

        compose.applyInsets(h.view, PhoneInsets.copy(ime = 300.dp))
        compose.applyInsets(h.view, PhoneInsets)
        assertEquals("scope invalidations while the keyboard opened and closed", 0, recorder.leafInvalidations)

        repeat(500) { compose.scrollList(h.list, 1f) }
        assertTrue("the list scrolled", h.list.firstVisibleItemIndex > 0 || h.list.firstVisibleItemScrollOffset >= 499)
        assertEquals("scope invalidations over 500 scroll steps", 0, recorder.leafInvalidations)
    }

    @Test
    fun subtitleWithoutLargeTitleThrows() {
        val error = compose.compositionError {
            PaltaTheme { Screen(title = "x", largeTitle = false, subtitle = "y") {} }
        }
        assertEquals("Screen subtitle and icon need largeTitle", error.message)
    }

    @Test
    fun iconWithoutLargeTitleThrows() {
        val error = compose.compositionError {
            PaltaTheme { Screen(title = "x", largeTitle = false, icon = PaltaIcons.Tv) {} }
        }
        assertEquals("Screen subtitle and icon need largeTitle", error.message)
    }

    @Test
    @Config(qualifiers = Phone320, fontScale = 2f)
    fun largeTitleWrapsAndTheHeaderTitleEllipsizesAtDoubleFontScale() {
        // Long enough to wrap under the platform's nonlinear scaling, which grows 32.sp far less than 2x.
        val title = "living-room-television-display"
        var measured: TextLayoutResult? = null
        show {
            h.view = LocalView.current
            val width = with(LocalDensity.current) { 288.dp.roundToPx() }
            measured = rememberTextMeasurer().measure(
                title, PaltaTheme.typography.largeTitle, constraints = Constraints(maxWidth = width),
            )
            Screen(
                title = title,
                subtitle = "Box M1, BoxOS 0.4.1",
                icon = PaltaIcons.Tv,
                onBack = {},
                backLabel = "Back to boxes",
                actions = { HeaderActions() },
            ) { item {} }
        }
        compose.drawFrame(h.view)
        // Lines of one paragraph share their top and bottom font padding, so the block is measured whole.
        val block = checkNotNull(measured)
        assertTrue("large title lines at 288.dp: ${block.lineCount}", block.lineCount >= 2)
        val height = ScreenDrawStats.titleHeight
        assertEquals("large title height", block.size.height.toFloat(), height.toFloat(), 2f)
        val titleTop = header().bottom + ScreenDrawStats.titleTop
        assertEquals(
            "subtitle under the measured title",
            titleTop + height + px(2f),
            bounds(hasText("Box M1, BoxOS 0.4.1")).top,
            1f,
        )

        val bar = compose.onNode(isHeading() and hasText(title)).textLayout()
        assertEquals("header title lines", 1, bar.lineCount)
        assertTrue("header title is cut with an ellipsis", bar.hasVisualOverflow)
    }

    @Test
    @Config(qualifiers = Phone320, fontScale = 2f)
    fun bottomBarGrowsWithItsButtonAtDoubleFontScale() {
        show { BoxesScreen(h) }
        val button = bounds(hasText("Pair a box"))
        assertTrue("button height ${button.height} px at double font scale", button.height > px(48f))
        assertEquals("bar height", button.height + px(12f + 12f + 48f), bar().height, 1f)
        compose.scrollToEnd(h.list)
        assertEquals("last item bottom", bar().top - px(24f), h.list.lastItemBottom().toFloat(), 1f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun hyphenatedLargeTitleWrapsAtAHyphen() {
        val title = "living-room-television-display-controller"
        val prefixes = title.indices.filter { title[it] == '-' }.map { title.substring(0, it + 1) }
        val widths = IntArray(prefixes.size)
        var measured: TextLayoutResult? = null
        show {
            h.view = LocalView.current
            val measurer = rememberTextMeasurer()
            val style = PaltaTheme.typography.largeTitle
            val width = with(LocalDensity.current) { 288.dp.roundToPx() }
            measured = measurer.measure(title, style, constraints = Constraints(maxWidth = width))
            prefixes.forEachIndexed { i, prefix -> widths[i] = measurer.measure(prefix, style, softWrap = false).size.width }
            Screen(title = title) { item {} }
        }
        compose.drawFrame(h.view)
        val block = checkNotNull(measured)
        assertTrue("large title lines at 288.dp: ${block.lineCount}", block.lineCount >= 2)
        assertEquals("large title height", block.size.height.toFloat(), ScreenDrawStats.titleHeight.toFloat(), 2f)

        val pixels = compose.onNodeWithTag(Host).pixels()
        val top = header().bottom.roundToInt() + ScreenDrawStats.titleTop
        val threshold = channelDistance(Carbon.inkStrong.toArgb(), Carbon.base) / 2
        var right = -1
        for (y in top until top + block.getLineBottom(0).toInt()) {
            for (x in 0 until pixels.width) {
                if (channelDistance(pixels[x, y], Carbon.base) > threshold) right = maxOf(right, x)
            }
        }
        val inkWidth = right + 1 - px(16f)
        assertTrue(
            "first line is $inkWidth px wide; whole words up to a hyphen measure ${widths.toList()}",
            widths.any { abs(it - inkWidth) <= px(3f) },
        )
    }

    @Test
    @Config(qualifiers = Phone)
    fun rtlPutsTheLargeTitleAndBackAtTheRight() {
        show { CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { DetailScreen(h) } }
        compose.drawFrame(h.view)
        val width = bounds(hasTestTag(Host)).width
        val edge = width - px(16f)
        assertEquals("back end", edge, bounds(hasContentDescription("Back to boxes")).right, 1f)
        assertEquals("subtitle start", edge, bounds(hasText("Box M1, BoxOS 0.4.1")).right, 1f)

        val pixels = compose.onNodeWithTag(Host).pixels()
        val top = header().bottom.roundToInt() + ScreenDrawStats.titleTop
        var right = -1
        for (y in top until top + ScreenDrawStats.titleHeight) {
            for (x in 0 until pixels.width) {
                if (channelDistance(pixels[x, y], Carbon.inkStrong) <= 3) right = maxOf(right, x)
            }
        }
        assertTrue("large title ink ends at $right px, start edge at $edge px", right <= edge && right >= edge - px(8f))
    }

    @Test
    @Config(qualifiers = Phone)
    fun digitLeadingSubtitleKeepsItsReadingOrderInRtl() {
        show { CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { BoxesScreen(h) } }
        val text = "6 online, 2 updates ready"
        val layout = compose.onNode(hasText(text)).textLayout()
        assertEquals("subtitle paragraph direction", ResolvedTextDirection.Ltr, layout.getParagraphDirection(0))
        assertTrue(
            "the 6 is drawn left of the last letter",
            layout.getBoundingBox(0).left < layout.getBoundingBox(text.length - 1).left,
        )
        assertEquals("subtitle start", bounds(hasTestTag(Host)).width - px(16f), bounds(hasText(text)).right, 1f)
    }

    @Test
    @Config(qualifiers = Phone)
    fun sectionFooterKeepsItsReadingOrderInRtl() {
        val text = "Boxes check this address for BoxOS updates once a day."
        compose.setContent {
            PaltaTheme {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    Section(header = "Update source", footer = text) { ListRow("Release channel", value = "Stable") }
                }
            }
        }
        val layout = compose.onNode(hasText(text)).textLayout()
        assertEquals("footer paragraph direction", ResolvedTextDirection.Ltr, layout.getParagraphDirection(0))
        // The letter before it sits on the same line even when the footer wraps.
        assertTrue(
            "the period is drawn right of the letter before it",
            layout.getBoundingBox(text.length - 1).left > layout.getBoundingBox(text.length - 2).left,
        )
    }
}
