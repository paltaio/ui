package io.palta.ui.components

import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.IntRect
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.robolectric.Shadows.shadowOf

/** Robolectric qualifiers for a `392 x 872 dp` phone at density `2.75`. */
internal const val Phone = "w392dp-h872dp-440dpi"

/** The same phone `320.dp` wide. */
internal const val Phone320 = "w320dp-h872dp-440dpi"

internal fun tokensOf(appearance: PaltaAppearance): PaltaTokens.Theme = when (appearance) {
    PaltaAppearance.Carbon -> PaltaTokens.carbon
    PaltaAppearance.Graphite -> PaltaTokens.graphite
    PaltaAppearance.Paper -> PaltaTokens.paper
}

internal fun PaltaTokens.Tones.of(tone: PaltaTone): PaltaTokens.Tone = when (tone) {
    PaltaTone.Neutral -> neutral
    PaltaTone.Info -> info
    PaltaTone.Success -> success
    PaltaTone.Warning -> warning
    PaltaTone.Danger -> danger
}

/** A tone's mark color from the tokens: `inkDefault` for Neutral, `solid` on dark appearances, `inkMuted` on Paper. */
internal fun expectedMark(appearance: PaltaAppearance, tone: PaltaTone): Color {
    val theme = tokensOf(appearance)
    return when {
        tone == PaltaTone.Neutral -> theme.colors.inkDefault
        appearance == PaltaAppearance.Paper -> theme.tones.of(tone).inkMuted
        else -> theme.tones.of(tone).solid
    }
}

/** A tone's label color from the tokens: `inkDefault` for Neutral, the tone's `ink` otherwise. */
internal fun expectedLabelInk(appearance: PaltaAppearance, tone: PaltaTone): Color {
    val theme = tokensOf(appearance)
    return if (tone == PaltaTone.Neutral) theme.colors.inkDefault else theme.tones.of(tone).ink
}

/** WCAG contrast ratio between two opaque colors. */
internal fun contrast(a: Color, b: Color): Float {
    val la = a.luminance()
    val lb = b.luminance()
    return (max(la, lb) + 0.05f) / (min(la, lb) + 0.05f)
}

/**
 * Bounds of the text node showing [text], in the pixel space of the capture of [host]; right and
 * bottom are exclusive.
 */
internal fun ComposeTestRule.textBoundsIn(host: String, text: String): IntRect =
    rectIn(host, onNodeWithText(text, useUnmergedTree = true))

/** A haptic constant no component uses, performed by a test to mark "nothing since". */
internal const val NoHaptic = HapticFeedbackConstants.KEYBOARD_TAP

/** Performs [NoHaptic] on [view], so [lastHaptic] tells whether anything was performed after it. */
internal fun ComposeTestRule.markHaptics(view: View) = runOnIdle { view.performHapticFeedback(NoHaptic) }

/** The last haptic constant performed on [view]. */
internal fun ComposeTestRule.lastHaptic(view: View): Int = runOnIdle { shadowOf(view).lastHapticFeedbackPerformed() }

internal class SwitchState(val key: String, val checked: Boolean, val enabled: Boolean, val loading: Boolean)

internal val SwitchStates = listOf(
    SwitchState("off", checked = false, enabled = true, loading = false),
    SwitchState("on", checked = true, enabled = true, loading = false),
    SwitchState("loading", checked = false, enabled = true, loading = true),
    SwitchState("disabled off", checked = false, enabled = false, loading = false),
    SwitchState("disabled on", checked = true, enabled = false, loading = false),
)

/** Fails unless [actual] has [expected]'s size and every pixel within [tolerance] channels of it. */
internal fun assertSamePixels(label: String, actual: Pixels, expected: Pixels, tolerance: Int = 1) {
    assertEquals("$label width", expected.width, actual.width)
    assertEquals("$label height", expected.height, actual.height)
    for (y in 0 until expected.height) {
        for (x in 0 until expected.width) assertPixel(label, actual, x, y, Color(expected[x, y]), tolerance)
    }
}

/** The core of the text or mark in [area], its pixel farthest from [fill], must be within [tolerance] channels of [ink]. */
internal fun assertInk(label: String, pixels: Pixels, area: IntRect, fill: Color, ink: Color, tolerance: Int = 3) {
    val found = pixels.farthestFrom(fill, area)
    assertTrue("$label: expected ${hex(ink.toArgb())}, got ${hex(found)}", channelDistance(found, ink) <= tolerance)
}

/** The pixel at ([x], [y]) must differ from [than] by more than 2 channels and be darker than it. */
internal fun assertDarker(label: String, pixels: Pixels, x: Int, y: Int, than: Color) {
    val darkness = 765 - (than.red + than.green + than.blue) * 255f
    assertTrue(
        "$label at ($x, $y): ${hex(pixels[x, y])} is not darker than ${hex(than.toArgb())}",
        channelDistance(pixels[x, y], than) > 2 && pixels.darkness(x, y) > darkness,
    )
}

/** The pixel in [area] that differs most from [fill]: the core of the text or mark drawn over it. */
internal fun Pixels.farthestFrom(fill: Color, area: IntRect): Int {
    var best = this[area.left, area.top]
    var distance = -1
    for (y in area.top until area.bottom) {
        for (x in area.left until area.right) {
            val d = channelDistance(this[x, y], fill)
            if (d > distance) {
                distance = d
                best = this[x, y]
            }
        }
    }
    return best
}

/**
 * Clockwise angle from 12 o'clock, in degrees, of the middle of the head arc of a spinner that fills
 * the capture. Only pixels within [tolerance] of [head] count, so the track, drawn at a fraction of
 * the head's alpha, is ignored.
 */
internal fun Pixels.spinnerHeadAngle(head: Color, tolerance: Int = 8): Float {
    val cx = width / 2f
    val cy = height / 2f
    val radius = width * 6f / 16f
    var sumSin = 0.0
    var sumCos = 0.0
    var hits = 0
    for (step in 0 until 1440) {
        val theta = Math.toRadians(step / 4.0)
        val x = (cx + radius * sin(theta)).toInt()
        val y = (cy - radius * cos(theta)).toInt()
        if (channelDistance(this[x, y], head) <= tolerance) {
            sumSin += sin(theta)
            sumCos += cos(theta)
            hits++
        }
    }
    check(hits > 0) { "no head pixel on the spinner ring" }
    return ((Math.toDegrees(atan2(sumSin, sumCos)) + 360.0) % 360.0).toFloat()
}

/** Signed turn from [from] to [to] in degrees, in `(-180, 180]`; positive is clockwise. */
internal fun angleStep(from: Float, to: Float): Float {
    var step = (to - from) % 360f
    if (step > 180f) step -= 360f
    if (step <= -180f) step += 360f
    return step
}

/** Center row of the meter bar, found as the run of rows at the bottom whose middle pixel is not [backdrop]. */
internal fun Pixels.barRow(backdrop: Color): Int {
    val x = width / 2
    var bottom = height - 1
    while (bottom >= 0 && channelDistance(this[x, bottom], backdrop) <= 2) bottom--
    check(bottom >= 0) { "no meter bar at the bottom of the capture" }
    var top = bottom
    while (top > 0 && channelDistance(this[x, top - 1], backdrop) > 2) top--
    return (top + bottom) / 2
}

/**
 * Filled length in pixels along [row] between [from] and [until], each pixel counted by how far it
 * sits from [track] toward [fill], so the anti-aliased end adds its partial share. Pixels within two
 * channel steps of either color count as that color, so blending rounding adds nothing.
 */
internal fun Pixels.fillLength(row: Int, fill: Color, track: Color, from: Int = 0, until: Int = width): Float {
    val f = fill.toArgb()
    val t = track.toArgb()
    val shift = intArrayOf(0, 8, 16).maxBy { abs(((f shr it) and 0xFF) - ((t shr it) and 0xFF)) }
    val fc = (f shr shift) and 0xFF
    val tc = (t shr shift) and 0xFF
    var length = 0f
    for (x in from until until) {
        val c = (this[x, row] shr shift) and 0xFF
        length += when {
            abs(c - tc) <= 2 -> 0f
            abs(c - fc) <= 2 -> 1f
            else -> ((c - tc).toFloat() / (fc - tc)).coerceIn(0f, 1f)
        }
    }
    return length
}
