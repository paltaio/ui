package io.palta.ui.theme

import androidx.compose.runtime.Immutable
import androidx.compose.ui.unit.Dp
import io.palta.ui.tokens.PaltaTokens

@Immutable
class PaltaShapes internal constructor() {
    val plane: Dp = PaltaTokens.radii.plane
    val floating: Dp = PaltaTokens.radii.floating
    val control: Dp = PaltaTokens.radii.control
    val inner: Dp = PaltaTokens.radii.inner
    val menuItem: Dp = PaltaTokens.radii.menuItem
    val toast: Dp = PaltaTokens.radii.toast
    val switchTrack: Dp = PaltaTokens.radii.switchTrack
    val smoothing: Float = PaltaTokens.smoothing
}
