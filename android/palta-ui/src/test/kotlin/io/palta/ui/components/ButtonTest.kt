package io.palta.ui.components

import android.view.ViewConfiguration
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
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
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.abs
import kotlin.math.hypot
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
private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Paper = tokensOf(PaltaAppearance.Paper)

/** An appearance and accent the color cases run in. */
private class Look(val appearance: PaltaAppearance, val accent: PaltaAccent) {
    val theme = tokensOf(appearance)
    val key = "${appearance.name.lowercase()}-${accent.name.lowercase()}"
    val accents: PaltaTokens.Accent = when (accent) {
        PaltaAccent.Neutral -> theme.accents.neutral
        PaltaAccent.Indigo -> theme.accents.indigo
        PaltaAccent.Blue -> theme.accents.blue
        PaltaAccent.Violet -> theme.accents.violet
        PaltaAccent.Amber -> theme.accents.amber
    }
}

private val ColorLooks = listOf(
    Look(PaltaAppearance.Carbon, PaltaAccent.Neutral),
    Look(PaltaAppearance.Carbon, PaltaAccent.Blue),
    Look(PaltaAppearance.Paper, PaltaAccent.Neutral),
)

/** Fill at rest, fill held pressed, and label color of one variant. */
private class VariantColors(val rest: Color, val pressed: Color, val label: Color)

private fun Look.colorsOf(variant: ButtonVariant): VariantColors {
    val colors = theme.colors
    val danger = theme.tones.danger
    return when (variant) {
        ButtonVariant.Primary -> VariantColors(accents.accent, accents.actionPressed, accents.onAccent)
        ButtonVariant.Soft -> VariantColors(colors.control, colors.pressed, colors.inkStrong)
        ButtonVariant.Ghost -> VariantColors(colors.base, colors.control, colors.inkDefault)
        ButtonVariant.Danger -> VariantColors(danger.solid, lerp(danger.solid, Color.Black, 0.12f), danger.onSolid)
        ButtonVariant.DangerSoft -> VariantColors(danger.tint, danger.fill, danger.ink)
    }
}

private fun labelOf(variant: ButtonVariant, index: Int): String = when (variant) {
    ButtonVariant.Primary -> "Pair"
    ButtonVariant.Soft -> "Scan"
    ButtonVariant.Ghost -> "Skip"
    ButtonVariant.Danger -> "Forget"
    ButtonVariant.DangerSoft -> "Remove"
} + " $index"

/** [color] at [alpha] over [under], as a translucent draw leaves it. */
private fun Color.at(alpha: Float, under: Color) = copy(alpha = this.alpha * alpha).compositeOver(under)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class ButtonTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    private fun lip() = with(compose.density) { 1.dp.roundToPx() }

    private fun assertInk(label: String, pixels: Pixels, area: IntRect, fill: Color, ink: Color) {
        val found = pixels.farthestFrom(fill, area)
        assertTrue("$label: expected ${hex(ink.toArgb())}, got ${hex(found)}", channelDistance(found, ink) <= 3)
    }

    private fun assertDarker(label: String, pixels: Pixels, x: Int, y: Int, than: Color) {
        val darkness = 765 - (than.red + than.green + than.blue) * 255f
        assertTrue(
            "$label at ($x, $y): ${hex(pixels[x, y])} is not darker than ${hex(than.toArgb())}",
            channelDistance(pixels[x, y], than) > 2 && pixels.darkness(x, y) > darkness,
        )
    }

    /**
     * Width in px of what is drawn over [backdrop] along pixel row [y] between columns [from] and
     * [until]. The two end pixels count by their antialiased coverage, read against the fill 2 px
     * further in, so the result is not snapped to whole pixels.
     */
    private fun Pixels.span(y: Int, from: Int, until: Int, backdrop: Color): Float {
        val drawn = (from until until).filter { channelDistance(this[it, y], backdrop) > 2 }
        check(drawn.size > 4) { "nothing drawn on row $y between $from and $until" }
        val first = drawn.first()
        val last = drawn.last()
        val back = backdrop.toArgb()
        fun coverage(edge: Int, inner: Int): Float {
            val fill = this[inner, y]
            val shift = intArrayOf(0, 8, 16).maxBy { abs(((fill shr it) and 0xFF) - ((back shr it) and 0xFF)) }
            val b = (back shr shift) and 0xFF
            val f = (fill shr shift) and 0xFF
            val e = (this[edge, y] shr shift) and 0xFF
            return ((e - b).toFloat() / (f - b)).coerceIn(0f, 1f)
        }
        return (last - first - 1) + coverage(first, first + 2) + coverage(last, last - 2)
    }

    @Test
    fun fillsAndLabelsFollowTheVariantAtRestAndHeld() {
        compose.setContent {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (look in ColorLooks) {
                    PaltaTheme(look.appearance, look.accent) {
                        Column(
                            Modifier.testTag(look.key).background(PaltaTheme.colors.base).padding(8.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            for (variant in ButtonVariant.entries) {
                                Button(
                                    labelOf(variant, ColorLooks.indexOf(look)),
                                    onClick = {},
                                    modifier = Modifier.testTag("${look.key} $variant"),
                                    variant = variant,
                                )
                            }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        for (look in ColorLooks) {
            val rest = compose.onNodeWithTag(look.key).pixels()
            for (variant in ButtonVariant.entries) {
                val tag = "${look.key} $variant"
                val expected = look.colorsOf(variant)
                val box = compose.boundsIn(look.key, tag)
                val x = box.left + px(8f).roundToInt()
                val y = box.center.y
                assertPixel("$tag fill at rest", rest, x, y, expected.rest, tolerance = 3)
                val text = compose.textBoundsIn(look.key, labelOf(variant, ColorLooks.indexOf(look)))
                assertInk("$tag label", rest, text, expected.rest, expected.label)

                val node = compose.onNodeWithTag(tag)
                compose.holdPress(node)
                val held = compose.onNodeWithTag(look.key).pixels()
                assertPixel("$tag fill held pressed", held, x, y, expected.pressed, tolerance = 3)
                compose.release(node)
            }
        }
    }

    @Test
    fun edgesAreTheLipOnSolidAndSoftAndNothingOnQuietVariants() {
        compose.setContent {
            Column {
                PaltaTheme(PaltaAppearance.Carbon) {
                    Column(
                        Modifier.testTag(Host).background(PaltaTheme.colors.base).padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp),
                    ) {
                        Button("Scan again", onClick = {}, modifier = Modifier.testTag("soft"))
                        Button("Install update", onClick = {}, modifier = Modifier.testTag("primary"), variant = ButtonVariant.Primary)
                        Button("Forget box", onClick = {}, modifier = Modifier.testTag("danger"), variant = ButtonVariant.Danger)
                        Button("Change source", onClick = {}, modifier = Modifier.testTag("ghost"), variant = ButtonVariant.Ghost)
                        Button("Remove", onClick = {}, modifier = Modifier.testTag("quiet"), variant = ButtonVariant.DangerSoft)
                    }
                }
                PaltaTheme(PaltaAppearance.Paper) {
                    Box(Modifier.testTag("paper").background(PaltaTheme.colors.base).padding(16.dp)) {
                        Button("Pair", onClick = {}, modifier = Modifier.testTag("paper primary"), variant = ButtonVariant.Primary)
                    }
                }
            }
        }
        compose.waitForIdle()
        val colors = Carbon.colors
        val accent = Carbon.accents.neutral.accent
        val danger = Carbon.tones.danger
        val controlLip = Carbon.elevation.controlEdge.single().color
        val plateLip = Carbon.elevation.plateEdge.single().color
        val pixels = compose.onNodeWithTag(Host).pixels()
        val lip = lip()

        for ((tag, fill, edge) in listOf(
            Triple("soft", colors.control, controlLip),
            Triple("primary", accent, plateLip),
            Triple("danger", danger.solid, plateLip),
        )) {
            val box = compose.boundsIn(Host, tag)
            assertPixel("$tag top lip", pixels, box.center.x, box.top + 1, edge.compositeOver(fill))
            assertPixel("$tag fill below the lip", pixels, box.center.x, box.top + lip + 1, fill)
        }
        for ((tag, fill) in listOf("ghost" to colors.base, "quiet" to danger.tint)) {
            val box = compose.boundsIn(Host, tag)
            for (y in box.top until box.top + px(6f).roundToInt()) {
                assertPixel("$tag has no edge", pixels, box.center.x, y, fill)
            }
        }

        val paper = compose.onNodeWithTag("paper").pixels()
        val box = compose.boundsIn("paper", "paper primary")
        assertDarker("Paper Primary 1 px below its bottom", paper, box.center.x, box.bottom, Paper.colors.base)
    }

    @Test
    fun sizesAndTheTouchTargetBeyondTheVisualEdge() {
        var smallClicks = 0
        var iconClicks = 0
        compose.setContent {
            PaltaTheme {
                Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(24.dp)) {
                    Box(Modifier.testTag("default")) { Button("Install update", onClick = {}) }
                    Box(Modifier.testTag("small")) {
                        Button("Stop", onClick = { smallClicks++ }, modifier = Modifier.testTag("small button"), size = ButtonSize.Small)
                    }
                    Box(Modifier.testTag("icon")) {
                        Button(
                            "Refresh", onClick = { iconClicks++ }, modifier = Modifier.testTag("icon button"),
                            size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh,
                        )
                    }
                    Box(Modifier.testTag("start")) { Button("Start", onClick = {}, leadingIcon = PaltaIcons.Play) }
                }
            }
        }
        compose.waitForIdle()
        assertEquals("Default height", px(48f), bounds("default").height, 1f)
        assertEquals("Small height", px(40f), bounds("small").height, 1f)
        assertEquals("Icon height", px(40f), bounds("icon").height, 1f)
        assertEquals("Icon width", px(40f), bounds("icon").width, 1f)
        val text = compose.onNodeWithText("Start", useUnmergedTree = true).fetchSemanticsNode().boundsInRoot.width
        assertEquals("Default width with an icon", px(18f + 20f + 8f + 18f) + text, bounds("start").width, 1f)

        for ((tag, clicks) in listOf("small button" to { smallClicks }, "icon button" to { iconClicks })) {
            val node = compose.onNodeWithTag(tag)
            node.performTouchInput { click(Offset(centerX, -px(5f))) }
            compose.letPressFade()
            assertEquals("$tag clicks from a tap 5.dp above it", 0, clicks())
            node.performTouchInput { click(Offset(centerX, -px(3f))) }
            compose.letPressFade()
            assertEquals("$tag clicks from a tap 3.dp above it", 1, clicks())
        }
    }

    @Test
    fun pressScaleFollowsLayoutAndStaysAtRestWhileLoadingOrDisabled() {
        compose.setContent {
            PaltaTheme {
                Column(
                    Modifier.testTag(Host).width(392.dp).background(PaltaTheme.colors.base).padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(16.dp),
                ) {
                    Button("Scan again", onClick = {}, modifier = Modifier.testTag("intrinsic"))
                    Button("Install update", onClick = {}, modifier = Modifier.testTag("full").fillMaxWidth())
                    Button(
                        "Install the update on every paired box on this network tonight",
                        onClick = {}, modifier = Modifier.testTag("wrapped").fillMaxWidth(),
                    )
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button("Stop", onClick = {}, modifier = Modifier.testTag("start half").weight(1f))
                        Button("Later", onClick = {}, modifier = Modifier.testTag("end half").weight(1f))
                    }
                    Button(
                        "Refresh", onClick = {}, modifier = Modifier.testTag("icon"),
                        size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh,
                    )
                    Button("Connect", onClick = {}, modifier = Modifier.testTag("loading"), loading = true)
                    Button("Upgrade", onClick = {}, modifier = Modifier.testTag("disabled"), enabled = false)
                }
            }
        }
        compose.mainClock.autoAdvance = false
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        val tags = listOf("intrinsic", "full", "wrapped", "start half", "end half", "icon", "loading", "disabled")
        val boxes = tags.associateWith { compose.boundsIn(Host, it) }
        val base = Carbon.colors.base

        fun span(pixels: Pixels, tag: String): Float {
            val box = boxes.getValue(tag)
            return pixels.span(box.center.y, box.left - 4, box.right + 4, base)
        }

        /** Scale and fill 8.dp in from the start, held for `200 ms` past the tap timeout. */
        fun held(tag: String): Pair<Float, Int> {
            val rest = span(compose.onNodeWithTag(Host).pixels(), tag)
            val node = compose.onNodeWithTag(tag)
            compose.holdPress(node)
            compose.mainClock.advanceTimeBy(200)
            val pixels = compose.onNodeWithTag(Host).pixels()
            val box = boxes.getValue(tag)
            val fill = pixels[box.left + px(8f).roundToInt(), box.center.y]
            val scale = span(pixels, tag) / rest
            node.performTouchInput { up() }
            compose.mainClock.advanceTimeBy(1_000)
            return scale to fill
        }

        assertEquals("intrinsic Default", 0.97f, held("intrinsic").first, 0.002f)
        assertEquals("fillMaxWidth Default", 0.985f, held("full").first, 0.002f)
        assertEquals("fillMaxWidth Default with a wrapped label", 0.985f, held("wrapped").first, 0.002f)
        assertEquals("first weighted Default", 0.985f, held("start half").first, 0.002f)
        assertEquals("second weighted Default", 0.985f, held("end half").first, 0.002f)
        assertEquals("Icon", 0.94f, held("icon").first, 0.002f)

        val (loadingScale, loadingFill) = held("loading")
        assertEquals("loading", 1f, loadingScale, 0.002f)
        assertTrue("loading fill held: ${hex(loadingFill)}", channelDistance(loadingFill, Carbon.colors.control) <= 2)
        val (disabledScale, disabledFill) = held("disabled")
        assertEquals("disabled", 1f, disabledScale, 0.002f)
        val disabledRest = Carbon.colors.control.at(0.4f, base)
        assertTrue("disabled fill held: ${hex(disabledFill)}", channelDistance(disabledFill, disabledRest) <= 3)
    }

    @Test
    fun paperGhostFadesBetweenItsPressedFillAndThePlaneUnderIt() {
        compose.setContent {
            PaltaTheme(PaltaAppearance.Paper) {
                Column(Modifier.testTag(Host).background(PaltaTheme.colors.group).padding(16.dp)) {
                    Button("Change source", onClick = {}, modifier = Modifier.testTag("button"), variant = ButtonVariant.Ghost)
                }
            }
        }
        compose.waitForIdle()
        val box = compose.boundsIn(Host, "button")
        val x = box.left + px(10f).roundToInt()
        val y = box.center.y
        val pressed = Paper.colors.control.toArgb()
        val rest = Paper.colors.group.toArgb()
        val node = compose.onNodeWithTag("button")
        compose.holdPress(node)
        node.performTouchInput { up() }
        val samples = mutableListOf<Int>()
        var elapsed = 0L
        while (elapsed <= ViewConfiguration.getPressedStateDuration() + 140L + 64L) {
            compose.mainClock.advanceTimeBy(16)
            elapsed += 16
            samples += compose.onNodeWithTag(Host).pixels()[x, y]
        }
        for ((index, sample) in samples.withIndex()) {
            for (shift in intArrayOf(0, 8, 16)) {
                val c = (sample shr shift) and 0xFF
                val a = (pressed shr shift) and 0xFF
                val b = (rest shr shift) and 0xFF
                assertTrue(
                    "fill ${hex(sample)} at ${(index + 1) * 16} ms leaves the range from ${hex(pressed)} to ${hex(rest)}",
                    c >= minOf(a, b) - 3 && c <= maxOf(a, b) + 3,
                )
            }
        }
        samples.zipWithNext().forEach { (a, b) ->
            assertTrue(
                "fill turns back toward pressed: ${hex(a)} then ${hex(b)}",
                channelDistance(b, Color(rest)) <= channelDistance(a, Color(rest)) + 1,
            )
        }
        assertTrue("fill at rest after the fade: ${hex(samples.last())}", channelDistance(samples.last(), Color(rest)) <= 2)
    }

    @Test
    fun recompositionMidHoldKeepsThePressedFillAndScale() {
        var label by mutableStateOf("Scan again")
        compose.setContent {
            PaltaTheme {
                Column(Modifier.testTag(Host).width(392.dp).background(PaltaTheme.colors.base).padding(16.dp)) {
                    Button(label, onClick = {}, modifier = Modifier.testTag("button"))
                }
            }
        }
        compose.waitForIdle()
        val y = compose.boundsIn(Host, "button").center.y
        val probe = px(16f + 10f).roundToInt()
        val base = Carbon.colors.base
        val node = compose.onNodeWithTag("button")
        compose.holdPress(node)
        compose.runOnIdle {
            label = "Scan again now"
            Snapshot.sendApplyNotifications()
        }
        compose.mainClock.advanceTimeBy(200)
        val held = compose.onNodeWithTag(Host).pixels()
        assertPixel("fill held through the recomposition", held, probe, y, Carbon.colors.pressed)
        val pressedSpan = held.span(y, 0, held.width, base)
        compose.release(node)
        val rest = compose.onNodeWithTag(Host).pixels()
        assertEquals("scale held through the recomposition", 0.97f, pressedSpan / rest.span(y, 0, rest.width, base), 0.002f)
    }

    @Test
    fun loadingKeepsTheSizeSwapsInTheSpinnerAndIgnoresInput() {
        var clicks = 0
        compose.mainClock.autoAdvance = false
        compose.setContent {
            modes.manager = LocalInputModeManager.current
            PaltaTheme {
                Column(Modifier.testTag(Host).background(PaltaTheme.colors.base)) {
                    for (scale in listOf(1f, 2f)) {
                        CompositionLocalProvider(LocalDensity provides Density(2.75f, scale)) {
                            for (icon in listOf(false, true)) {
                                val leading = if (icon) PaltaIcons.Download else null
                                Box(Modifier.testTag("idle $icon $scale")) {
                                    Button("Install update", onClick = {}, variant = ButtonVariant.Primary, leadingIcon = leading)
                                }
                                Box(Modifier.testTag("loading $icon $scale")) {
                                    Button(
                                        "Install update", onClick = { clicks++ },
                                        modifier = Modifier.testTag("button $icon $scale"),
                                        variant = ButtonVariant.Primary, leadingIcon = leading,
                                        loading = true, loadingLabel = "Installing",
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        val fill = Carbon.accents.neutral.accent
        val ink = Carbon.accents.neutral.onAccent
        val radius = px(7.5f)

        fun labelArea(tag: String): IntRect {
            val origin = bounds(Host)
            val box = compose.onNode(hasText("Install update") and hasAnyAncestor(hasTestTag(tag)), useUnmergedTree = true)
                .fetchSemanticsNode().boundsInRoot
            return IntRect(
                (box.left - origin.left).roundToInt(), (box.top - origin.top).roundToInt(),
                (box.right - origin.left).roundToInt(), (box.bottom - origin.top).roundToInt(),
            )
        }

        /** The farthest pixel from the fill in [area], skipping a circle of [radius] around ([cx], [cy]). */
        fun farthestOutside(pixels: Pixels, area: IntRect, cx: Float, cy: Float): Int {
            var worst = 0
            for (y in area.top until area.bottom) {
                for (x in area.left until area.right) {
                    if (hypot(x + 0.5f - cx, y + 0.5f - cy) <= radius) continue
                    worst = maxOf(worst, channelDistance(pixels[x, y], fill))
                }
            }
            return worst
        }

        for (scale in listOf(1f, 2f)) {
            for (icon in listOf(false, true)) {
                val idle = bounds("idle $icon $scale")
                val loading = bounds("loading $icon $scale")
                assertEquals("width with icon $icon at $scale", idle.width, loading.width, 0.01f)
                assertEquals("height with icon $icon at $scale", idle.height, loading.height, 0.01f)

                val box = compose.boundsIn(Host, "loading $icon $scale")
                val idleBox = compose.boundsIn(Host, "idle $icon $scale")
                val cx = if (icon) box.left + px(18f + 10f) else box.center.x.toFloat()
                val cy = box.center.y.toFloat()
                val spinner = IntRect((cx - radius).toInt(), (cy - radius).toInt(), (cx + radius).toInt() + 1, (cy + radius).toInt() + 1)
                val before = compose.onNodeWithTag(Host).pixels()
                repeat(3) { compose.mainClock.advanceTimeByFrame() }
                val after = compose.onNodeWithTag(Host).pixels()
                val turned = (spinner.top until spinner.bottom).any { y ->
                    (spinner.left until spinner.right).any { x -> channelDistance(after[x, y], Color(before[x, y])) > 24 }
                }
                assertTrue("spinner turns with icon $icon at $scale", turned)

                val label = labelArea("loading $icon $scale")
                if (icon) {
                    assertInk("label beside the spinner at $scale", after, label, fill, ink)
                    val slot = IntRect(
                        box.left + px(18f).roundToInt(), box.center.y - px(10f).roundToInt(),
                        box.left + px(38f).roundToInt(), box.center.y + px(10f).roundToInt(),
                    )
                    val idleSlot = IntRect(slot.left, idleBox.center.y - px(10f).roundToInt(), slot.right, idleBox.center.y + px(10f).roundToInt())
                    val idleCy = idleBox.center.y.toFloat()
                    assertTrue("the idle icon reaches past the spinner's circle", farthestOutside(after, idleSlot, cx, idleCy) > 24)
                    val left = farthestOutside(after, slot, cx, cy)
                    assertTrue("icon drawn while loading at $scale: $left channels from the fill", left <= 3)
                } else {
                    val left = farthestOutside(after, label, cx, cy)
                    assertTrue("label drawn while loading at $scale: $left channels from the fill", left <= 3)
                }
            }
        }

        val node = compose.onNodeWithTag("button false 1.0")
        node.performTouchInput { click() }
        compose.mainClock.advanceTimeBy(500)
        compose.enterKeyboardMode(modes)
        node.requestFocus()
        compose.mainClock.advanceTimeByFrame()
        node.assertIsFocused()
        node.performKeyInput { pressKey(Key.Enter) }
        compose.mainClock.advanceTimeBy(500)
        node.performSemanticsAction(SemanticsActions.OnClick)
        compose.mainClock.advanceTimeBy(500)
        assertEquals("clicks while loading", 0, clicks)
        node.assert(hasStateDescription("Installing"))
    }

    @Test
    fun loadingTurnedOnMidPressDropsTheFillAndTheClick() {
        var loading by mutableStateOf(false)
        var clicks = 0
        compose.setContent {
            PaltaTheme {
                Column(Modifier.testTag(Host).background(PaltaTheme.colors.base).padding(16.dp)) {
                    Button("Scan again", onClick = { clicks++ }, modifier = Modifier.testTag("button"), loading = loading)
                }
            }
        }
        compose.waitForIdle()
        val box = compose.boundsIn(Host, "button")
        val x = box.left + px(10f).roundToInt()
        val node = compose.onNodeWithTag("button")
        compose.holdPress(node)
        assertPixel("held", compose.onNodeWithTag(Host).pixels(), x, box.center.y, Carbon.colors.pressed)
        compose.runOnIdle {
            loading = true
            Snapshot.sendApplyNotifications()
        }
        compose.mainClock.advanceTimeByFrame()
        assertPixel("held after loading turned on", compose.onNodeWithTag(Host).pixels(), x, box.center.y, Carbon.colors.control)
        compose.release(node)
        assertEquals("clicks from a press that ended while loading", 0, clicks)
    }

    @Test
    fun disabledIsTheWholeButtonAtFortyPercentWithInsetEdgesOnly() {
        var clicks = 0
        compose.setContent {
            Column {
                for (look in listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)) {
                    PaltaTheme(look) {
                        Column(
                            Modifier.testTag("$look").background(PaltaTheme.colors.base).padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(16.dp),
                        ) {
                            Button(
                                "Install update $look", onClick = { clicks++ }, modifier = Modifier.testTag("$look primary"),
                                variant = ButtonVariant.Primary, enabled = false,
                            )
                            Button("Scan again $look", onClick = { clicks++ }, modifier = Modifier.testTag("$look soft"), enabled = false)
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        for (look in listOf(PaltaAppearance.Carbon, PaltaAppearance.Paper)) {
            val theme = tokensOf(look)
            val base = theme.colors.base
            val pixels = compose.onNodeWithTag("$look").pixels()
            for ((kind, rest) in listOf("primary" to theme.accents.neutral.accent, "soft" to theme.colors.control)) {
                val tag = "$look $kind"
                val box = compose.boundsIn("$look", tag)
                assertPixel("$tag fill", pixels, box.left + px(8f).roundToInt(), box.center.y, rest.at(0.4f, base), tolerance = 3)
                assertPixel("$tag 1 px below its bottom", pixels, box.center.x, box.bottom, base)
                compose.onNodeWithTag(tag)
                    .assert(isNotFocusable())
                    .assert(SemanticsMatcher.keyIsDefined(SemanticsProperties.Disabled))
                    .performTouchInput { click() }
                compose.letPressFade()
            }
        }
        assertEquals("clicks on disabled buttons", 0, clicks)

        val pixels = compose.onNodeWithTag("${PaltaAppearance.Carbon}").pixels()
        val box = compose.boundsIn("${PaltaAppearance.Carbon}", "${PaltaAppearance.Carbon} soft")
        val fill = Carbon.colors.control.at(0.4f, Carbon.colors.base)
        val lipColor = Carbon.elevation.controlEdge.single().color.at(0.4f, fill)
        val top = pixels[box.center.x, box.top + 1]
        val below = pixels[box.center.x, box.top + lip() + 1]
        assertPixel("Carbon Soft lip while disabled", pixels, box.center.x, box.top + 1, lipColor)
        assertTrue(
            "Carbon Soft lip ${hex(top)} differs from the fill under it ${hex(below)}",
            channelDistance(top, Color(below)) >= 3,
        )
    }

    @Test
    fun iconSizeWithoutAnIconThrows() {
        val error = compose.compositionError {
            PaltaTheme { Button(label = "More", onClick = {}, size = ButtonSize.Icon) }
        }
        assertEquals("ButtonSize.Icon needs leadingIcon", error.message)
    }
}
