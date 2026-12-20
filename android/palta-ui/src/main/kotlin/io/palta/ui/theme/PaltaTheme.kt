package io.palta.ui.theme

import androidx.compose.foundation.LocalIndication
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import io.palta.ui.tokens.PaltaTokens

enum class PaltaAppearance { Carbon, Graphite, Paper }

enum class PaltaAccent { Neutral, Indigo, Blue, Violet, Amber }

internal val PaltaAppearance.tokens: PaltaTokens.Theme
    get() = when (this) {
        PaltaAppearance.Carbon -> PaltaTokens.carbon
        PaltaAppearance.Graphite -> PaltaTokens.graphite
        PaltaAppearance.Paper -> PaltaTokens.paper
    }

private fun missingTheme(): Nothing = error("PaltaTheme is missing above this composable")

internal val LocalPaltaColors = staticCompositionLocalOf<PaltaColors>(::missingTheme)
internal val LocalPaltaElevation = staticCompositionLocalOf<PaltaElevation>(::missingTheme)

private val defaultTypography = PaltaTypography()
private val defaultShapes = PaltaShapes()
internal val defaultMotion = PaltaMotion()

@Composable
fun PaltaTheme(
    appearance: PaltaAppearance = PaltaAppearance.Carbon,
    accent: PaltaAccent = PaltaAccent.Neutral,
    content: @Composable () -> Unit,
) {
    val colors = remember { PaltaColors(appearance, accent) }
    colors.update(appearance, accent)
    val elevation = remember { PaltaElevation(appearance) }
    elevation.update(appearance)

    CompositionLocalProvider(
        LocalPaltaColors provides colors,
        LocalPaltaElevation provides elevation,
        LocalIndication provides PaltaNoIndication,
        content = content,
    )
}

object PaltaTheme {
    val colors: PaltaColors
        @Composable @ReadOnlyComposable get() = LocalPaltaColors.current
    val typography: PaltaTypography
        @Composable @ReadOnlyComposable get() = defaultTypography
    val elevation: PaltaElevation
        @Composable @ReadOnlyComposable get() = LocalPaltaElevation.current
    val shapes: PaltaShapes
        @Composable @ReadOnlyComposable get() = defaultShapes
    val motion: PaltaMotion
        @Composable @ReadOnlyComposable get() = defaultMotion
}
