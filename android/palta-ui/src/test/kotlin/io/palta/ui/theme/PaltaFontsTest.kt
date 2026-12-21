package io.palta.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.sp
import io.palta.ui.R
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Sample = "Wide mmmm WWWW 0123456789"

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class PaltaFontsTest {
    @get:Rule val compose = createComposeRule()

    private fun measure(vararg styles: @Composable () -> TextStyle): List<Float> {
        var widths: List<Float> = emptyList()
        compose.setContent {
            PaltaTheme {
                val measurer = rememberTextMeasurer()
                widths = styles.map { style ->
                    val layout = measurer.measure(Sample, style())
                    layout.getLineRight(0) - layout.getLineLeft(0)
                }
            }
        }
        compose.waitForIdle()
        check(widths.size == styles.size) { "nothing was measured" }
        return widths
    }

    @Test
    fun weightAxisWidensText() {
        val (w450, w600) = measure(
            { TextStyle(fontFamily = PaltaFontUi, fontWeight = FontWeight(450), fontSize = 40.sp) },
            { TextStyle(fontFamily = PaltaFontUi, fontWeight = FontWeight(600), fontSize = 40.sp) },
        )
        assertTrue("weight 600 ($w600) should measure wider than weight 450 ($w450)", w600 > w450)
    }

    @Test
    fun widthAxisWidensLargeTitle() {
        val narrowFamily = FontFamily(
            Font(
                R.font.palta_ui_mona_sans,
                FontWeight(700),
                variationSettings = FontVariation.Settings(
                    FontVariation.weight(700),
                    FontVariation.width(100f),
                ),
            ),
        )
        val (display, narrow) = measure(
            { PaltaTheme.typography.largeTitle },
            { PaltaTheme.typography.largeTitle.copy(fontFamily = narrowFamily) },
        )
        assertTrue("largeTitle ($display) should measure wider than wdth 100 ($narrow)", display > narrow)
    }
}
