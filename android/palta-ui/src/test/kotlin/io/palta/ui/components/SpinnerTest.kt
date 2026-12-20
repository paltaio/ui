package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onChildren
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val HostTag = "spinner-host"
private val Base = PaltaTokens.carbon.colors.base
private val Head = PaltaTokens.carbon.colors.inkStrong

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SpinnerTest {
    @get:Rule val compose = createComposeRule()

    /** A spinner inside a merging host; the clock is paused so the frame loop keeps running. */
    private fun hosted(description: String?) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(HostTag).semantics(mergeDescendants = true) {}) { Spinner(description) }
            }
        }
        compose.mainClock.advanceTimeByFrame()
    }

    @Test
    fun describedSpinnerIsAnIndeterminateProgressNode() {
        hosted("Loading boxes")
        compose.onNodeWithContentDescription("Loading boxes", useUnmergedTree = true)
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo.Indeterminate))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.Focused))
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
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ProgressBarRangeInfo))
    }

    private fun headAngle() = compose.onNodeWithTag(HostTag).pixels().spinnerHeadAngle(Head)

    @Test
    fun headTurnsClockwiseOnceEvery800Milliseconds() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(HostTag).background(Base)) {
                    Spinner(null, size = 96.dp, color = { Head })
                }
            }
        }
        repeat(3) { compose.mainClock.advanceTimeByFrame() }
        val angles = List(51) { index ->
            if (index > 0) compose.mainClock.advanceTimeByFrame()
            headAngle()
        }
        angles.zipWithNext().forEachIndexed { index, (from, to) ->
            assertEquals("clockwise step on frame ${index + 1}", 7.2f, angleStep(from, to), 1.5f)
        }
        assertEquals("head after 800 ms against its start", 0f, angleStep(angles.first(), angles.last()), 5f)
    }
}
