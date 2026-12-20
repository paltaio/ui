package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt

private fun defaultGlyph(tone: PaltaTone) = when (tone) {
    PaltaTone.Neutral, PaltaTone.Info -> PaltaIcons.Info
    PaltaTone.Success -> PaltaIcons.CheckCircle
    PaltaTone.Warning -> PaltaIcons.Warning
    PaltaTone.Danger -> PaltaIcons.WarningCircle
}

private class TitleAlignment {
    var center = 0
}

@Composable
fun Callout(
    title: String,
    modifier: Modifier = Modifier,
    body: String? = null,
    tone: PaltaTone = PaltaTone.Neutral,
    icon: ImageVector? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    val textAlign = if (LocalLayoutDirection.current == LayoutDirection.Rtl) TextAlign.Right else TextAlign.Left
    val shape = SquircleShape(PaltaTheme.shapes.plane)
    val firstLine = remember { TitleAlignment() }
    Row(
        modifier.fillMaxWidth()
            .squircleSurface(shape, color = { colors.group }, shadow = { groupShadow })
            .specularRim(shape).padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(
            Modifier.alignBy { (it.measuredHeight + 1) / 2 }.size(36.dp)
                .squircleSurface(SquircleShape(18.dp), color = { colors.tone(tone).tint }),
            contentAlignment = Alignment.Center,
        ) {
            PaltaIcon(icon ?: defaultGlyph(tone), null, size = 20.dp, tint = { colors.toneMark(tone) })
        }
        Column(Modifier.weight(1f).alignBy { firstLine.center }) {
            Column(Modifier.semantics(mergeDescendants = true) {}, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                BasicText(
                    title,
                    style = type.bodyStrong.copy(textDirection = TextDirection.Content, textAlign = textAlign),
                    color = { colors.inkStrong },
                    onTextLayout = {
                        firstLine.center = ((it.getLineTop(0) + it.getLineBottom(0)) / 2).roundToInt()
                    },
                )
                if (body != null) {
                    BasicText(
                        body,
                        style = type.subhead.copy(textDirection = TextDirection.Content, textAlign = textAlign),
                        color = { colors.inkMuted },
                    )
                }
            }
            if (actions != null) {
                FlowRow(
                    Modifier.padding(top = 14.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    content = actions,
                )
            }
        }
    }
}
