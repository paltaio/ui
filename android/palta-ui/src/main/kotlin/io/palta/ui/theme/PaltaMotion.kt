package io.palta.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.SpringSpec
import androidx.compose.animation.core.spring
import androidx.compose.runtime.Immutable
import io.palta.ui.tokens.PaltaTokens

@Immutable
class PaltaSpringSpec internal constructor(
    val dampingRatio: Float,
    val stiffness: Float,
) {
    fun <T> toSpringSpec(visibilityThreshold: T? = null): SpringSpec<T> =
        spring(dampingRatio, stiffness, visibilityThreshold)
}

private fun PaltaTokens.Spring.toSpec() = PaltaSpringSpec(damping, stiffness)

@Immutable
class PaltaMotion internal constructor() {
    val release = PaltaTokens.Motion.release.toSpec()
    val glide = PaltaTokens.Motion.glide.toSpec()
    val sheet = PaltaTokens.Motion.sheet.toSpec()
    val pressReleaseEasing: Easing = with(PaltaTokens.Motion.pressRelease) {
        CubicBezierEasing(x1, y1, x2, y2)
    }
    val pressReleaseDurationMillis: Int = PaltaTokens.Motion.pressRelease.durationMs
}
