package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A menu golden: which items, and the trigger they open from, in dp from the page's top-start. */
private enum class MenuPage(val key: String, val items: MenuSpecimen, val x: Float, val y: Float, val width: Float, val height: Float) {
    Actions("actions", MenuSpecimen.Actions, 356f, 32f, 40f, 40f),
    Destructive("menu-destructive", MenuSpecimen.Destructive, 356f, 32f, 40f, 40f),
    Bottom("menu-bottom", MenuSpecimen.Actions, 16f, 770f, 380f, 52f),
    LongList("menu-long", MenuSpecimen.LongList, 16f, 420f, 120f, 40f),
}

private val Appearances = listOf("carbon" to PaltaAppearance.Carbon, "graphite" to PaltaAppearance.Graphite, "paper" to PaltaAppearance.Paper)

/** Only the focus ring draws an accent color in a menu, so the accent look is captured focused. */
private val FocusedLooks = Appearances.map { (variant, look) -> variant to (look to PaltaAccent.Neutral) } +
    ("carbon-violet" to (PaltaAppearance.Carbon to PaltaAccent.Violet))

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone412)
class DropdownMenuGoldensTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val goldens = OverlayGoldens(compose, "dropdown-menu")
    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var page by mutableStateOf(MenuPage.Actions)
    private var anchor by mutableStateOf(Rect.Zero)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var triggerX by mutableStateOf(MenuPage.Actions.x)
    private var started = false

    private fun show(
        next: MenuPage,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        accentColor: PaltaAccent = PaltaAccent.Neutral,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        x: Float = next.x,
    ) {
        if (!started) {
            compose.setContent {
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    PaltaTheme(appearance, accent) {
                        OverlayPage(h) {
                            val at = page
                            MenuTrigger(
                                triggerX.dp, at.y.dp, at.width.dp, at.height.dp,
                                content = {
                                    when (at) {
                                        MenuPage.Actions, MenuPage.Destructive -> Button(
                                            "More", onClick = {}, variant = ButtonVariant.Ghost,
                                            size = ButtonSize.Icon, leadingIcon = PaltaIcons.MoreVertical,
                                        )
                                        MenuPage.LongList -> Button("Sort", onClick = {}, size = ButtonSize.Small)
                                        MenuPage.Bottom -> ListRow("menu-bottom", onClick = {}, compact = true)
                                    }
                                },
                            ) { anchor = it }
                            SpecimenMenu(at.items, visible, anchor, h)
                        }
                    }
                }
            }
            started = true
        }
        compose.runOnIdle { visible = false }
        compose.waitForIdle()
        compose.runOnIdle {
            page = next
            triggerX = x
            appearance = look
            accent = accentColor
            direction = layoutDirection
        }
        compose.waitForIdle()
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        compose.applyPhoneInsets(h)
    }

    private fun record(name: String) = goldens.record(name, appearance.tokens.colors.raised)

    @Test
    fun menusInEveryLookAndRightToLeft() {
        for (next in MenuPage.entries) {
            for ((variant, look) in Appearances) {
                show(next, look)
                record("${next.key}_$variant")
            }
        }
        for (next in listOf(MenuPage.Actions, MenuPage.Destructive)) {
            show(next, layoutDirection = LayoutDirection.Rtl)
            record("${next.key}_rtl")
        }
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun menusAt320Dp() {
        for (next in listOf(MenuPage.Actions, MenuPage.Destructive)) {
            // The bar's end at 320.dp: 16.dp margin, 40.dp button.
            show(next, x = 264f)
            record("${next.key}_320dp")
        }
    }

    @Test
    fun menusAtFontScale2() {
        RuntimeEnvironment.setFontScale(2f)
        for (next in listOf(MenuPage.Actions, MenuPage.Destructive)) {
            show(next)
            record("${next.key}_font2x")
        }
    }

    @Test
    fun pressedAndFocusedItemsInEveryAppearance() {
        for ((variant, look) in Appearances) {
            show(MenuPage.Actions, look)
            val item = compose.onNodeWithTag("Check for box updates")
            item.performTouchInput { down(center) }
            // Inside the plane's scroll container the press waits out the tap timeout.
            compose.mainClock.advanceTimeBy(200)
            record("pressed_$variant")
            item.performTouchInput { up() }
        }
        compose.runOnIdle { InstrumentationRegistry.getInstrumentation().setInTouchMode(false) }
        for ((variant, look) in FocusedLooks) {
            show(MenuPage.Actions, look.first, look.second)
            check(compose.runOnIdle { h.inputModes.inputMode } == InputMode.Keyboard) { "the menu opened in touch mode" }
            compose.onNodeWithTag("Check for box updates").requestFocus()
            record("focused_$variant")
        }
    }
}
