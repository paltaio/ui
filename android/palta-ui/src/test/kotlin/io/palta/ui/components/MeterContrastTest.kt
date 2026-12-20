package io.palta.ui.components

import androidx.compose.ui.graphics.compositeOver
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaColors
import org.junit.Assert.assertTrue
import org.junit.Test

class MeterContrastTest {
    @Test
    fun everyFillStandsOutFromItsTrack() {
        for (appearance in PaltaAppearance.entries) {
            val surfaces = tokensOf(appearance).colors.let { listOf("group" to it.group, "base" to it.base) }
            for (accent in PaltaAccent.entries) {
                val colors = PaltaColors(appearance, accent)
                for ((surface, color) in surfaces) {
                    val track = colors.meterTrack.compositeOver(color)
                    for (tone in PaltaTone.entries) {
                        val fill = if (tone == PaltaTone.Neutral) colors.accent else colors.toneMark(tone)
                        val ratio = contrast(fill, track)
                        assertTrue("$appearance $accent $tone fill on $surface: $ratio:1", ratio >= 3f)
                    }
                }
            }
        }
    }
}
