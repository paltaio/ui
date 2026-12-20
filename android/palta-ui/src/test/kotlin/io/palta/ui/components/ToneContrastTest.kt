package io.palta.ui.components

import androidx.compose.ui.graphics.compositeOver
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaColors
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class ToneContrastTest {
    @Test
    fun marksAndLabelsReadOnEveryTint() {
        for (appearance in PaltaAppearance.entries) {
            val surfaces = tokensOf(appearance).colors.let { listOf("group" to it.group, "base" to it.base) }
            for (accent in PaltaAccent.entries) {
                val colors = PaltaColors(appearance, accent)
                for ((surface, color) in surfaces) {
                    for (tone in PaltaTone.entries) {
                        val tint = colors.tone(tone).tint.compositeOver(color)
                        val label = "$appearance $accent $tone on $surface"
                        val mark = contrast(colors.toneMark(tone), tint)
                        assertTrue("$label mark: $mark:1", mark >= 3f)
                        val text = contrast(colors.toneInk(tone), tint)
                        assertTrue("$label label: $text:1", text >= 4.5f)
                    }
                }
            }
        }
    }

    @Test
    fun toneMapsEachEntryToItsOwnColors() {
        val colors = PaltaColors(PaltaAppearance.Carbon, PaltaAccent.Neutral)
        assertSame(colors.neutral, colors.tone(PaltaTone.Neutral))
        assertSame(colors.info, colors.tone(PaltaTone.Info))
        assertSame(colors.success, colors.tone(PaltaTone.Success))
        assertSame(colors.warning, colors.tone(PaltaTone.Warning))
        assertSame(colors.danger, colors.tone(PaltaTone.Danger))
    }
}
