package io.palta.ui.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.theme.PaltaAppearance
import kotlin.math.abs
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

private val Carbon = tokensOf(PaltaAppearance.Carbon).colors

/** One frame of the 230 ms swap, as a share of it, and the shares where the tabs are gone and the bar starts. */
private const val FrameShare = 16f / 230f
private const val TabsGone = 90f / 230f
private const val BarStarts = 70f / 230f

/** Frames that cover the whole swap and the ones around it. */
private const val SwapFrames = 22

/** Content height of a bar `48.dp` taller than docked tabs, and that bar's height with the navigation bar. */
private val TallContent = 96.dp
private const val TallBar = 12f + 96f + 12f + 48f

private fun slotHeight(style: NavTabsStyle) = if (style == NavTabsStyle.Docked) 72f + 48f else 80f + 48f

/** How far [actual] sits from [from] toward [to], read on the channel where the two differ most. */
private fun shareOf(actual: Int, from: Color, to: Color): Float {
    val start = from.toArgb()
    val end = to.toArgb()
    fun channel(argb: Int, shift: Int) = (argb shr shift) and 0xFF
    val shift = intArrayOf(0, 8, 16).maxBy { abs(channel(end, it) - channel(start, it)) }
    return (channel(actual, shift) - channel(start, shift)).toFloat() / (channel(end, shift) - channel(start, shift))
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class NavTabsSwapTest {
    @get:Rule val compose = createComposeRule()

    private val h = TabbedHandles()

    /** Shows the screen and pauses the clock once it has settled. */
    private fun show() {
        compose.showTabbed(h)
        compose.mainClock.autoAdvance = false
    }

    private fun frame() {
        compose.mainClock.advanceTimeByFrame()
        compose.waitForIdle()
    }

    private fun settle() = repeat(60) { frame() }

    private fun clearance() = compose.runOnIdle { h.clearance }

    /** How far the swap has come, read from the clearance, which a taller bar raises in step with it. */
    private fun progress(): Float {
        val tabs = compose.px(slotHeight(h.style))
        return (clearance() - tabs) / (compose.px(TallBar) - tabs)
    }

    /** Turns selection on or off and captures every frame of the swap, the one before it included. */
    private fun swapShots(selecting: Boolean): List<Pixels> {
        val before = compose.shot()
        compose.writePaused { h.selecting = selecting }
        return listOf(before) + List(SwapFrames) {
            frame()
            compose.shot()
        }
    }

    private fun assertSteps(label: String, shares: List<Float>, rising: Boolean, bound: Float) {
        shares.zipWithNext().forEachIndexed { index, (a, b) ->
            val step = if (rising) b - a else a - b
            assertTrue("$label moves by $step on frame ${index + 1}: $shares", step in -0.02f..bound)
        }
    }

    @Test
    fun tabsFadeOutBeforeTheBarFadesInAndBack() {
        h.solidIcons = true
        show()
        val cell = compose.tabBounds(MediaTab.Content)
        val icon = Offset(cell.center.x, cell.top + compose.px(18f))
        // Inside the bar's marker and left of the first cell.
        val marker = Offset(compose.px(20f), compose.hostBounds().height - compose.px(slotHeight(NavTabsStyle.Docked) / 2f + 24f))
        for (selecting in listOf(true, false)) {
            val shots = swapShots(selecting)
            val tabs = shots.map { shareOf(it[icon.x.toInt(), icon.y.toInt()], Carbon.group, Carbon.inkMuted) }
            val bar = shots.map { shareOf(it[marker.x.toInt(), marker.y.toInt()], Carbon.group, BarMarker) }
            val label = if (selecting) "entering" else "leaving"
            assertEquals("$label: tabs at the start", if (selecting) 1f else 0f, tabs.first(), 0.02f)
            assertEquals("$label: tabs at the end", if (selecting) 0f else 1f, tabs.last(), 0.02f)
            assertEquals("$label: bar at the start", if (selecting) 0f else 1f, bar.first(), 0.02f)
            assertEquals("$label: bar at the end", if (selecting) 1f else 0f, bar.last(), 0.02f)
            assertSteps("$label: tabs", tabs, rising = !selecting, bound = 16f / 90f + 0.03f)
            assertSteps("$label: bar", bar, rising = selecting, bound = 16f / 160f + 0.03f)
            for (i in shots.indices) {
                // At 70 ms the tabs have 0.22 of their alpha left; at 90 ms the bar has 0.125 of its own.
                if (tabs[i] > 0.25f) assertTrue("$label: bar at ${bar[i]} under tabs at ${tabs[i]}", bar[i] <= 0.02f)
                if (bar[i] > 0.15f) assertTrue("$label: tabs at ${tabs[i]} under a bar at ${bar[i]}", tabs[i] <= 0.02f)
            }
            val moving = shots.indices.count { tabs[it] in 0.02f..0.98f || bar[it] in 0.02f..0.98f }
            assertTrue("$label: the swap takes $moving frames", moving in 12..15)
        }
    }

    @Test
    fun equalHeightBarKeepsTheDockedSurfaceOpaque() {
        show()
        val y = (compose.hostBounds().height - compose.px(slotHeight(NavTabsStyle.Docked) - 6f)).roundToInt()
        for (selecting in listOf(true, false)) {
            swapShots(selecting).forEachIndexed { index, pixels ->
                assertPixel("surface on frame $index, selecting $selecting", pixels, 2, y, Carbon.group)
            }
        }
    }

    @Test
    fun tallerBarNeverShowsAHairlineBelowItsOwn() {
        h.barContent = TallContent
        show()
        val height = compose.hostBounds().height.roundToInt()
        val below = height - compose.px(TallBar).roundToInt() + compose.px(4f).roundToInt()
        fun surface(pixels: Pixels) = Color(pixels[2, height - 4])
        for (selecting in listOf(true, false)) {
            val shots = swapShots(selecting)
            val fills = shots.map { shareOf(it[2, height - 4], Carbon.base, Carbon.group) }
            // The docked surface is gone where the fill is lowest; the bar's own fade is on the far side of it.
            val lowest = fills.indices.minBy { fills[it] }
            val fading = fills.indices.filter { (if (selecting) it > lowest else it < lowest) && fills[it] in 0.2f..0.95f }
            assertTrue("frames with only the bar fading, selecting $selecting: $fills", fading.size >= 5)
            for (index in fading) {
                val expected = surface(shots[index])
                val lines = (below until height).filter { channelDistance(shots[index][2, it], expected) > 2 }
                assertEquals("rows off the bar's fill on frame $index, selecting $selecting", emptyList<Int>(), lines)
            }
        }
    }

    @Test
    fun clearanceTheListAndTheToastFollowTheSwapToATallerBar() {
        h.barContent = TallContent
        show()
        compose.writePaused { h.toasts.show(SuccessMessage, PaltaTone.Success, 60_000L) }
        val height = compose.hostBounds().height
        for (style in NavTabsStyle.entries) {
            compose.writePaused { h.style = style }
            settle()
            for (selecting in listOf(true, false)) {
                val label = "$style, selecting $selecting"
                val covered = mutableListOf(clearance())
                compose.writePaused { h.selecting = selecting }
                repeat(SwapFrames) {
                    frame()
                    covered += clearance()
                    // Whatever reads the clearance may do so in the same frame or the next one.
                    val range = covered.takeLast(2).let { it.min() - 2f..it.max() + 2f }
                    val list = compose.runOnIdle { h.list.layoutInfo.afterContentPadding } - compose.px(24f)
                    assertTrue("$label: the list clears $list px of $range", list in range)
                    val toast = compose.onNode(hasText(SuccessMessage)).fetchSemanticsNode().boundsInRoot
                    val under = height - toast.bottom - compose.px(16f)
                    assertTrue("$label: the toast clears $under px of $range", under in range)
                }
                val ends = listOf(slotHeight(style), TallBar).let { if (selecting) it else it.reversed() }
                assertEquals("$label: clearance before", compose.px(ends[0]), covered.first().toFloat(), 1f)
                assertEquals("$label: clearance after", compose.px(ends[1]), covered.last().toFloat(), 1f)
                val bound = compose.px(TallBar - slotHeight(style)) * FrameShare + 2f
                covered.zipWithNext().forEach { (a, b) ->
                    assertTrue("$label: clearance goes from $a to $b px in a frame", (if (selecting) b - a else a - b) in 0..bound.toInt())
                }
            }
        }
    }

    @Test
    fun outgoingBarBlocksTapsWhileItShowsAndLetsThemThroughOnceItIsGone() {
        h.barContent = TallContent
        show()
        for (style in NavTabsStyle.entries) {
            compose.writePaused {
                h.style = style
                h.selected = MediaTab.Tvs
                h.selecting = true
                h.log.clear()
            }
            // The bar covers the tabs, so they are measured before it arrives.
            frame()
            val target = compose.tabBounds(MediaTab.Schedules).center
            fun tap() = compose.tapAt(target)
            settle()
            tap()
            assertEquals("$style: a tap while the bar is up", listOf(BarAction), h.log)
            h.log.clear()

            compose.writePaused { h.selecting = false }
            compose.framesUntil("$style: the bar on its way out") { progress() <= 0.85f }
            compose.onAllNodes(hasContentDescription(BarAction)).assertCountEquals(0)
            tap()
            check(progress() > BarStarts) { "$style: the tap outlasted the bar, at ${progress()}" }
            assertEquals("$style: a tap on the outgoing bar", emptyList<String>(), h.log)

            compose.framesUntil("$style: the bar out of sight") { progress() < BarStarts - 0.01f }
            check(progress() > 0f && h.barsComposed == 1) { "$style: the swap was over at ${progress()}" }
            tap()
            assertEquals("$style: a tap once the bar is out of sight", listOf("select Schedules"), h.log)
            settle()
            assertEquals("$style: bars left composed", 0, h.barsComposed)
        }
    }

    @Test
    fun outgoingBarGivesUpFocusAndCannotTakeItBack() {
        show()
        compose.writePaused { h.selecting = true }
        settle()
        compose.enterKeyboardMode(h.modes)
        compose.runOnIdle { h.barFocus.requestFocus() }
        frame()
        assertTrue("the bar's action takes focus while selecting", h.barFocused)

        compose.writePaused { h.selecting = false }
        repeat(3) { frame() }
        assertEquals("the outgoing bar is still composed", 1, h.barsComposed)
        assertFalse("the outgoing bar kept focus", h.barFocused)
        compose.runOnIdle { h.barFocus.requestFocus() }
        frame()
        assertFalse("the outgoing bar took focus back", h.barFocused)
    }

    @Test
    fun tabsAreReachableOnlyWhileTheyShowAndAreStaying() {
        h.barContent = TallContent
        show()
        val target = compose.tabBounds(MediaTab.Schedules).center
        compose.writePaused { h.selecting = true }
        repeat(2) { frame() }
        check(progress() < BarStarts) { "the bar is already in at ${progress()}" }
        compose.tapAt(target)
        assertEquals("a tap on tabs that are leaving", emptyList<String>(), h.log)
        settle()

        compose.writePaused { h.selecting = false }
        val seen = mutableSetOf<Boolean>()
        repeat(SwapFrames) {
            frame()
            val at = progress()
            // One frame of slack around the point where the tabs start to show.
            if (at in TabsGone + 0.01f..0.99f || at < TabsGone - FrameShare) {
                val hidden = compose.tabsHidden(h)
                assertEquals("tabs hidden with the swap at $at", at > TabsGone, hidden)
                seen += hidden
            }
        }
        assertEquals("states seen on the way back", setOf(true, false), seen)
    }

    @Test
    fun selectionClearedMidFadeTurnsBackWithoutAJump() {
        h.barContent = TallContent
        show()
        compose.writePaused { h.selecting = true }
        compose.framesUntil("100 ms of the swap") { progress() >= 0.4f }
        val turn = progress()
        compose.writePaused { h.selecting = false }
        val back = listOf(turn) + List(SwapFrames) {
            frame()
            progress()
        }
        back.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("the swap jumps from $a to $b on frame ${index + 1}: $back", abs(b - a) <= FrameShare + 0.02f)
        }
        assertTrue("the swap went on to ${back.max()} from $turn", back.max() <= turn + FrameShare + 0.02f)
        assertEquals("the swap after turning back", 0f, back.last(), 0.01f)
        assertEquals("bars left composed", 0, h.barsComposed)
    }

    private fun assertBarSolid(label: String) {
        assertEquals("$label: clearance", compose.px(TallBar), clearance().toFloat(), 1f)
        val y = compose.hostBounds().height - compose.px(48f + 12f + 48f)
        assertPixel("$label: bar marker", compose.shot(), compose.px(20f).toInt(), y.toInt(), BarMarker)
    }

    private fun assertBarGone(label: String) {
        assertEquals("$label: bars composed", 0, h.barsComposed)
        assertEquals("$label: clearance", 0, clearance())
    }

    @Test
    fun withoutTabsTheBarComesAndGoesInOneFrame() {
        h.tabbed = false
        h.barContent = TallContent
        show()
        compose.writePaused { h.selecting = true }
        frame()
        assertBarSolid("one frame after the bar arrived")
        compose.writePaused { h.selecting = false }
        frame()
        assertBarGone("one frame after the bar left")
    }

    @Test
    fun tabsArrivingOrLeavingSnapTheSwap() {
        h.barContent = TallContent
        show()
        compose.writePaused { h.selecting = true }
        settle()

        compose.writePaused {
            h.tabbed = false
            h.selecting = false
        }
        frame()
        assertBarGone("tabs and bar leaving together")

        compose.writePaused {
            h.tabbed = true
            h.selecting = true
        }
        frame()
        assertBarSolid("tabs and bar arriving together")
        settle()

        compose.writePaused { h.selecting = false }
        compose.framesUntil("the bar on its way out") { progress() <= 0.8f }
        compose.writePaused { h.tabbed = false }
        frame()
        assertBarGone("tabs leaving while the bar fades")
        frame()
        assertFalse("the dropped swap still waits for frames", compose.framesPending())
    }
}
