package io.palta.ui.components

import androidx.activity.BackEventCompat
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedDispatcher
import androidx.activity.OnBackPressedDispatcherOwner
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.navigationevent.NavigationEventDispatcher
import androidx.navigationevent.NavigationEventDispatcherOwner
import androidx.navigationevent.compose.LocalNavigationEventDispatcherOwner
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34, 37], qualifiers = Phone412)
class OverlayPredictiveBackTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var anchor by mutableStateOf(Rect.Zero)
    private var restWidth = 0f

    private fun frame() {
        compose.overlayFrame(h)
        compose.runOnIdle {}
    }

    private fun settle() = repeat(60) { frame() }

    /** Opens [content] and lets its enter finish; [measured] names the text whose width tracks the plane's scale. */
    private fun open(measured: String, content: @Composable () -> Unit) {
        compose.mainClock.autoAdvance = false
        compose.setContent { PaltaTheme { OverlayPage(h, content) } }
        frame()
        compose.writePaused { visible = true }
        settle()
        restWidth = compose.textWidth(measured)
    }

    private fun openRestart(content: @Composable (@Composable () -> Unit) -> Unit = { it() }) =
        open(RestartTitle) { content { SpecimenDialog(AlertSpecimen.Restart, visible, h) } }

    private fun scale(measured: String = RestartTitle) = compose.textWidth(measured) / restWidth

    private fun hold(progress: Float) {
        compose.runOnIdle {
            h.dispatcher.dispatchOnBackStarted(BackEventCompat(0f, 0f, 0f, BackEventCompat.EDGE_LEFT))
            h.dispatcher.dispatchOnBackProgressed(BackEventCompat(0f, 0f, progress, BackEventCompat.EDGE_LEFT))
        }
        frame()
    }

    private fun commit() {
        compose.runOnIdle { h.dispatcher.onBackPressed() }
        frame()
    }

    @Test
    fun heldBackShrinksThePlaneWithoutDismissing() {
        openRestart()
        hold(0.5f)
        assertEquals("back progress drawn", 0.5f, OverlayDrawStats.back)
        assertEquals("presence", 1f, OverlayDrawStats.presence)
        assertEquals("plane scale at half progress", 0.975f, scale(), 1e-4f)
        assertEquals("dismiss requests while held", 0, h.count("dismiss"))
    }

    @Test
    fun cancelledBackSpringsBackFromTheHeldValue() {
        openRestart()
        hold(0.5f)
        compose.runOnIdle { h.dispatcher.dispatchOnBackCancelled() }
        val values = mutableListOf(0.5f)
        repeat(60) {
            frame()
            values += OverlayDrawStats.back
        }
        assertTrue("back below the held value within 2 frames: ${values.take(3)}", values[2] < 0.5f)
        val crossing = values.indexOfFirst { it <= 0f }
        assertTrue("back never reached 0: ${values.last()}", crossing > 0)
        for (i in 1..crossing) {
            assertTrue("back rose on frame $i before reaching 0: $values", values[i] <= values[i - 1])
        }
        for (i in crossing until values.size) {
            assertTrue("undershoot past 0 on frame $i: ${values[i]}", values[i] >= -0.005f)
        }
        for (i in 1 until values.size) {
            assertTrue("back moved ${values[i - 1] - values[i]} on frame $i", abs(values[i] - values[i - 1]) <= 0.1f)
        }
        assertEquals("shown dialogs after the cancel", 1, shownDialogs())
        assertEquals("dismiss requests after the cancel", 0, h.count("dismiss"))
    }

    @Test
    fun committedBackExitsFromWhereTheGestureHeldThePlane() {
        openRestart()
        hold(0.6f)
        val held = scale()
        commit()
        assertEquals("dismiss requests after the commit", 1, h.count("dismiss"))
        compose.writePaused { visible = false }
        frame()
        assertEquals("plane scale on the first exit frame", held, scale(), 0.002f)

        val exitBack = OverlayDrawStats.back
        commit()
        assertEquals("dismiss requests after a second back during the exit", 1, h.count("dismiss"))
        hold(0.5f)
        assertEquals("back progress during the exit", exitBack, OverlayDrawStats.back)
    }

    @Test
    fun commitTheCallerIgnoresSpringsBackAndStaysOpen() {
        openRestart()
        hold(0.6f)
        compose.runOnIdle { h.dispatcher.onBackPressed() }
        val values = List(3) {
            frame()
            OverlayDrawStats.back
        }
        assertEquals("dismiss requests after the commit", 1, h.count("dismiss"))
        assertTrue("back below 0.6 within 3 frames of the commit: $values", values.last() < 0.6f)
        settle()
        assertEquals("shown dialogs after the ignored commit", 1, shownDialogs())
        assertEquals("presence after the ignored commit", 1f, OverlayDrawStats.presence)
    }

    @Test
    fun backOwnersProvidedAboveTheOverlayDoNotTakeItsHandler() {
        val outer = object : OnBackPressedDispatcherOwner {
            override val onBackPressedDispatcher = OnBackPressedDispatcher()
            override val lifecycle: Lifecycle get() = compose.activity.lifecycle
        }
        val outerEvents = object : NavigationEventDispatcherOwner {
            override val navigationEventDispatcher = NavigationEventDispatcher()
        }
        openRestart { dialog ->
            CompositionLocalProvider(
                LocalOnBackPressedDispatcherOwner provides outer,
                LocalNavigationEventDispatcherOwner provides outerEvents,
            ) { dialog() }
        }
        hold(0.5f)
        assertEquals("back progress from the overlay window's dispatcher", 0.5f, OverlayDrawStats.back)
        commit()
        assertEquals("dismiss requests", 1, h.count("dismiss"))
        assertFalse("callbacks on the outer dispatcher", compose.runOnIdle { outer.onBackPressedDispatcher.hasEnabledCallbacks() })
    }

    @Test
    fun menuShrinksTowardItsAnchorAndClosesOnCommit() {
        open("Copy address") {
            MenuTrigger(356.dp, 32.dp, 40.dp, 40.dp) { anchor = it }
            SpecimenMenu(MenuSpecimen.Actions, visible, anchor, h)
        }
        fun corner() = compose.onNodeWithTag("Copy address").fetchSemanticsNode().boundsInRoot.let { it.right to it.top }
        val rest = corner()
        hold(0.5f)
        assertEquals("menu scale at half progress", 0.975f, scale("Copy address"), 1e-3f)
        val held = corner()
        assertTrue(
            "the anchor-side corner moved from $rest to $held",
            abs(held.first - rest.first) < 1f && abs(held.second - rest.second) < 1f,
        )
        compose.runOnIdle { h.dispatcher.dispatchOnBackCancelled() }
        settle()
        assertEquals("menu scale after the cancel", 1f, scale("Copy address"), 1e-3f)
        hold(0.5f)
        commit()
        assertEquals("dismiss requests after the commit", 1, h.count("dismiss"))
    }

    @Test
    fun sheetShrinksTowardItsBottomEdgeAndHalvesTheScrim() {
        open(ContainerTitle) { SpecimenSheet(SheetSpecimen.Container, visible, h) }
        fun bottom() = compose.onNodeWithTag(PlaneTag).fetchSemanticsNode().boundsInRoot.bottom
        val restBottom = bottom()
        val restScrim = SheetDrawStats.scrimAlpha
        hold(0.5f)
        assertEquals("sheet scale at half progress", 0.975f, scale(ContainerTitle), 1e-3f)
        assertTrue("the bottom edge moved from $restBottom to ${bottom()}", abs(bottom() - restBottom) < 1f)
        assertEquals("scrim at half progress", 0.75f * restScrim, SheetDrawStats.scrimAlpha, 0.01f)
        assertEquals("dismiss requests while held", 0, h.count("dismiss"))

        compose.runOnIdle { h.dispatcher.dispatchOnBackCancelled() }
        settle()
        assertEquals("sheet scale after the cancel", 1f, scale(ContainerTitle), 1e-3f)
        assertEquals("scrim after the cancel", restScrim, SheetDrawStats.scrimAlpha, 0.01f)

        hold(0.5f)
        val held = scale(ContainerTitle)
        commit()
        assertEquals("dismiss requests after the commit", 1, h.count("dismiss"))
        compose.writePaused { visible = false }
        frame()
        assertEquals("sheet scale on the first exit frame", held, scale(ContainerTitle), 0.002f)
    }
}
