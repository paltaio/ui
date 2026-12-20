package io.palta.ui.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.drawFrame
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class ScreenHandoffTest {
    @get:Rule val compose = createComposeRule()

    private val h = ScreenHandles()

    private fun frame(): Float {
        compose.mainClock.advanceTimeByFrame()
        compose.drawFrame(h.view)
        return ScreenDrawStats.titleVisibility
    }

    /**
     * Logs the compact title's visibility frame by frame while the large title, [anchor] below the top
     * of its item, scrolls under the header one pixel at a time, then through a short fling.
     */
    private fun handoff(anchor: Int, subtitle: String, screen: @Composable () -> Unit, crossingInFling: Boolean) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                MeasureTitleLine(h)
                screen()
            }
        }
        compose.mainClock.advanceTimeByFrame()
        compose.applyInsets(h.view, PhoneInsets)
        frame()

        val density = compose.density
        val expectedTop = with(density) { anchor.dp.roundToPx() }
        assertEquals("large title top within its item", expectedTop, ScreenDrawStats.titleTop)
        assertEquals("large title height, one line", h.titleLine, ScreenDrawStats.titleHeight)
        val top = ScreenDrawStats.titleTop
        val height = ScreenDrawStats.titleHeight
        val header = compose.onNode(SemanticsMatcher.expectValue(SemanticsProperties.TraversalIndex, -1f))
            .fetchSemanticsNode().boundsInRoot
        val subtitleTop = compose.onNode(hasText(subtitle)).fetchSemanticsNode().boundsInRoot.top
        assertEquals(
            "subtitle under the drawn title",
            header.bottom + top + height + with(density) { 2.dp.toPx() },
            subtitleTop,
            1f,
        )

        val last = top + height + with(density) { 16.dp.roundToPx() }
        for (offset in 0..last) {
            if (offset > 0) compose.runOnIdle { h.list.dispatchRawDelta(1f) }
            val visibility = frame()
            assertEquals("item at $offset px", 0, h.list.firstVisibleItemIndex)
            assertEquals("scroll offset", offset, h.list.firstVisibleItemScrollOffset)
            when {
                offset <= top -> assertEquals("compact title at $offset px", 0f, visibility, 0f)
                offset < top + height -> {
                    val hidden = offset - top
                    val large = (height - hidden).toFloat() / height
                    assertEquals("compact title plus large title at $offset px", 1f, visibility + large, 1e-4f)
                }
                else -> assertEquals("compact title at $offset px", 1f, visibility, 0f)
            }
        }
        while (h.list.firstVisibleItemIndex == 0) compose.scrollList(h.list, 40f)
        assertEquals("compact title once item 0 has left", 1f, frame(), 0f)

        compose.runOnIdle { h.list.requestScrollToItem(0) }
        assertEquals("compact title back at the top", 0f, frame(), 0f)
        val drag = with(density) { 64.dp.toPx() }
        compose.onRoot().performTouchInput { swipeUp(startY = centerY, endY = centerY - drag, durationMillis = 120) }

        var previous = ScreenDrawStats.titleVisibility
        var previousOffset: Int? = h.list.firstVisibleItemScrollOffset
        var frames = 0
        var crossing = 0
        do {
            val visibility = frame()
            frames++
            val offset = if (h.list.firstVisibleItemIndex == 0) h.list.firstVisibleItemScrollOffset else null
            assertTrue("compact title fell from $previous to $visibility in frame $frames", visibility >= previous)
            if (offset != null && previousOffset != null) {
                val bound = abs(offset - previousOffset).toFloat() / height + 1e-3f
                assertTrue(
                    "compact title moved ${visibility - previous} for ${offset - previousOffset} px in frame $frames",
                    visibility - previous <= bound,
                )
            } else if (offset == null) {
                assertEquals("compact title past item 0 in frame $frames", 1f, visibility, 0f)
            }
            if (visibility > 0f && visibility < 1f) crossing++
            previous = visibility
            previousOffset = offset
        } while (frames < 600 && (frames < 5 || h.list.isScrollInProgress))
        assertFalse("the fling still runs after 600 frames", h.list.isScrollInProgress)
        if (crossingInFling) assertTrue("fling frames with the large title mid-crossing: $crossing", crossing >= 2)
    }

    @Test
    fun boxesTitleHandsOffWithNoDeadZone() = handoff(4, "6 online, 2 updates ready", { BoxesScreen(h) }, crossingInFling = false)

    // With the icon the title starts 60.dp into its item, past where the drag ends, so the fling
    // carries it across the header.
    @Test
    fun detailTitleUnderItsIconHandsOffWithNoDeadZone() =
        handoff(60, "Box M1, BoxOS 0.4.1", { DetailScreen(h) }, crossingInFling = true)
}
