package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class OverlayHostLocalResetTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()

    @Test
    fun overlayOpenedFromAnOverlayBodyDropsTheBodysRowInset() {
        var overlay by mutableStateOf(RowOverlay.Sheet)
        val bodies = mutableMapOf<RowOverlay, Dp>()
        val menus = mutableMapOf<RowOverlay, Dp>()
        compose.setContent {
            PaltaTheme {
                val opener = overlay
                opener.Show(visible = true, h) {
                    bodies[opener] = LocalRowInset.current
                    DropdownMenu(visible = true, onDismissRequest = {}, anchorBounds = Rect(0f, 0f, 100f, 100f)) {
                        menus[opener] = LocalRowInset.current
                    }
                }
            }
        }
        for (next in RowOverlay.entries) {
            compose.runOnIdle { overlay = next }
            compose.waitForIdle()
            assertEquals("$next body", 0.dp, bodies[next])
            assertEquals("menu opened from the $next body", 16.dp, menus[next])
        }
    }

    @Test
    fun sectionInAnOverlayBodyRestoresTheRowInset() {
        var inset: Dp? = null
        compose.setContent {
            PaltaTheme {
                RowOverlay.Sheet.Show(visible = true, h) { Section { inset = LocalRowInset.current } }
            }
        }
        compose.waitForIdle()
        assertEquals(16.dp, inset)
    }
}
