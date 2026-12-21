package io.palta.ui.components

import android.provider.Settings
import android.text.InputType
import android.view.View
import android.view.inputmethod.EditorInfo
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextInputSelection
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.FoundationDrawStats
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.foundation.returnToTouchMode
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val Secret = "hallway-router-5g"

/** Ring stroke and gap at density 2.75: `2.dp` rounds to 6px. */
private const val K = 6
private const val G = 6

/**
 * Largest share of the focus fade one 16 ms frame may cover. The 120 ms press-release curve,
 * cubic (0.2, 0.8, 0.2, 1), covers about 0.51 in its first frame; a snap or a ring that switches
 * width covers all of it in one.
 */
private const val MaxFadeStep = 0.6f

/** What a well draws in one appearance, composited the way it lands on `base`. */
private class WellColors(look: PaltaAppearance) {
    private val theme = tokensOf(look)
    val base = theme.colors.base
    val field = theme.colors.field.compositeOver(base)
    val rest = theme.colors.border.compositeOver(field)
    val lift = theme.colors.borderFocus.compositeOver(field)
    val danger = theme.tones.danger.solid.compositeOver(field)
    val focus = theme.accents.neutral.focus.compositeOver(base)
    val focusDanger = theme.colors.focusDanger.compositeOver(base)
    val focusInWell = theme.accents.neutral.focus.compositeOver(field)
    val inkMuted = theme.colors.inkMuted.compositeOver(field)
}

/** Where a pixel sits between [from] (0) and [to] (1), on the channel where the two differ most. */
private fun share(pixel: Int, from: Color, to: Color): Float {
    val f = from.toArgb()
    val t = to.toArgb()
    val shift = intArrayOf(0, 8, 16).maxBy { abs(((f shr it) and 0xFF) - ((t shr it) and 0xFF)) }
    val fc = (f shr shift) and 0xFF
    val tc = (t shr shift) and 0xFF
    return (((pixel shr shift) and 0xFF) - fc).toFloat() / (tc - fc)
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class InputTest {
    private val motion = MutableMotionScale()

    @get:Rule val compose = createComposeRule(motion)

    private val modes = InputModes()
    private lateinit var view: View
    private lateinit var focusManager: FocusManager

    @After
    fun leaveKeyboardMode() {
        if (::view.isInitialized) returnToTouchMode(view)
    }

    private fun px(dp: Float) = (dp * compose.density.density).roundToInt()

    /** [content] in a `base` host tagged [Host], 24.dp in from every edge, in [look]. */
    private fun show(look: PaltaAppearance = PaltaAppearance.Carbon, content: @Composable ColumnScope.() -> Unit) {
        compose.setContent {
            view = LocalView.current
            modes.manager = LocalInputModeManager.current
            focusManager = LocalFocusManager.current
            PaltaTheme(look) {
                Column(
                    Modifier.testTag(Host).fillMaxWidth().background(PaltaTheme.colors.base).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(24.dp),
                    content = content,
                )
            }
        }
        compose.waitForIdle()
    }

    private fun named(name: String) = Modifier.semantics { hintText = name }

    private fun hostPixels() = compose.onNodeWithTag(Host).pixels()

    private fun box(tag: String) = compose.boundsIn(Host, tag)

    /** The button named [name] inside the field tagged [field]. */
    private fun button(field: String, name: String): SemanticsNodeInteraction =
        compose.onNode(hasContentDescription(name) and hasAnyAncestor(hasTestTag("$field slot")))

    /** The top edge of [well] at its middle: [rows] px of [edge], then the fill. */
    private fun assertTopEdge(label: String, pixels: Pixels, well: IntRect, edge: Color, rows: Int, fill: Color) {
        assertColumn("$label edge", pixels, well.center.x, well.top, rows, edge)
        assertPixel("$label fill under the edge", pixels, well.center.x, well.top + rows, fill)
    }

    /** The `K` px band starting `G` px outside the well on all four sides, and the gap before it. */
    private fun assertOuterRing(label: String, pixels: Pixels, well: IntRect, ring: Color, base: Color) {
        val midX = well.center.x
        val midY = well.center.y
        for (i in 0 until G) {
            assertPixel("$label gap right +$i", pixels, well.right + i, midY, base)
            assertPixel("$label gap below +$i", pixels, midX, well.bottom + i, base)
        }
        for (i in G until G + K) {
            assertPixel("$label ring right +$i", pixels, well.right + i, midY, ring)
            assertPixel("$label ring below +$i", pixels, midX, well.bottom + i, ring)
            assertPixel("$label ring above -$i", pixels, midX, well.top - 1 - i, ring)
            assertPixel("$label ring left -$i", pixels, well.left - 1 - i, midY, ring)
        }
    }

    /**
     * Every pixel within 16.dp around [well] that is outside its box, or inside the box but clear of
     * its `14.dp` squircle, equals [base].
     */
    private fun assertNothingOutside(label: String, pixels: Pixels, well: IntRect, base: Color) {
        val mask = PlaneMask(well.width, well.height, compose.density.density, radiusDp = 14f)
        val margin = px(16f)
        for (y in max(0, well.top - margin) until min(pixels.height, well.bottom + margin)) {
            for (x in max(0, well.left - margin) until min(pixels.width, well.right + margin)) {
                val inside = x in well.left until well.right && y in well.top until well.bottom
                if (inside && !mask.clearOfContour(x - well.left, y - well.top)) continue
                assertPixel("$label outside the well", pixels, x, y, base)
            }
        }
    }

    /**
     * A button with the `Inner` ring at `10.dp` sitting in a well: the ring covers the outermost `K` px
     * at its top middle and the corner inside its own contour, and nothing between it and the well's
     * edge carries focus.
     */
    private fun assertButtonInWell(label: String, pixels: Pixels, well: IntRect, button: IntRect, c: WellColors) {
        val x = button.center.x
        assertColumn("$label ring inside the top", pixels, x, button.top, K, c.focusInWell, tolerance = 3)
        assertColumn("$label well edge above the button", pixels, x, well.top, 3, c.rest)
        for (y in well.top + 3 until button.top) assertPixel("$label well fill above the button", pixels, x, y, c.field)
        val y = button.center.y
        val end = if (button.center.x > well.center.x) well.right else well.left - 1
        val towardEnd = if (end == well.right) 1 else -1
        val buttonEnd = if (towardEnd == 1) button.right else button.left - 1
        var column = buttonEnd
        while (column != end - 3 * towardEnd) {
            assertPixel("$label well fill past the button's end", pixels, column, y, c.field)
            column += towardEnd
        }
        for (i in 1..3) assertPixel("$label well edge past the button's end", pixels, end - i * towardEnd, y, c.rest)
        val band = px(2f)
        for (by in button.top - band until button.bottom + band) {
            for (bx in button.left - band until button.right + band) {
                if (bx in button.left until button.right && by in button.top until button.bottom) continue
                assertTrue(
                    "$label: focus at ($bx, $by) outside the button, ${hex(pixels[bx, by])}",
                    channelDistance(pixels[bx, by], c.focusInWell) > 24,
                )
            }
        }
        val inner = PlaneMask(button.width, button.height, compose.density.density, radiusDp = 10f)
        val outer = PlaneMask(button.width, button.height, compose.density.density, radiusDp = 14f)
        val corner = if (towardEnd == 1) Corner.TopRight else Corner.TopLeft
        val t = (0 until button.width / 2).firstOrNull {
            inner.coverage(inner.x(corner, it), inner.y(corner, it)) == 255 &&
                outer.coverage(outer.x(corner, it), outer.y(corner, it)) == 0
        }
        checkNotNull(t) { "$label: no pixel on the corner diagonal is inside 10.dp and outside 14.dp" }
        assertPixel(
            "$label ring in the corner inside 10.dp and outside 14.dp",
            pixels, button.left + inner.x(corner, t), button.top + inner.y(corner, t), c.focusInWell, tolerance = 3,
        )
    }

    private fun edges(look: PaltaAppearance) {
        val c = WellColors(look)
        show(look) {
            Input(rememberTextFieldState(), Modifier.testTag("rest").then(named("Name")))
            Input(rememberTextFieldState("Living Room"), Modifier.testTag("invalid").then(named("Container name")), invalid = true)
            Input(rememberTextFieldState("192.0.2.143"), Modifier.testTag("readonly").then(named("Address")), readOnly = true)
            Box(Modifier.testTag("password slot")) {
                Input(rememberTextFieldState(Secret), Modifier.testTag("password").then(named("Wi-Fi password")), password = true)
            }
            Box(Modifier.testTag("trailing slot")) {
                Input(
                    rememberTextFieldState("192.0.2.143"), Modifier.testTag("trailing").then(named("Address")),
                    trailing = {
                        Button("Copy address", {}, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Link)
                    },
                )
            }
        }
        var pixels = hostPixels()
        val rest = box("rest")
        assertTopEdge("$look at rest", pixels, rest, c.rest, 3, c.field)
        assertNothingOutside("$look at rest", pixels, rest, c.base)
        assertTopEdge("$look invalid", pixels, box("invalid"), c.danger, 4, c.field)
        val readOnly = box("readonly")
        assertPixel("$look read-only middle", pixels, readOnly.center.x, readOnly.center.y, c.base)

        compose.onNodeWithTag("rest").performTouchInput { click() }
        compose.waitForIdle()
        compose.onNodeWithTag("rest").assertIsFocused()
        pixels = hostPixels()
        assertTopEdge("$look touch-focused", pixels, rest, c.lift, 4, c.field)
        assertNothingOutside("$look touch-focused", pixels, rest, c.base)

        compose.enterKeyboardMode(modes)
        compose.onNodeWithTag("rest").requestFocus()
        compose.waitForIdle()
        pixels = hostPixels()
        assertTopEdge("$look keyboard-focused", pixels, rest, c.lift, 4, c.field)
        assertOuterRing("$look keyboard-focused", pixels, rest, c.focus, c.base)

        compose.onNodeWithTag("invalid").requestFocus()
        compose.waitForIdle()
        pixels = hostPixels()
        assertTopEdge("$look invalid keyboard-focused", pixels, box("invalid"), c.danger, 4, c.field)
        assertOuterRing("$look invalid keyboard-focused", pixels, box("invalid"), c.focusDanger, c.base)

        val reveal = button("password", "Show password")
        reveal.requestFocus()
        compose.waitForIdle()
        reveal.assertIsFocused()
        assertButtonInWell(
            "$look reveal button", hostPixels(), box("password"), compose.rectIn(Host, reveal), c,
        )

        val copy = button("trailing", "Copy address")
        copy.requestFocus()
        compose.waitForIdle()
        copy.assertIsFocused()
        assertButtonInWell("$look trailing button", hostPixels(), box("trailing"), compose.rectIn(Host, copy), c)
    }

    @Test fun edgesRingsAndButtonsInTheWellCarbon() = edges(PaltaAppearance.Carbon)

    @Test fun edgesRingsAndButtonsInTheWellPaper() = edges(PaltaAppearance.Paper)

    @Test
    fun focusFadesTheLiftInAndOutWithoutRebuildingPaths() {
        val c = WellColors(PaltaAppearance.Carbon)
        show { Input(rememberTextFieldState(), Modifier.testTag("field").then(named("Name"))) }
        val well = box("field")
        val x = well.center.x
        compose.mainClock.autoAdvance = false
        hostPixels()

        /** Per frame: the outermost pixel from rest to lift, and the 4th pixel from fill to lift. */
        fun frames(count: Int): List<Pair<Float, Float>> = (0 until count).map {
            compose.mainClock.advanceTimeByFrame()
            val pixels = hostPixels()
            share(pixels[x, well.top], c.rest, c.lift) to share(pixels[x, well.top + 3], c.field, c.lift)
        }

        fun assertFade(label: String, samples: List<Pair<Float, Float>>, rising: Boolean) {
            val fourth = samples.map { if (rising) it.second else 1f - it.second }
            val outer = samples.map { if (rising) it.first else 1f - it.first }
            for (i in 1 until samples.size) {
                assertTrue("$label: 4th pixel went back at frame $i: $fourth", fourth[i] >= fourth[i - 1] - 0.03f)
                assertTrue("$label: 4th pixel jumped at frame $i: $fourth", fourth[i] - fourth[i - 1] <= MaxFadeStep)
                assertTrue("$label: outermost pixel jumped at frame $i: $outer", abs(outer[i] - outer[i - 1]) <= MaxFadeStep)
            }
            val start = fourth.indexOfFirst { it > 0.02f }
            val end = fourth.indexOfFirst { it >= 0.98f }
            assertTrue("$label never started: $fourth", start >= 0)
            assertTrue("$label never finished: $fourth", end >= 0)
            assertTrue("$label took ${end - start + 1} frames: $fourth", end - start <= 8)
            assertTrue("$label did not fade: $fourth", fourth.count { it > 0.02f && it < 0.98f } >= 2)
        }

        val builds = FoundationDrawStats.pathBuilds
        compose.onNodeWithTag("field").performTouchInput { click() }
        assertFade("focus", frames(14), rising = true)
        compose.runOnIdle { focusManager.clearFocus() }
        assertFade("unfocus", frames(14), rising = false)

        compose.onNodeWithTag("field").performTouchInput { click() }
        val partial = frames(3)
        compose.runOnIdle { focusManager.clearFocus() }
        val reversed = frames(14)
        val turning = (partial + reversed).map { it.second }
        for (i in 1 until turning.size) {
            assertTrue("reversal jumped at frame $i: $turning", abs(turning[i] - turning[i - 1]) <= MaxFadeStep)
        }
        assertTrue("reversal did not end at rest: $turning", turning.last() <= 0.02f)
        assertEquals("paths built while fading", 0, FoundationDrawStats.pathBuilds - builds)

        compose.runOnIdle { motion.scaleFactor = 0f }
        compose.onNodeWithTag("field").performTouchInput { click() }
        repeat(2) { compose.mainClock.advanceTimeByFrame() }
        val pixels = hostPixels()
        assertPixel("lift at reduced motion", pixels, x, well.top + 3, c.lift)
    }

    @Test
    fun heightIs48AndFollowsTheLineHeightAtDoubleFontScale() {
        var lineHeight = 0f
        show {
            Input(rememberTextFieldState("living-room-tv"), Modifier.testTag("plain").then(named("Name")))
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale = 2f)) {
                lineHeight = with(LocalDensity.current) { PaltaTheme.typography.body.lineHeight.toDp() }.value
                Input(rememberTextFieldState("living-room-tv"), Modifier.testTag("large").then(named("Name")))
            }
        }
        assertNear("height", px(48f), box("plain").height)
        val textHeight = compose.onNodeWithTag("large").textLayout().size.height
        assertNear("height at font scale 2", max(px(48f), max(px(lineHeight), textHeight) + px(16f)), box("large").height)
    }

    @Test
    fun textIconAndRevealSitOnTheirInsetsAndMirrorInRtl() {
        show {
            for (direction in LayoutDirection.entries) {
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    Input(rememberTextFieldState("Hello"), Modifier.testTag("$direction plain").then(named("Name")))
                    Input(
                        rememberTextFieldState("Hello"), Modifier.testTag("$direction icon").then(named("Server")),
                        leadingIcon = PaltaIcons.Globe,
                    )
                    Box(Modifier.testTag("$direction reveal slot")) {
                        Input(
                            rememberTextFieldState("hallway"), Modifier.testTag("$direction reveal").then(named("Wi-Fi password")),
                            password = true,
                        )
                    }
                    Reference(Modifier.testTag("$direction ref icon")) {
                        val colors = PaltaTheme.colors
                        PaltaIcon(
                            PaltaIcons.Globe, null, Modifier.padding(start = 14.dp).align(Alignment.CenterStart),
                            size = 20.dp, tint = { colors.inkMuted },
                        )
                    }
                }
            }
            Reference(Modifier.testTag("ref text")) { ReferenceText(14f) }
            Reference(Modifier.testTag("ref icon text")) { ReferenceText(44f) }
        }
        val c = WellColors(PaltaAppearance.Carbon)
        val pixels = hostPixels()

        /** Ink start of the box tagged [tag] from [inset] dp in, measured from the start side. */
        fun inkStart(tag: String, inset: Float, rtl: Boolean = false): Int {
            val b = box(tag)
            val rows = b.center.y - 4..b.center.y + 4
            return if (rtl) {
                val found = checkNotNull(pixels.inkColumn(rows, b.right - 1 - px(inset), b.left, c.field)) { "no ink in $tag" }
                b.right - 1 - found
            } else {
                val found = checkNotNull(pixels.inkColumn(rows, b.left + px(inset), b.right, c.field)) { "no ink in $tag" }
                found - b.left
            }
        }
        val ltr = LayoutDirection.Ltr
        val rtl = LayoutDirection.Rtl
        assertNear("text start without an icon", inkStart("ref text", 4f), inkStart("$ltr plain", 4f))
        assertNear("text start after the icon", inkStart("ref icon text", 36f), inkStart("$ltr icon", 36f))
        assertNear("icon start", inkStart("$ltr ref icon", 4f), inkStart("$ltr icon", 4f))
        assertNear("icon start in RTL", inkStart("$rtl ref icon", 4f, rtl = true), inkStart("$rtl icon", 4f, rtl = true))

        for (direction in LayoutDirection.entries) {
            val well = box("$direction reveal")
            val reveal = compose.rectIn(Host, button("$direction reveal", "Show password"))
            assertNear("$direction reveal width", px(40f), reveal.width)
            if (direction == ltr) {
                assertNear("reveal end inset", px(4f), well.right - reveal.right)
            } else {
                assertNear("reveal end inset in RTL", px(4f), reveal.left - well.left)
            }
        }

        for (direction in LayoutDirection.entries) {
            val node = compose.onNodeWithTag("$direction plain")
            node.performTouchInput {
                val x = if (direction == ltr) 6.dp.toPx() else width - 6.dp.toPx()
                click(Offset(x, centerY))
            }
            compose.waitForIdle()
            node.assertIsFocused()
        }
    }

    @Composable
    private fun Reference(modifier: Modifier, content: @Composable BoxScope.() -> Unit) {
        val colors = PaltaTheme.colors
        Box(modifier.fillMaxWidth().height(48.dp).background(colors.field.compositeOver(colors.base)), content = content)
    }

    @Composable
    private fun BoxScope.ReferenceText(start: Float) {
        val colors = PaltaTheme.colors
        BasicText(
            "Hello", Modifier.padding(start = start.dp).align(Alignment.CenterStart),
            style = PaltaTheme.typography.body.copy(textDirection = TextDirection.Content),
            color = { colors.inkStrong },
        )
    }

    @Test
    fun placeholderIsMutedDrawnTextOnlyWhileEmpty() {
        val c = WellColors(PaltaAppearance.Carbon)
        show {
            Input(rememberTextFieldState(), Modifier.testTag("field").then(named("Name")), placeholder = "living-room-tv")
        }
        val well = box("field")
        val rows = well.center.y - px(6f)..well.center.y + px(6f)
        val area = IntRect(well.left + px(14f), rows.first, well.left + px(140f), rows.last + 1)
        assertInk("placeholder", hostPixels(), area, c.field, c.inkMuted)
        compose.onAllNodes(hasText("living-room-tv", substring = true), useUnmergedTree = true).assertCountEquals(0)
        compose.onAllNodes(hasContentDescription("living-room-tv", substring = true), useUnmergedTree = true)
            .assertCountEquals(0)

        compose.onNodeWithTag("field").performTextInput("a")
        compose.waitForIdle()
        val pixels = hostPixels()
        for (y in rows) {
            for (x in well.left + px(34f) until well.left + px(140f)) {
                assertPixel("placeholder gone after typing", pixels, x, y, c.field)
            }
        }
    }

    @Test
    fun passwordHidesTheValueAndRevealKeepsFocusAndSelection() {
        val state = TextFieldState(Secret)
        show {
            Box(Modifier.testTag("password slot")) {
                Input(state, Modifier.testTag("password").then(named("Wi-Fi password")), password = true)
            }
        }
        val node = compose.onNodeWithTag("password")
        fun obfuscated() = node.fetchSemanticsNode().config.getOrNull(SemanticsProperties.IsPasswordObfuscated)
        fun shown() = node.textLayout().layoutInput.text.text

        assertEquals("obfuscated before reveal", true, obfuscated())
        val hidden = shown()
        assertEquals("obscured length", Secret.length, hidden.length)
        assertTrue("obscured text holds a plain character: $hidden", hidden.none { it in Secret })

        node.requestFocus()
        node.performTextInputSelection(TextRange(2, 5))
        compose.waitForIdle()
        button("password", "Show password").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("obfuscated after reveal", false, obfuscated())
        assertEquals("text after reveal", Secret, shown())
        button("password", "Hide password").assertExists()
        compose.onAllNodes(hasContentDescription("Show password"), useUnmergedTree = true).assertCountEquals(0)
        node.assertIsFocused()
        assertEquals("selection after reveal", TextRange(2, 5), compose.runOnIdle { state.selection })
    }

    @Test
    fun revealAndTextSurviveRecreation() {
        val tester = StateRestorationTester(compose)
        lateinit var state: TextFieldState
        tester.setContent {
            PaltaTheme {
                Box(Modifier.testTag("password slot")) {
                    state = rememberTextFieldState(Secret)
                    Input(state, Modifier.testTag("password").then(named("Wi-Fi password")), password = true)
                }
            }
        }
        button("password", "Show password").performTouchInput { click() }
        compose.waitForIdle()
        tester.emulateSavedInstanceStateRestore()
        compose.waitForIdle()
        val config = compose.onNodeWithTag("password").fetchSemanticsNode().config
        assertEquals("obfuscated after recreation", false, config.getOrNull(SemanticsProperties.IsPasswordObfuscated))
        button("password", "Hide password").assertExists()
        assertEquals("text after recreation", Secret, compose.runOnIdle { state.text.toString() })
    }

    @Test
    @Config(sdk = [31, 33, 34])
    fun typedCharacterStaysHiddenWhenShowPasswordIsOff() {
        Settings.System.putInt(RuntimeEnvironment.getApplication().contentResolver, Settings.System.TEXT_SHOW_PASSWORD, 0)
        show { Input(rememberTextFieldState(), Modifier.testTag("password").then(named("PIN")), password = true) }
        compose.mainClock.autoAdvance = false
        val node = compose.onNodeWithTag("password")
        node.performTextInput("x")
        compose.mainClock.advanceTimeByFrame()
        val shown = node.textLayout().layoutInput.text.text
        assertEquals("one character typed", 1, shown.length)
        assertNotEquals("the typed character shows in the clear", "x", shown)
    }

    @Test
    fun disabledPasswordDimsTheRevealIconOnce() {
        val theme = tokensOf(PaltaAppearance.Carbon).colors
        val fill = theme.field.copy(alpha = 0.4f).compositeOver(theme.base)
        show {
            Box(Modifier.testTag("password slot")) {
                Input(
                    rememberTextFieldState(Secret), Modifier.testTag("password").then(named("Wi-Fi password")),
                    password = true, enabled = false,
                )
            }
        }
        val pixels = hostPixels()
        val well = box("password")
        assertPixel("disabled fill", pixels, well.left + px(6f), well.center.y, fill)
        val eye = compose.rectIn(Host, button("password", "Show password"))
        assertInk("eye icon", pixels, eye, fill, theme.inkDefault.copy(alpha = 0.4f).compositeOver(fill))
    }

    @Test
    fun readOnlyPasswordRevealsButIgnoresEdits() {
        val state = TextFieldState(Secret)
        show {
            Box(Modifier.testTag("password slot")) {
                Input(state, Modifier.testTag("password").then(named("Wi-Fi password")), readOnly = true, password = true)
            }
        }
        val node = compose.onNodeWithTag("password")
        fun obfuscated() = node.fetchSemanticsNode().config.getOrNull(SemanticsProperties.IsPasswordObfuscated)
        button("password", "Show password").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("obfuscated after reveal", false, obfuscated())
        button("password", "Hide password").performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("obfuscated after hide", true, obfuscated())

        val config = node.fetchSemanticsNode().config
        assertEquals("editable", false, config.getOrNull(SemanticsProperties.IsEditable))
        for (action in listOf(SemanticsActions.SetText, SemanticsActions.InsertTextAtCursor, SemanticsActions.PasteText)) {
            assertFalse("read-only password offers ${action.name}", action in config)
        }
        node.requestFocus()
        node.performKeyInput { pressKey(Key.X) }
        compose.waitForIdle()
        assertEquals("text after a key press", Secret, compose.runOnIdle { state.text.toString() })
    }

    @Test
    fun passwordKeyboardDefaultsYieldToTheCaller() {
        show {
            Input(rememberTextFieldState(), Modifier.testTag("default").then(named("Wi-Fi password")), password = true)
            Input(
                rememberTextFieldState(), Modifier.testTag("number").then(named("PIN")), password = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            )
            Input(
                rememberTextFieldState(), Modifier.testTag("autocorrect").then(named("Passphrase")), password = true,
                keyboardOptions = KeyboardOptions(autoCorrectEnabled = true),
            )
        }

        fun inputType(tag: String): Int {
            compose.onNodeWithTag(tag).requestFocus()
            compose.waitForIdle()
            return compose.runOnIdle {
                val info = EditorInfo()
                checkNotNull(view.onCreateInputConnection(info)) { "no input session on the focused $tag field" }
                info.inputType
            }
        }
        val autoCorrect = InputType.TYPE_TEXT_FLAG_AUTO_CORRECT
        val default = inputType("default")
        assertEquals("default class", InputType.TYPE_CLASS_TEXT, default and InputType.TYPE_MASK_CLASS)
        assertEquals("default variation", InputType.TYPE_TEXT_VARIATION_PASSWORD, default and InputType.TYPE_MASK_VARIATION)
        assertEquals("default autocorrect flag", 0, default and autoCorrect)

        val number = inputType("number")
        assertEquals("number class", InputType.TYPE_CLASS_NUMBER, number and InputType.TYPE_MASK_CLASS)
        assertEquals("number variation", InputType.TYPE_NUMBER_VARIATION_PASSWORD, number and InputType.TYPE_MASK_VARIATION)

        val corrected = inputType("autocorrect")
        assertEquals("caller's autocorrect flag", autoCorrect, corrected and autoCorrect)
    }

    @Test
    fun imeActionAndInputTransformationPassThrough() {
        var actions = 0
        val state = TextFieldState()
        show {
            Input(
                state, Modifier.testTag("port").then(named("Port")),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
                onKeyboardAction = object : KeyboardActionHandler {
                    override fun onKeyboardAction(performDefaultAction: () -> Unit) {
                        actions++
                    }
                },
                inputTransformation = DigitsOnly,
            )
        }
        val node = compose.onNodeWithTag("port")
        node.performImeAction()
        compose.waitForIdle()
        assertEquals("IME actions", 1, actions)
        node.performTextInput("12a3")
        compose.waitForIdle()
        assertEquals("text after typing 12a3", "123", compose.runOnIdle { state.text.toString() })
    }

    @Test
    fun textAndSelectionSurviveRecreation() {
        val tester = StateRestorationTester(compose)
        lateinit var state: TextFieldState
        tester.setContent {
            PaltaTheme {
                state = rememberTextFieldState("living-room-tv")
                Input(state, Modifier.testTag("name").then(named("Name")))
            }
        }
        compose.runOnIdle { state.edit { selection = TextRange(2, 6) } }
        tester.emulateSavedInstanceStateRestore()
        compose.waitForIdle()
        assertEquals("text", "living-room-tv", compose.runOnIdle { state.text.toString() })
        assertEquals("selection", TextRange(2, 6), compose.runOnIdle { state.selection })
        val config = compose.onNodeWithTag("name").fetchSemanticsNode().config
        assertEquals("text on the node", "living-room-tv", config.getOrNull(SemanticsProperties.EditableText)?.text)
        assertEquals("selection on the node", TextRange(2, 6), config.getOrNull(SemanticsProperties.TextSelectionRange))
    }
}
