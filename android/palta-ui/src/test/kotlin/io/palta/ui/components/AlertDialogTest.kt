package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val FooterHost = "footer-host"
private val White = Color(0xFFFFFFFF)
private val Carbon = PaltaAppearance.Carbon.tokens

/** Inset, on each axis, of the point where a corner of radius [radius] crosses its diagonal, in px. */
private fun diagonal(radius: Dp, density: Float) = radius.value * density * (1f - 1f / kotlin.math.sqrt(2f))

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class AlertDialogTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var direction by mutableStateOf(LayoutDirection.Ltr)

    private val density get() = compose.density.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    private fun open(content: @Composable () -> Unit) {
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme { OverlayPage(h, content) }
            }
        }
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
    }

    private fun openSpecimen(specimen: AlertSpecimen = AlertSpecimen.Restart) =
        open { SpecimenDialog(specimen, visible, h) }

    private fun insets(value: TestInsets) {
        compose.runOnIdle { dispatchInsets(h.window.decorView, value) }
        compose.waitForIdle()
    }

    /** Bounds of [node] in the overlay window's root px. */
    private fun bounds(node: SemanticsNodeInteraction) = node.fetchSemanticsNode().boundsInRoot

    private fun text(value: String) = bounds(compose.onNodeWithText(value, useUnmergedTree = true))

    private fun button(label: String) = bounds(compose.onNodeWithText(label))

    private fun plane() = bounds(compose.onNodeWithTag(PlaneTag))

    @Test
    fun planeTitleBodyAndFooterSitWhereTheyBelong() {
        openSpecimen()
        insets(PhoneInsets)
        val plane = plane()
        val window = compose.dialogRoot().fetchSemanticsNode().size
        assertNear("plane width", px(340f), plane.width.roundToInt())
        assertNear("plane start", (window.width - px(340f)) / 2, plane.left.roundToInt())
        assertNear("plane center between the bars", px((24f + 892f - 48f) / 2f), plane.center.y.roundToInt())

        val title = text(RestartTitle)
        assertNear("title top", (plane.top + px(24f)).roundToInt(), title.top.roundToInt())
        assertNear("title start", (plane.left + px(20f)).roundToInt(), title.left.roundToInt())
        val body = text(RestartBody)
        assertNear("body top", (title.bottom + px(8f)).roundToInt(), body.top.roundToInt())

        val dismiss = button("Cancel")
        val confirm = button("Restart")
        assertNear("dismiss height", px(48f), dismiss.height.roundToInt())
        assertNear("confirm height", px(48f), confirm.height.roundToInt())
        assertNear("dismiss start", (plane.left + px(20f)).roundToInt(), dismiss.left.roundToInt())
        assertNear("confirm end", (plane.right - px(20f)).roundToInt(), confirm.right.roundToInt())
        assertNear("footer bottom", (plane.bottom - px(20f)).roundToInt(), confirm.bottom.roundToInt())
        assertNear("gap between the buttons", px(8f), (confirm.left - dismiss.right).roundToInt())
        assertNear("equal widths", dismiss.width.roundToInt(), confirm.width.roundToInt())

        // The hairline is the footer's top rows, full plane width; the footer's 20.dp inset starts there.
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val local = compose.rectIn(PlaneTag, compose.onNodeWithText("Cancel"))
        val line = Carbon.colors.hairline.compositeOver(Carbon.colors.raised)
        val hairline = 1.dp.value.times(density).roundToInt()
        val top = local.top - px(20f)
        for (x in listOf(4, pixels.width / 2, pixels.width - 5)) {
            for (y in top until top + hairline) assertPixel("hairline at x $x", pixels, x, y, line)
            assertPixel("plane above the hairline at x $x", pixels, x, top - 1, Carbon.colors.raised)
            assertPixel("plane below the hairline at x $x", pixels, x, top + hairline, Carbon.colors.raised)
        }
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun narrowWindowShrinksThePlaneAndSplitsTheFooter() {
        openSpecimen()
        assertNear("plane width at 320.dp", px(272f), plane().width.roundToInt())
        assertNear("dismiss width", px(112f), button("Cancel").width.roundToInt())
        assertNear("confirm width", px(112f), button("Restart").width.roundToInt())
    }

    @Test
    fun rightToLeftPutsDismissOnTheRight() {
        direction = LayoutDirection.Rtl
        openSpecimen()
        val plane = plane()
        assertNear("dismiss end", (plane.right - px(20f)).roundToInt(), button("Cancel").right.roundToInt())
        assertNear("confirm start", (plane.left + px(20f)).roundToInt(), button("Restart").left.roundToInt())
    }

    @Test
    fun contentStartsUnderTheBodyAndASectionBringsItsOwnSpace() {
        var plain by mutableStateOf(false)
        open {
            if (plain) {
                SpecimenDialog(AlertSpecimen.Restart, visible, h) {
                    BasicText("Running containers: 3", Modifier.testTag("plain"))
                }
            } else {
                SpecimenDialog(AlertSpecimen.Containers, visible, h)
            }
        }
        val body = text(AlertSpecimen.Containers.body!!)
        // The rows' column brings its own 16.dp; each row has 12.dp above its text.
        val first = text("jellyfin")
        assertNear("first row text top", (body.bottom + px(16f + 12f)).roundToInt(), first.top.roundToInt())
        assertNear("first row text start", text(AlertSpecimen.Containers.title).left.roundToInt(), first.left.roundToInt())

        compose.runOnIdle { plain = true }
        compose.waitForIdle()
        assertNear(
            "plain content top",
            text(RestartBody).bottom.roundToInt(),
            bounds(compose.onNodeWithTag("plain")).top.roundToInt(),
        )
    }

    @Test
    fun keyboardInsetMovesThePlaneUpByHalfItsGrowth() {
        openSpecimen()
        insets(PhoneInsets)
        val before = plane().center.y
        insets(PhoneInsets.copy(ime = 300.dp))
        val after = plane().center.y
        assertNear("plane center shift with a 300.dp keyboard", px(126f), (before - after).roundToInt())
    }

    @Test
    @Config(qualifiers = Landscape)
    fun shortWindowFlipKeepsFocusAndInputState() {
        open {
            SpecimenDialog(AlertSpecimen.Restart, visible, h) {
                // Owned by the dialog's content, so it lives exactly as long as that content.
                val name = rememberTextFieldState()
                Field("Name", Modifier.padding(top = 16.dp)) { Input(name) }
            }
        }
        insets(TestInsets(status = 24.dp, navigation = 0.dp))
        fun field() = compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog()))
        field().performClick()
        field().performTextInput("living-room")
        field().assertIsFocused().assert(hasText("living-room"))

        // 392 - 24 - 200 - 48 leaves a 120.dp plane: the footer stops being pinned.
        insets(TestInsets(status = 24.dp, navigation = 0.dp, ime = 200.dp))
        assertNear("plane height with the keyboard", px(120f), plane().height.roundToInt())
        field().assertIsFocused().assert(hasText("living-room"))
    }

    @Test
    @Config(qualifiers = Landscape)
    fun shortWindowScrollsTheWholeInteriorSoTheFieldAndButtonsStayReachable() {
        openSpecimen(AlertSpecimen.Rename)
        insets(TestInsets(status = 24.dp, navigation = 0.dp, ime = 200.dp))
        assertNear("plane height", px(120f), plane().height.roundToInt())

        val scrolls = SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange)
        compose.onAllNodes(scrolls and hasAnyAncestor(isDialog())).assertCountEquals(1)
        val field = compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog()))
        for ((name, node) in listOf(
            "title" to compose.onNodeWithText("Rename box", useUnmergedTree = true),
            "field" to field,
            "Save" to compose.onNodeWithText("Save"),
            "Cancel" to compose.onNodeWithText("Cancel"),
        )) {
            node.assert(hasAnyAncestor(scrolls), messagePrefixOnError = { "$name is not in the scroll region" })
        }

        field.performScrollTo()
        val shown = plane()
        val box = bounds(field)
        assertTrue("field $box inside the plane $shown", box.top >= shown.top && box.bottom <= shown.bottom)
        compose.onNodeWithText("Save").performScrollTo()
        val end = plane()
        for (label in listOf("Save", "Cancel")) {
            val b = button(label)
            assertTrue("$label $b inside the plane $end", b.top >= end.top && b.bottom <= end.bottom)
        }
    }

    @Test
    fun shadowShowsBelowThePlaneWhileItFadesIn() {
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme(PaltaAppearance.Paper) { OverlayPage(h) { SpecimenDialog(AlertSpecimen.Restart, visible, h) } } }
        compose.waitForIdle()
        compose.mainClock.advanceTimeByFrame()
        compose.writePaused { visible = true }
        compose.frameUntilFading(h)
        val screen = compose.screenPixels()
        val plane = plane()
        val x = plane.center.x.roundToInt()
        // 16.dp below the plane sits in its ambient shadow; 120.dp below is past every layer, on
        // the same page background under the same scrim.
        val probe = screen.getPixel(x, (plane.bottom + px(16f)).roundToInt())
        val control = screen.getPixel(x, (plane.bottom + px(120f)).roundToInt())
        assertTrue(
            "16.dp below the fading plane ${hex(probe)} is not darker than the scrimmed page ${hex(control)}",
            lightness(probe) < lightness(control) - 6,
        )
    }

    @Test
    fun buttonsCallTheirCallbacksAndTheScrimCallsNothing() {
        openSpecimen()
        compose.onNodeWithText("Restart").performClick()
        compose.waitForIdle()
        assertEquals("callbacks after confirm", listOf("confirm"), h.log)
        compose.onNodeWithText("Cancel").performClick()
        compose.waitForIdle()
        assertEquals("callbacks after dismiss", listOf("confirm", "dismiss"), h.log)
        compose.dialogRoot().performTouchInput { click(Offset(8.dp.toPx(), 8.dp.toPx())) }
        compose.waitForIdle()
        assertEquals("callbacks after a scrim tap", listOf("confirm", "dismiss"), h.log)
    }

    @Test
    fun loadingConfirmIgnoresEveryActivationAndReadsItsLabel() {
        var label by mutableStateOf("Loading")
        open { SpecimenDialog(AlertSpecimen.Restart, visible, h, confirmLoading = true, confirmLoadingLabel = label) }
        val confirm = compose.onNodeWithText("Restart")
        confirm.performClick()
        confirm.performSemanticsAction(SemanticsActions.OnClick)
        compose.runOnIdle {
            h.inputModes.requestInputMode(InputMode.Keyboard)
            check(h.inputModes.inputMode == InputMode.Keyboard)
        }
        confirm.requestFocus()
        confirm.performKeyInput { pressKey(Key.Enter) }
        compose.waitForIdle()
        assertEquals("confirm calls while loading", 0, h.count("confirm"))
        confirm.assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Loading"))
        compose.runOnIdle { label = "Restarting" }
        confirm.assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Restarting"))
        compose.onNodeWithText("Cancel").performClick()
        compose.waitForIdle()
        assertEquals("dismiss calls while loading", 1, h.count("dismiss"))
    }

    @Test
    fun disabledConfirmCallsNothing() {
        open { SpecimenDialog(AlertSpecimen.Restart, visible, h, confirmEnabled = false) }
        compose.onNodeWithText("Restart").assertIsNotEnabled().performClick()
        compose.waitForIdle()
        assertEquals("callbacks", emptyList<String>(), h.log)
    }

    @Test
    fun keyboardModeFocusesDismissAtOpenAndTouchModeFocusesNothing() {
        openSpecimen()
        compose.onAllNodes(isFocused()).assertCountEquals(0)
        compose.runOnIdle { visible = false }
        compose.waitForIdle()

        compose.runOnIdle {
            InstrumentationRegistry.getInstrumentation().setInTouchMode(false)
            h.hostInputModes.requestInputMode(InputMode.Keyboard)
            visible = true
        }
        compose.waitForIdle()
        check(compose.runOnIdle { h.inputModes.inputMode } == InputMode.Keyboard) { "the overlay window opened in touch mode" }
        compose.onNodeWithText("Cancel").assertIsFocused()
    }

    @Test
    fun closingReturnsKeyboardFocusToTheOpener() {
        val opener = FocusRequester()
        open {
            Button("Open", onClick = {}, modifier = Modifier.focusRequester(opener))
            SpecimenDialog(AlertSpecimen.Restart, visible, h)
        }
        compose.runOnIdle { visible = false }
        compose.waitForIdle()
        compose.runOnIdle {
            h.hostInputModes.requestInputMode(InputMode.Keyboard)
            check(h.hostInputModes.inputMode == InputMode.Keyboard)
            opener.requestFocus()
        }
        compose.onNodeWithText("Open").assertIsFocused()
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        compose.onNodeWithText("Cancel").performSemanticsAction(SemanticsActions.OnClick)
        compose.runOnIdle {
            check(h.count("dismiss") == 1)
            visible = false
        }
        compose.waitForIdle()
        compose.onNodeWithText("Open").assertIsFocused()
    }

    /**
     * Fails unless each corner of [rect] in [pixels] follows a squircle of its radius in [radii]
     * (top-left, top-right, bottom-right, bottom-left): [fill] just inside its diagonal point and
     * [backdrop] just outside it.
     */
    private fun assertCorners(label: String, pixels: Pixels, rect: IntRect, radii: List<Dp>, fill: Color, backdrop: Color) {
        val corners = listOf("top-left" to (1 to 1), "top-right" to (-1 to 1), "bottom-right" to (-1 to -1), "bottom-left" to (1 to -1))
        for ((index, corner) in corners.withIndex()) {
            val (name, sign) = corner
            val d = diagonal(radii[index], density)
            fun at(inset: Int): Pair<Int, Int> {
                val x = if (sign.first > 0) rect.left + inset else rect.right - 1 - inset
                val y = if (sign.second > 0) rect.top + inset else rect.bottom - 1 - inset
                return x to y
            }
            val inside = at(ceil(d + 1.5f).toInt())
            val outside = at(floor(d - 1.5f).toInt())
            assertPixel("$label $name inside its ${radii[index]} corner", pixels, inside.first, inside.second, fill, 3)
            assertPixel("$label $name outside its ${radii[index]} corner", pixels, outside.first, outside.second, backdrop, 3)
        }
    }

    @Test
    fun dialogFooterButtonsHaveControlCornersInBothDirections() {
        openSpecimen()
        for (rtl in listOf(false, true)) {
            compose.runOnIdle {
                direction = if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
                visible = true
            }
            compose.waitForIdle()
            val pixels = compose.onNodeWithTag(PlaneTag).pixels()
            val all = List(4) { 14.dp }
            val raised = Carbon.colors.raised
            assertCorners("rtl=$rtl dismiss", pixels, compose.rectIn(PlaneTag, compose.onNodeWithText("Cancel")), all, Carbon.colors.control, raised)
            assertCorners(
                "rtl=$rtl confirm", pixels, compose.rectIn(PlaneTag, compose.onNodeWithText("Restart")), all,
                Carbon.accents.neutral.accent, raised,
            )
            compose.runOnIdle { visible = false }
            compose.waitForIdle()
        }
    }

    @Test
    fun footerButtonsInTheOuterCornersTakeTheOuterRadius() {
        var row by mutableStateOf("pair")
        compose.setContent {
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme {
                    Box(Modifier.testTag(FooterHost).background(White).padding(20.dp)) {
                        Box(Modifier.width(336.dp)) {
                            OverlayFooterRow(OverlayFooter(outerRadius = 17.8.dp)) {
                                when (row) {
                                    "pair" -> {
                                        Button("Cancel", onClick = {}, modifier = Modifier.weight(1f).testTag("start"))
                                        Button("Restart", onClick = {}, modifier = Modifier.weight(1f).testTag("end"))
                                    }
                                    "single" -> Button("Restart", onClick = {}, modifier = Modifier.weight(1f).testTag("only"))
                                    else -> {
                                        Button("Sort", onClick = {}, modifier = Modifier.testTag("short"), size = ButtonSize.Small)
                                        Button("Restart", onClick = {}, modifier = Modifier.weight(1f).testTag("tall"))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        fun show(next: String, rtl: Boolean = false) {
            compose.runOnIdle {
                row = next
                direction = if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
            }
            compose.waitForIdle()
        }
        val control = Carbon.colors.control
        val c = 14.dp
        val r = 17.8.dp
        for (rtl in listOf(false, true)) {
            show("pair", rtl)
            val pixels = compose.onNodeWithTag(FooterHost).pixels()
            // Physical corners: top-left, top-right, bottom-right, bottom-left.
            val start = if (rtl) listOf(c, c, r, c) else listOf(c, c, c, r)
            val end = if (rtl) listOf(c, c, c, r) else listOf(c, c, r, c)
            assertCorners("rtl=$rtl start button", pixels, compose.boundsIn(FooterHost, "start"), start, control, White)
            assertCorners("rtl=$rtl end button", pixels, compose.boundsIn(FooterHost, "end"), end, control, White)
        }

        show("single")
        assertCorners(
            "single weighted button", compose.onNodeWithTag(FooterHost).pixels(),
            compose.boundsIn(FooterHost, "only"), listOf(c, c, r, r), control, White,
        )

        show("short")
        val pixels = compose.onNodeWithTag(FooterHost).pixels()
        assertCorners("shorter centered button", pixels, compose.boundsIn(FooterHost, "short"), List(4) { c }, control, White)
        assertCorners("taller button beside it", pixels, compose.boundsIn(FooterHost, "tall"), listOf(c, c, r, c), control, White)
    }
}
