package io.palta.ui.components

import android.content.Context
import android.content.res.Configuration
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.ScopeRecorder
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.feedbackConstant
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.observeCompositions
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import java.util.Locale
import kotlin.math.floor
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val Label = "Volume"

/** Track length of a slider with no icon in the `288.dp` host: `16.dp` stays free at both ends. */
private const val Track = 256f

/** Where the thumb's middle rests at the start, the middle and the end of [Track]. */
private const val AtStart = 12f
private const val AtMiddle = 128f
private const val AtEnd = 244f

private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Group = Carbon.colors.group
private val TrackOn = Carbon.accents.neutral.switchTrackOn

private fun Color.at(alpha: Float, over: Color): Color = copy(alpha = alpha).compositeOver(over)

/**
 * Samples the slider drawn in [pixels] at [row], its track starting [startDp] in from the row's left
 * and ending [endDp] before its right, at [dp] pixels per dp. The track's middle is `24.dp` above the
 * row's bottom. [thumb] tells the thumb from a neutral Carbon fill.
 */
internal class SliderProbe(
    private val pixels: Pixels,
    private val row: IntRect,
    private val dp: Float,
    startDp: Float = 16f,
    endDp: Float = 16f,
) {
    private val left = row.left + (startDp * dp).roundToInt()
    private val middle = row.bottom - (24 * dp).roundToInt()

    /** The track's length in dp. */
    val length = (row.right - (endDp * dp).roundToInt() - left) / dp

    /** The pixel [x] dp from the track's left end and [y] dp below its middle. */
    fun at(x: Float, y: Float = 0f): Int = pixels[left + floor(x * dp).toInt(), middle + floor(y * dp).toInt()]

    /** The thumb in dp from the track's left end, or null while less than `4.dp` of it shows. */
    val thumb: ThumbSpan?
        get() = pixels.thumbOnRow(middle, Carbon.colors.switchThumb, TrackOn, from = row.left, until = row.right)
            ?.let { ThumbSpan((it.center - left) / dp, it.width / dp) }
            ?.takeIf { it.width >= 4f }
}

/** Adds every haptic constant performed on it to [haptics]. */
private class HapticView(context: Context, private val haptics: MutableList<Int>) : View(context) {
    override fun performHapticFeedback(feedbackConstant: Int): Boolean = haptics.add(feedbackConstant)

    override fun performHapticFeedback(feedbackConstant: Int, flags: Int): Boolean = haptics.add(feedbackConstant)
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SliderGestureTest {
    @get:Rule val compose = createComposeRule()

    /** The slider's callbacks in the order they came: `change 75`, `finish 75`. */
    private val log = mutableListOf<String>()

    private var value by mutableStateOf<Int?>(50)
    private var range by mutableStateOf(0..100)
    private var step by mutableStateOf(25)
    private var enabled by mutableStateOf(true)
    private var shown by mutableStateOf(true)
    private var direction by mutableStateOf(LayoutDirection.Ltr)

    /** Whether the caller keeps what `onValueChange` hands it, or leaves [value] as it is. */
    private var keepsChanges = true

    /** Whether a parent takes every pointer event before the slider sees it. */
    private var parentSteals = false

    /** The platform's touch slop in dp, read where [HostedSlider] is composed. */
    private var slopDp = Float.NaN

    private fun px(dp: Float) = dp * compose.density.density

    @Composable
    private fun LoggedSlider(modifier: Modifier = Modifier) = Slider(
        value,
        {
            log += "change $it"
            if (keepsChanges) value = it
        },
        Label,
        modifier,
        onValueChangeFinished = { log += "finish $it" },
        valueRange = range,
        step = step,
        enabled = enabled,
    )

    /** The slider at the top of a `288 x 120.dp` box in Carbon's `group`. */
    @Composable
    private fun HostedSlider() {
        slopDp = with(LocalDensity.current) { LocalViewConfiguration.current.touchSlop.toDp().value }
        CompositionLocalProvider(LocalLayoutDirection provides direction) {
            val parent = Modifier.pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent(PointerEventPass.Initial)
                        if (parentSteals) event.changes.forEach { it.consume() }
                    }
                }
            }
            Box(Modifier.testTag(Host).size(288.dp, 120.dp).background(PaltaTheme.colors.group).then(parent)) {
                if (shown) LoggedSlider()
            }
        }
    }

    private fun show() {
        compose.setContent { PaltaTheme { HostedSlider() } }
        compose.waitForIdle()
    }

    /** The point on the track [x] dp from its left end and [y] dp below its middle. */
    private fun track(x: Float, y: Float = 0f) = Offset(px(16f + x), px(56f + y))

    private fun touch(block: TouchInjectionScope.() -> Unit) {
        compose.onNodeWithTag(Host).performTouchInput(block)
        compose.waitForIdle()
    }

    private fun moveBy(x: Float, y: Float = 0f) = touch { moveBy(Offset(px(x), px(y))) }

    private fun probe(): SliderProbe {
        val row = compose.rectIn(Host, compose.onNodeWithContentDescription(Label))
        return SliderProbe(compose.onNodeWithTag(Host).pixels(), row, compose.density.density)
    }

    private fun thumb(): ThumbSpan = checkNotNull(probe().thumb) { "no thumb on the track" }

    private fun assertRejected(range: IntRange, step: Int) {
        compose.compositionError { PaltaTheme { Slider(50, {}, Label, valueRange = range, step = step) } }
    }

    @Test
    fun zeroStepThrows() = assertRejected(0..100, step = 0)

    @Test
    fun negativeStepThrows() = assertRejected(0..100, step = -5)

    @Test
    fun rangeOfOneValueThrows() = assertRejected(50..50, step = 1)

    @Test
    fun stepThatMissesTheEndOfTheRangeThrows() = assertRejected(0..100, step = 30)

    @Test
    fun rangeWiderThanAnIntReachesItsEnd() {
        range = -2_000_000_000..2_000_000_000
        step = 1_000_000_000
        value = 0
        show()
        assertEquals("thumb at the middle of the range", AtMiddle, thumb().center, 0.5f)
        touch { click(track(AtEnd)) }
        assertEquals(listOf("change 2000000000", "finish 2000000000"), log)
    }

    @Test
    fun tapCommitsTheNearestStepOnce() {
        value = 0
        show()
        touch { click(track(134f)) }
        assertEquals("a tap 6.dp past the middle", listOf("change 50", "finish 50"), log)
        assertEquals("thumb after the tap", AtMiddle, thumb().center, 0.5f)
    }

    @Test
    fun touchBandIs48DpTallAndLeavesTheLabelLineAlone() {
        value = 0
        show()
        touch { click(track(AtMiddle, y = -30f)) }
        assertEquals("a tap on the label line", emptyList<String>(), log)
        for (y in listOf(-21f, 21f)) {
            touch { click(track(AtMiddle, y)) }
            assertEquals("a tap $y dp from the track's middle", listOf("change 50", "finish 50"), log)
            compose.runOnIdle {
                value = 0
                log.clear()
            }
        }
    }

    @Test
    fun verticalAndDiagonalDragsScrollTheListAndChangeNothing() {
        val list = LazyListState()
        compose.setContent {
            PaltaTheme {
                LazyColumn(Modifier.testTag(Host).size(288.dp, 300.dp), state = list) {
                    item { LoggedSlider() }
                    items(20) { ListRow("Row $it") }
                }
            }
        }
        for (sideways in listOf(0f, 4f)) {
            val label = "a drag $sideways dp sideways for every 10.dp up"
            touch { down(track(200f)) }
            compose.mainClock.advanceTimeBy(500)
            assertEquals("$label: while held in place", emptyList<String>(), log)
            repeat(6) { moveBy(-sideways, -10f) }
            val scrolled = compose.runOnIdle { list.firstVisibleItemIndex > 0 || list.firstVisibleItemScrollOffset > px(30f) }
            assertTrue("$label did not scroll the list", scrolled)
            touch {
                advanceEventTime(300)
                up()
            }
            assertEquals(label, emptyList<String>(), log)
            compose.runOnIdle { list.requestScrollToItem(0) }
            compose.waitForIdle()
        }
    }

    @Test
    fun verticalAndDiagonalDragsWithNothingToScrollChangeNothing() {
        show()
        val past = slopDp + 4f
        for ((x, y) in listOf(0f to 120f, past to 2 * past)) {
            // Starts above the track's middle, so the diagonal drag also lifts inside the touch band.
            touch { down(track(200f, y = -12f)) }
            repeat(4) { moveBy(x / 4, y / 4) }
            touch { up() }
            assertEquals("a drag $x dp sideways and $y dp down", emptyList<String>(), log)
        }
    }

    @Test
    fun sliderInAHorizontalScrollerIsLaidOut() {
        compose.setContent { PaltaTheme { Row(Modifier.horizontalScroll(rememberScrollState())) { LoggedSlider() } } }
        compose.onNodeWithContentDescription(Label).assertIsDisplayed()
    }

    @Test
    fun dragFromTheThumbKeepsTheFingersOffsetFromIt() {
        step = 1
        show()
        touch { down(track(AtMiddle - 20f)) }
        val totalDrag = 40f
        repeat(4) { moveBy(10f) }
        // The distance it took to tell a drag from a tap does not move the thumb.
        val moved = thumb().center
        assertEquals(
            "the thumb is at $moved dp after a $totalDrag dp drag from $AtMiddle dp with a slop of $slopDp dp",
            AtMiddle + totalDrag - slopDp,
            moved,
            0.5f,
        )
        moveBy(20f)
        assertEquals("thumb 20.dp later", moved + 20f, thumb().center, 0.5f)

        assertTrue("a drag finished before its release: $log", log.isNotEmpty() && log.all { it.startsWith("change") })
        val last = log.last().removePrefix("change ")
        touch { up() }
        assertEquals("finishes after the release", listOf("finish $last"), log.filter { it.startsWith("finish") })
    }

    @Test
    fun dragAwayFromTheThumbOrFromUnknownBringsTheThumbUnderTheFinger() {
        show()
        for (from in listOf(0, null)) {
            compose.runOnIdle {
                value = from
                log.clear()
            }
            touch { down(track(200f)) }
            moveBy(4f)
            assertEquals("from $from: inside the touch slop", emptyList<String>(), log)
            val still = probe().thumb
            if (from == null) assertNull("a thumb inside the touch slop", still)
            else assertTrue("the thumb left the start inside the touch slop", checkNotNull(still).center <= AtStart + 2.5f)
            moveBy(20f)
            assertEquals("from $from: thumb under the finger", 224f, thumb().center, 0.6f)
            touch { up() }
        }
    }

    @Test
    fun valuesArrivingMidDragWaitForTheRelease() {
        step = 1
        keepsChanges = false
        show()
        for (reported in listOf(0, null)) {
            compose.runOnIdle {
                value = 50
                log.clear()
            }
            touch { down(track(AtMiddle)) }
            repeat(3) { moveBy(10f) }
            val dragged = thumb().center
            compose.runOnIdle { value = reported }
            assertEquals("thumb once the caller reports $reported", dragged, thumb().center, 0.3f)
            moveBy(10f)
            assertEquals("thumb 10.dp later", dragged + 10f, thumb().center, 0.5f)
            val changes = log.map { it.removePrefix("change ").toInt() }
            assertEquals("each step on the way, once", changes.distinct().sorted(), changes)

            touch { up() }
            if (reported == null) {
                assertNull("a thumb is left after the release with no value", probe().thumb)
            } else {
                assertEquals("thumb after the release", AtStart, thumb().center, 0.5f)
            }
        }
    }

    /** Puts the thumb back at the middle and drags it right by `40.dp`, leaving the finger down. */
    private fun startDrag() {
        compose.runOnIdle {
            value = 50
            log.clear()
        }
        touch { down(track(AtMiddle)) }
        repeat(4) { moveBy(10f) }
        assertTrue("the drag changed nothing", log.isNotEmpty())
    }

    @Test
    fun dragTakenByAParentOrTheSystemFinishesOnce() {
        step = 1
        show()
        for (thief in listOf("parent", "system")) {
            startDrag()
            val expected = log + log.last().replace("change", "finish")
            if (thief == "parent") {
                parentSteals = true
                moveBy(10f)
                moveBy(10f)
                touch { up() }
                parentSteals = false
            } else {
                touch { cancel() }
            }
            assertEquals("a drag taken by the $thief", expected, log)
        }
    }

    @Test
    fun dragEndedByDisablingOrRemovingTheSliderNeverFinishes() {
        step = 1
        show()
        for (end in listOf("disabled", "removed")) {
            startDrag()
            val expected = log.toList()
            compose.runOnIdle {
                enabled = end != "disabled"
                shown = end != "removed"
            }
            compose.waitForIdle()
            touch {
                moveBy(Offset(px(10f), 0f))
                up()
            }
            assertEquals("a slider $end mid-drag", expected, log)
            compose.runOnIdle {
                enabled = true
                shown = true
            }
        }
    }

    @OptIn(ExperimentalComposeRuntimeApi::class)
    @Test
    fun dragInsideOneStepMovesTheThumbWithoutRecomposing() {
        val recorder = ScopeRecorder()
        var ready by mutableStateOf(false)
        compose.waitForIdle()
        val handles = observeCompositions(recorder)
        try {
            compose.setContent {
                if (ready) {
                    PaltaTheme {
                        recorder.beginLeaves()
                        HostedSlider()
                        recorder.endLeaves()
                    }
                }
            }
            compose.runOnIdle { ready = true }
            compose.waitForIdle()
            touch { down(track(AtMiddle)) }
            moveBy(slopDp + 2f)
            recorder.settle()
            val before = thumb().center

            recorder.resetCounts()
            repeat(8) { moveBy(1f) }
            assertEquals("scopes entered inside one step", 0, recorder.leafEntries)
            assertEquals("changes inside one step", emptyList<String>(), log)
            assertEquals("thumb after 8.dp", before + 8f, thumb().center, 0.5f)

            moveBy(40f)
            assertEquals("changes past the next step", listOf("change 75"), log)
            assertTrue("the recorder does not see the slider recompose", recorder.leafEntries > 0)
        } finally {
            handles.forEach { it.dispose() }
        }
    }

    @Test
    fun rtlMirrorsTheFillAndTheDrag() {
        value = 25
        direction = LayoutDirection.Rtl
        show()
        val probe = probe()
        val rest = Carbon.colors.meterTrack.compositeOver(Group)
        assertColor("fill at the right end", probe.at(Track - 6f), TrackOn)
        assertColor("track at the left end", probe.at(6f), rest)

        val center = thumb().center
        touch { down(track(center)) }
        moveBy(-10f)
        moveBy(-60f)
        assertEquals("a drag to the left", listOf("change 50"), log)
    }

    /** Drags right by [dp] in `4.dp` moves, each shorter than a step of twenty. */
    private fun creep(dp: Int) = repeat(dp / 4) { moveBy(4f) }

    @Test
    fun hapticsTickAtTheEndsAndOnEachStepOnlyUpToTwentySteps() {
        val haptics = mutableListOf<Int>()
        range = 0..20
        step = 1
        value = 10
        compose.setContent {
            val view = LocalView.current
            PaltaTheme {
                CompositionLocalProvider(LocalView provides remember { HapticView(view.context, haptics) }) { HostedSlider() }
            }
        }
        val tick = PaltaHaptic.Tick.feedbackConstant()
        val segment = PaltaHaptic.SegmentTick.feedbackConstant()

        touch { down(track(AtMiddle)) }
        creep(136)
        assertEquals("changes over 20 steps", (11..20).map { "change $it" }, log)
        assertEquals("haptics from 10 to 20 over 20 steps", List(9) { segment } + tick, haptics)
        touch { up() }

        compose.runOnIdle {
            range = 0..21
            value = 10
            haptics.clear()
        }
        compose.waitForIdle()
        touch { down(track(AtMiddle - 6f)) }
        creep(140)
        assertEquals("haptics from 10 to 21 over 21 steps", listOf(tick), haptics)
        repeat(66) { moveBy(-4f) }
        assertEquals("value at the other end", 0, value)
        assertEquals("haptics from 21 back to 0", listOf(tick, tick), haptics)
    }

    @Test
    fun heldThumbWidensAndStaysOnTheTrackAtBothEnds() {
        show()
        touch { down(track(AtMiddle)) }
        repeat(14) { moveBy(10f) }
        val end = thumb()
        assertEquals("held thumb's width at the end", 28f, end.width, 0.5f)
        assertEquals("held thumb's right side at the end", Track, end.end, 0.5f)
        repeat(26) { moveBy(-10f) }
        val start = thumb()
        assertEquals("held thumb's width at the start", 28f, start.width, 0.5f)
        assertEquals("held thumb's left side at the start", 0f, start.start, 0.5f)
        touch { up() }
        assertEquals("thumb's width after the release", 24f, thumb().width, 0.5f)
    }

    /**
     * On the track's middle row in [host], the fill of the slider [label] at its last value starts [startDp] and
     * its thumb ends [endDp] from the sides of [host], and its label starts with the track.
     */
    private fun assertTrackSpans(host: String, label: String, startDp: Float, endDp: Float, surface: Color) {
        val pixels = compose.onNodeWithTag(host).pixels()
        val y = compose.rectIn(host, compose.onNodeWithContentDescription(label)).bottom - px(24f).roundToInt()
        // Starts inside the surface's rim.
        val rim = px(4f).roundToInt()
        val middle = pixels.width / 2
        val start = checkNotNull(pixels.inkColumn(y..y, rim, middle, surface)) { "$label has no fill" }
        val end = checkNotNull(pixels.inkColumn(y..y, pixels.width - 1 - rim, middle, surface)) { "$label has no thumb" }
        assertNear("$label fill start in $host", px(startDp).roundToInt(), start, tolerance = 2)
        assertNear("$label thumb end in $host", px(endDp).roundToInt(), pixels.width - 1 - end, tolerance = 2)
        assertNear("$label text start in $host", px(startDp).roundToInt(), compose.textBoundsIn(host, label).left)
    }

    @Test
    fun slidersInASectionAre80DpRowsWithHairlinesFromTheirText() {
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp)) {
                    Section {
                        ListRow("Output", value = "HDMI 1")
                        Slider(100, {}, Label)
                        Slider(100, {}, "Brightness", leadingIcon = PaltaIcons.Sun)
                        ListRow("Applied level", Modifier.testTag("after"), value = "40%")
                    }
                }
            }
        }
        compose.waitForIdle()
        val pixels = compose.onNodeWithTag(Host).pixels()
        val hairline = Carbon.colors.hairline.compositeOver(Group)
        for ((label, inset) in listOf(Label to 16f, "Brightness" to 54f)) {
            val row = compose.rectIn(Host, compose.onNodeWithContentDescription(label))
            assertEquals("$label height", px(80f), row.height.toFloat(), 1f)
            assertPixel("hairline over $label", pixels, px(inset + 1f).roundToInt(), row.top, hairline)
            assertPixel("before the hairline over $label", pixels, px(inset - 2f).roundToInt(), row.top, Group)
            assertTrackSpans(Host, label, inset, 16f, Group)
        }
        val after = compose.rectIn(Host, compose.onNodeWithTag("after"))
        assertPixel("hairline under the last slider", pixels, after.center.x, after.top, hairline)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun slidersInASheetStartAndEndAtItsPadding() {
        val h = OverlayHandles()
        compose.setContent {
            PaltaTheme {
                RowOverlay.Sheet.Show(visible = true, h) {
                    Slider(100, {}, Label)
                    Slider(100, {}, "Brightness", leadingIcon = PaltaIcons.Sun)
                }
            }
        }
        compose.waitForIdle()
        assertTrackSpans(PlaneTag, Label, 20f, 20f, Carbon.colors.raised)
        assertTrackSpans(PlaneTag, "Brightness", 58f, 20f, Carbon.colors.raised)
    }

    @Test
    fun paperOutlinesTheThumbInsideItsEdgeAndCarbonDoesNot() {
        val looks = listOf(PaltaAppearance.Paper, PaltaAppearance.Carbon)
        compose.setContent {
            Column {
                for (look in looks) {
                    PaltaTheme(look) {
                        Box(Modifier.testTag("$look").width(288.dp).background(PaltaTheme.colors.group)) { Slider(50, {}, "$look") }
                    }
                }
            }
        }
        compose.waitForIdle()
        for (look in looks) {
            val theme = tokensOf(look)
            val row = compose.rectIn("$look", compose.onNodeWithContentDescription("$look"))
            val probe = SliderProbe(compose.onNodeWithTag("$look").pixels(), row, compose.density.density)
            val edge = if (look == PaltaAppearance.Paper) theme.accents.neutral.switchTrackOn else theme.colors.switchThumb
            assertColor("$look thumb edge at its right", probe.at(AtMiddle + 11.2f), edge)
            assertColor("$look thumb edge at its top", probe.at(AtMiddle, -11.2f), edge)
            assertColor("$look thumb inside the edge", probe.at(AtMiddle + 9.5f), theme.colors.switchThumb)
        }
    }

    /** The slider in [Host] shows [text], ending where its track ends. */
    private fun assertReadout(text: String) =
        assertEquals("end of $text", px(16f + Track), compose.textBoundsIn(Host, text).right.toFloat(), 1f)

    @Test
    fun valueOutsideTheRangeKeepsItsTextWhileTheThumbStopsAtTheEnd() {
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.group)) {
                    Slider(value, {}, Label, valueText = { "$it%" })
                }
            }
        }
        for ((next, center) in listOf(130 to AtEnd, -20 to AtStart)) {
            compose.runOnIdle { value = next }
            compose.waitForIdle()
            assertEquals("thumb at $next", center, thumb().center, 0.5f)
            assertReadout("$next%")
        }
    }

    @Test
    fun defaultTextGroupsDigitsForTheLocale() {
        compose.setContent {
            val configuration = Configuration(LocalConfiguration.current).apply { setLocale(Locale.GERMANY) }
            CompositionLocalProvider(LocalConfiguration provides configuration) {
                PaltaTheme { Box(Modifier.testTag(Host).width(288.dp)) { Slider(1500, {}, Label, valueRange = 0..2000) } }
            }
        }
        compose.waitForIdle()
        assertReadout("1.500")
    }

    private fun assertThumbShadow(expected: Boolean) {
        val under = probe().at(AtMiddle, 12.6f)
        assertEquals("a shadow just under the thumb", expected, channelDistance(under, Group) > 2)
    }

    @Test
    fun disabledSliderIsFadedCastsNoShadowAndIgnoresTouch() {
        show()
        assertThumbShadow(expected = true)
        compose.runOnIdle { enabled = false }
        compose.waitForIdle()
        assertThumbShadow(expected = false)
        val probe = probe()
        assertColor("disabled fill", probe.at(40f), TrackOn.at(0.4f, Group))
        assertColor("disabled thumb", probe.at(AtMiddle), Carbon.colors.switchThumb.at(0.4f, Group))

        touch { click(track(AtEnd)) }
        touch { down(track(AtMiddle)) }
        repeat(6) { moveBy(10f) }
        touch { up() }
        assertEquals("callbacks while disabled", emptyList<String>(), log)
    }

    @Test
    fun unknownValueIsAHollowTrackUntilATapSetsOne() {
        value = null
        show()
        val unknown = probe()
        assertNull("a thumb with no value", unknown.thumb)
        for (x in listOf(40f, 216f)) {
            assertColor("outline at $x dp", unknown.at(x, -2.65f), Carbon.colors.inkMuted)
            assertColor("inside the outline at $x dp", unknown.at(x), Group)
        }

        touch { click(track(AtMiddle)) }
        assertEquals(listOf("change 50", "finish 50"), log)
        assertEquals("thumb after the tap", AtMiddle, thumb().center, 0.5f)
        val known = probe()
        assertColor("fill before the thumb", known.at(40f), TrackOn)
        assertColor("track after the thumb", known.at(216f), Carbon.colors.meterTrack.compositeOver(Group))
    }
}
