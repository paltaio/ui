package io.palta.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp
import io.palta.ui.R

private fun monaSans(weight: Int, width: Float = 100f) = Font(
    R.font.palta_ui_mona_sans,
    weight = FontWeight(weight),
    variationSettings = FontVariation.Settings(
        FontVariation.weight(weight),
        FontVariation.width(width),
    ),
)

val PaltaFontUi: FontFamily = FontFamily(monaSans(450), monaSans(560), monaSans(600))
val PaltaFontDisplay: FontFamily = FontFamily(monaSans(700, width = 106f))
val PaltaFontMono: FontFamily = FontFamily(
    Font(
        R.font.palta_ui_jetbrains_mono,
        weight = FontWeight(450),
        variationSettings = FontVariation.Settings(FontVariation.weight(450)),
    ),
)

private fun style(
    family: FontFamily,
    size: TextUnit,
    lineHeight: TextUnit,
    weight: Int,
    spacing: TextUnit = 0.sp,
) = TextStyle(
    color = Color.Unspecified,
    fontFamily = family,
    fontSize = size,
    lineHeight = lineHeight,
    fontWeight = FontWeight(weight),
    letterSpacing = spacing,
    lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.None),
    platformStyle = PlatformTextStyle(includeFontPadding = false),
)

@Immutable
class PaltaTypography internal constructor() {
    val largeTitle = style(PaltaFontDisplay, 32.sp, 38.sp, 700, (-0.32).sp)
    val headline = style(PaltaFontUi, 20.sp, 26.sp, 600, (-0.1).sp)
    val title = style(PaltaFontUi, 17.sp, 22.sp, 600)
    val body = style(PaltaFontUi, 15.sp, 20.sp, 450)
    val bodyStrong = style(PaltaFontUi, 15.sp, 20.sp, 560)
    val subhead = style(PaltaFontUi, 14.sp, 20.sp, 450)
    val subheadStrong = style(PaltaFontUi, 14.sp, 20.sp, 560)
    val secondary = style(PaltaFontUi, 13.sp, 18.sp, 450)
    val secondaryStrong = style(PaltaFontUi, 13.sp, 18.sp, 560)
    val mono = style(PaltaFontMono, 13.sp, 18.sp, 450, (-0.13).sp)
}
