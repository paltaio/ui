package io.palta.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.FoundationDrawStats
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.feedbackConstant
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.floor
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Paper = tokensOf(PaltaAppearance.Paper).colors

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class NavTabsFloatingTest {
    @get:Rule val compose = createComposeRule()

    /** The dock around [h]'s cells, which it pads by `6.dp`. */
    private fun dock(h: TabbedHandles): Rect {
        val first = compose.tabBounds(h.tabs.first())
        val last = compose.tabBounds(h.tabs.last())
        return Rect(first.left - compose.px(6f), first.top - compose.px(6f), last.right + compose.px(6f), first.bottom + compose.px(6f))
    }

    /** Runs [count] frames and draws each, as the window would. */
    private fun drawFrames(h: TabbedHandles, count: Int) = repeat(count) {
        compose.mainClock.advanceTimeByFrame()
        compose.drawFrame(h.view)
    }

    /** Shows only [h]'s tabs at the bottom of the window, with no Screen around them. */
    private fun showStandalone(h: TabbedHandles) = compose.showTabbed(h) {
        h.view = LocalView.current
        Box(Modifier.testTag(TabbedHost).fillMaxSize(), contentAlignment = Alignment.BottomCenter) { MediaTabs(h) }
    }

    private fun tabsError(tabs: List<String>) = compose.compositionError {
        PaltaTheme { NavTabs(tabs, "TVs", {}, { it }, { MediaTab.Tvs.icon }) }
    }

    @Test
    fun oneTabIsRejected() {
        assertEquals("NavTabs needs two to five tabs", tabsError(listOf("TVs")).message)
    }

    @Test
    fun sixTabsAreRejected() {
        val tabs = listOf("TVs", "Content", "Schedules", "Links", "Settings", "More")
        assertEquals("NavTabs needs two to five tabs", tabsError(tabs).message)
    }

    @Test
    fun repeatedTabsAreRejected() {
        assertEquals("NavTabs tabs must be distinct", tabsError(listOf("TVs", "Content", "TVs")).message)
    }

    @Test
    fun aSelectedValueOutsideTheTabsShowsNoPill() {
        val h = TabbedHandles(selected = MediaTab.Settings)
        showStandalone(h)
        compose.runOnIdle {
            h.style = NavTabsStyle.Docked
            h.selected = MediaTab.Settings
        }
        compose.waitForIdle()
        val fill = Carbon.colors.base
        val pill = Carbon.accents.neutral.accentSoft.compositeOver(fill)
        // Beside the label, inside the pill's edge ring.
        fun assertCells(label: String, selected: MediaTab?) {
            val pixels = compose.shot()
            for (tab in h.tabs) {
                val cell = compose.tabBounds(tab)
                val color = if (tab == selected) pill else fill
                assertPixel("$label, ${tab.label}", pixels, (cell.left + compose.px(4f)).toInt(), cell.center.y.toInt(), color)
                val state = compose.tab(tab).fetchSemanticsNode().config.getOrNull(SemanticsProperties.Selected)
                assertEquals("$label, ${tab.label} selected", tab == selected, state)
            }
        }
        assertCells("nothing selected", null)
        compose.runOnIdle { h.selected = MediaTab.Content }
        compose.waitForIdle()
        assertCells("Content selected", MediaTab.Content)
    }

    @Test
    fun anotherTabTicksAndSelectsWhileTheSameTabReselectsInSilence() {
        val h = TabbedHandles()
        compose.showTabbed(h)
        compose.markHaptics(h.view)
        compose.tapAt(compose.tabBounds(MediaTab.Content).center)
        assertEquals("callbacks", listOf("select Content"), h.log)
        assertEquals("haptic for another tab", PaltaHaptic.SegmentTick.feedbackConstant(), compose.lastHaptic(h.view))

        compose.markHaptics(h.view)
        compose.tapAt(compose.tabBounds(MediaTab.Content).center)
        assertEquals("callbacks", listOf("select Content", "reselect"), h.log)
        assertEquals("haptic for the same tab", NoHaptic, compose.lastHaptic(h.view))
    }

    @Test
    fun tabsOutsideAScreenPadForTheBarsAndStayReachableUnderAKeyboard() {
        val h = TabbedHandles()
        showStandalone(h)
        for ((style, height) in listOf(NavTabsStyle.Docked to 72f, NavTabsStyle.Floating to 80f)) {
            compose.runOnIdle {
                h.style = style
                h.selected = MediaTab.Tvs
                h.log.clear()
            }
            compose.applyInsets(h.view, PhoneInsets.copy(ime = 300.dp))
            compose.waitForIdle()
            val slot = compose.tabsSlot()
            assertEquals("$style: height with the navigation bar", compose.px(height + 48f), slot.height, 1f)
            assertEquals("$style: bottom", compose.hostBounds().bottom, slot.bottom, 1f)
            assertFalse("$style: tabs are hidden", compose.tabsHidden(h))
            compose.tapAt(compose.tabBounds(MediaTab.Schedules).center)
            assertEquals("$style: callbacks", listOf("select Schedules"), h.log)
        }
    }

    @Test
    fun touchesBesideTheDockReachTheRowsAndTouchesOnItsPaddingDoNot() {
        val h = TabbedHandles(NavTabsStyle.Floating, count = 2)
        compose.showTabbed(h)
        val dock = dock(h)
        val width = compose.hostBounds().width
        for ((side, x) in listOf("left" to compose.px(24f), "right" to width - compose.px(24f))) {
            check(x < dock.left - compose.px(24f) || x > dock.right + compose.px(24f)) { "$side: $x is not clear of the dock $dock" }
            h.log.clear()
            compose.tapAt(Offset(x, dock.center.y))
            assertEquals("$side gutter: rows tapped: ${h.log}", 1, h.log.count { it.startsWith("row") })

            val from = Offset(x, dock.center.y)
            compose.onRoot().performTouchInput { swipe(from, from - Offset(0f, 200.dp.toPx()), 200) }
            compose.waitForIdle()
            val scrolled = compose.runOnIdle { h.list.firstVisibleItemIndex > 0 || h.list.firstVisibleItemScrollOffset > 0 }
            assertTrue("$side gutter: a drag did not scroll the list", scrolled)
            compose.scrollList(h.list, -100_000f)
        }

        h.log.clear()
        compose.tapAt(Offset(dock.left + compose.px(3f), dock.center.y))
        compose.tapAt(Offset(dock.center.x, dock.top + compose.px(3f)))
        assertEquals("callbacks from the dock's padding", emptyList<String>(), h.log)
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun fiveTabsShareTheDockAt320DpInEqualWholePixelCells() {
        val h = TabbedHandles(NavTabsStyle.Floating, count = 5)
        compose.showTabbed(h)
        val cells = h.tabs.map { compose.tabBounds(it) }
        val available = compose.hostBounds().width - compose.px(32f) - 2 * compose.px(6f).roundToInt()
        // The room the shadow needs is outside the dock, so it takes nothing from the cells.
        for (cell in cells) assertEquals("cell widths: ${cells.map { it.width }}", floor(available / 5), cell.width, 0f)
        for (cell in cells) assertEquals("cell height", compose.px(56f), cell.height, 1f)
        val dock = dock(h)
        assertEquals("dock center", compose.hostBounds().center.x, dock.center.x, 1f)
        assertEquals("dock top in its slot", compose.tabsSlot().top, dock.top, 1f)
    }

    @Test
    fun fadeBehindTheDockGoesFromClearToBaseOverPaperRows() {
        val h = TabbedHandles(NavTabsStyle.Floating, count = 2)
        compose.showTabbed(h, PaltaAppearance.Paper)
        val pixels = compose.shot()
        val dock = dock(h)
        val start = dock.top - compose.px(24f)
        // On the rows' white start edge, before their text and hairlines and out of the dock's shadow.
        val x = compose.px(22f).toInt()
        assertPixel("row above the fade", pixels, x, (start - compose.px(2f)).toInt(), Paper.group)
        for (y in start.roundToInt() until dock.bottom.roundToInt()) {
            val at = ((y + 0.5f - start) / (dock.bottom - start)).coerceIn(0f, 1f)
            val alpha = if (at < 0.5f) 0.85f * at / 0.5f else 0.85f + 0.15f * (at - 0.5f) / 0.5f
            assertPixel("fade at $at", pixels, x, y, Paper.base.copy(alpha = alpha).compositeOver(Paper.group))
        }
        for (y in dock.bottom.roundToInt() + 1 until pixels.height) assertPixel("below the dock", pixels, x, y, Paper.base)
    }

    @Test
    fun dockShadowIsWholeAtRestAndWhileTheDockFades() {
        val h = TabbedHandles(NavTabsStyle.Floating, count = 2)
        // Nothing but the page behind the dock, where the fade shows no change.
        h.rows = false
        h.barContent = 96.dp
        compose.showTabbed(h, PaltaAppearance.Paper)
        val dock = dock(h)
        fun assertShadow(label: String) {
            val pixels = compose.shot()
            val y = (dock.center.y + compose.px(8f)).toInt()
            assertDarker("$label, left of the dock", pixels, (dock.left - compose.px(2f)).toInt(), y, Paper.base)
            assertDarker("$label, right of the dock", pixels, (dock.right + compose.px(2f)).toInt(), y, Paper.base)
            assertDarker("$label, below the dock", pixels, dock.center.x.toInt(), (dock.bottom + compose.px(4f)).toInt(), Paper.base)
        }
        assertShadow("at rest")

        compose.mainClock.autoAdvance = false
        val rest = compose.runOnIdle { h.clearance }
        val travel = compose.px(12f + 96f + 12f + 48f) - rest
        compose.writePaused { h.selecting = true }
        compose.framesUntil("the dock starting to fade") { compose.runOnIdle { h.clearance } > rest + 0.05f * travel }
        // The bar shows from 70 ms of the 230 on; before that the dock is on its own and partly clear.
        check(compose.runOnIdle { h.clearance } < rest + 0.2f * travel) { "the dock is already gone" }
        assertShadow("while fading")
    }

    @Test
    fun glidesAndSelectionSwapsBuildNoPathsOrMasks() {
        val h = TabbedHandles(NavTabsStyle.Floating)
        h.rows = false
        FoundationDrawStats.maskBuilds = 0
        FoundationDrawStats.pathBuilds = 0
        compose.showTabbed(h)
        compose.drawFrame(h.view)
        assertTrue("masks built by the first draw", FoundationDrawStats.maskBuilds > 0)
        assertTrue("paths built by the first draw", FoundationDrawStats.pathBuilds > 0)

        compose.mainClock.autoAdvance = false
        fun assertNoBuilds(label: String, change: () -> Unit) {
            FoundationDrawStats.maskBuilds = 0
            FoundationDrawStats.pathBuilds = 0
            compose.writePaused(change)
            drawFrames(h, 45)
            assertEquals("masks built $label", 0, FoundationDrawStats.maskBuilds)
            assertEquals("paths built $label", 0, FoundationDrawStats.pathBuilds)
        }
        assertNoBuilds("gliding to the last tab") { h.selected = MediaTab.Schedules }
        assertNoBuilds("gliding back to the first") { h.selected = MediaTab.Tvs }
        assertNoBuilds("entering selection") { h.selecting = true }
        assertNoBuilds("leaving selection") { h.selecting = false }
    }

    @Test
    fun switchingStylesKeepsThePillOnItsTabAndLeavesNothingRunning() {
        val h = TabbedHandles(selected = MediaTab.Schedules)
        h.rows = false
        compose.showTabbed(h)
        compose.mainClock.autoAdvance = false
        repeat(2) { round ->
            for (style in listOf(NavTabsStyle.Floating, NavTabsStyle.Docked)) {
                val label = "round $round, $style"
                compose.writePaused { h.style = style }
                drawFrames(h, 2)
                val fill = if (style == NavTabsStyle.Docked) Carbon.colors.group else Carbon.colors.raised
                val pill = Carbon.accents.neutral.accentSoft.compositeOver(fill)
                val pixels = compose.shot()
                for (tab in h.tabs) {
                    val cell = compose.tabBounds(tab)
                    val color = if (tab == MediaTab.Schedules) pill else fill
                    assertPixel("$label: ${tab.label}", pixels, (cell.left + compose.px(4f)).toInt(), cell.center.y.toInt(), color)
                }
                val height = if (style == NavTabsStyle.Docked) 72f else 80f
                assertEquals("$label: clearance", compose.px(height + 48f), compose.runOnIdle { h.clearance }.toFloat(), 1f)
                assertFalse("$label: frames requested at rest", compose.framesPending())
            }
        }
        FoundationDrawStats.maskBuilds = 0
        compose.writePaused { h.selected = MediaTab.Tvs }
        drawFrames(h, 45)
        assertEquals("masks built by docked tabs after the dock left", 0, FoundationDrawStats.maskBuilds)
        assertEquals("callbacks from switching styles", emptyList<String>(), h.log)
    }
}
