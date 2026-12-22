package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.lerp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.squircleInsetRing
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaColors
import io.palta.ui.theme.PaltaTheme

internal const val CheckboxMillis = 160

private val BoxShape = SquircleShape(7.dp)

@Composable
internal fun CheckboxVisual(
    checked: Boolean,
    enabled: Boolean,
    modifier: Modifier = Modifier,
    loading: Boolean = false,
) {
    val colors = PaltaTheme.colors
    val motion = PaltaTheme.motion
    val target = if (checked) 1f else 0f
    val onFraction = remember { Animatable(target) }
    LaunchedEffect(checked) {
        if (onFraction.value != target) {
            onFraction.animateTo(target, tween(CheckboxMillis, easing = motion.pressReleaseEasing))
        }
    }
    Box(
        modifier.size(22.dp)
            .squircleSurface(BoxShape, color = {
                val on = colors.switchTrackOn
                val fill = if (enabled) on else lerp(on, colors.group, 0.6f)
                fill.copy(alpha = fill.alpha * onFraction.value)
            })
            .squircleInsetRing(BoxShape, 1.5.dp) {
                val edge = colors.borderFocus
                val strength = if (enabled) 1f else 0.5f
                edge.copy(alpha = edge.alpha * strength * (1f - onFraction.value))
            }
            .drawBehind { if (!loading) drawCheck(onFraction.value, colors.checkMark(enabled)) },
        contentAlignment = Alignment.Center,
    ) {
        if (loading) {
            Spinner(null, size = 13.dp, color = { if (checked) colors.checkMark(enabled) else colors.inkMuted })
        }
    }
}

private fun PaltaColors.checkMark(enabled: Boolean): Color =
    if (enabled) switchThumb else lerp(switchThumb, group, 0.45f)

/** Draws the first [fraction] of the check mark's length. */
private fun DrawScope.drawCheck(fraction: Float, color: Color) {
    if (fraction <= 0f) return
    val start = Offset(6.2.dp.toPx(), 11.4.dp.toPx())
    val corner = Offset(9.6.dp.toPx(), 14.8.dp.toPx())
    val end = Offset(15.9.dp.toPx(), 7.9.dp.toPx())
    val short = (corner - start).getDistance()
    val long = (end - corner).getDistance()
    val drawn = (short + long) * fraction
    val width = 2.dp.toPx()
    drawLine(color, start, lerp(start, corner, (drawn / short).coerceAtMost(1f)), width, StrokeCap.Round)
    if (drawn > short) {
        drawLine(color, corner, lerp(corner, end, (drawn - short) / long), width, StrokeCap.Round)
    }
}
