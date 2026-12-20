package io.palta.ui.components

import androidx.compose.ui.graphics.Color
import io.palta.ui.theme.PaltaColors
import io.palta.ui.theme.PaltaToneColors

enum class PaltaTone { Neutral, Info, Success, Warning, Danger }

internal fun PaltaColors.tone(tone: PaltaTone): PaltaToneColors =
    when (tone) {
        PaltaTone.Neutral -> neutral
        PaltaTone.Info -> info
        PaltaTone.Success -> success
        PaltaTone.Warning -> warning
        PaltaTone.Danger -> danger
    }

internal fun PaltaColors.toneMark(tone: PaltaTone): Color =
    when {
        tone == PaltaTone.Neutral -> inkDefault
        isDark -> tone(tone).solid
        else -> tone(tone).inkMuted
    }

internal fun PaltaColors.toneInk(tone: PaltaTone): Color =
    if (tone == PaltaTone.Neutral) inkDefault else tone(tone).ink
