package io.palta.ui.components

import android.view.accessibility.AccessibilityManager
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class NavTabsImeTest {
    @get:Rule val compose = createComposeRule()

    private val h = TabbedHandles()
    private val overlay = OverlayHandles()
    private var sheetVisible by mutableStateOf(false)

    private fun keyboard(ime: Dp) {
        compose.applyInsets(h.view, PhoneInsets.copy(ime = ime))
        compose.waitForIdle()
    }

    private fun show(style: NavTabsStyle) {
        compose.runOnIdle {
            h.style = style
            h.selected = MediaTab.Tvs
            h.log.clear()
        }
        compose.waitForIdle()
    }

    /** Asks [tab] for focus if it offers that, and returns whether it has it. */
    private fun focus(tab: MediaTab): Boolean {
        if (SemanticsActions.RequestFocus in compose.tab(tab).fetchSemanticsNode().config) compose.tab(tab).requestFocus()
        compose.waitForIdle()
        return compose.tab(tab).fetchSemanticsNode().config.getOrNull(SemanticsProperties.Focused) == true
    }

    /** Whether the platform offers [tab] to an accessibility service. */
    private fun offered(tab: MediaTab): Boolean {
        val id = compose.tab(tab).fetchSemanticsNode().id
        return compose.runOnIdle {
            val provider = checkNotNull(h.view.accessibilityNodeProvider) { "no node provider" }
            val info = provider.createAccessibilityNodeInfo(id)
            info != null && info.isVisibleToUser && info.isImportantForAccessibility
        }
    }

    private fun assertPlaced(label: String, expected: Rect) {
        val slot = compose.tabsSlot()
        assertEquals("$label: tabs top", expected.top, slot.top, 1f)
        assertEquals("$label: tabs bottom", expected.bottom, slot.bottom, 1f)
    }

    private fun listEnd() = compose.runOnIdle { h.list.layoutInfo.afterContentPadding }

    @Test
    fun keyboardCoversTheTabsAndTakesThemOutOfReachUntilItCloses() {
        // Compose builds node info only while a touch exploration service is on.
        val accessibility = shadowOf(RuntimeEnvironment.getApplication().getSystemService(AccessibilityManager::class.java))
        accessibility.setEnabled(true)
        accessibility.setTouchExplorationEnabled(true)
        try {
            compose.showTabbed(h)
            compose.runOnIdle { check(h.modes.manager.inputMode == InputMode.Touch) { "the window did not start in touch mode" } }
            assertFalse("a tab took focus in touch mode", focus(MediaTab.Tvs))
            for (style in NavTabsStyle.entries) {
                show(style)
                val rest = compose.tabsSlot()
                compose.enterKeyboardMode(h.modes)
                assertTrue("$style: a tab takes focus", focus(MediaTab.Tvs))
                assertTrue("$style: a service reaches the tabs at rest", h.tabs.all { offered(it) })

                keyboard(300.dp)
                assertPlaced("$style under the keyboard", rest)
                assertEquals("$style: list end over the keyboard", compose.px(300f + 24f), listEnd().toFloat(), 2f)
                assertFalse("$style: the focused tab kept its focus", focus(MediaTab.Tvs))
                assertFalse("$style: a covered tab took focus", focus(MediaTab.Content))
                assertTrue("$style: covered tabs are not hidden", compose.tabsHidden(h))
                assertEquals("$style: covered tabs a service reaches", emptyList<MediaTab>(), h.tabs.filter { offered(it) })
                compose.tapAt(compose.tabBounds(MediaTab.Content).center)
                assertEquals("$style: callbacks from a tap under the keyboard", emptyList<String>(), h.log)

                keyboard(0.dp)
                assertPlaced("$style after the keyboard", rest)
                assertFalse("$style: tabs stay hidden after the keyboard", compose.tabsHidden(h))
                assertTrue("$style: a service reaches the tabs after the keyboard", h.tabs.all { offered(it) })
                compose.enterKeyboardMode(h.modes)
                assertTrue("$style: a tab takes focus after the keyboard", focus(MediaTab.Content))
                compose.tapAt(compose.tabBounds(MediaTab.Schedules).center)
                assertEquals("$style: callbacks after the keyboard", listOf("select Schedules"), h.log)
            }
        } finally {
            accessibility.setTouchExplorationEnabled(false)
            accessibility.setEnabled(false)
        }
    }

    @Test
    fun keyboardStripShorterThanTheTabsLeavesThemReachable() {
        compose.showTabbed(h)
        for (style in NavTabsStyle.entries) {
            show(style)
            keyboard(48.dp)
            assertFalse("$style: tabs over a short strip are hidden", compose.tabsHidden(h))
            compose.enterKeyboardMode(h.modes)
            assertTrue("$style: a tab over a short strip takes focus", focus(MediaTab.Tvs))
            compose.tapAt(compose.tabBounds(MediaTab.Content).center)
            assertEquals("$style: callbacks over a short strip", listOf("select Content"), h.log)
            keyboard(0.dp)
        }
    }

    @Test
    fun selectionBarRisesOverTheKeyboardWhileTheTabsStayBeneath() {
        compose.showTabbed(h)
        val rest = compose.tabsSlot()
        val height = compose.hostBounds().height
        keyboard(300.dp)

        compose.mainClock.autoAdvance = false
        compose.writePaused { h.selecting = true }
        var swapping = 0
        compose.framesUntil("the bar over the keyboard") {
            val covered = compose.runOnIdle { h.clearance }
            val done = covered >= compose.px(12f + 48f + 12f + 300f) - 1f
            if (!done) {
                assertPlaced("tabs while the bar comes in", rest)
                if (covered > rest.height + 1f) swapping++
            }
            done
        }
        assertTrue("frames with the bar on its way in: $swapping", swapping >= 5)
        compose.mainClock.autoAdvance = true
        compose.waitForIdle()
        val action = compose.onNodeWithContentDescription(BarAction).fetchSemanticsNode().boundsInRoot
        assertEquals("bar action bottom", height - compose.px(300f + 12f), action.bottom, 1f)

        compose.runOnIdle { h.selecting = false }
        compose.waitForIdle()
        assertPlaced("tabs after the bar left over the keyboard", rest)
        assertTrue("tabs still under the keyboard are reachable", compose.tabsHidden(h))
        keyboard(0.dp)
        assertFalse("tabs stay hidden after the keyboard", compose.tabsHidden(h))
    }

    /** Reports a keyboard [ime] tall to the page and, while the sheet's window is up, to that window too. */
    private fun sheetKeyboard(ime: Dp) {
        val insets = PhoneInsets.copy(ime = ime)
        compose.runOnIdle {
            dispatchInsets(h.view, insets)
            if (overlay.view?.isAttachedToWindow == true) dispatchInsets(overlay.window.decorView, insets)
            Snapshot.sendApplyNotifications()
        }
        compose.waitForIdle()
    }

    private fun sheet(visible: Boolean) {
        compose.runOnIdle { sheetVisible = visible }
        compose.waitForIdle()
        check(shownDialogs() == if (visible) 1 else 0) { "the sheet window is not ${if (visible) "up" else "gone"}" }
    }

    @Test
    fun keyboardOpenedFromASheetLeavesTheTabsAndTheListAlone() {
        compose.showTabbed(h) {
            HostProbe(overlay)
            TabbedScreen(h)
            SpecimenSheet(SheetSpecimen.Pair, sheetVisible, overlay)
        }
        val rest = compose.tabsSlot()
        val end = listEnd()
        fun assertUntouched(label: String) {
            assertPlaced(label, rest)
            assertEquals("$label: list end", end, listEnd())
            assertFalse("$label: tabs are hidden", compose.tabsHidden(h))
        }

        sheet(visible = true)
        sheetKeyboard(300.dp)
        assertUntouched("keyboard open in the sheet")
        // The sheet's window goes while the keyboard is still on screen.
        sheet(visible = false)
        sheetKeyboard(300.dp)
        assertUntouched("sheet gone with the keyboard up")
        sheetKeyboard(0.dp)
        assertUntouched("keyboard closed")
    }

    @Test
    fun overlaysOpenedFromTheTabsDoNotSeeTheScreensTabs() {
        val seen = mutableMapOf<String, ScreenTabs?>()
        var open by mutableStateOf("none")
        compose.setContent {
            PaltaTheme {
                Screen(
                    title = "Media",
                    navTabs = {
                        seen["slot"] = LocalScreenTabs.current
                        MediaTabs(h)
                        for (kind in RowOverlay.entries) {
                            kind.Show(open == kind.key, overlay) { seen[kind.key] = LocalScreenTabs.current }
                        }
                        DropdownMenu(open == "menu", onDismissRequest = {}, anchorBounds = Rect(0f, 0f, 100f, 100f)) {
                            seen["menu"] = LocalScreenTabs.current
                        }
                    },
                ) { item {} }
            }
        }
        compose.waitForIdle()
        assertNotNull("tabs slot", seen["slot"])
        for (kind in RowOverlay.entries.map { it.key } + "menu") {
            compose.runOnIdle { open = kind }
            compose.waitForIdle()
            assertTrue("the $kind did not compose", kind in seen)
            assertNull("inside the $kind", seen[kind])
        }
    }
}
