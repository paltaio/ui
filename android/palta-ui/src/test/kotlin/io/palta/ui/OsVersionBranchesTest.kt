package io.palta.ui

import android.content.Context
import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertSpecimen
import io.palta.ui.components.ListRow
import io.palta.ui.components.LocalDisplayCorners
import io.palta.ui.components.MenuSpecimen
import io.palta.ui.components.MenuTrigger
import io.palta.ui.components.NetworkTitle
import io.palta.ui.components.OverlayDrawStats
import io.palta.ui.components.OverlayHandles
import io.palta.ui.components.OverlayPage
import io.palta.ui.components.OverlayProbe
import io.palta.ui.components.Phone412
import io.palta.ui.components.PhoneCorners
import io.palta.ui.components.PlaneTag
import io.palta.ui.components.Section
import io.palta.ui.components.Sheet
import io.palta.ui.components.SheetDrawStats
import io.palta.ui.components.SpecimenDialog
import io.palta.ui.components.SpecimenMenu
import io.palta.ui.components.holdPress
import io.palta.ui.components.screenPixels
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.PaltaHaptics
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.feedbackConstant
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Container = "container"

private fun expectedConstant(haptic: PaltaHaptic, sdkInt: Int): Int = when (haptic) {
    PaltaHaptic.Confirm -> HapticFeedbackConstants.CONFIRM
    PaltaHaptic.Reject -> HapticFeedbackConstants.REJECT
    PaltaHaptic.Tick -> HapticFeedbackConstants.CLOCK_TICK
    PaltaHaptic.SegmentTick ->
        if (sdkInt >= 34) HapticFeedbackConstants.SEGMENT_TICK else HapticFeedbackConstants.CLOCK_TICK
    PaltaHaptic.LongPress -> HapticFeedbackConstants.LONG_PRESS
}

/** Records every haptic request as `constant to flags` instead of performing it. */
private class RecordingView(context: Context) : View(context) {
    val requests = mutableListOf<Pair<Int, Int>>()

    override fun performHapticFeedback(feedbackConstant: Int): Boolean {
        requests += feedbackConstant to 0
        return true
    }

    override fun performHapticFeedback(feedbackConstant: Int, flags: Int): Boolean {
        requests += feedbackConstant to flags
        return true
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class OsVersionBranchesTest {
    @get:Rule val compose = createComposeRule()

    @Test
    fun hapticsResolveForTheRunningSdk() {
        val sdk = Build.VERSION.SDK_INT
        for (haptic in PaltaHaptic.entries) {
            assertEquals("$haptic on SDK $sdk", expectedConstant(haptic, sdk), haptic.feedbackConstant())
        }
    }

    @Test
    fun explicitSdkLevelsResolveTheSameOnEverySdk() {
        for (sdkInt in listOf(33, 34)) {
            for (haptic in PaltaHaptic.entries) {
                assertEquals("$haptic at sdkInt $sdkInt", expectedConstant(haptic, sdkInt), haptic.feedbackConstant(sdkInt))
            }
        }
    }

    @Test
    fun performPassesTheResolvedConstantWithoutFlags() {
        for (haptic in PaltaHaptic.entries) {
            val view = RecordingView(RuntimeEnvironment.getApplication())
            PaltaHaptics(view).perform(haptic)
            assertEquals("$haptic request", listOf(expectedConstant(haptic, Build.VERSION.SDK_INT) to 0), view.requests)
        }
    }

    @Test
    fun clippedSquircleContainerCutsItsCorners() {
        val shape = SquircleShape(28.dp)
        val tokens = PaltaAppearance.Carbon.tokens
        compose.setContent {
            PaltaTheme {
                val colors = PaltaTheme.colors
                Box(Modifier.background(tokens.colors.base).padding(16.dp)) {
                    Box(
                        Modifier
                            .testTag(Container)
                            .size(160.dp)
                            .squircleSurface(shape, color = { colors.raised }, shadow = { floatShadow })
                            .specularRim(shape)
                            .clip(shape),
                    ) {
                        Box(Modifier.fillMaxSize().background(colors.accent))
                    }
                }
            }
        }
        compose.waitForIdle()
        val pixels = compose.onNodeWithTag(Container).pixels()
        val accent = tokens.accents.neutral.accent
        val inset = with(compose.density) { 2.dp.toPx() }.roundToInt()
        val corner = pixels[inset, inset]
        assertTrue(
            "2.dp in from the top-left corner is clipped, got ${hex(corner)}",
            channelDistance(corner, accent) > 2,
        )
        assertPixel("center", pixels, pixels.width / 2, pixels.height / 2, accent)
    }

    @Test
    @Config(qualifiers = "w392dp-h872dp-440dpi")
    fun sectionKeepsPressedFillsInsideItsPlaneAndItsShadowOnPaper() {
        val colors = PaltaAppearance.Paper.tokens.colors
        compose.setContent {
            PaltaTheme(PaltaAppearance.Paper) {
                Box(Modifier.testTag(Container).background(colors.base).padding(bottom = 8.dp)) {
                    Box(Modifier.width(288.dp)) {
                        Section {
                            ListRow("first", Modifier.testTag("first"), onClick = {})
                            ListRow("last", Modifier.testTag("last"), onClick = {})
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.holdPress(compose.onNodeWithTag("first"))
        val pixels = compose.onNodeWithTag(Container).pixels()
        val first = compose.boundsIn(Container, "first")
        val last = compose.boundsIn(Container, "last")
        // Pixels this close to the corner point sit at least 3.dp outside the plane, clear of its shadow.
        val reach = with(compose.density) { 8.dp.roundToPx() }
        for (v in 0..reach) {
            for (u in 0..reach - v) {
                assertPixel("outside the plane at the top-left corner", pixels, first.left + u, first.top + v, colors.base)
            }
        }
        assertPixel("pressed row center", pixels, first.center.x, first.center.y, colors.pressed.compositeOver(colors.group))
        val below = pixels[last.center.x, last.bottom]
        val baseSum = ((colors.base.red + colors.base.green + colors.base.blue) * 255).roundToInt()
        val belowSum = ((below shr 16) and 0xFF) + ((below shr 8) and 0xFF) + (below and 0xFF)
        assertTrue(
            "1 px below the plane is darker than base, got ${hex(below)}",
            channelDistance(below, colors.base) > 2 && belowSum < baseSum,
        )
    }

    @Test
    @Config(sdk = [31, 33], qualifiers = Phone412)
    fun overlayBackDismissesWithoutProgressBeforeSdk34() {
        val h = OverlayHandles()
        var dialog by mutableStateOf(false)
        var menu by mutableStateOf(false)
        var anchor by mutableStateOf(Rect.Zero)
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) {
                    MenuTrigger(356.dp, 32.dp, 40.dp, 40.dp) { anchor = it }
                    SpecimenDialog(AlertSpecimen.Restart, dialog, h)
                    SpecimenMenu(MenuSpecimen.Actions, menu, anchor, h)
                }
            }
        }
        for ((name, open) in listOf<Pair<String, (Boolean) -> Unit>>("dialog" to { dialog = it }, "menu" to { menu = it })) {
            // Cleared before opening, so only the opening overlay's own drawing can set it.
            OverlayDrawStats.back = Float.NaN
            compose.runOnIdle { open(true) }
            compose.waitForIdle()
            compose.drawFrame(checkNotNull(h.view))
            assertEquals("$name back progress drawn on open", 0f, OverlayDrawStats.back)
            val before = h.count("dismiss")
            compose.runOnIdle { h.dispatcher.onBackPressed() }
            compose.waitForIdle()
            compose.drawFrame(checkNotNull(h.view))
            assertEquals("$name dismiss requests after back", before + 1, h.count("dismiss"))
            assertEquals("$name back progress drawn", 0f, OverlayDrawStats.back)
            compose.runOnIdle { open(false) }
            compose.waitForIdle()
        }
    }

    @Test
    @Config(sdk = [31, 33], qualifiers = Phone412)
    fun sheetBackDismissesWithoutProgressAndClipsItsCornersBeforeSdk34() {
        val h = OverlayHandles()
        var visible by mutableStateOf(false)
        val accent = PaltaAppearance.Carbon.tokens.accents.neutral.accent
        compose.setContent {
            PaltaTheme {
                val colors = PaltaTheme.colors
                OverlayPage(h) {
                    CompositionLocalProvider(LocalDisplayCorners provides PhoneCorners) {
                        Sheet(
                            visible, { h.log += "dismiss" }, Modifier.testTag(PlaneTag), title = NetworkTitle,
                            footer = {
                                // Reaches past the plane's bottom-start corner, where only the plane's clip cuts it.
                                Box(Modifier.offset((-20).dp, 20.dp).size(96.dp).background(colors.accent))
                            },
                        ) { OverlayProbe(h) }
                    }
                }
            }
        }
        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        compose.drawFrame(checkNotNull(h.view))
        val restScrim = SheetDrawStats.scrimAlpha

        val screen = compose.screenPixels()
        val plane = compose.onNodeWithTag(PlaneTag).fetchSemanticsNode().boundsInRoot
        val left = plane.left.roundToInt()
        val bottom = plane.bottom.roundToInt() - 1
        val dp = compose.density.density
        val corner = screen.getPixel(left + (2 * dp).roundToInt(), bottom - (2 * dp).roundToInt())
        assertTrue("2.dp in from the bottom-start corner is footer content, got ${hex(corner)}", channelDistance(corner, accent) > 2)
        val inside = screen.getPixel(left + (16 * dp).roundToInt(), bottom - (16 * dp).roundToInt())
        assertTrue("the footer content inside the plane did not draw, got ${hex(inside)}", channelDistance(inside, accent) <= 2)

        compose.runOnIdle { h.dispatcher.onBackPressed() }
        compose.waitForIdle()
        compose.drawFrame(checkNotNull(h.view))
        assertEquals("dismiss requests after back", 1, h.count("dismiss"))
        assertEquals("scrim after a back with no progress", restScrim, SheetDrawStats.scrimAlpha, 1e-4f)
    }
}
