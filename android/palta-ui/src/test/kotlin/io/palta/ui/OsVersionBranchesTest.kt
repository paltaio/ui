package io.palta.ui

import android.content.Context
import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.PaltaHaptics
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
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
}
