package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaColors
import io.palta.ui.theme.PaltaTheme

private fun Float.clampedFraction() = if (isNaN()) 0f else coerceIn(0f, 1f)

/** A top bar with a single-line heading. [titleVisibility] and [scrollFraction] return values from 0 to 1. */
@Composable
fun PageHeader(
    title: String,
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    backLabel: String = "Back",
    titleVisibility: () -> Float = { 1f },
    scrollFraction: () -> Float = { 0f },
    actions: (@Composable RowScope.() -> Unit)? = null,
) {
    val colors = PaltaTheme.colors
    Row(
        modifier.pinnedBar(top = true, insets = WindowInsets.safeDrawing, fraction = scrollFraction).height(56.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            Button(
                backLabel, onClick = onBack, variant = ButtonVariant.Ghost,
                size = ButtonSize.Icon, leadingIcon = PaltaIcons.Back,
            )
        }
        BasicText(
            title,
            Modifier.weight(1f).padding(
                start = if (onBack == null) 0.dp else 12.dp,
                end = if (actions == null) 0.dp else 4.dp,
            ).semantics { heading() }.graphicsLayer {
                val visibility = titleVisibility().clampedFraction()
                ScreenDrawStats.titleVisibility = visibility
                translationY = (1f - visibility) * 4.dp.toPx()
            },
            style = PaltaTheme.typography.title.contentAligned(),
            // A transparent layer would also hide the heading from accessibility services.
            color = {
                val visibility = titleVisibility().clampedFraction()
                val ink = colors.inkStrong
                ink.copy(alpha = ink.alpha * visibility)
            },
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (actions != null) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(4.dp),
                verticalAlignment = Alignment.CenterVertically,
                content = actions,
            )
        }
    }
}

/** The fill of a bar pinned to an edge, and the hairline that shows as content scrolls under it. */
internal fun DrawScope.drawPinnedSurface(
    colors: PaltaColors,
    fraction: Float,
    top: Boolean,
    alpha: Float = 1f,
    edgeAlpha: Float = 1f,
) {
    val f = fraction.clampedFraction()
    val fill = when {
        f <= 0f -> colors.base
        f >= 1f -> colors.group
        else -> lerp(colors.base, colors.group, f)
    }
    drawRect(fill, alpha = alpha)
    if (f > 0f) {
        val h = hairlinePx().toFloat()
        val y = if (top) size.height - h else 0f
        drawRect(colors.hairline, Offset(0f, y), Size(size.width, h), alpha = f * edgeAlpha)
    }
}

@Composable
internal fun Modifier.pinnedBar(top: Boolean, insets: WindowInsets, fraction: () -> Float): Modifier {
    val colors = PaltaTheme.colors
    val edge = if (top) WindowInsetsSides.Top else WindowInsetsSides.Bottom
    return fillMaxWidth()
        .semantics {
            isTraversalGroup = true
            traversalIndex = if (top) -1f else 1f
        }
        // Stop hit testing here even in the empty space between buttons.
        .pointerInput(Unit) {}
        .drawBehind {
            val f = fraction().clampedFraction()
            if (top) ScreenDrawStats.topFraction = f else ScreenDrawStats.bottomFraction = f
            drawPinnedSurface(colors, f, top)
        }
        .windowInsetsPadding(insets.only(edge + WindowInsetsSides.Horizontal))
        .padding(horizontal = 16.dp)
}
