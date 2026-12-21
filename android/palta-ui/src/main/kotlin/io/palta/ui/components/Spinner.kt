package io.palta.ui.components

import androidx.compose.animation.core.withInfiniteAnimationFrameNanos
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.isFinite
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.isActive

/** @throws IllegalArgumentException unless [size] is finite and greater than `0.dp`. */
@Composable
fun Spinner(
    contentDescription: String?,
    modifier: Modifier = Modifier,
    size: Dp = 16.dp,
    color: ColorProducer? = null,
) {
    require(size > 0.dp && size.isFinite)
    val colors = PaltaTheme.colors
    var angle by remember { mutableFloatStateOf(0f) }
    LaunchedEffect(Unit) {
        var last = withInfiniteAnimationFrameNanos { it }
        while (isActive) {
            withInfiniteAnimationFrameNanos { now ->
                val scale = coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f
                val periodNanos = if (scale == 0f) 1_600_000_000f else 800_000_000f
                angle = (angle + (now - last) / periodNanos * 360f) % 360f
                last = now
            }
        }
    }
    val described = if (contentDescription.isNullOrEmpty()) {
        modifier
    } else {
        modifier.semantics {
            this.contentDescription = contentDescription
            progressBarRangeInfo = ProgressBarRangeInfo.Indeterminate
        }
    }
    Spacer(
        described.size(size).drawWithCache {
            val unit = this.size.minDimension / 16f
            val radius = 6 * unit
            val stroke = Stroke(width = 2 * unit, cap = StrokeCap.Round)
            val bounds = Size(2 * radius, 2 * radius)
            onDrawBehind {
                val ink = color?.invoke() ?: colors.inkMuted
                drawCircle(ink, radius, alpha = 0.22f, style = stroke)
                drawArc(
                    ink, angle - 90f, 90f, useCenter = false,
                    topLeft = center - Offset(radius, radius), size = bounds, style = stroke,
                )
            }
        },
    )
}
