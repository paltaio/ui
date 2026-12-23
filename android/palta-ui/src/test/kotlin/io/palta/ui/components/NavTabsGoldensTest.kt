package io.palta.ui.components

import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import io.palta.ui.foundation.pixels
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The bar the media screen shows while selecting. */
@Composable
private fun RowScope.SelectionBar() {
    val colors = PaltaTheme.colors
    Button("Clear", {}, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Close)
    BasicText("2 selected", Modifier.weight(1f), style = PaltaTheme.typography.bodyStrong, color = { colors.inkStrong })
    Button("Assign", {}, variant = ButtonVariant.Primary)
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone412)
class NavTabsGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = BleedRecorder(compose, "navtabs")

    /** Records `navtabs_<style>_<variant>.png` from a screen of [h]'s own, after [act]. */
    private fun record(
        h: TabbedHandles,
        variant: String,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        direction: LayoutDirection = LayoutDirection.Ltr,
        scale: Float = 1f,
        act: (ComposeContentTestRule.() -> Unit)? = null,
    ) {
        val page = BleedPage(h.style.name.lowercase()) { TabbedScreen(h) { SelectionBar() } }
        recorder.record(page, variant, look, layoutDirection = direction, scale = scale, insets = PhoneInsets) {
            act?.invoke(this)
            // The golden copies the window's last queued frame, which can predate the insets.
            // Reading pixels draws the window and waits for that frame.
            onRoot().pixels()
        }
    }

    @Test
    fun bothStylesInEachAppearance() {
        for (style in NavTabsStyle.entries) {
            for (look in PaltaAppearance.entries) record(TabbedHandles(style), look.name.lowercase(), look)
        }
    }

    @Test
    fun twoAndFiveTabs() {
        record(TabbedHandles(NavTabsStyle.Floating, count = 2), "2tabs")
        for (style in NavTabsStyle.entries) record(TabbedHandles(style, count = 5), "5tabs")
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun fiveTabsAt320dp() {
        for (style in NavTabsStyle.entries) record(TabbedHandles(style, count = 5), "320dp")
    }

    @Test
    fun fontScaleTwo() {
        for (style in NavTabsStyle.entries) record(TabbedHandles(style), "font2x", scale = 2f)
    }

    @Test
    fun rtl() {
        for (style in NavTabsStyle.entries) record(TabbedHandles(style), "rtl", direction = LayoutDirection.Rtl)
    }

    @Test
    fun focusedTab() {
        for (style in NavTabsStyle.entries) {
            val h = TabbedHandles(style)
            record(h, "focused") {
                enterKeyboardMode(h.modes)
                tab(MediaTab.Content).requestFocus()
                mainClock.advanceTimeByFrame()
            }
        }
    }

    @Test
    fun selectionBarOverTabs() = record(TabbedHandles().apply { selecting = true }, "selecting")

    @Test
    fun toastAboveTheDock() {
        val h = TabbedHandles(NavTabsStyle.Floating)
        record(h, "toast") {
            writePaused { h.toasts.show("Assigned to living-room-tv", PaltaTone.Success, 60_000L) }
            mainClock.advanceTimeBy(1_000)
        }
    }
}
