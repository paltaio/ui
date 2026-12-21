package io.palta.ui.foundation

import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Corner
import io.palta.ui.components.Phone
import io.palta.ui.components.PlaneMask
import io.palta.ui.theme.PaltaTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val Ring = "ring"

private val Shape = SquircleShape(14.dp)
private val Red = Color(0xFFFF0000)
private val Blue = Color(0xFF0000FF)
private val Backdrop = Color(0xFFFFFFFF)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SquircleInsetRingTest {
    @get:Rule val compose = createComposeRule()

    private var width by mutableStateOf(1.dp)
    private var tick by mutableIntStateOf(0)
    private var colorReads = 0
    private lateinit var view: View

    private fun show(ringWidth: Dp) {
        width = ringWidth
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                Box(Modifier.testTag(Host).background(Backdrop).padding(16.dp)) {
                    Box(
                        Modifier
                            .testTag(Ring)
                            .size(48.dp)
                            .squircleSurface(Shape, color = { Blue })
                            .squircleInsetRing(Shape, width) {
                                tick
                                colorReads++
                                Red
                            },
                    )
                }
            }
        }
        compose.waitForIdle()
    }

    /** [pixels] px of ring inside every edge and at the corners, then fill; nothing outside the box. */
    private fun assertRing(ringWidth: Dp, pixels: Int) {
        show(ringWidth)
        val capture = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, Ring)
        val midX = (box.left + box.right) / 2
        val midY = (box.top + box.bottom) / 2
        val label = "$ringWidth ring"
        for (i in 0 until pixels) {
            assertPixel("$label ${i}px inside the left edge", capture, box.left + i, midY, Red)
            assertPixel("$label ${i}px inside the right edge", capture, box.right - 1 - i, midY, Red)
            assertPixel("$label ${i}px inside the top edge", capture, midX, box.top + i, Red)
            assertPixel("$label ${i}px inside the bottom edge", capture, midX, box.bottom - 1 - i, Red)
        }
        assertPixel("$label fill inside the left edge", capture, box.left + pixels, midY, Blue)
        assertPixel("$label fill inside the right edge", capture, box.right - 1 - pixels, midY, Blue)
        assertPixel("$label fill inside the top edge", capture, midX, box.top + pixels, Blue)
        assertPixel("$label fill inside the bottom edge", capture, midX, box.bottom - 1 - pixels, Blue)

        // The squircle's edge antialiases a few levels into the pixels touching the box; past them
        // nothing changes.
        for (y in 0 until capture.height) {
            for (x in 0 until capture.width) {
                val inside = x in box.left until box.right && y in box.top until box.bottom
                if (inside) continue
                val touching = x in box.left - 1..box.right && y in box.top - 1..box.bottom
                assertPixel("$label outside the box", capture, x, y, Backdrop, tolerance = if (touching) 12 else 0)
            }
        }

        // Inside the box's corners, pixels outside the squircle stay backdrop (a few levels of
        // antialiasing allowed on the pixels touching the contour), and the ring follows the curve.
        val mask = PlaneMask(box.width, box.height, compose.density.density, radiusDp = 14f)
        for (corner in Corner.entries) {
            for (v in 0 until mask.extent) {
                for (u in 0 until mask.extent) {
                    val mx = mask.x(corner, u)
                    val my = mask.y(corner, v)
                    if (mask.coverage(mx, my) > 0) continue
                    val tolerance = if (mask.clearOfContour(mx, my)) 2 else 12
                    assertPixel("$label outside the curve at $corner", capture, box.left + mx, box.top + my, Backdrop, tolerance)
                }
            }
            val edge = mask.diagonalEdge(corner)
            assertPixel("$label ring on the $corner diagonal", capture, box.left + mask.x(corner, edge + 1), box.top + mask.y(corner, edge + 1), Red)
            val deep = edge + pixels + 1
            assertPixel("$label fill past the ring on the $corner diagonal", capture, box.left + mask.x(corner, deep), box.top + mask.y(corner, deep), Blue)
        }
    }

    @Test
    fun oneDpRingCoversThreeWholePixels() = assertRing(1.dp, 3)

    @Test
    fun oneAndAHalfDpRingCoversFourWholePixels() = assertRing(1.5.dp, 4)

    @Test
    fun colorChangesBuildAndAllocateNoPaths() {
        show(1.dp)
        compose.drawFrame(view)
        val builds = FoundationDrawStats.pathBuilds
        val allocations = FoundationDrawStats.pathAllocations
        val readsBefore = colorReads
        repeat(100) {
            compose.runOnIdle { tick++ }
            compose.waitForIdle()
            compose.drawFrame(view)
        }
        assertTrue("the color ran on every invalidation, ran ${colorReads - readsBefore} times", colorReads - readsBefore >= 100)
        assertEquals("paths built over 100 color changes", 0, FoundationDrawStats.pathBuilds - builds)
        assertEquals("paths allocated over 100 color changes", 0, FoundationDrawStats.pathAllocations - allocations)
    }
}
