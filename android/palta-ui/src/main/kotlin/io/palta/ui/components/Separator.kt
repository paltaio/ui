package io.palta.ui.components

import androidx.compose.foundation.gestures.Orientation
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaTheme

internal fun Density.hairlinePx(): Int = 1.dp.roundToPx().coerceAtLeast(1)

/** A decorative hairline. A vertical line needs a bounded height, such as a Row with IntrinsicSize.Min. */
@Composable
fun Separator(
    modifier: Modifier = Modifier,
    orientation: Orientation = Orientation.Horizontal,
) {
    val colors = PaltaTheme.colors
    Layout(content = {}, modifier = modifier.drawBehind { drawRect(colors.hairline) }) { _, bounds ->
        val h = hairlinePx()
        if (orientation == Orientation.Horizontal) {
            val width = if (bounds.hasBoundedWidth) bounds.maxWidth else bounds.minWidth
            layout(width, bounds.constrainHeight(h)) {}
        } else {
            val height = if (bounds.hasBoundedHeight) bounds.maxHeight else bounds.minHeight
            layout(bounds.constrainWidth(h), height) {}
        }
    }
}
