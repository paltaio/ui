package io.palta.ui.components

import android.view.View
import androidx.activity.ComponentActivity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onRoot
import androidx.core.view.WindowCompat
import io.palta.ui.ScopeRecorder
import io.palta.ui.observeCompositions
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@Composable
private fun OneSectionScreen() {
    Screen("Boxes") {
        item { Section(header = "Paired with this phone") { ListRow("living-room-tv", onClick = {}) } }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
@OptIn(ExperimentalComposeRuntimeApi::class)
class ScreenSystemBarsTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val recorder = ScopeRecorder()
    private var handles: List<CompositionObserverHandle> = emptyList()
    private var appearance by mutableStateOf(PaltaAppearance.Paper)

    // One instance for the whole run: a changing lambda would make the theme re-enter its content.
    private val content: @Composable () -> Unit = {
        recorder.beginLeaves()
        OneSectionScreen()
    }

    @After
    fun detach() {
        handles.forEach { it.dispose() }
    }

    /** The host window's light status-bar and navigation-bar icon flags. */
    private fun lightBars(): Pair<Boolean, Boolean> = compose.runOnIdle {
        val window = compose.activity.window
        val bars = WindowCompat.getInsetsController(window, window.decorView)
        bars.isAppearanceLightStatusBars to bars.isAppearanceLightNavigationBars
    }

    private fun flip(to: PaltaAppearance) {
        compose.runOnIdle { appearance = to }
        compose.waitForIdle()
    }

    @Test
    fun barIconsFollowTheThemeWithoutRecomposing() {
        compose.waitForIdle()
        handles = observeCompositions(recorder)
        compose.setContent { PaltaTheme(appearance, content = content) }
        compose.waitForIdle()
        recorder.settle()
        assertTrue("screen scopes recorded: ${recorder.leafScopeCount}", recorder.leafScopeCount >= 3)

        assertEquals("light icons on Paper", true to true, lightBars())
        flip(PaltaAppearance.Carbon)
        assertEquals("light icons on Carbon", false to false, lightBars())
        flip(PaltaAppearance.Paper)
        assertEquals("light icons back on Paper", true to true, lightBars())
        assertEquals("screen scope invalidations across the flips", 0, recorder.leafInvalidations)
    }

    @Test
    fun aViewWithoutAnActivityLeavesTheWindowAlone() {
        compose.runOnIdle {
            val window = compose.activity.window
            val bars = WindowCompat.getInsetsController(window, window.decorView)
            bars.isAppearanceLightStatusBars = true
            bars.isAppearanceLightNavigationBars = true
        }
        appearance = PaltaAppearance.Carbon
        compose.setContent {
            val detached = remember { View(compose.activity.applicationContext) }
            CompositionLocalProvider(LocalView provides detached) {
                PaltaTheme(appearance) { OneSectionScreen() }
            }
        }
        compose.waitForIdle()
        compose.onRoot().captureToImage()
        flip(PaltaAppearance.Paper)
        compose.onRoot().captureToImage()
        flip(PaltaAppearance.Carbon)
        compose.onRoot().captureToImage()
        assertEquals("the activity window's light icon flags", true to true, lightBars())
    }
}
