package io.palta.ui.icons

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.times
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.LocalPaltaColors

@Composable
fun PaltaIcon(
    icon: ImageVector,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    size: Dp = 22.dp,
    tint: ColorProducer? = null,
) {
    val colors = LocalPaltaColors.current
    val painter = rememberVectorPainter(icon)
    val described = if (contentDescription.isNullOrEmpty()) {
        modifier
    } else {
        modifier.semantics {
            this.contentDescription = contentDescription
            role = Role.Image
        }
    }
    Spacer(
        described.size(size).drawWithCache {
            val source = painter.intrinsicSize
            val fitted = source * ContentScale.Fit.computeScaleFactor(source, this.size)
            val left = (this.size.width - fitted.width) / 2
            val top = (this.size.height - fitted.height) / 2
            var lastColor = Color.Unspecified
            var filter: ColorFilter? = null
            onDrawBehind {
                val color = tint?.invoke() ?: colors.inkDefault
                if (filter == null || color != lastColor) {
                    filter = ColorFilter.tint(color)
                    lastColor = color
                }
                translate(left, top) {
                    with(painter) { draw(fitted, colorFilter = filter) }
                }
            }
        },
    )
}
