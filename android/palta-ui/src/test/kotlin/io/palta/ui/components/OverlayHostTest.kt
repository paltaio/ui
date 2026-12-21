package io.palta.ui.components

import android.view.KeyEvent
import android.view.View
import android.view.WindowManager.LayoutParams
import androidx.activity.ComponentActivity
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import io.palta.ui.ScopeRecorder
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.observeCompositions
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
@OptIn(ExperimentalComposeRuntimeApi::class)
class OverlayHostTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private val recorder = ScopeRecorder()
    private var observers: List<CompositionObserverHandle> = emptyList()

    // One instance for the whole run: a changing lambda would make the theme re-enter its content.
    private val restart: @Composable () -> Unit = {
        recorder.beginLeaves()
        OverlayPage(h) { SpecimenDialog(AlertSpecimen.Restart, visible, h) }
        recorder.endLeaves()
    }

    @After
    fun detach() {
        observers.forEach { it.dispose() }
    }

    private fun showRestart() {
        compose.setContent { PaltaTheme(appearance, content = restart) }
        compose.waitForIdle()
    }

    private fun frame() {
        compose.overlayFrame(h)
        compose.runOnIdle {}
    }

    /** Runs frames for [ms], long enough for any enter or exit to finish. */
    private fun settle(ms: Long = 1_000) = repeat((ms / 16).toInt()) { frame() }

    private fun flags(): Int = compose.runOnIdle { h.window.attributes.flags }

    private fun px(dp: Float) = (dp * compose.density.density).roundToInt()

    @Test
    fun dialogWindowFillsTheScreenWithoutPlatformDimOrAnimation() {
        showRestart()
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        val attributes = compose.runOnIdle { h.window.attributes }
        assertEquals(
            "soft input adjust mode",
            LayoutParams.SOFT_INPUT_ADJUST_NOTHING,
            attributes.softInputMode and LayoutParams.SOFT_INPUT_MASK_ADJUST,
        )
        assertEquals("platform dim", 0f, attributes.dimAmount)
        assertEquals("window animations", 0, attributes.windowAnimations)
        assertTrue("FLAG_LAYOUT_IN_SCREEN", attributes.flags and LayoutParams.FLAG_LAYOUT_IN_SCREEN != 0)
        assertEquals("FLAG_NOT_TOUCHABLE while shown", 0, attributes.flags and LayoutParams.FLAG_NOT_TOUCHABLE)
        val root = compose.dialogRoot().fetchSemanticsNode().size
        assertNear("overlay root width", px(412f), root.width)
        assertNear("overlay root height", px(892f), root.height)
    }

    @Test
    fun oneWindowLivesFromOpenToTheEndOfTheExit() {
        compose.mainClock.autoAdvance = false
        showRestart()
        frame()
        assertEquals("shown dialogs while hidden", 0, shownDialogs())
        compose.onAllNodesWithText(RestartTitle).assertCountEquals(0)

        compose.writePaused { visible = true }
        settle()
        assertEquals("shown dialogs when open", 1, shownDialogs())

        compose.writePaused { visible = false }
        frame()
        frame()
        assertEquals("shown dialogs during the exit", 1, shownDialogs())
        assertTrue("FLAG_NOT_TOUCHABLE during the exit", flags() and LayoutParams.FLAG_NOT_TOUCHABLE != 0)
        compose.onAllNodesWithText(RestartTitle).assertCountEquals(0)
        settle()
        assertEquals("shown dialogs after the exit", 0, shownDialogs())

        for (next in listOf(true, false, true)) {
            compose.writePaused { visible = next }
            frame()
            assertEquals("shown dialogs on the frame visible became $next", 1, shownDialogs())
        }
        settle()
        assertEquals("presence after true, false, true", 1f, OverlayDrawStats.presence)
        assertEquals("FLAG_NOT_TOUCHABLE after the re-open", 0, flags() and LayoutParams.FLAG_NOT_TOUCHABLE)

        repeat(20) { index ->
            compose.writePaused { visible = index % 2 == 1 }
            frame()
            assertTrue("shown dialogs on toggle ${index + 1}: ${shownDialogs()}", shownDialogs() <= 1)
        }
        compose.writePaused { visible = false }
        settle(2_000)
        assertEquals("shown dialogs after the toggles", 0, shownDialogs())
        assertEquals("scrim alpha after the toggles", 0f, OverlayDrawStats.scrimAlpha)
    }

    @Test
    fun overlayOpenedFromADisabledInputsTrailingSlotDropsTheSlotsLocals() {
        var confirmEnabled by mutableStateOf(true)
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) {
                    Field("Box name") {
                        Input(
                            rememberTextFieldState("living-room-tv"),
                            enabled = false,
                            trailing = {
                                Button(
                                    "Help", onClick = {}, variant = ButtonVariant.Ghost,
                                    size = ButtonSize.Icon, leadingIcon = PaltaIcons.Info,
                                )
                                SpecimenDialog(AlertSpecimen.Restart, visible, h, confirmEnabled = confirmEnabled) {
                                    Input(rememberTextFieldState())
                                }
                            },
                        )
                    }
                }
            }
        }
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        val carbon = PaltaAppearance.Carbon.tokens
        val raised = carbon.colors.raised
        val accent = carbon.accents.neutral

        fun confirm() = compose.rectIn(PlaneTag, compose.onNodeWithText("Restart"))
        val plane = compose.onNodeWithTag(PlaneTag).pixels()
        // On the corner diagonal, outside a 14.dp squircle (11.3 px in) and inside a 10.dp one (8.1 px in).
        val corner = confirm()
        assertPixel("outside the confirm button's 14.dp top-start corner", plane, corner.left + 10, corner.top + 10, raised, 3)

        val field = compose.onNode(hasSetTextAction() and hasAnyAncestor(isDialog())).fetchSemanticsNode()
        assertNull("hint of the Input in the dialog", field.config.getOrNull(SemanticsProperties.HintText))

        compose.runOnIdle {
            h.inputModes.requestInputMode(InputMode.Keyboard)
            check(h.inputModes.inputMode == InputMode.Keyboard)
        }
        compose.onNodeWithText("Restart").requestFocus()
        compose.waitForIdle()
        val ring = compose.onNodeWithTag(PlaneTag).pixels()
        val focused = confirm()
        // The Outer ring covers 2.dp to 4.dp outside the edge: 6 to 12 px at this density.
        assertPixel(
            "9 px above the focused confirm button",
            ring, (focused.left + focused.right) / 2, focused.top - 9, accent.focus.compositeOver(raised), 3,
        )

        compose.runOnIdle { confirmEnabled = false }
        compose.waitForIdle()
        val disabled = compose.onNodeWithTag(PlaneTag).pixels()
        val button = confirm()
        assertPixel(
            "disabled confirm fill, 8.dp in from its start",
            disabled, button.left + px(8f), (button.top + button.bottom) / 2, accent.accent.copy(alpha = accent.accent.alpha * 0.4f).compositeOver(raised), 3,
        )
    }

    /** The light status-bar and navigation-bar icon flags of the overlay window. */
    private fun lightBars(): Pair<Boolean, Boolean> = compose.runOnIdle {
        val bars = WindowCompat.getInsetsController(h.window, h.window.decorView)
        bars.isAppearanceLightStatusBars to bars.isAppearanceLightNavigationBars
    }

    @Test
    fun overlayWindowIconsFollowTheThemeFromTheFirstFrameWithoutRecomposing() {
        compose.mainClock.autoAdvance = false
        appearance = PaltaAppearance.Paper
        recorder.recordUntilSettled = true
        compose.waitForIdle()
        observers = observeCompositions(recorder)
        showRestart()
        compose.writePaused { visible = true }
        frame()
        assertEquals("light icons one frame after opening on Paper", true to true, lightBars())
        settle()
        recorder.settle()
        assertTrue("overlay scopes recorded: ${recorder.leafScopeCount}", recorder.leafScopeCount >= 3)

        compose.writePaused { appearance = PaltaAppearance.Carbon }
        frame()
        assertEquals("light icons one frame after switching to Carbon", false to false, lightBars())
        compose.writePaused { appearance = PaltaAppearance.Paper }
        frame()
        assertEquals("light icons back on Paper", true to true, lightBars())
        assertEquals("overlay scope invalidations across the switches", 0, recorder.leafInvalidations)
    }

    @Test
    fun overlayWindowTakesTheActivitysContrastEnforcement() {
        compose.runOnIdle {
            compose.activity.window.isNavigationBarContrastEnforced = false
            compose.activity.window.isStatusBarContrastEnforced = false
        }
        showRestart()
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        compose.runOnIdle {
            assertEquals(
                "navigation bar contrast enforcement",
                compose.activity.window.isNavigationBarContrastEnforced,
                h.window.isNavigationBarContrastEnforced,
            )
            assertEquals(
                "status bar contrast enforcement",
                compose.activity.window.isStatusBarContrastEnforced,
                h.window.isStatusBarContrastEnforced,
            )
        }
    }

    @Test
    fun overlayOpenedFromAViewWithoutAnActivityStillShows() {
        compose.setContent {
            val detached = remember { View(compose.activity.applicationContext) }
            CompositionLocalProvider(LocalView provides detached) {
                PaltaTheme(appearance) { SpecimenDialog(AlertSpecimen.Restart, visible, h) }
            }
        }
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        appearance = PaltaAppearance.Paper
        compose.waitForIdle()
        assertEquals("shown dialogs", 1, shownDialogs())
        compose.onNodeWithText(RestartTitle).fetchSemanticsNode()
        assertNull(
            "registry on the Activity's decor view",
            compose.runOnIdle { compose.activity.window.decorView.getTag(io.palta.ui.R.id.palta_ui_overlay_registry) },
        )
        compose.runOnIdle { visible = false }
        compose.waitForIdle()
        assertEquals("shown dialogs after closing", 0, shownDialogs())
    }

    private fun escape() = compose.runOnIdle {
        h.dialog.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ESCAPE))
        h.dialog.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ESCAPE))
    }

    @Test
    @Config(sdk = [31, 34, 37])
    fun escapeRequestsDismissOncePerOpenAndNeverDuringTheExit() {
        compose.mainClock.autoAdvance = false
        showRestart()
        compose.writePaused { visible = true }
        settle()
        escape()
        frame()
        assertEquals("dismiss requests after Escape", 1, h.count("dismiss"))

        compose.writePaused { visible = false }
        frame()
        escape()
        frame()
        assertEquals("dismiss requests after Escape during the exit", 1, h.count("dismiss"))
        settle()

        compose.writePaused { visible = true }
        settle()
        compose.runOnIdle {
            h.dialog.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ESCAPE))
            h.dialog.dispatchKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ESCAPE))
            h.dispatcher.onBackPressed()
        }
        frame()
        assertEquals("dismiss requests after Escape and back on one frame", 2, h.count("dismiss"))
    }
}
