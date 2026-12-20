package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaTheme
import java.text.NumberFormat

@Composable
fun Meter(
    value: Float,
    label: String,
    modifier: Modifier = Modifier,
    valueText: String? = null,
    tone: PaltaTone = PaltaTone.Neutral,
) {
    val fraction = if (value.isFinite() && value > 0f) value.coerceAtMost(1f) else 0f
    val text = valueText ?: run {
        val locale = LocalConfiguration.current.locales[0]
        val percent = remember(locale) {
            NumberFormat.getPercentInstance(locale).apply { maximumFractionDigits = 0 }
        }
        percent.format(fraction.toDouble())
    }
    val colors = PaltaTheme.colors
    val motion = PaltaTheme.motion
    val shown = remember { Animatable(fraction) }
    LaunchedEffect(fraction) {
        if (shown.value != fraction) {
            shown.animateTo(fraction, tween(700, easing = motion.pressReleaseEasing))
        }
    }

    Layout(
        modifier = modifier.clearAndSetSemantics {
            contentDescription = label
            stateDescription = text
            progressBarRangeInfo = ProgressBarRangeInfo(fraction, 0f..1f)
        },
        content = {
            val labelAlign = if (LocalLayoutDirection.current == LayoutDirection.Rtl) TextAlign.Right else TextAlign.Left
            BasicText(
                label,
                style = PaltaTheme.typography.secondary.copy(
                    textDirection = TextDirection.Content,
                    textAlign = labelAlign,
                ),
                color = { colors.inkMuted },
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            BasicText(
                text,
                style = PaltaTheme.typography.secondaryStrong.copy(
                    fontFeatureSettings = "tnum",
                    textDirection = TextDirection.Content,
                ),
                color = { colors.inkStrong },
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(
                Modifier.drawBehind {
                    val radius = CornerRadius(size.height / 2)
                    drawRoundRect(colors.meterTrack, cornerRadius = radius)
                    val progress = shown.value
                    if (progress > 0f) {
                        val width = maxOf(size.height, size.width * progress).coerceAtMost(size.width)
                        val start = if (layoutDirection == LayoutDirection.Rtl) size.width - width else 0f
                        drawRoundRect(
                            if (tone == PaltaTone.Neutral) colors.accent else colors.toneMark(tone),
                            topLeft = Offset(start, 0f),
                            size = Size(width, size.height),
                            cornerRadius = radius,
                        )
                    }
                },
            )
        },
    ) { children, constraints ->
        val gap = 12.dp.roundToPx()
        val barGap = 8.dp.roundToPx()
        val barHeight = 6.dp.roundToPx()
        val loose = Constraints(maxHeight = constraints.maxHeight)
        val name: Placeable
        val amount: Placeable
        val width: Int
        if (!constraints.hasBoundedWidth) {
            name = children[0].measure(loose)
            amount = children[1].measure(loose)
            width = constraints.constrainWidth(name.width + gap + amount.width)
        } else {
            width = constraints.maxWidth
            val available = (width - gap).coerceAtLeast(0)
            val labelOneLine = children[0].maxIntrinsicWidth(Constraints.Infinity)
            val labelMinWord = children[0].minIntrinsicWidth(Constraints.Infinity)
            val valueCap = if (labelOneLine <= available - width / 2) {
                available - labelOneLine
            } else {
                minOf(width / 2, (available - labelMinWord).coerceAtLeast(available / 3))
            }
            amount = children[1].measure(loose.copy(maxWidth = valueCap))
            name = children[0].measure(loose.copy(maxWidth = available - amount.width))
        }
        val bar = children[2].measure(Constraints.fixed(width, barHeight))
        val nameBaseline = name[FirstBaseline]
        val amountBaseline = amount[FirstBaseline]
        val baselineOffset = if (nameBaseline == AlignmentLine.Unspecified || amountBaseline == AlignmentLine.Unspecified) {
            0
        } else {
            nameBaseline - amountBaseline
        }
        val nameY = (-baselineOffset).coerceAtLeast(0)
        val amountY = baselineOffset.coerceAtLeast(0)
        val lineHeight = maxOf(nameY + name.height, amountY + amount.height)
        val height = constraints.constrainHeight(lineHeight + barGap + barHeight)
        layout(width, height) {
            name.placeRelative(0, nameY)
            amount.placeRelative(width - amount.width, amountY)
            bar.placeRelative(0, lineHeight + barGap)
        }
    }
}
