package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.squircleInsetRing
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.launch

private val ThumbShape = SquircleShape(10.dp)

@Composable
internal fun SwitchVisual(
    checked: Boolean,
    enabled: Boolean,
    loading: Boolean,
    modifier: Modifier = Modifier,
    stretch: () -> Float = { 0f },
) {
    val colors = PaltaTheme.colors
    val direction = LocalLayoutDirection.current
    val motion = PaltaTheme.motion
    val track = SquircleShape(PaltaTheme.shapes.switchTrack)
    val target = if (checked) 1f else 0f
    val busy = if (loading) 1f else 0f
    val position = remember { Animatable(target) }
    val onFraction = remember { Animatable(target) }
    val busyFraction = remember { Animatable(busy) }
    val latestTarget = rememberUpdatedState(target)
    LaunchedEffect(position) {
        snapshotFlow { latestTarget.value }.collect { next ->
            if (position.targetValue != next) {
                launch { position.animateTo(next, motion.release.toSpringSpec()) }
            }
        }
    }
    LaunchedEffect(checked) {
        if (onFraction.value != target) onFraction.animateTo(target, tween(200, easing = motion.pressReleaseEasing))
    }
    LaunchedEffect(loading) {
        if (busyFraction.value != busy) busyFraction.animateTo(busy, tween(200, easing = motion.pressReleaseEasing))
    }
    Box(
        modifier.size(46.dp, 26.dp)
            .squircleSurface(track, color = {
                val off = colors.switchOff
                val on = colors.switchTrackOn
                if (enabled) {
                    lerp(lerp(off, on, onFraction.value), lerp(off, on, 0.55f), busyFraction.value)
                } else {
                    lerp(lerp(off, colors.group, 0.5f), lerp(on, colors.group, 0.6f), onFraction.value)
                }
            })
            .squircleInsetRing(track, 1.dp) {
                if (enabled) {
                    val edge = colors.switchOffEdge
                    val fade = maxOf(onFraction.value, busyFraction.value)
                    edge.copy(alpha = edge.alpha * (1f - fade))
                } else Color.Transparent
            },
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            Modifier.layout { measurable, _ ->
                val width = (20.dp + 4.dp * stretch()).roundToPx()
                val thumb = measurable.measure(Constraints.fixed(width, 20.dp.roundToPx()))
                layout(width, thumb.height) { thumb.place(0, 0) }
            }
                .graphicsLayer {
                    val travel = 3.dp.toPx() + (40.dp.toPx() - size.width) * position.value
                    translationX = if (direction == LayoutDirection.Ltr) travel else -travel
                }
                .squircleSurface(
                    ThumbShape,
                    color = {
                        if (enabled) colors.switchThumb else lerp(colors.switchThumb, colors.group, 0.45f)
                    },
                    shadow = { if (enabled) switchThumbShadow else emptyList() },
                ),
            contentAlignment = Alignment.Center,
        ) {
            if (loading) {
                Spinner(null, size = 13.dp, color = { if (colors.isDark) colors.thumb else colors.inkMuted })
            }
        }
    }
}
