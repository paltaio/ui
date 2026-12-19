package io.palta.ui.icons

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.ColorProducer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private fun goldenPath(name: String): String = "src/test/screenshots/$name.png"

/** Every glyph exposed by [PaltaIcons], by its getter, in name order. */
private val AllIcons: List<ImageVector> = PaltaIcons.javaClass.methods
    .filter {
        it.parameterCount == 0 &&
            it.returnType == ImageVector::class.java &&
            it.name.startsWith("get")
    }
    .sortedBy { it.name }
    .map { it.invoke(PaltaIcons) as ImageVector }

private val Cell: Dp = 36.dp

@Composable
private fun Page(content: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    Box(Modifier.fillMaxSize().drawBehind { drawRect(colors.base) }) {
        Column(Modifier.padding(16.dp)) { content() }
    }
}

@Composable
private fun IconCell(icon: ImageVector, size: Dp, tint: ColorProducer? = null) {
    Box(Modifier.size(Cell), contentAlignment = Alignment.Center) {
        PaltaIcon(icon, null, size = size, tint = tint)
    }
}

@Composable
private fun DefaultTintGrid() {
    check(AllIcons.isNotEmpty()) { "no icons found on PaltaIcons" }
    for (row in AllIcons.chunked(10)) {
        Row { for (icon in row) IconCell(icon, 22.dp) }
    }
}

@Composable
private fun ToneRow() {
    val colors = PaltaTheme.colors
    Row {
        IconCell(PaltaIcons.Settings, 20.dp, ColorProducer { colors.neutral.ink })
        IconCell(PaltaIcons.Settings, 18.dp, ColorProducer { colors.neutral.ink })
        IconCell(PaltaIcons.Info, 20.dp, ColorProducer { colors.info.ink })
        IconCell(PaltaIcons.Info, 18.dp, ColorProducer { colors.info.ink })
        IconCell(PaltaIcons.CheckCircle, 20.dp, ColorProducer { colors.success.ink })
        IconCell(PaltaIcons.CheckCircle, 18.dp, ColorProducer { colors.success.ink })
        IconCell(PaltaIcons.Warning, 20.dp, ColorProducer { colors.warning.ink })
        IconCell(PaltaIcons.Warning, 18.dp, ColorProducer { colors.warning.ink })
        IconCell(PaltaIcons.WarningCircle, 20.dp, ColorProducer { colors.danger.ink })
        IconCell(PaltaIcons.WarningCircle, 18.dp, ColorProducer { colors.danger.ink })
    }
}

@Composable
private fun BackRow() {
    Row {
        IconCell(PaltaIcons.Back, 22.dp)
        IconCell(PaltaIcons.Back, 20.dp)
        IconCell(PaltaIcons.Back, 18.dp)
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = "w392dp-h872dp-440dpi")
class PaltaIconGoldensTest {
    @get:Rule val compose = createComposeRule()

    private fun golden(
        name: String,
        appearance: PaltaAppearance,
        direction: LayoutDirection = LayoutDirection.Ltr,
        content: @Composable () -> Unit,
    ) {
        compose.setContent {
            PaltaTheme(appearance, PaltaAccent.Neutral) {
                CompositionLocalProvider(LocalLayoutDirection provides direction) { Page(content) }
            }
        }
        compose.waitForIdle()
        compose.onRoot().captureRoboImage(goldenPath(name))
    }

    @Test
    fun allIconsCarbon() = golden("icons_all_carbon", PaltaAppearance.Carbon) { DefaultTintGrid() }

    @Test
    fun allIconsGraphite() = golden("icons_all_graphite", PaltaAppearance.Graphite) { DefaultTintGrid() }

    @Test
    fun allIconsPaper() = golden("icons_all_paper", PaltaAppearance.Paper) { DefaultTintGrid() }

    @Test
    fun toneInkCarbon() = golden("icons_tones_carbon", PaltaAppearance.Carbon) { ToneRow() }

    @Test
    fun toneInkGraphite() = golden("icons_tones_graphite", PaltaAppearance.Graphite) { ToneRow() }

    @Test
    fun toneInkPaper() = golden("icons_tones_paper", PaltaAppearance.Paper) { ToneRow() }

    @Test
    fun backInRtlCarbon() =
        golden("icons_back_rtl_carbon", PaltaAppearance.Carbon, LayoutDirection.Rtl) { BackRow() }
}
