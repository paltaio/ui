package io.palta.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme

internal val BadgeShape = SquircleShape(999.dp)

@Composable
fun Badge(
    label: String,
    modifier: Modifier = Modifier,
    tone: PaltaTone = PaltaTone.Neutral,
) {
    val colors = PaltaTheme.colors
    Box(
        modifier.squircleSurface(BadgeShape, color = { colors.tone(tone).tint })
            .heightIn(min = 24.dp).padding(horizontal = 9.dp, vertical = 3.dp),
        contentAlignment = Alignment.Center,
    ) {
        BadgeLabel(label, color = { colors.toneInk(tone) })
    }
}

@Composable
internal fun BadgeLabel(label: String, color: ColorProducer) {
    BasicText(
        label,
        style = PaltaTheme.typography.secondaryStrong.contentAligned(),
        color = color,
        maxLines = 1,
        softWrap = false,
        overflow = TextOverflow.Ellipsis,
    )
}
