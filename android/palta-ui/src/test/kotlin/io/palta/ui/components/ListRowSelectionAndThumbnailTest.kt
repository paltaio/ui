package io.palta.ui.components

import android.content.Context
import android.view.HapticFeedbackConstants
import android.view.KeyEvent as NativeKeyEvent
import android.view.View
import android.view.ViewConfiguration
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.hapticfeedback.HapticFeedback
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.layout.boundsInRoot
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyPress
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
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
private const val RowTag = "row"
private const val RowTitle = "Lobby welcome"
private const val LongPressHaptic = "long press haptic"
private const val TickHaptic = "tick haptic"
private const val Click = "click"
private const val LongClick = "long click"
private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Group = Carbon.colors.group
private val TrackOn = Carbon.accents.neutral.switchTrackOn

/**
 * Samples the `22.dp` checkbox drawn in [pixels] at the end of [row], `16.dp` in from the row's end
 * and centered in its height, in a left-to-right row at [dp] pixels per dp.
 */
internal class CheckboxProbe(val pixels: Pixels, row: IntRect, private val dp: Float) {
    private val side = (22 * dp).roundToInt()
    private val left = row.right - (16 * dp).roundToInt() - side
    private val top = row.top + ((row.height - side) / 2f).roundToInt()

    private fun at(x: Float, y: Float): Int = pixels[left + (x * dp).toInt(), top + (y * dp).toInt()]

    /** On the ring at the middle of the top edge. */
    val ring: Int get() = at(11f, 0.75f)

    /** Inside the ring, clear of the check mark and the spinner. */
    val fill: Int get() = at(11f, 4f)

    /** Halfway along the check mark's long stroke. */
    val mark: Int get() = at(12.75f, 11.35f)

    /** The last part of the check mark to be drawn. */
    val markEnd: Int get() = at(15.56f, 8.27f)

    /** The `13.dp` square the spinner fills. */
    val spinner: IntRect
        get() {
            val inset = (4.5f * dp).toInt()
            return IntRect(left + inset, top + inset, left + side - inset, top + side - inset)
        }
}

internal fun assertColor(label: String, actual: Int, expected: Color, tolerance: Int = 3) {
    assertTrue(
        "$label: expected ${hex(expected.toArgb())}, got ${hex(actual)}",
        channelDistance(actual, expected) <= tolerance,
    )
}

/** How far [actual] sits from [from] toward [to], read on blue. */
private fun share(actual: Int, from: Color, to: Color): Float {
    val start = from.toArgb() and 0xFF
    return ((actual and 0xFF) - start).toFloat() / ((to.toArgb() and 0xFF) - start)
}

/** Writes every haptic to [log] instead of performing it. */
private class HapticLogView(context: Context, private val log: MutableList<String>) : View(context) {
    private fun write(constant: Int): Boolean {
        log += when (constant) {
            HapticFeedbackConstants.LONG_PRESS -> LongPressHaptic
            HapticFeedbackConstants.CLOCK_TICK -> TickHaptic
            else -> "haptic $constant"
        }
        return true
    }

    override fun performHapticFeedback(feedbackConstant: Int): Boolean = write(feedbackConstant)

    override fun performHapticFeedback(feedbackConstant: Int, flags: Int): Boolean = write(feedbackConstant)
}

private class CheckboxSpecimen(
    val key: String,
    val checked: Boolean,
    val enabled: Boolean = true,
    val loading: Boolean = false,
)

private val CheckboxSpecimens = listOf(
    CheckboxSpecimen("off", checked = false),
    CheckboxSpecimen("on", checked = true),
    CheckboxSpecimen("loading off", checked = false, loading = true),
    CheckboxSpecimen("loading on", checked = true, loading = true),
    CheckboxSpecimen("disabled off", checked = false, enabled = false),
    CheckboxSpecimen("disabled on", checked = true, enabled = false),
)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class ListRowSelectionAndThumbnailTest {
    private val motion = MutableMotionScale()

    @get:Rule val compose = createComposeRule(motion)

    private val modes = InputModes()

    /** Haptics and callbacks in the order they happened. */
    private val log = mutableListOf<String>()

    private var selected by mutableStateOf<Boolean?>(null)
    private var direction by mutableStateOf(LayoutDirection.Ltr)

    /** Whether the caller passes no `onLongClick` while it selects, or keeps passing one. */
    private var dropsLongClick by mutableStateOf(false)

    /** Whether [showSelectable]'s row has a button of its own, which it can only have while [selected] is null. */
    private var hasActions by mutableStateOf(false)

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String): Rect = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    private fun textBounds(text: String): Rect =
        compose.onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot

    private fun probe(host: String, tag: String) =
        CheckboxProbe(compose.onNodeWithTag(host).pixels(), compose.boundsIn(host, tag), compose.density.density)

    /** Sends the haptics of [content], the library's and the platform's, to [log]. */
    @Composable
    private fun LogHaptics(content: @Composable () -> Unit) {
        val view = LocalView.current
        val logView = remember { HapticLogView(view.context, log) }
        val platform = remember {
            object : HapticFeedback {
                override fun performHapticFeedback(hapticFeedbackType: HapticFeedbackType) {
                    log += "platform haptic"
                }
            }
        }
        CompositionLocalProvider(LocalView provides logView, LocalHapticFeedback provides platform, content = content)
    }

    /** A row that a long press selects. While it has a selection, a click flips it. */
    private fun showSelectable(thumbnail: (@Composable () -> Unit)? = null) = compose.setContent {
        modes.manager = LocalInputModeManager.current
        PaltaTheme {
            LogHaptics {
                Box(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.group)) {
                    val longClick: () -> Unit = {
                        log += LongClick
                        selected = true
                    }
                    ListRow(
                        RowTitle,
                        Modifier.testTag(RowTag),
                        onClick = {
                            log += Click
                            selected = selected?.not()
                        },
                        thumbnail = thumbnail,
                        selected = selected,
                        onLongClick = longClick.takeUnless { dropsLongClick && selected != null },
                        onLongClickLabel = "Select",
                        actions = if (hasActions) {
                            { TestActionButton("Play", onClick = {}) }
                        } else {
                            null
                        },
                    )
                }
            }
        }
    }

    private fun row() = compose.onNodeWithText(RowTitle)

    private fun hold() {
        row().performTouchInput { down(center) }
        compose.mainClock.advanceTimeBy(ViewConfiguration.getLongPressTimeout() + 100L)
        compose.waitForIdle()
    }

    private fun lift() {
        row().performTouchInput { up() }
        compose.letPressFade()
    }

    @Test
    fun longPressSelectsOnceAndItsReleaseNeverClicks() {
        showSelectable()
        for (drops in listOf(true, false)) {
            compose.runOnIdle {
                selected = null
                dropsLongClick = drops
                log.clear()
            }
            val caller = if (drops) "caller drops onLongClick" else "caller keeps onLongClick"
            hold()
            assertEquals("$caller: while held", listOf(LongPressHaptic, LongClick), log)
            row().assert(SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, ToggleableState.On))
            lift()
            assertEquals("$caller: after the release", listOf(LongPressHaptic, LongClick), log)

            log.clear()
            hold()
            assertEquals("$caller: held again while selecting", emptyList<String>(), log)
            row().assert(SemanticsMatcher.keyNotDefined(SemanticsActions.OnLongClick))
            lift()
        }
    }

    private fun sendEnter(action: Int, repeat: Int = 0) {
        row().performKeyPress(KeyEvent(NativeKeyEvent(0L, 0L, action, NativeKeyEvent.KEYCODE_ENTER, repeat)))
    }

    @Test
    fun heldEnterSelectsOnceAndTheNextEnterTogglesTheSelection() {
        showSelectable()
        compose.enterKeyboardMode(modes)
        row().requestFocus()

        sendEnter(NativeKeyEvent.ACTION_DOWN)
        compose.mainClock.advanceTimeBy(ViewConfiguration.getLongPressTimeout() + 100L)
        compose.waitForIdle()
        assertEquals("while held", listOf(LongPressHaptic, LongClick), log)
        row().assert(SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, ToggleableState.On))
        // A held key keeps sending downs, and this one reaches the row after it became a checkbox.
        sendEnter(NativeKeyEvent.ACTION_DOWN, repeat = 1)
        sendEnter(NativeKeyEvent.ACTION_UP)
        compose.letPressFade()
        assertEquals("after the release", listOf(LongPressHaptic, LongClick), log)
        row().assert(SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, ToggleableState.On))

        log.clear()
        sendEnter(NativeKeyEvent.ACTION_DOWN)
        sendEnter(NativeKeyEvent.ACTION_UP)
        compose.letPressFade()
        assertEquals("Enter while selecting", listOf(TickHaptic, Click), log)
        row().assert(SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, ToggleableState.Off))
    }

    @Test
    fun longClickActionCarriesItsLabelWithoutACustomAction() {
        showSelectable()
        val config = row().fetchSemanticsNode().config
        assertEquals("long click label", "Select", config[SemanticsActions.OnLongClick].label)
        assertEquals("custom actions", null, config.getOrNull(SemanticsActions.CustomActions))
        row().performSemanticsAction(SemanticsActions.OnLongClick)
        compose.waitForIdle()
        assertEquals("long click action", listOf(LongPressHaptic, LongClick), log)
    }

    @Test
    fun selectedRowIsACheckboxThatTicksBeforeItsClick() {
        showSelectable()
        for ((value, role, state) in listOf(
            Triple(null, Role.Button, null),
            Triple(false, Role.Checkbox, ToggleableState.Off),
            Triple(true, Role.Checkbox, ToggleableState.On),
            Triple(null, Role.Button, null),
        )) {
            compose.runOnIdle {
                selected = value
                log.clear()
            }
            val config = row().fetchSemanticsNode().config
            assertEquals("role with selected $value", role, config.getOrNull(SemanticsProperties.Role))
            assertEquals("state with selected $value", state, config.getOrNull(SemanticsProperties.ToggleableState))
            row().performTouchInput { click() }
            compose.letPressFade()
            assertEquals("tap with selected $value", if (value == null) listOf(Click) else listOf(TickHaptic, Click), log)
        }
    }

    @Test
    fun selectionKeepsTheRowsFocusAndThumbnail() {
        var disposed = 0
        dropsLongClick = true
        showSelectable(thumbnail = { DisposableEffect(Unit) { onDispose { disposed++ } } })
        compose.enterKeyboardMode(modes)
        row().requestFocus()
        for (next in listOf(false, null)) {
            compose.runOnIdle { selected = next }
            compose.waitForIdle()
            row().assertIsFocused()
            assertEquals("thumbnails disposed with selected $next", 0, disposed)
        }
    }

    @Test
    fun checkboxToggleRowTicksOnceAndReportsTheFlip() {
        var checked by mutableStateOf(false)
        compose.setContent {
            PaltaTheme {
                LogHaptics {
                    Box(Modifier.width(288.dp)) {
                        ListRow(
                            RowTitle,
                            checked = checked,
                            onCheckedChange = {
                                log += "checked $it"
                                checked = it
                            },
                            modifier = Modifier.testTag(RowTag),
                            control = ListRowControl.Checkbox,
                        )
                    }
                }
            }
        }
        row().assert(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Checkbox))
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, ToggleableState.Off))
        compose.onNodeWithTag(RowTag).performTouchInput { click(Offset(width - px(27f), centerY)) }
        compose.waitForIdle()
        assertEquals("a tap on the drawn checkbox", listOf(TickHaptic, "checked true"), log)
        row().assert(SemanticsMatcher.expectValue(SemanticsProperties.ToggleableState, ToggleableState.On))
    }

    @Test
    fun eachCheckboxStateDrawsItsFillRingAndMark() {
        val looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)
        compose.mainClock.autoAdvance = false
        compose.setContent {
            Column {
                for (look in looks) {
                    PaltaTheme(look) {
                        Box(Modifier.testTag("$look").width(288.dp)) {
                            Section {
                                for (state in CheckboxSpecimens) {
                                    ListRow(
                                        state.key, checked = state.checked, onCheckedChange = {},
                                        modifier = Modifier.testTag("$look ${state.key}"), enabled = state.enabled,
                                        loading = state.loading, compact = true, control = ListRowControl.Checkbox,
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        compose.mainClock.advanceTimeBy(600)

        for (look in looks) {
            val theme = tokensOf(look)
            val colors = theme.colors
            val group = colors.group
            val trackOn = theme.accents.neutral.switchTrackOn
            val edge = colors.borderFocus.compositeOver(group)
            for (state in CheckboxSpecimens) {
                val label = "$look ${state.key}"
                val box = probe("$look", label)
                val fill = when {
                    !state.checked -> group
                    state.enabled -> trackOn
                    else -> lerp(trackOn, group, 0.6f)
                }
                assertColor("$label fill", box.fill, fill)
                when {
                    state.checked -> assertColor("$label edge", box.ring, fill)
                    state.enabled -> assertColor("$label ring", box.ring, edge)
                    else -> {
                        val lift = share(box.ring, group, edge)
                        assertTrue("$label ring at $lift of the enabled one", lift in 0.2f..0.9f)
                    }
                }
                if (state.loading) {
                    val ink = if (state.checked) colors.switchThumb else colors.inkMuted
                    assertInk("$label spinner", box.pixels, box.spinner, fill, ink, tolerance = 8)
                    assertColor("$label without a mark", box.mark, fill)
                } else {
                    val mark = when {
                        !state.checked -> group
                        state.enabled -> colors.switchThumb
                        else -> lerp(colors.switchThumb, group, 0.45f)
                    }
                    assertColor("$label mark", box.mark, mark)
                }
            }
        }
    }

    @Composable
    private fun CheckedRows() {
        ListRow("Auto-play on boot", true, {}, Modifier.testTag("toggle"), control = ListRowControl.Checkbox)
        ListRow(RowTitle, Modifier.testTag("select"), onClick = {}, selected = true)
    }

    /** Both checkboxes end [insetDp] from [host]'s end edge, with `16.dp` between them and the title. */
    private fun assertCheckboxEnds(host: String, insetDp: Float, surface: Color) {
        for (side in LayoutDirection.entries) {
            compose.runOnIdle { direction = side }
            compose.waitForIdle()
            val ltr = side == LayoutDirection.Ltr
            val outer = bounds(host)
            val pixels = compose.onNodeWithTag(host).pixels()
            for ((tag, title) in listOf("toggle" to "Auto-play on boot", "select" to RowTitle)) {
                val text = textBounds(title)
                val textGap = if (ltr) outer.right - text.right else text.left - outer.left
                assertEquals("$side $tag title end", px(insetDp + 38f), textGap, 1f)
                val y = compose.boundsIn(host, tag).center.y
                // Starts inside the plane's rim.
                val rim = px(4f).roundToInt()
                val end = pixels.inkColumn(
                    y..y, from = if (ltr) pixels.width - 1 - rim else rim, until = pixels.width / 2, fill = surface,
                )
                checkNotNull(end) { "$side $tag has no checkbox" }
                assertNear("$side $tag checkbox end", px(insetDp).roundToInt(), if (ltr) pixels.width - 1 - end else end)
            }
        }
    }

    @Test
    fun checkboxesEndAtTheRowInsetInASection() {
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme { Box(Modifier.testTag(Host).width(288.dp)) { Section { CheckedRows() } } }
            }
        }
        assertCheckboxEnds(Host, 16f, Group)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun checkboxesEndAtTheBodyPaddingInASheet() {
        val h = OverlayHandles()
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme { RowOverlay.Sheet.Show(visible = true, h) { CheckedRows() } }
            }
        }
        assertCheckboxEnds(PlaneTag, 20f, Carbon.colors.raised)
    }

    @Test
    fun selectionCheckboxStaysAtTheEndWhileValueAndTrailingStack() {
        val scales = listOf(1.29f, 1.3f)
        compose.setContent {
            PaltaTheme {
                Column {
                    for (scale in scales) {
                        CompositionLocalProvider(LocalDensity provides Density(2.75f, scale)) {
                            Box(Modifier.testTag("host $scale").width(288.dp).background(PaltaTheme.colors.group)) {
                                ListRow(
                                    "Lobby $scale", Modifier.testTag("row $scale"), value = "30 s $scale", onClick = {},
                                    selected = true, trailing = { Badge("New $scale") },
                                )
                            }
                        }
                    }
                }
            }
        }
        for (scale in scales) {
            val row = bounds("row $scale")
            val title = textBounds("Lobby $scale")
            val value = textBounds("30 s $scale")
            val badge = textBounds("New $scale")
            val contentEnd = row.right - px(54f)
            if (scale < 1.3f) {
                assertTrue("value after the title", value.left >= title.right)
                assertTrue("trailing after the value", badge.left >= value.right)
                assertTrue("trailing ends at ${badge.right}, past $contentEnd", badge.right <= contentEnd + 1f)
            } else {
                assertEquals("title end beside the pinned checkbox", contentEnd, title.right, 1f)
                assertEquals("value start under the title", title.left, value.left, 1f)
                assertTrue("value under the title", value.top >= title.bottom - 0.5f)
                assertTrue("trailing under the value", badge.top >= value.bottom - 0.5f)
            }
            assertColor("checkbox at the row's end at $scale", probe("host $scale", "row $scale").fill, TrackOn)
        }
    }

    /** Width in dp that the checkbox and its gap take from the title. */
    private fun selectionWidth() = (bounds(RowTag).right - textBounds(RowTitle).right) / compose.density.density - 16f

    private fun widths(frames: Int) = List(frames) {
        compose.mainClock.advanceTimeByFrame()
        selectionWidth()
    }

    @Test
    fun selectionCheckboxMovesTheTitleWithoutJumps() {
        // Ten times slower, so one frame of the 160 ms animation moves the title by less than 2.dp.
        motion.scaleFactor = 10f
        compose.mainClock.autoAdvance = false
        showSelectable()
        val seen = widths(3).toMutableList()
        fun select(next: Boolean?, frames: Int) {
            compose.writePaused { selected = next }
            seen += widths(frames)
        }
        assertEquals("width before selecting", 0f, seen.last(), 0.4f)
        select(true, 20)
        assertTrue("part of the way in: ${seen.last()} dp", seen.last() in 2f..37f)
        // Turned back on the way in.
        select(null, 110)
        assertEquals("width after turning back", 0f, seen.last(), 0.4f)
        select(true, 110)
        assertEquals("width while selecting", 38f, seen.last(), 0.4f)
        select(null, 110)
        assertEquals("width after selecting", 0f, seen.last(), 0.4f)
        seen.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("title moves ${b - a} dp on frame ${index + 1}", abs(b - a) <= 2.5f)
        }
    }

    @Test
    fun checkedCheckboxFadesOutWithoutTurningUnchecked() {
        motion.scaleFactor = 10f
        selected = true
        compose.mainClock.autoAdvance = false
        showSelectable()
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        compose.writePaused { selected = null }
        var last = 1f
        var frames = 0
        for (frame in 1..60) {
            compose.mainClock.advanceTimeByFrame()
            // Under 22.dp the container is narrower than the checkbox.
            if (selectionWidth() < 22f) break
            val box = probe(Host, RowTag)
            val fill = share(box.fill, Group, TrackOn)
            val mark = share(box.mark, Group, Carbon.colors.switchThumb)
            frames = frame
            if (frame == 1) assertTrue("fill at $fill on the first frame", fill >= 0.85f)
            assertTrue("frame $frame: fill rises from $last to $fill", fill <= last + 0.02f)
            assertColor("frame $frame: edge beside the fill", box.ring, Color(box.fill), tolerance = 5)
            assertEquals("frame $frame: mark fades with the fill", fill, mark, 0.1f)
            last = fill
        }
        assertTrue("the checkbox was up for $frames frames of its exit", frames in 4 until 60)
        assertTrue("fill still at $last on frame $frames", last < 0.9f)
    }

    @Test
    fun rowComposedSelectedShowsItsCheckboxOnTheFirstFrame() {
        motion.scaleFactor = 10f
        selected = true
        compose.mainClock.autoAdvance = false
        showSelectable()
        compose.mainClock.advanceTimeByFrame()
        assertEquals("width", 38f, selectionWidth(), 0.4f)
        val box = probe(Host, RowTag)
        assertColor("fill", box.fill, TrackOn)
        assertColor("check mark's end", box.markEnd, Carbon.colors.switchThumb)
    }

    @Test
    fun checkboxStartsOverOnceActionsHaveReplacedIt() {
        // Ten times slower, so one frame of the 160 ms animation moves the title by less than 2.dp.
        motion.scaleFactor = 10f
        hasActions = true
        compose.mainClock.autoAdvance = false
        showSelectable()
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        fun show(actions: Boolean, next: Boolean?, frames: Int): List<Float> {
            compose.writePaused {
                hasActions = actions
                selected = next
            }
            return widths(frames)
        }
        fun replaceCheckboxWithActions() {
            assertEquals("width while selecting", 38f, show(actions = false, next = true, frames = 110).last(), 0.4f)
            show(actions = true, next = null, frames = 3)
        }

        replaceCheckboxWithActions()
        for (width in show(actions = false, next = null, frames = 5)) {
            assertEquals("width once the actions left", 0f, width, 0.4f)
        }

        replaceCheckboxWithActions()
        val entering = listOf(0f) + show(actions = false, next = false, frames = 110)
        entering.zipWithNext().forEachIndexed { index, (a, b) ->
            assertTrue("checkbox grows by ${b - a} dp on frame ${index + 1}", b - a in -0.4f..2.5f)
        }
        assertEquals("width after selecting again", 38f, entering.last(), 0.4f)
    }

    @Test
    fun rowsWithAndWithoutAValueShowInADropdownMenu() {
        compose.setContent {
            PaltaTheme {
                DropdownMenu(
                    visible = true, onDismissRequest = {}, anchorBounds = Rect(0f, 0f, 100f, 100f),
                    modifier = Modifier.testTag(PlaneTag),
                ) {
                    ListRow(RowTitle)
                    ListRow("Length", value = "30 s")
                }
            }
        }
        compose.waitForIdle()
        val plane = bounds(PlaneTag)
        for (text in listOf(RowTitle, "Length", "30 s")) {
            val shown = textBounds(text)
            assertTrue("$text at $shown in the menu at $plane", !shown.isEmpty && plane.intersect(shown) == shown)
        }
    }

    @Test
    fun thumbnailsSetTheTextStartAndTheHairline() {
        val placed = mutableMapOf<String, Rect>()

        @Composable
        fun Artwork(key: String) = Box(Modifier.fillMaxSize().onGloballyPositioned { placed[key] = it.boundsInRoot() })
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp)) {
                    Section {
                        ListRow("plain", Modifier.testTag("plain"), thumbnail = { Artwork("plain") })
                        ListRow("toggle", true, {}, Modifier.testTag("toggle"), thumbnail = { Artwork("toggle") })
                        ListRow("small", Modifier.testTag("small"), compact = true, thumbnail = { Artwork("small") })
                        ListRow(
                            "small toggle", true, {}, Modifier.testTag("small toggle"), compact = true,
                            thumbnail = { Artwork("small toggle") },
                        )
                    }
                }
            }
        }
        compose.waitForIdle()
        val pixels = compose.onNodeWithTag(Host).pixels()
        val hairline = Carbon.colors.hairline.compositeOver(Group)
        for ((tag, side) in listOf("plain" to 40f, "toggle" to 40f, "small" to 32f, "small toggle" to 32f)) {
            val row = bounds(tag)
            val thumbnail = placed.getValue(tag)
            assertEquals("$tag thumbnail width", px(side), thumbnail.width, 1f)
            assertEquals("$tag thumbnail height", px(side), thumbnail.height, 1f)
            assertEquals("$tag thumbnail start", px(16f), thumbnail.left - row.left, 1f)
            assertEquals("$tag thumbnail middle", row.center.y, thumbnail.center.y, 1f)
            val textStart = 16f + side + 16f
            assertEquals("$tag title start", px(textStart), textBounds(tag).left - row.left, 1f)
            if (tag == "plain") continue
            val top = compose.boundsIn(Host, tag).top
            assertPixel("$tag hairline at the title", pixels, px(textStart).roundToInt() + 1, top, hairline)
            assertPixel("$tag before its hairline", pixels, px(textStart).roundToInt() - 2, top, Group)
        }
    }

    @Test
    fun thumbnailClipsItsContentUnderAHairline() {
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp)) {
                    Section {
                        for (compact in listOf(false, true)) {
                            ListRow("$compact", Modifier.testTag("$compact"), compact = compact, thumbnail = {
                                Box(Modifier.requiredSize(60.dp).background(Color.Black))
                            })
                        }
                        ListRow("empty", Modifier.testTag("empty"), thumbnail = {})
                    }
                }
            }
        }
        compose.waitForIdle()
        val pixels = compose.onNodeWithTag(Host).pixels()
        fun origin(tag: String, side: Int): Pair<Int, Int> {
            val row = compose.boundsIn(Host, tag)
            return row.left + px(16f).roundToInt() to row.top + (row.height - side) / 2
        }
        val hairline = Carbon.colors.hairline.compositeOver(Color.Black)
        for ((tag, sideDp) in listOf("false" to 40f, "true" to 32f)) {
            val side = px(sideDp).roundToInt()
            val (left, top) = origin(tag, side)
            val mask = PlaneMask(side, side, compose.density.density, radiusDp = 10f)
            for (y in -4 until side + 4) {
                for (x in -4 until side + 4) {
                    if (mask.clearOfContour(x, y)) {
                        assertPixel("compact $tag outside the squircle", pixels, left + x, top + y, Group)
                    }
                }
            }
            assertPixel("compact $tag hairline over the content", pixels, left + side / 2, top + 1, hairline, 3)
            assertPixel("compact $tag content inside the hairline", pixels, left + side / 2, top + 5, Color.Black, 3)
            for (corner in Corner.entries) {
                val edge = mask.diagonalEdge(corner)
                fun assertDiagonal(label: String, inset: Int, expected: Color, tolerance: Int) = assertPixel(
                    "compact $tag $label at $corner", pixels,
                    left + mask.x(corner, inset), top + mask.y(corner, inset), expected, tolerance,
                )
                // The hairline's inner edge can cross this pixel.
                assertDiagonal("hairline", edge + 1, hairline, tolerance = 12)
                assertDiagonal("content", edge + 4, Color.Black, tolerance = 3)
            }
        }
        val side = px(40f).roundToInt()
        val (left, top) = origin("empty", side)
        assertPixel("backing of an empty thumbnail", pixels, left + side / 2, top + side / 2, Carbon.colors.control)
    }

    @Test
    fun thumbnailContentStaysOutOfTheRowsSemantics() {
        compose.setContent {
            PaltaTheme {
                ListRow(RowTitle, subtitle = "Video, 10 s", onClick = {}, thumbnail = {
                    Box(Modifier.fillMaxSize().semantics { contentDescription = "Cover art" }) { BasicText("HD") }
                })
            }
        }
        val config = row().fetchSemanticsNode().config
        assertEquals("text", listOf(RowTitle, "Video, 10 s"), config[SemanticsProperties.Text].map { it.text })
        assertEquals("content description", null, config.getOrNull(SemanticsProperties.ContentDescription))
    }

    /** The content throws for [parameter], which the message names. */
    private fun assertRejects(parameter: String, content: @Composable () -> Unit) {
        val message = compose.compositionError { PaltaTheme(content = content) }.message.orEmpty()
        assertTrue("the error names $parameter: $message", parameter in message)
    }

    @Test
    fun thumbnailWithALeadingIconThrows() =
        assertRejects("thumbnail") { ListRow(RowTitle, leadingIcon = PaltaIcons.Image, thumbnail = {}) }

    @Test
    fun selectedWithoutOnClickThrows() = assertRejects("onClick") { ListRow(RowTitle, selected = false) }

    @Test
    fun selectedWithActionsThrows() = assertRejects("ListRow cannot combine selected with actions") {
        ListRow(RowTitle, onClick = {}, selected = false, actions = {})
    }

    @Test
    fun onLongClickWithoutOnClickThrows() =
        assertRejects("onClick") { ListRow(RowTitle, onLongClick = {}, onLongClickLabel = "Select") }

    @Test
    fun onLongClickWithABlankLabelThrows() =
        assertRejects("onLongClickLabel") { ListRow(RowTitle, onClick = {}, onLongClick = {}, onLongClickLabel = " ") }
}
