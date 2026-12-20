package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaTheme

enum class StatusBadgeState { Online, Starting, Updating, Degraded, Failed, Offline }

@Composable
fun StatusBadge(
    label: String,
    state: StatusBadgeState,
    modifier: Modifier = Modifier,
) {
    val colors = PaltaTheme.colors
    val tone = when (state) {
        StatusBadgeState.Online -> PaltaTone.Success
        StatusBadgeState.Starting -> PaltaTone.Info
        StatusBadgeState.Updating, StatusBadgeState.Degraded -> PaltaTone.Warning
        StatusBadgeState.Failed -> PaltaTone.Danger
        StatusBadgeState.Offline -> PaltaTone.Neutral
    }
    val offline = state == StatusBadgeState.Offline
    Row(
        modifier.squircleSurface(BadgeShape, color = { colors.tone(tone).tint })
            .heightIn(min = 26.dp).padding(start = 9.dp, end = 10.dp, top = 4.dp, bottom = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (state == StatusBadgeState.Starting || state == StatusBadgeState.Updating) {
            Spinner(
                contentDescription = null,
                modifier = Modifier.width(10.dp).requiredSize(12.dp),
                size = 12.dp,
                color = { colors.toneMark(tone) },
            )
        } else {
            Spacer(
                Modifier.size(7.dp).drawBehind {
                    if (offline) {
                        val stroke = 1.5.dp.toPx()
                        drawCircle(colors.inkMuted, (size.minDimension - stroke) / 2, style = Stroke(stroke))
                    } else {
                        drawCircle(colors.toneMark(tone))
                    }
                },
            )
        }
        BadgeLabel(label, color = { if (offline) colors.inkMuted else colors.toneInk(tone) })
    }
}
