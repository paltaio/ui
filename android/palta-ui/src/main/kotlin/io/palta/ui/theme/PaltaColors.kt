package io.palta.ui.theme

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.structuralEqualityPolicy
import androidx.compose.ui.graphics.Color
import io.palta.ui.tokens.PaltaTokens

private fun colorState(color: Color) = mutableStateOf(color, structuralEqualityPolicy())

private fun PaltaTokens.Accents.forAccent(accent: PaltaAccent) = when (accent) {
    PaltaAccent.Neutral -> neutral
    PaltaAccent.Indigo -> indigo
    PaltaAccent.Blue -> blue
    PaltaAccent.Violet -> violet
    PaltaAccent.Amber -> amber
}

@Stable
class PaltaToneColors internal constructor(tone: PaltaTokens.Tone) {
    private val tintState = colorState(tone.tint)
    private val inkState = colorState(tone.ink)
    private val inkMutedState = colorState(tone.inkMuted)
    private val edgeState = colorState(tone.edge)
    private val fillState = colorState(tone.fill)
    private val fillPressState = colorState(tone.fillPress)
    private val solidState = colorState(tone.solid)
    private val onSolidState = colorState(tone.onSolid)

    val tint: Color by tintState
    val ink: Color by inkState
    val inkMuted: Color by inkMutedState
    val edge: Color by edgeState
    val fill: Color by fillState
    val fillPress: Color by fillPressState
    val solid: Color by solidState
    val onSolid: Color by onSolidState

    internal fun update(tone: PaltaTokens.Tone) {
        tintState.value = tone.tint
        inkState.value = tone.ink
        inkMutedState.value = tone.inkMuted
        edgeState.value = tone.edge
        fillState.value = tone.fill
        fillPressState.value = tone.fillPress
        solidState.value = tone.solid
        onSolidState.value = tone.onSolid
    }
}

@Stable
class PaltaColors private constructor(
    appearance: PaltaAppearance,
    theme: PaltaTokens.Theme,
    selected: PaltaTokens.Accent,
) {
    internal constructor(appearance: PaltaAppearance, accent: PaltaAccent) : this(
        appearance,
        appearance.tokens,
        appearance.tokens.accents.forAccent(accent),
    )

    private val darkState = mutableStateOf(appearance != PaltaAppearance.Paper, structuralEqualityPolicy())
    private val baseState = colorState(theme.colors.base)
    private val groupState = colorState(theme.colors.group)
    private val raisedState = colorState(theme.colors.raised)
    private val controlState = colorState(theme.colors.control)
    private val pressedState = colorState(theme.colors.pressed)
    private val trackState = colorState(theme.colors.track)
    private val thumbState = colorState(theme.colors.thumb)
    private val fieldState = colorState(theme.colors.field)
    private val inkStrongState = colorState(theme.colors.inkStrong)
    private val inkDefaultState = colorState(theme.colors.inkDefault)
    private val inkMutedState = colorState(theme.colors.inkMuted)
    private val inkFaintState = colorState(theme.colors.inkFaint)
    private val hairlineState = colorState(theme.colors.hairline)
    private val borderState = colorState(theme.colors.border)
    private val borderFocusState = colorState(theme.colors.borderFocus)
    private val rimTopState = colorState(theme.colors.rimTop)
    private val rimEdgeState = colorState(theme.colors.rimEdge)
    private val meterTrackState = colorState(theme.colors.meterTrack)
    private val switchOffState = colorState(theme.colors.switchOff)
    private val switchOffEdgeState = colorState(theme.colors.switchOffEdge)
    private val switchThumbState = colorState(theme.colors.switchThumb)
    private val focusDangerState = colorState(theme.colors.focusDanger)
    private val scrimState = colorState(theme.colors.scrim)
    private val shadowKeyState = colorState(theme.colors.shadowKey)
    private val shadowAmbientState = colorState(theme.colors.shadowAmbient)
    private val accentState = colorState(selected.accent)
    private val onAccentState = colorState(selected.onAccent)
    private val actionPressedState = colorState(selected.actionPressed)
    private val accentSoftState = colorState(selected.accentSoft)
    private val focusState = colorState(selected.focus)
    private val switchTrackOnState = colorState(selected.switchTrackOn)

    val isDark: Boolean by darkState
    val base: Color by baseState
    val group: Color by groupState
    val raised: Color by raisedState
    val control: Color by controlState
    val pressed: Color by pressedState
    val track: Color by trackState
    val thumb: Color by thumbState
    val field: Color by fieldState
    val inkStrong: Color by inkStrongState
    val inkDefault: Color by inkDefaultState
    val inkMuted: Color by inkMutedState
    val inkFaint: Color by inkFaintState
    val hairline: Color by hairlineState
    val border: Color by borderState
    val borderFocus: Color by borderFocusState
    val rimTop: Color by rimTopState
    val rimEdge: Color by rimEdgeState
    val meterTrack: Color by meterTrackState
    val switchOff: Color by switchOffState
    val switchOffEdge: Color by switchOffEdgeState
    val switchThumb: Color by switchThumbState
    val focusDanger: Color by focusDangerState
    val scrim: Color by scrimState
    val shadowKey: Color by shadowKeyState
    val shadowAmbient: Color by shadowAmbientState
    val accent: Color by accentState
    val onAccent: Color by onAccentState
    val actionPressed: Color by actionPressedState
    val accentSoft: Color by accentSoftState
    val focus: Color by focusState
    val switchTrackOn: Color by switchTrackOnState

    val neutral = PaltaToneColors(theme.tones.neutral)
    val info = PaltaToneColors(theme.tones.info)
    val success = PaltaToneColors(theme.tones.success)
    val warning = PaltaToneColors(theme.tones.warning)
    val danger = PaltaToneColors(theme.tones.danger)

    internal fun update(appearance: PaltaAppearance, accent: PaltaAccent) {
        val theme = appearance.tokens
        val selected = theme.accents.forAccent(accent)
        darkState.value = appearance != PaltaAppearance.Paper
        baseState.value = theme.colors.base
        groupState.value = theme.colors.group
        raisedState.value = theme.colors.raised
        controlState.value = theme.colors.control
        pressedState.value = theme.colors.pressed
        trackState.value = theme.colors.track
        thumbState.value = theme.colors.thumb
        fieldState.value = theme.colors.field
        inkStrongState.value = theme.colors.inkStrong
        inkDefaultState.value = theme.colors.inkDefault
        inkMutedState.value = theme.colors.inkMuted
        inkFaintState.value = theme.colors.inkFaint
        hairlineState.value = theme.colors.hairline
        borderState.value = theme.colors.border
        borderFocusState.value = theme.colors.borderFocus
        rimTopState.value = theme.colors.rimTop
        rimEdgeState.value = theme.colors.rimEdge
        meterTrackState.value = theme.colors.meterTrack
        switchOffState.value = theme.colors.switchOff
        switchOffEdgeState.value = theme.colors.switchOffEdge
        switchThumbState.value = theme.colors.switchThumb
        focusDangerState.value = theme.colors.focusDanger
        scrimState.value = theme.colors.scrim
        shadowKeyState.value = theme.colors.shadowKey
        shadowAmbientState.value = theme.colors.shadowAmbient
        accentState.value = selected.accent
        onAccentState.value = selected.onAccent
        actionPressedState.value = selected.actionPressed
        accentSoftState.value = selected.accentSoft
        focusState.value = selected.focus
        switchTrackOnState.value = selected.switchTrackOn
        neutral.update(theme.tones.neutral)
        info.update(theme.tones.info)
        success.update(theme.tones.success)
        warning.update(theme.tones.warning)
        danger.update(theme.tones.danger)
    }
}
