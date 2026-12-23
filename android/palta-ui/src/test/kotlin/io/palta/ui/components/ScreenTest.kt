package io.palta.ui.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.BringIntoViewSpec
import androidx.compose.foundation.gestures.LocalBringIntoViewSpec
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.ResolvedTextDirection
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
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
    private val overlay = OverlayHandles()
    private val toasts = ToastHostState()
    private var sheetVisible by mutableStateOf(false)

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

    /** The Boxes screen with the pair sheet and a toast host over it, as the gallery's boxes route has them. */
    private fun showWithSheet() = show {
        HostProbe(overlay)
        BoxesScreen(h)
        SpecimenSheet(SheetSpecimen.Pair, sheetVisible, overlay)
        ToastHost(toasts, Modifier.fillMaxSize())
    }

    /** Reports a keyboard [ime] tall to the page and, while the sheet's window is up, to that window too. */
    private fun keyboard(ime: Dp) {
        val insets = PhoneInsets.copy(ime = ime)
        compose.runOnIdle {
            dispatchInsets(h.view, insets)
            if (overlay.view?.isAttachedToWindow == true) dispatchInsets(overlay.window.decorView, insets)
            Snapshot.sendApplyNotifications()
        }
        compose.waitForIdle()
    }

    /** Shows or hides the sheet and waits until its window is up or gone. */
    private fun sheet(visible: Boolean) {
        compose.runOnIdle { sheetVisible = visible }
        compose.waitForIdle()
        check(shownDialogs() == if (visible) 1 else 0) { "the sheet window is not ${if (visible) "up" else "gone"}" }
    }

    private fun assertBar(label: String, expected: Rect) {
        val bar = bar()
        assertEquals("$label: bar top", expected.top, bar.top, 1f)
        assertEquals("$label: bar bottom", expected.bottom, bar.bottom, 1f)
    }

    @Test
    fun keyboardOpenedFromASheetLeavesTheBarTheListAndTheToastInPlace() {
        showWithSheet()
        val height = bounds(hasTestTag(Host)).height
        val rest = bar()
        val registry = checkNotNull(overlay.registry) { "no overlay registry on the Activity" }
        val barHeight = registry.bars.single().height
        compose.scrollToEnd(h.list)
        val end = h.list.lastItemBottom()

        sheet(visible = true)
        keyboard(300.dp)
        assertBar("keyboard opened from the sheet", rest)
        assertEquals("ScreenBar height with the sheet's keyboard", barHeight, registry.bars.single().height)
        compose.scrollToEnd(h.list)
        assertEquals("last item bottom with the sheet's keyboard", end, h.list.lastItemBottom())

        compose.runOnIdle { toasts.show(SuccessMessage, PaltaTone.Success, 60_000L) }
        compose.waitForIdle()
        val window = compose.dialogRoot().fetchSemanticsNode().size.height
        val toast = compose.onNode(hasText(SuccessMessage) and hasAnyAncestor(isDialog())).fetchSemanticsNode().boundsInRoot
        assertEquals("toast bottom in the sheet window", window - px(300f + 28f), toast.bottom, 1f)
        // The toast's layer shares the bar's traversal index; it has to be gone before bar() reads again.
        compose.runOnIdle { toasts.dismissCurrent() }
        compose.waitForIdle()

        // The sheet's window goes while the keyboard is still on screen.
        sheet(visible = false)
        keyboard(300.dp)
        assertBar("sheet gone with the keyboard up", rest)
        keyboard(150.dp)
        assertBar("sheet gone with the keyboard hiding", rest)
        keyboard(0.dp)
        assertBar("keyboard closed", rest)

        keyboard(300.dp)
        val raised = bar()
        assertEquals("bar height over a keyboard the screen opened", px(12f + 48f + 12f + 300f), raised.height, 1f)
        assertEquals("bar bottom over a keyboard the screen opened", height, raised.bottom, 1f)
    }

    @Test
    fun keyboardOpenUnderASheetFallsWithItButNeverRisesAgain() {
        showWithSheet()
        val height = bounds(hasTestTag(Host)).height
        fun assertBarHeight(label: String, dp: Float) {
            val bar = bar()
            assertEquals("$label: bar height", px(dp), bar.height, 1f)
            assertEquals("$label: bar bottom", height, bar.bottom, 1f)
        }

        keyboard(300.dp)
        assertBarHeight("keyboard opened from the screen", 12f + 48f + 12f + 300f)
        sheet(visible = true)
        keyboard(300.dp)
        assertBarHeight("sheet opened over the keyboard", 12f + 48f + 12f + 300f)
        keyboard(150.dp)
        assertBarHeight("keyboard falling under the sheet", 12f + 48f + 12f + 150f)
        keyboard(300.dp)
        assertBarHeight("keyboard rising again under the sheet", 12f + 48f + 12f + 150f)
        keyboard(0.dp)
        assertBarHeight("keyboard closed under the sheet", 12f + 48f + 12f + 48f)
        keyboard(300.dp)
        assertBarHeight("keyboard reopened from the sheet", 12f + 48f + 12f + 48f)
    }

    private var layouts = 0

    /** Counts in [layouts] each layout pass that lays out the node it modifies or one of its ancestors. */
    private val layoutProbe = Modifier.onGloballyPositioned { layouts++ }

    /** A screen with one list row and, with [withBar], a bar button, both counting their layout passes. */
    @Composable
    private fun ProbedScreen(withBar: Boolean) {
        h.view = LocalView.current
        val list = rememberLazyListState().also { h.list = it }
        Screen(
            title = "Boxes",
            listState = list,
            bottomBar = if (withBar) {
                { Button("Pair a box", onClick = {}, modifier = Modifier.weight(1f).then(layoutProbe)) }
            } else {
                null
            },
        ) {
            item(key = "row") { Box(layoutProbe.fillMaxWidth().height(64.dp)) }
        }
    }

    @Test
    fun sheetOpenedAndClosedWithNoKeyboardLaysOutNothingOnTheScreen() {
        var withBar by mutableStateOf(false)
        show {
            HostProbe(overlay)
            ProbedScreen(withBar)
            SpecimenSheet(SheetSpecimen.Pair, sheetVisible, overlay)
        }
        for (bar in listOf(false, true)) {
            val label = if (bar) "with a bar" else "without a bar"
            compose.runOnIdle { withBar = bar }
            compose.waitForIdle()
            layouts = 0
            keyboard(300.dp)
            keyboard(0.dp)
            assertTrue("layout passes while the screen's keyboard opened and closed $label: $layouts", layouts > 0)

            layouts = 0
            sheet(visible = true)
            assertEquals("layout passes while the sheet opened $label", 0, layouts)
            sheet(visible = false)
            assertEquals("layout passes while the sheet closed $label", 0, layouts)
        }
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

    /**
     * Moves focus down a list longer than the screen, on into the bar at the bottom, and back up from the last row.
     * Every focused item has to stay 4.dp below the header and 24.dp above that bar, which leaves room for a focus ring
     * drawn outside the item and for the fade above floating tabs. [inBar] matches what takes focus in the bar.
     */
    private fun assertFocusedRowsClearTheBars(
        inBar: SemanticsMatcher,
        bottomBar: (@Composable RowScope.() -> Unit)? = null,
        navTabs: (@Composable () -> Unit)? = null,
    ) {
        val modes = InputModes()
        lateinit var focus: FocusManager
        show {
            h.view = LocalView.current
            modes.manager = LocalInputModeManager.current
            focus = LocalFocusManager.current
            Screen(title = "Boxes", bottomBar = bottomBar, navTabs = navTabs) {
                items(20) {
                    // Box 2 scrolls into view on the way up and Box 17 on the way down.
                    if (it == 2 || it == 17) Button("Box $it", onClick = {}) else ListRow("Box $it", onClick = {})
                }
            }
        }
        val top = header().bottom + px(4f)
        val bottom = bar().top - px(24f)
        fun move(direction: FocusDirection) {
            compose.runOnIdle { focus.moveFocus(direction) }
            compose.waitForIdle()
        }
        fun assertClear(index: Int, heading: String) {
            compose.onNode(isFocused()).assert(hasText("Box $index")) { "Box $index has no focus going $heading" }
            val item = bounds(isFocused())
            assertTrue("Box $index going $heading starts at ${item.top}, above $top", item.top >= top - 1f)
            assertTrue("Box $index going $heading ends at ${item.bottom}, below $bottom", item.bottom <= bottom + 1f)
        }

        compose.enterKeyboardMode(modes)
        compose.onNode(hasText("Box 0")).requestFocus()
        assertClear(0, "down")
        for (index in 1..19) {
            move(FocusDirection.Down)
            assertClear(index, "down")
        }
        move(FocusDirection.Down)
        compose.onNode(isFocused()).assert(inBar) { "focus did not move from the last row into the bar" }

        compose.onNode(hasText("Box 19")).requestFocus()
        assertClear(19, "up")
        for (index in 18 downTo 0) {
            move(FocusDirection.Up)
            assertClear(index, "up")
        }
    }

    @Test
    fun focusedRowsStayClearOfFloatingTabs() {
        val tabs = TabbedHandles(NavTabsStyle.Floating)
        assertFocusedRowsClearTheBars(
            inBar = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab),
            navTabs = { MediaTabs(tabs) },
        )
    }

    @Test
    fun focusedRowsStayClearOfTheBottomBar() = assertFocusedRowsClearTheBars(
        inBar = hasText("Pair a box"),
        bottomBar = { Button("Pair a box", onClick = {}, modifier = Modifier.weight(1f)) },
    )

    @Test
    fun scrollerInsideTheListKeepsTheSpecSetAroundTheScreen() {
        val containers = mutableSetOf<Float>()
        val around = object : BringIntoViewSpec {
            override fun calculateScrollDistance(offset: Float, size: Float, containerSize: Float): Float {
                containers += containerSize
                return super.calculateScrollDistance(offset, size, containerSize)
            }
        }
        val scroll = ScrollState(0)
        show {
            h.view = LocalView.current
            CompositionLocalProvider(LocalBringIntoViewSpec provides around) {
                Screen(title = "Boxes", bottomBar = { Button("Pair a box", onClick = {}) }) {
                    item {
                        Row(Modifier.width(200.dp).horizontalScroll(scroll)) {
                            repeat(4) { Box(Modifier.testTag("cell $it").size(100.dp, 48.dp).focusable()) }
                        }
                    }
                }
            }
        }
        compose.onNodeWithTag("cell 1").requestFocus()
        compose.waitForIdle()
        compose.runOnIdle {
            assertTrue("the spec around the screen saw containers $containers", px(200f) in containers)
            assertEquals("scroll to a cell already in view", 0, scroll.value)
        }
    }

    @Test
    fun scrollingAndTheKeyboardRecomposeNothing() {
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

        repeat(50) { compose.scrollList(h.list, 10f) }
        assertTrue("the list scrolled", h.list.firstVisibleItemIndex > 0 || h.list.firstVisibleItemScrollOffset >= 499)
        assertEquals("scope invalidations over 50 scroll steps", 0, recorder.leafInvalidations)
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
    }
}
