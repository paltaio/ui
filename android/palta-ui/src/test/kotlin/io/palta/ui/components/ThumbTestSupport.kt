package io.palta.ui.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.ComposeTestRule
import io.palta.ui.foundation.Pixels

/** The "Box section" options. */
internal val BoxSection = listOf("Status", "Containers", "System")

/** Two labels of several words and one long single word. */
internal val LongLabels = listOf("Everything", "Only containers", "Only the system")

/**
 * Where a thumb sits along one row or column: its middle and its length. [thumbOnRow] and
 * [thumbOnColumn] give pixels; callers that convert to dp keep the same shape.
 */
internal class ThumbSpan(val center: Float, val width: Float) {
    val start: Float get() = center - width / 2f
    val end: Float get() = center + width / 2f
}

private fun rgbSum(argb: Int) = ((argb shr 16) and 0xFF) + ((argb shr 8) and 0xFF) + (argb and 0xFF)

/**
 * Pixels [from] until [until], read through [at], each weighted by how far its RGB sum sits from
 * [track] toward the lighter [thumb] and clamped to `0..1`: antialiased edges count by their share,
 * and anything darker than the track, such as a shadow, counts as nothing. Null when less than one
 * pixel's worth of thumb is found.
 */
private fun span(from: Int, until: Int, thumb: Color, track: Color, at: (Int) -> Int): ThumbSpan? {
    val low = rgbSum(track.toArgb()).toFloat()
    val high = rgbSum(thumb.toArgb()).toFloat()
    check(high > low) { "the thumb must be lighter than the track" }
    var weight = 0f
    var moment = 0f
    for (i in from until until) {
        val share = ((rgbSum(at(i)) - low) / (high - low)).coerceIn(0f, 1f)
        weight += share
        moment += share * (i + 0.5f)
    }
    return if (weight < 1f) null else ThumbSpan(moment / weight, weight)
}

/** The thumb along pixel row [y]; see [span]. */
internal fun Pixels.thumbOnRow(y: Int, thumb: Color, track: Color, from: Int = 0, until: Int = width): ThumbSpan? =
    span(from, until, thumb, track) { this[it, y] }

/** The thumb along pixel column [x]; see [span]. */
internal fun Pixels.thumbOnColumn(x: Int, thumb: Color, track: Color, from: Int = 0, until: Int = height): ThumbSpan? =
    span(from, until, thumb, track) { this[x, it] }

/** The segment labeled [label] inside the node tagged [host]. */
internal fun ComposeTestRule.segment(host: String, label: String): SemanticsNodeInteraction = onNode(
    hasText(label) and
        SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.RadioButton) and
        hasAnyAncestor(hasTestTag(host)),
)

/** The text node of the label [label] inside the node tagged [host]. */
internal fun ComposeTestRule.segmentLabel(host: String, label: String): SemanticsNodeInteraction = onNode(
    hasText(label) and
        SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult) and
        hasAnyAncestor(hasTestTag(host)),
    useUnmergedTree = true,
)
