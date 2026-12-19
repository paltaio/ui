package io.palta.ui.icons

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onChildren
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val HostTag = "icon-host"
private const val BoxTag = "icon-box"
private val Tint = Color(0xFFFF0000)
private val Backdrop = Color(0xFFFFFFFF)

/** Captured pixels of a red glyph on a white backdrop. */
private class Pixels(val width: Int, val height: Int, val argb: IntArray) {
    /** Share of the pixel covered by the tint, from 0 (backdrop) to 1 (tint). */
    fun coverage(x: Int, y: Int): Float = 1f - ((argb[y * width + x] shr 8) and 0xFF) / 255f

    fun sum(xs: IntRange, ys: IntRange): Float {
        var total = 0f
        for (y in ys) for (x in xs) total += coverage(x, y)
        return total
    }

    fun boundingBox(threshold: Float = 0.5f): IntArray {
        var left = width
        var top = height
        var right = -1
        var bottom = -1
        for (y in 0 until height) {
            for (x in 0 until width) {
                if (coverage(x, y) > threshold) {
                    if (x < left) left = x
                    if (x > right) right = x
                    if (y < top) top = y
                    if (y > bottom) bottom = y
                }
            }
        }
        return intArrayOf(left, top, right, bottom)
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class PaltaIconTest {
    @get:Rule val compose = createComposeRule()

    private fun hosted(description: String?) {
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(HostTag).semantics(mergeDescendants = true) {}) {
                    PaltaIcon(PaltaIcons.Settings, description)
                }
            }
        }
    }

    @Test
    fun labeledIconIsAnImageWithItsDescription() {
        hosted("Settings")
        compose.onNodeWithContentDescription("Settings", useUnmergedTree = true)
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Image))
    }

    @Test
    fun nullDescriptionAddsNothingToTheSemanticsTree() {
        hosted(null)
        assertDecorative()
    }

    @Test
    fun emptyDescriptionAddsNothingToTheSemanticsTree() {
        hosted("")
        assertDecorative()
    }

    private fun assertDecorative() {
        compose.onNodeWithTag(HostTag, useUnmergedTree = true).onChildren().assertCountEquals(0)
        compose.onNodeWithTag(HostTag)
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ContentDescription))
    }

    /** Draws [icon] once per direction in a single composition and returns the pixels of each. */
    private fun capture(
        icon: ImageVector,
        directions: List<LayoutDirection> = listOf(LayoutDirection.Ltr),
        size: Dp = 22.dp,
    ): List<Pixels> {
        compose.setContent {
            CompositionLocalProvider(LocalDensity provides Density(4f)) {
                PaltaTheme {
                    Column {
                        directions.forEachIndexed { index, direction ->
                            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                                Box(Modifier.testTag("$BoxTag-$index").background(Backdrop)) {
                                    PaltaIcon(icon, null, size = size, tint = { Tint })
                                }
                            }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        return directions.indices.map { index ->
            val bitmap = compose.onNodeWithTag("$BoxTag-$index").captureToImage().asAndroidBitmap()
            val argb = IntArray(bitmap.width * bitmap.height)
            bitmap.getPixels(argb, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
            Pixels(bitmap.width, bitmap.height, argb)
        }
    }

    @Test
    fun backHasMoreTintOnTheStartSideInBothDirections() {
        val (ltr, rtl) = capture(PaltaIcons.Back, listOf(LayoutDirection.Ltr, LayoutDirection.Rtl))
        val half = ltr.width / 2
        val ltrStart = ltr.sum(0 until half, 0 until ltr.height)
        val ltrEnd = ltr.sum(half until ltr.width, 0 until ltr.height)
        val rtlStart = rtl.sum(half until rtl.width, 0 until rtl.height)
        val rtlEnd = rtl.sum(0 until half, 0 until rtl.height)
        assertTrue("LTR: left half $ltrStart should hold more tint than right half $ltrEnd", ltrStart > ltrEnd)
        assertTrue("RTL: right half $rtlStart should hold more tint than left half $rtlEnd", rtlStart > rtlEnd)
    }

    @Test
    fun playIsIdenticalInBothDirections() {
        val (ltr, rtl) = capture(PaltaIcons.Play, listOf(LayoutDirection.Ltr, LayoutDirection.Rtl))
        assertTrue("Play drew nothing", ltr.sum(0 until ltr.width, 0 until ltr.height) > 1f)
        assertEquals(ltr.width, rtl.width)
        assertTrue("Play differs between LTR and RTL", ltr.argb.contentEquals(rtl.argb))
    }

    @Test
    fun wideVectorKeepsItsAspectRatioAndIsCentered() {
        val wide = ImageVector.Builder(
            name = "Wide",
            defaultWidth = 24.dp,
            defaultHeight = 12.dp,
            viewportWidth = 24f,
            viewportHeight = 12f,
        ).apply {
            path(fill = SolidColor(Color.Black)) {
                moveTo(0f, 0f)
                lineTo(24f, 0f)
                lineTo(24f, 12f)
                lineTo(0f, 12f)
                close()
            }
        }.build()
        val pixels = capture(wide).single()
        val (left, top, right, bottom) = pixels.boundingBox()
        val width = right - left + 1
        val height = bottom - top + 1
        assertTrue("nothing was drawn", right >= left && bottom >= top)
        assertTrue("aspect ${width}x$height should be 2:1", abs(width.toFloat() / height - 2f) < 0.1f)
        val above = top
        val below = pixels.height - 1 - bottom
        assertTrue("vertical margins $above and $below should match", abs(above - below) <= 1)
        assertTrue("the wide side should fill the square", width >= pixels.width - 1)
    }
}
