package io.palta.ui.components

import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocusable
import androidx.compose.ui.test.isNotFocusable
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Density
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
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt
import kotlin.math.sqrt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val LongValue = "sha256:9f86d081884c7d659a2feaa0c55ad015a"
private val Looks = listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)
private val Carbon = tokensOf(PaltaAppearance.Carbon)

/** A haptic constant the rows never use, performed by the test to mark "nothing since". */
private const val NoHaptic = HapticFeedbackConstants.KEYBOARD_TAP

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class ListRowTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()
    private lateinit var view: View

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    private fun textIn(tag: String, text: String) =
        compose.onNode(hasText(text) and hasAnyAncestor(hasTestTag(tag)), useUnmergedTree = true)

    private fun textBounds(tag: String, text: String): Rect = textIn(tag, text).fetchSemanticsNode().boundsInRoot

    private fun markHaptics() = compose.runOnIdle { view.performHapticFeedback(NoHaptic) }

    private fun lastHaptic() = compose.runOnIdle { shadowOf(view).lastHapticFeedbackPerformed() }

    /** The farthest pixel from [fill] inside [area] must be within [tolerance] channels of [ink]. */
    private fun assertInk(label: String, pixels: Pixels, area: IntRect, fill: Color, ink: Color, tolerance: Int) {
        val found = pixels.farthestFrom(fill, area)
        assertTrue("$label: expected ${hex(ink.toArgb())}, got ${hex(found)}", channelDistance(found, ink) <= tolerance)
    }

    /** The `22.dp` leading glyph box of a side-by-side LTR row, centered in it, in capture pixels. */
    private fun glyphArea(row: IntRect): IntRect {
        val size = px(22f).roundToInt()
        val left = row.left + px(16f).roundToInt()
        val top = row.top + ((row.height - size) / 2f).roundToInt()
        return IntRect(left, top, left + size, top + size)
    }

    @Test
    fun colorsFollowStateWithDisabledOverDestructive() {
        compose.setContent {
            Column {
                for (look in Looks) {
                    PaltaTheme(look) {
                        Box(Modifier.testTag("$look").width(288.dp)) {
                            Section {
                                ListRow(
                                    "$look rest", Modifier.testTag("$look rest"), subtitle = "$look subtitle",
                                    value = "$look value", leadingIcon = PaltaIcons.Tv, onClick = {},
                                )
                                ListRow("$look Starts at boot", Modifier.testTag("$look strong"))
                                ListRow("$look Starts at boot", Modifier.testTag("$look regular"), emphasis = false)
                                ListRow(
                                    "$look disabled", Modifier.testTag("$look disabled"),
                                    subtitle = "$look disabled subtitle", leadingIcon = PaltaIcons.Delete,
                                    onClick = {}, enabled = false, destructive = true,
                                )
                                ListRow(
                                    "$look destructive", Modifier.testTag("$look destructive"),
                                    leadingIcon = PaltaIcons.Delete, onClick = {}, destructive = true,
                                )
                            }
                        }
                    }
                }
            }
        }
        for (look in Looks) {
            val theme = tokensOf(look)
            val colors = theme.colors
            val host = "$look"
            val pixels = compose.onNodeWithTag(host).pixels()
            fun text(text: String) = compose.textBoundsIn(host, text)
            fun glyph(tag: String) = glyphArea(compose.boundsIn(host, tag))
            val group = colors.group

            assertInk("$look title", pixels, text("$look rest"), group, colors.inkStrong, 3)
            assertInk("$look subtitle", pixels, text("$look subtitle"), group, colors.inkMuted, 6)
            assertInk("$look value", pixels, text("$look value"), group, colors.inkMuted, 6)
            assertInk("$look icon", pixels, glyph("$look rest"), group, colors.inkDefault, 6)

            assertInk("$look disabled title", pixels, text("$look disabled"), group, colors.inkFaint, 3)
            assertInk("$look disabled subtitle", pixels, text("$look disabled subtitle"), group, colors.inkMuted, 6)
            assertInk("$look disabled icon", pixels, glyph("$look disabled"), group, colors.inkFaint, 6)

            assertInk("$look destructive title", pixels, text("$look destructive"), group, theme.tones.danger.ink, 3)
            assertInk("$look destructive icon", pixels, glyph("$look destructive"), group, theme.tones.danger.ink, 6)

            fun lineWidth(tag: String) = textIn(tag, "$look Starts at boot").textLayout().let { it.getLineRight(0) - it.getLineLeft(0) }
            val strong = lineWidth("$look strong")
            val regular = lineWidth("$look regular")
            assertTrue("$look emphasis off measures $regular px, emphasis on $strong px", regular < strong)
        }
    }

    @Test
    fun heightsStepUpAtFontScaleOnePointThree() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for (scale in listOf(1f, 1.3f)) {
                        CompositionLocalProvider(LocalDensity provides Density(2.75f, scale)) {
                            Box(Modifier.width(288.dp)) {
                                Column {
                                    ListRow("Plain", Modifier.testTag("plain $scale"))
                                    ListRow("Compact", Modifier.testTag("compact $scale"), compact = true)
                                }
                            }
                        }
                    }
                }
            }
        }
        for ((scale, plain, compact) in listOf(Triple(1f, 64f, 52f), Triple(1.3f, 72f, 60f))) {
            assertEquals("height at $scale", px(plain), bounds("plain $scale").height, 1f)
            assertEquals("compact height at $scale", px(compact), bounds("compact $scale").height, 1f)
        }
    }

    @Test
    fun startsAndValueCapMirrorInRtl() {
        compose.setContent {
            PaltaTheme {
                val group = PaltaTheme.colors.group
                Column(Modifier.testTag(Host).background(group)) {
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            Box(Modifier.width(288.dp)) {
                                ListRow(
                                    "Bluetooth", Modifier.testTag("icon $direction"),
                                    value = LongValue, leadingIcon = PaltaIcons.Bluetooth,
                                )
                            }
                            Box(Modifier.width(288.dp)) { ListRow("Wi-Fi", Modifier.testTag("plain $direction")) }
                        }
                    }
                    Box(Modifier.testTag("glyph")) { PaltaIcon(PaltaIcons.Bluetooth, null, size = 22.dp) }
                }
            }
        }
        val group = Carbon.colors.group
        val reference = compose.onNodeWithTag("glyph").pixels()
        val inkLeft = (0 until reference.width).first { x ->
            (0 until reference.height).any { y -> channelDistance(reference[x, y], group) > 24 }
        }
        val pixels = compose.onNodeWithTag(Host).pixels()
        for (direction in LayoutDirection.entries) {
            val ltr = direction == LayoutDirection.Ltr
            val tag = "icon $direction"
            val row = bounds(tag)
            val title = textBounds(tag, "Bluetooth")
            val plain = bounds("plain $direction")
            val wifi = textBounds("plain $direction", "Wi-Fi")
            val value = textBounds(tag, LongValue)
            if (ltr) {
                assertEquals("title start with an icon", px(54f), title.left - row.left, 1f)
                assertEquals("title start without an icon", px(16f), wifi.left - plain.left, 1f)
                assertEquals("value end", px(16f), row.right - value.right, 1f)
            } else {
                assertEquals("RTL title start with an icon", px(54f), row.right - title.right, 1f)
                assertEquals("RTL title start without an icon", px(16f), plain.right - wifi.right, 1f)
                assertEquals("RTL value end", px(16f), value.left - row.left, 1f)
            }
            assertTrue("$direction value ${value.width} px over 60% of the content width", value.width <= px(153.6f) + 1f)

            val box = compose.boundsIn(Host, tag)
            val glyphLeft = if (ltr) box.left + px(16f) else box.right - px(16f) - reference.width
            val columns = if (ltr) box.left until (box.left + px(54f)).toInt() else (box.right - px(54f)).toInt() until box.right
            val rows = (box.center.y - px(11f)).toInt() until (box.center.y + px(11f)).toInt()
            val firstInk = columns.first { x -> rows.any { y -> channelDistance(pixels[x, y], group) > 24 } }
            assertEquals("$direction glyph start", glyphLeft + inkLeft, firstInk.toFloat(), 1f)
        }
    }

    @Test
    fun valueAndTrailingStackUnderTheTitleFromFontScaleOnePointThree() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for (scale in listOf(2f, 1.29f)) {
                        CompositionLocalProvider(LocalDensity provides Density(2.75f, scale)) {
                            Box(Modifier.width(288.dp)) {
                                ListRow(
                                    "living-room-tv", Modifier.testTag("living $scale"),
                                    subtitle = "Online, 2 of 3 running", value = "192.0.2.143",
                                    leadingIcon = PaltaIcons.Tv, leadingStatus = StatusBadgeState.Online, onClick = {},
                                    trailing = { Badge("Update", tone = PaltaTone.Info) },
                                )
                            }
                            Box(Modifier.width(288.dp)) {
                                ListRow(
                                    "Bluetooth", Modifier.testTag("bluetooth $scale"), value = "00:00:5E:00:53:07",
                                    leadingIcon = PaltaIcons.Bluetooth, compact = true, emphasis = false,
                                )
                            }
                        }
                    }
                }
            }
        }
        val rows = listOf(
            Triple("living", "living-room-tv", listOf("living-room-tv", "Online, 2 of 3 running", "192.0.2.143", "Update")),
            Triple("bluetooth", "Bluetooth", listOf("Bluetooth", "00:00:5E:00:53:07")),
        )
        for ((key, title, texts) in rows) {
            val tag = "$key 2.0"
            val value = texts[texts.size - if (key == "living") 2 else 1]
            val above = textBounds(tag, texts[texts.indexOf(value) - 1])
            val titleBox = textBounds(tag, title)
            val valueBox = textBounds(tag, value)
            assertTrue("$key value top ${valueBox.top} above ${above.bottom}", valueBox.top >= above.bottom - 0.5f)
            assertEquals("$key value start", titleBox.left, valueBox.left, 1f)
            assertTrue("$key row height at 2f", bounds(tag).height > px(72f))
            val boxes = texts.map { it to textBounds(tag, it) }
            for (i in boxes.indices) {
                for (j in i + 1 until boxes.size) {
                    val overlap = boxes[i].second.intersect(boxes[j].second)
                    assertTrue(
                        "$key: ${boxes[i].first} and ${boxes[j].first} overlap",
                        overlap.width <= 0.5f || overlap.height <= 0.5f,
                    )
                }
            }
            for (text in texts) {
                val layout = textIn(tag, text).textLayout()
                val cap = when (text) {
                    title -> 3
                    value -> 2
                    else -> null
                }
                assertTrue(
                    "$key: $text overflows at ${layout.lineCount} lines",
                    !layout.hasVisualOverflow || layout.lineCount == cap,
                )
            }
            if (key == "living") {
                assertTrue("badge under the value", textBounds(tag, "Update").top >= valueBox.bottom - 0.5f)
            }

            val sideTag = "$key 1.29"
            val sideTitle = textBounds(sideTag, title)
            val sideValue = textBounds(sideTag, value)
            assertTrue("$key value on the title's line at 1.29", sideValue.top < sideTitle.bottom && sideValue.bottom > sideTitle.top)
            assertTrue("$key value after the title at 1.29", sideValue.left >= sideTitle.right)
            if (key == "bluetooth") assertEquals("value end at 1.29", px(16f), bounds(sideTag).right - sideValue.right, 1f)
        }
    }

    @Test
    fun statusDotCutsToWhateverIsUnderTheRow() {
        compose.setContent {
            Column {
                PaltaTheme(PaltaAppearance.Carbon) {
                    val colors = PaltaTheme.colors
                    Column(Modifier.testTag(Host)) {
                        Box(Modifier.width(288.dp)) {
                            Section {
                                ListRow(
                                    "living-room-tv", Modifier.testTag("online"), subtitle = "Online",
                                    leadingIcon = PaltaIcons.Tv, leadingStatus = StatusBadgeState.Online, onClick = {},
                                )
                                ListRow(
                                    "lab-kiosk", Modifier.testTag("offline"), subtitle = "Offline",
                                    leadingIcon = PaltaIcons.Kiosk, leadingStatus = StatusBadgeState.Offline, onClick = {},
                                )
                            }
                        }
                        Box(
                            Modifier
                                .width(288.dp)
                                .squircleSurface(SquircleShape(28.dp), color = { colors.raised })
                                .padding(vertical = 12.dp),
                        ) {
                            ListRow(
                                "studio-display", Modifier.testTag("raised"), subtitle = "Online",
                                leadingIcon = PaltaIcons.Monitor, leadingStatus = StatusBadgeState.Online, onClick = {},
                            )
                        }
                    }
                }
                PaltaTheme(PaltaAppearance.Paper) {
                    Box(Modifier.testTag("paper").width(288.dp)) {
                        Section {
                            ListRow(
                                "garage-cam", Modifier.testTag("paper online"), subtitle = "Online",
                                leadingIcon = PaltaIcons.Camera, leadingStatus = StatusBadgeState.Online, onClick = {},
                            )
                        }
                    }
                }
            }
        }
        val colors = Carbon.colors
        val success = expectedMark(PaltaAppearance.Carbon, PaltaTone.Success)

        /** Dot center and the pixel 6.dp from it toward the glyph's center, midway between dot and cut. */
        fun probes(host: String, tag: String): Pair<Pair<Int, Int>, Pair<Int, Int>> {
            val glyph = glyphArea(compose.boundsIn(host, tag))
            val cx = glyph.left + px(22f)
            val cy = glyph.top + px(21f)
            val dx = -11f
            val dy = -10f
            val length = sqrt(dx * dx + dy * dy)
            val gap = (cx + px(6f) * dx / length).toInt() to (cy + px(6f) * dy / length).toInt()
            return (cx.toInt() to cy.toInt()) to gap
        }

        /** The pixel 0.4.dp inside the hollow ring's outer edge, straight below the dot's center. */
        fun ringProbe(host: String, tag: String): Pair<Int, Int> {
            val glyph = glyphArea(compose.boundsIn(host, tag))
            return (glyph.left + px(22f)).toInt() to (glyph.top + px(21f + 4.6f)).toInt()
        }

        val rest = compose.onNodeWithTag(Host).pixels()
        val (dot, gap) = probes(Host, "online")
        assertPixel("Online dot", rest, dot.first, dot.second, success)
        assertPixel("cut over group", rest, gap.first, gap.second, colors.group)
        val (_, raisedGap) = probes(Host, "raised")
        assertPixel("cut over raised", rest, raisedGap.first, raisedGap.second, colors.raised)

        val (hollow, _) = probes(Host, "offline")
        assertPixel("Offline dot center", rest, hollow.first, hollow.second, colors.group)
        val (ringX, ringY) = ringProbe(Host, "offline")
        assertPixel("Offline ring", rest, ringX, ringY, colors.inkFaint, tolerance = 3)
        val offlineGlyph = glyphArea(compose.boundsIn(Host, "offline"))
        assertInk("Offline glyph", rest, offlineGlyph, colors.group, colors.inkFaint, 6)

        compose.holdPress(compose.onNodeWithTag("online"))
        val pressed = compose.onNodeWithTag(Host).pixels()
        assertPixel("cut over the pressed fill", pressed, gap.first, gap.second, colors.pressed)
        compose.release(compose.onNodeWithTag("online"))

        val paper = compose.onNodeWithTag("paper").pixels()
        val (paperDot, _) = probes("paper", "paper online")
        assertPixel("Paper Online dot", paper, paperDot.first, paperDot.second, expectedMark(PaltaAppearance.Paper, PaltaTone.Success))
    }

    @Test
    fun leadingStatusWithoutAnIconThrows() {
        val error = compose.compositionError {
            PaltaTheme { ListRow("garage-cam", leadingStatus = StatusBadgeState.Starting) }
        }
        assertEquals("ListRow leadingStatus needs leadingIcon", error.message)
    }

    @Test
    fun pressFillsOnlyTheTargetAndNeverScales() {
        var clicks = 0
        var splitClicks = 0
        var switchCalls = 0
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp)) {
                    Section {
                        ListRow("Above", onClick = {})
                        ListRow("Clickable", Modifier.testTag("clickable"), onClick = { clicks++ })
                        ListRow(
                            "jellyfin", Modifier.testTag("split"), leadingIcon = PaltaIcons.Cube,
                            onClick = { splitClicks++ },
                            actions = {
                                TestActionSwitch(
                                    checked = false, onCheckedChange = { switchCalls++ },
                                    description = "Run jellyfin", modifier = Modifier.testTag("switch"),
                                )
                            },
                        )
                        ListRow("Ethernet", Modifier.testTag("static"), value = "192.0.2.143")
                        ListRow("Below", onClick = {})
                    }
                }
            }
        }
        compose.waitForIdle()
        val colors = Carbon.colors
        val target = compose.onNodeWithText("Clickable")
        val resting = target.fetchSemanticsNode().boundsInRoot
        compose.holdPress(compose.onNodeWithTag("clickable"))
        assertPixelAt("pressed fill 8.dp from the start", "clickable", colors.pressed)
        assertEquals("bounds while pressed", resting, target.fetchSemanticsNode().boundsInRoot)
        compose.release(compose.onNodeWithTag("clickable"))
        assertEquals("one click", 1, clicks)

        compose.holdPress(compose.onNodeWithTag("switch"))
        assertPixelAt("no row fill while the action is held", "split", colors.group)
        compose.release(compose.onNodeWithTag("switch"))
        assertEquals("row clicks from the action", 0, splitClicks)
        assertEquals("action calls from the action", 1, switchCalls)

        compose.onNodeWithTag("split").performTouchInput { click(Offset(width * 0.25f, centerY)) }
        compose.waitForIdle()
        assertEquals("row clicks from the target", 1, splitClicks)
        assertEquals("action calls from the target", 1, switchCalls)

        val row = bounds("split")
        val action = bounds("switch")
        compose.onNodeWithTag("split").performTouchInput {
            click(Offset(action.left - row.left - px(4f), centerY))
        }
        compose.waitForIdle()
        assertEquals("row clicks from the gap", 1, splitClicks)
        assertEquals("action calls from the gap", 1, switchCalls)

        compose.holdPress(compose.onNodeWithTag("static"))
        assertPixelAt("no fill on a static row", "static", colors.group)
        compose.release(compose.onNodeWithTag("static"))
    }

    private fun assertPixelAt(label: String, tag: String, expected: Color) {
        val pixels = compose.onNodeWithTag(Host).pixels()
        val row = compose.boundsIn(Host, tag)
        assertPixel(label, pixels, (row.left + px(8f)).toInt(), row.center.y, expected)
    }

    @Test
    fun toggleRowCallsOnceWithATickAndWaitsForChecked() {
        var checked by mutableStateOf(false)
        val calls = mutableListOf<Boolean>()
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.group)) {
                    ListRow("Starts at boot", checked = checked, onCheckedChange = { calls += it }, modifier = Modifier.testTag("row"))
                }
            }
        }
        compose.waitForIdle()
        val before = compose.onNodeWithTag(Host).pixels()

        markHaptics()
        compose.onNodeWithTag("row").performTouchInput { click(Offset(width - px(39f), centerY)) }
        compose.letPressFade()
        assertEquals("a tap on the drawn switch", listOf(true), calls)
        assertEquals("tap haptic", HapticFeedbackConstants.CLOCK_TICK, lastHaptic())
        val after = compose.onNodeWithTag(Host).pixels()
        for (y in 0 until before.height) {
            for (x in 0 until before.width) assertPixel("unchanged before checked", after, x, y, Color(before[x, y]), tolerance = 1)
        }

        compose.enterKeyboardMode(modes)
        val row = compose.onNodeWithText("Starts at boot")
        row.requestFocus()
        markHaptics()
        row.performKeyInput { pressKey(Key.Enter) }
        compose.waitForIdle()
        assertEquals("Enter", listOf(true, true), calls)
        assertEquals("Enter haptic", HapticFeedbackConstants.CLOCK_TICK, lastHaptic())

        markHaptics()
        row.performSemanticsAction(SemanticsActions.OnClick)
        compose.waitForIdle()
        assertEquals("semantics toggle", listOf(true, true, true), calls)
        assertEquals("semantics toggle haptic", HapticFeedbackConstants.CLOCK_TICK, lastHaptic())

        markHaptics()
        compose.runOnIdle { checked = true }
        compose.waitForIdle()
        assertEquals("no haptic on a programmatic change", NoHaptic, lastHaptic())
        val on = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, "row")
        val switchArea = IntRect(
            (box.right - px(62f)).toInt(), (box.center.y - px(13f)).toInt(),
            (box.right - px(16f)).toInt(), (box.center.y + px(13f)).toInt(),
        )
        val changed = (switchArea.top until switchArea.bottom).any { y ->
            (switchArea.left until switchArea.right).any { x -> channelDistance(on[x, y], Color(before[x, y])) > 30 }
        }
        assertTrue("the switch redraws once checked changes", changed)
    }

    @Test
    fun loadingToggleRowStaysFocusableAndIgnoresInput() {
        var calls = 0
        compose.mainClock.autoAdvance = false
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                Box(Modifier.width(288.dp)) {
                    ListRow("Watchdog", checked = false, onCheckedChange = { calls++ }, modifier = Modifier.testTag("row"), loading = true)
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        markHaptics()
        compose.onNodeWithTag("row").performTouchInput { click() }
        compose.onNodeWithText("Watchdog").performSemanticsAction(SemanticsActions.OnClick)
        compose.mainClock.advanceTimeBy(500)
        assertEquals("calls while loading", 0, calls)
        assertEquals("haptics while loading", NoHaptic, lastHaptic())
        compose.onNodeWithText("Watchdog")
            .assert(isFocusable())
            .assert(hasStateDescription("Loading"))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.Disabled))
    }

    @Test
    fun disabledToggleRowIgnoresInputAndTakesNoFocus() {
        var calls = 0
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                Box(Modifier.width(288.dp)) {
                    ListRow("Privileged", checked = true, onCheckedChange = { calls++ }, modifier = Modifier.testTag("row"), enabled = false)
                }
            }
        }
        markHaptics()
        compose.onNodeWithTag("row").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("calls while disabled", 0, calls)
        assertEquals("haptics while disabled", NoHaptic, lastHaptic())
        compose.onNodeWithText("Privileged").assert(isNotFocusable())
    }
}
