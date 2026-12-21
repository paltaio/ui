package io.palta.ui.components

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import io.palta.ui.theme.PaltaAppearance
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val BackLabel = "Back to boxes"

/** A specimen bar without the status-bar inset, `56.dp` tall. */
@Composable
private fun Specimen(
    title: String,
    back: Boolean = true,
    visibility: Float = 1f,
    fraction: Float = 0f,
) {
    PageHeader(
        title,
        Modifier.consumeWindowInsets(WindowInsets.safeDrawing),
        onBack = if (back) ({}) else null,
        backLabel = BackLabel,
        titleVisibility = { visibility },
        scrollFraction = { fraction },
        actions = if (back) ({ HeaderActions() }) else null,
    )
}

private val TitleOnly = BleedPage("title-only", fullScreen = false) { Specimen("Boxes", back = false) }

private val Scrolled = BleedPage("scrolled", fullScreen = false) { Specimen("living-room-tv", fraction = 1f) }

private val Crossing = BleedPage("crossing", fullScreen = false) {
    Specimen("living-room-tv", visibility = 0.5f, fraction = 0.5f)
}

/** Recorded in a 320.dp window. */
private val LongTitle = BleedPage("long-title", fullScreen = false) { Specimen("garage-cam-above-the-side-entrance-door") }

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class PageHeaderGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = BleedRecorder(compose, "page-header")
    private val modes = InputModes()

    private val focused = BleedPage("focused", fullScreen = false) {
        modes.manager = LocalInputModeManager.current
        Specimen("living-room-tv", fraction = 1f)
    }

    private fun everyLook(page: BleedPage) {
        for (look in PaltaAppearance.entries) recorder.record(page, look.name.lowercase(), look)
    }

    private fun focusedBack(look: PaltaAppearance) = recorder.record(focused, "back_${look.name.lowercase()}", look) {
        enterKeyboardMode(modes)
        onNodeWithContentDescription(BackLabel).requestFocus()
        mainClock.advanceTimeByFrame()
    }

    @Test fun titleOnly() = everyLook(TitleOnly)

    @Test fun scrolled() = everyLook(Scrolled)

    @Test fun crossing() = everyLook(Crossing)

    @Test
    @Config(qualifiers = Phone320)
    fun longTitle() {
        everyLook(LongTitle)
        recorder.record(LongTitle, "rtl", layoutDirection = LayoutDirection.Rtl)
        recorder.record(LongTitle, "font2x", scale = 2f)
    }

    @Test
    fun rtl() {
        for (page in listOf(Scrolled, Crossing)) recorder.record(page, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        for (page in listOf(Scrolled, Crossing)) recorder.record(page, "font2x", scale = 2f)
    }

    // The long title page is already recorded in a 320.dp window.
    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (page in listOf(Scrolled, Crossing)) recorder.record(page, "320dp")
    }

    @Test fun focusedBackCarbon() = focusedBack(PaltaAppearance.Carbon)

    @Test fun focusedBackGraphite() = focusedBack(PaltaAppearance.Graphite)

    @Test fun focusedBackPaper() = focusedBack(PaltaAppearance.Paper)
}
