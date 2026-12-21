package io.palta.ui.components

import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sqrt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Carbon = PaltaAppearance.Carbon.tokens

/** Where a menu's trigger sits in the page, in dp. */
private data class Trigger(val x: Float, val y: Float, val width: Float = 40f, val height: Float = 40f)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class DropdownMenuTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var anchor by mutableStateOf(Rect.Zero)
    private var trigger by mutableStateOf(Trigger(356f, 32f))
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var started = false

    private val density get() = compose.density.density

    private fun px(dp: Float) = (dp * density).roundToInt()

    @Composable
    private fun page(menu: @Composable () -> Unit) {
        CompositionLocalProvider(LocalLayoutDirection provides direction) {
            PaltaTheme {
                OverlayPage(h) {
                    MenuTrigger(trigger.x.dp, trigger.y.dp, trigger.width.dp, trigger.height.dp) { anchor = it }
                    menu()
                }
            }
        }
    }

    /** Opens [menu] from [at]; the page is composed once per test and the trigger moved after that. */
    private fun open(at: Trigger, menu: @Composable () -> Unit = { SpecimenMenu(MenuSpecimen.Actions, visible, anchor, h) }) {
        if (!started) {
            trigger = at
            compose.setContent { page(menu) }
            started = true
        } else {
            compose.runOnIdle {
                visible = false
                trigger = at
            }
        }
        compose.waitForIdle()
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
    }

    private fun plane() = compose.onNodeWithTag(PlaneTag).fetchSemanticsNode().boundsInRoot

    private fun item(label: String) = compose.onNodeWithTag(label).fetchSemanticsNode().boundsInRoot

    private fun dp(px: Float) = px / density

    @Test
    fun menuOpensBesideItsTriggerAndFlipsWhenThereIsNoRoom() {
        open(Trigger(356f, 32f))
        assertEquals("plane end under a trigger at the bar's end", 396f, dp(plane().right), 0.5f)
        assertEquals("plane top 4.dp under the trigger", 76f, dp(plane().top), 0.5f)

        open(Trigger(16f, 120f))
        assertEquals("plane start under a trigger at the page's start", 16f, dp(plane().left), 0.5f)

        open(Trigger(16f, 800f))
        assertEquals("plane bottom 4.dp over a trigger near the bottom", 796f, dp(plane().bottom), 0.5f)
    }

    @Test
    fun longMenuTakesTheLargerSideAndScrolls() {
        open(Trigger(16f, 420f)) { SpecimenMenu(MenuSpecimen.LongList, visible, anchor, h) }
        val scroll = compose.onNode(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange) and hasAnyAncestor(isDialog()),
        ).fetchSemanticsNode().config[SemanticsProperties.VerticalScrollAxisRange]
        assertTrue("scroll range of the capped plane: ${scroll.maxValue()}", scroll.maxValue() > 0f)
        compose.runOnIdle { dispatchInsets(h.window.decorView, PhoneInsets) }
        compose.waitForIdle()
        val plane = plane()
        // The trigger spans 420..460.dp. With the 24.dp and 48.dp bars and 16.dp margins, 376.dp
        // are free above it and 364.dp below, so the capped plane fills 40..416.dp.
        assertEquals("plane bottom 4.dp over the trigger", 416f, dp(plane.bottom), 0.5f)
        assertEquals("plane top at the safe area's top", 40f, dp(plane.top), 0.5f)
    }

    @Test
    fun rightToLeftStartsTheMenuAtTheTriggersRightEdge() {
        val wide = Trigger(120f, 120f, width = 160f)
        open(wide)
        assertEquals("plane start in LTR, on the trigger's left", dp(anchor.left), dp(plane().left), 0.5f)
        compose.runOnIdle { direction = LayoutDirection.Rtl }
        open(wide)
        // The trigger's offset is logical, so in RTL it spans 132..292.dp.
        assertEquals("trigger right in RTL", 292f, dp(compose.runOnIdle { anchor.right }), 0.5f)
        assertEquals("plane start in RTL, on the trigger's right", 292f, dp(plane().right), 0.5f)
    }

    @Test
    fun anchorMapsByTheDifferenceOfTheWindowOrigins() {
        assertEquals(
            Rect(10f, 90f, 50f, 130f),
            menuAnchorInDialog(Rect(10f, 10f, 50f, 50f), Offset(0f, 100f), Offset(0f, 20f)),
        )
    }

    @Test
    fun hostViewBelowTheWindowTopKeepsTheMenuOnItsTrigger() {
        compose.runOnUiThread {
            val activity = compose.activity
            val host = ComposeView(activity).apply {
                setContent { page { SpecimenMenu(MenuSpecimen.Actions, visible, anchor, h) } }
            }
            val frame = FrameLayout(activity)
            frame.addView(
                host,
                FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                    .apply { topMargin = px(200f) },
            )
            activity.setContentView(frame)
        }
        compose.runOnIdle { trigger = Trigger(16f, 120f) }
        compose.waitForIdle()
        val bounds = compose.runOnIdle { anchor }
        check(dp(bounds.top) >= 320f - 0.5f) { "the trigger is not 200.dp down the window: ${dp(bounds.top)}" }
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        assertEquals("plane start", 16f, dp(plane().left), 0.5f)
        assertEquals("plane top, 4.dp under the trigger", dp(bounds.bottom) + 4f, dp(plane().top), 0.5f)
    }

    @Test
    fun itemsSitInsideAnEightDpPaddingAndNestTheirCorners() {
        open(Trigger(16f, 120f))
        val plane = plane()
        val first = item("Copy address")
        val last = item("Save logs")
        assertEquals("top padding", 8f, dp(first.top - plane.top), 0.5f)
        assertEquals("bottom padding", 8f, dp(plane.bottom - last.bottom), 0.5f)
        assertEquals("start padding", 8f, dp(first.left - plane.left), 0.5f)
        assertEquals("end padding", 8f, dp(plane.right - first.right), 0.5f)
        assertEquals("item height", 48f, dp(first.height), 0.5f)

        compose.onNodeWithTag("Copy address").performTouchInput { down(Offset(width - 4.dp.toPx(), centerY)) }
        // Inside the plane's scroll container the press waits out the tap timeout.
        compose.mainClock.advanceTimeBy(200)
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val box = compose.rectIn(PlaneTag, compose.onNodeWithTag("Copy address"))
        val raised = Carbon.colors.raised
        val pressed = Carbon.colors.pressed.compositeOver(raised)
        // The top edge is straight only between the corners, which reach 66 px in at this size.
        val x = box.center.x
        assertPixel("pressed fill at the item's top row", pixels, x, box.top + 1, pressed, 3)
        assertPixel("plane above the pressed item", pixels, x, box.top - 2, raised, 3)
        assertPixel("pressed fill at the item's start", pixels, box.left + 1, box.center.y, pressed, 3)
        assertPixel("plane before the pressed item", pixels, box.left - 2, box.center.y, raised, 3)
        val d = 20f * density * (1f - 1f / sqrt(2f))
        val inside = ceil(d + 1.5f).toInt()
        val outside = floor(d - 1.5f).toInt()
        assertPixel("inside the item's 20.dp top-left corner", pixels, box.left + inside, box.top + inside, pressed, 3)
        assertPixel("outside the item's 20.dp top-left corner", pixels, box.left + outside, box.top + outside, raised, 3)
        compose.onNodeWithTag("Copy address").performTouchInput { cancel() }
    }

    @Test
    fun planeWidthClampsBetween200And280Dp() {
        var label by mutableStateOf("Copy")
        open(Trigger(16f, 120f)) {
            DropdownMenu(visible, onDismissRequest = {}, anchorBounds = anchor, modifier = Modifier.testTag(PlaneTag)) {
                DropdownMenuItem(label, onClick = {})
            }
        }
        assertEquals("plane width for a short label", 200f, dp(plane().width), 0.5f)
        compose.runOnIdle { label = "Copy the address of living-room-tv on the local network to the clipboard" }
        compose.waitForIdle()
        assertEquals("plane width for a long label", 280f, dp(plane().width), 0.5f)
    }

    @Test
    fun largeFontGrowsItems() {
        RuntimeEnvironment.setFontScale(2f)
        open(Trigger(16f, 120f))
        assertTrue("item height at font scale 2: ${dp(item("Check for box updates").height)}", dp(item("Check for box updates").height) >= 56f - 0.5f)
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun narrowWindowKeepsThePlaneInsideTheMargins() {
        open(Trigger(264f, 32f))
        val plane = plane()
        assertTrue("plane width ${dp(plane.width)} at 320.dp", dp(plane.width) <= 288f + 0.5f)
        assertTrue("plane start ${dp(plane.left)} inside the margin", dp(plane.left) >= 16f - 0.5f)
        assertTrue("plane end ${dp(plane.right)} inside the margin", dp(plane.right) <= 304f + 0.5f)
    }

    @Test
    fun shadowShowsBelowThePlaneWhileItFadesIn() {
        compose.mainClock.autoAdvance = false
        trigger = Trigger(16f, 120f)
        compose.setContent {
            PaltaTheme(PaltaAppearance.Paper) {
                OverlayPage(h) {
                    MenuTrigger(trigger.x.dp, trigger.y.dp, trigger.width.dp, trigger.height.dp) { anchor = it }
                    SpecimenMenu(MenuSpecimen.Actions, visible, anchor, h)
                }
            }
        }
        compose.waitForIdle()
        compose.mainClock.advanceTimeByFrame()
        compose.writePaused { visible = true }
        compose.frameUntilFading(h)
        val screen = compose.screenPixels()
        val page = compose.onNodeWithTag(PageTag).pixels()
        val plane = plane()
        val x = plane.center.x.roundToInt()
        val y = (plane.bottom + px(16f)).roundToInt()
        // The menu window draws nothing but the plane and its shadow, so with the shadow drawn the
        // screen is darker there than the page alone.
        assertTrue(
            "16.dp below the fading menu ${hex(screen.getPixel(x, y))} is not darker than the page ${hex(page[x, y])}",
            lightness(screen.getPixel(x, y)) < lightness(page[x, y]) - 6,
        )
    }

    @Test
    fun scalesAboutTheAnchorCornerAcrossAllFourPlacements() {
        compose.mainClock.autoAdvance = false
        compose.setContent { page { SpecimenMenu(MenuSpecimen.Actions, visible, anchor, h) } }
        compose.waitForIdle()

        fun frames(count: Int) = repeat(count) { compose.overlayFrame(h) }

        // Which plane edges touch the anchor's corner: start or end, below or above, physically.
        class Placement(val name: String, val at: Trigger, val rtl: Boolean, val right: Boolean, val bottom: Boolean)
        for (case in listOf(
            Placement("start, below", Trigger(16f, 120f), rtl = false, right = false, bottom = false),
            Placement("end, below", Trigger(356f, 32f), rtl = false, right = true, bottom = false),
            Placement("start, flipped above", Trigger(16f, 800f), rtl = false, right = false, bottom = true),
            Placement("start in RTL, below", Trigger(120f, 120f), rtl = true, right = true, bottom = false),
        )) {
            compose.writePaused { visible = false }
            frames(40)
            compose.writePaused {
                trigger = case.at
                direction = if (case.rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
            }
            frames(2)
            compose.writePaused { visible = true }
            compose.frameUntilFading(h)
            val fading = plane()
            frames(60)
            val rest = plane()

            fun x(r: Rect, anchored: Boolean) = if (case.right == anchored) r.right else r.left
            fun y(r: Rect, anchored: Boolean) = if (case.bottom == anchored) r.bottom else r.top
            assertEquals("${case.name}: anchored x while fading", x(rest, true), x(fading, true), 1f)
            assertEquals("${case.name}: anchored y while fading", y(rest, true), y(fading, true), 1f)
            assertTrue(
                "${case.name}: the far corner did not move in, ${x(fading, false)} vs ${x(rest, false)}",
                abs(x(fading, false) - x(rest, false)) > 2f && abs(y(fading, false) - y(rest, false)) > 2f,
            )
        }
    }

    @Test
    fun choosingAnItemRunsItThenClosesTheMenu() {
        open(Trigger(356f, 32f))
        compose.onNodeWithText("Copy address").performClick()
        compose.waitForIdle()
        assertEquals("callbacks in order", listOf("Copy address", "dismiss"), h.log)
    }

    @Test
    fun pressOnTheBackdropClosesOnTheDownEvent() {
        open(Trigger(356f, 32f))
        compose.dialogRoot().performTouchInput { down(Offset(40.dp.toPx(), 600.dp.toPx())) }
        compose.waitForIdle()
        assertEquals("callbacks after the down event", listOf("dismiss"), h.log)
        compose.dialogRoot().performTouchInput { up() }
    }

    @Test
    fun disabledItemDoesNothing() {
        open(Trigger(356f, 32f)) { SpecimenMenu(MenuSpecimen.Destructive, visible, anchor, h) }
        compose.onNodeWithTag("Upgrade").performClick()
        compose.waitForIdle()
        assertEquals("callbacks", emptyList<String>(), h.log)
    }

    @Test
    fun keyboardModeFocusesTheFirstEnabledItemAndDpadMovesOn() {
        compose.runOnIdle { InstrumentationRegistry.getInstrumentation().setInTouchMode(false) }
        open(Trigger(356f, 32f))
        check(compose.runOnIdle { h.inputModes.inputMode } == InputMode.Keyboard) { "the menu window opened in touch mode" }
        compose.onNodeWithTag("Copy address").assertIsFocused()
        compose.onNodeWithTag("Copy address").performKeyInput { pressKey(Key.DirectionDown) }
        compose.waitForIdle()
        compose.onNodeWithTag("Check for box updates").assertIsFocused()

        // The ring is Inner: the item's outermost 2.dp, none outside it.
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val box = compose.rectIn(PlaneTag, compose.onNodeWithTag("Check for box updates"))
        val raised = Carbon.colors.raised
        val focus = Carbon.accents.neutral.focus.compositeOver(raised)
        val ring = px(2f)
        for (i in 0 until ring) assertPixel("ring ${i}px inside the item's start", pixels, box.left + i, box.center.y, focus, 3)
        for (i in 1..3) assertPixel("plane ${i}px outside the item's start", pixels, box.left - i, box.center.y, raised, 3)
    }

    /** The ink in [box]'s icon slot and in its label, each as the pixel farthest from the plane. */
    private fun assertItemInk(pixels: Pixels, box: IntRect, label: IntRect, icon: Color, text: Color, name: String) {
        val raised = Carbon.colors.raised
        val slot = IntRect(box.left + px(12f), box.top + px(14f), box.left + px(32f), box.bottom - px(14f))
        assertInk("$name icon", pixels, slot, raised, icon)
        assertInk("$name label", pixels, label, raised, text)
    }

    @Test
    fun destructiveItemsUseDangerInkAndDisabledWinsOverIt() {
        open(Trigger(356f, 32f)) {
            DropdownMenu(visible, onDismissRequest = {}, anchorBounds = anchor, modifier = Modifier.testTag(PlaneTag)) {
                OverlayProbe(h)
                for ((label, destructive, enabled) in listOf(
                    Triple("Rename", false, true),
                    Triple("Forget box", true, true),
                    Triple("Upgrade", false, false),
                    Triple("Wipe box", true, false),
                )) {
                    DropdownMenuItem(
                        label, onClick = {}, modifier = Modifier.testTag(label),
                        leadingIcon = PaltaIcons.Delete, destructive = destructive, enabled = enabled,
                    )
                }
            }
        }
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val colors = Carbon.colors
        fun expect(label: String, icon: Color, text: Color) = assertItemInk(
            pixels, compose.rectIn(PlaneTag, compose.onNodeWithTag(label)),
            compose.rectIn(PlaneTag, compose.onNodeWithText(label, useUnmergedTree = true)), icon, text, label,
        )
        expect("Rename", colors.inkDefault, colors.inkStrong)
        expect("Forget box", Carbon.tones.danger.ink, Carbon.tones.danger.ink)
        expect("Upgrade", colors.inkFaint, colors.inkFaint)
        expect("Wipe box", colors.inkFaint, colors.inkFaint)
    }
}
