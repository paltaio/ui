package io.palta.ui.components

import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.drawFrame
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import kotlin.math.min
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A scroll position a golden is taken at. */
private enum class ScrollState { Rest, Crossing, Scrolled, End }

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class ScreenGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = BleedRecorder(compose, "screen")
    private val h = ScreenHandles()
    private val boxes = BleedPage("boxes") { BoxesScreen(h) }
    private val detail = BleedPage("detail") { DetailScreen(h) }

    private fun ComposeContentTestRule.scrollTo(state: ScrollState) {
        drawFrame(recorder.view)
        val titleEnd = ScreenDrawStats.titleTop + ScreenDrawStats.titleHeight
        when (state) {
            ScrollState.Rest -> Unit
            ScrollState.Crossing -> scrollList(h.list, ScreenDrawStats.titleTop + ScreenDrawStats.titleHeight / 2f)
            ScrollState.Scrolled -> {
                // Both lists end before 2000 px at this size; past the large title, halfway to the end.
                val range = scrollList(h.list, 100_000f)
                val target = min(2000f, range / 2f)
                scrollList(h.list, target - range)
                check(h.list.firstVisibleItemIndex > 0 || h.list.firstVisibleItemScrollOffset >= titleEnd) {
                    "the large title is still showing at $target px"
                }
            }
            ScrollState.End -> scrollToEnd(h.list)
        }
        drawFrame(recorder.view)
    }

    private fun record(
        page: BleedPage,
        state: ScrollState,
        variant: String,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        accent: PaltaAccent = PaltaAccent.Neutral,
        direction: LayoutDirection = LayoutDirection.Ltr,
        scale: Float = 1f,
        insets: TestInsets = PhoneInsets,
    ) = recorder.record(
        page, "${state.name.lowercase()}_$variant", look, accent, direction, scale, insets,
    ) { scrollTo(state) }

    private fun everyState(page: BleedPage, look: PaltaAppearance, accent: PaltaAccent = PaltaAccent.Neutral) {
        val variant = look.name.lowercase() + if (accent == PaltaAccent.Neutral) "" else "-${accent.name.lowercase()}"
        for (state in ScrollState.entries) record(page, state, variant, look, accent)
    }

    private val layoutStates = listOf(ScrollState.Rest, ScrollState.Crossing)

    @Test fun boxesCarbon() = everyState(boxes, PaltaAppearance.Carbon)

    @Test fun boxesGraphite() = everyState(boxes, PaltaAppearance.Graphite)

    @Test fun boxesPaper() = everyState(boxes, PaltaAppearance.Paper)

    @Test fun boxesCarbonAmber() = everyState(boxes, PaltaAppearance.Carbon, PaltaAccent.Amber)

    @Test fun detailCarbon() = everyState(detail, PaltaAppearance.Carbon)

    @Test fun detailGraphite() = everyState(detail, PaltaAppearance.Graphite)

    @Test fun detailPaper() = everyState(detail, PaltaAppearance.Paper)

    @Test fun detailCarbonAmber() = everyState(detail, PaltaAppearance.Carbon, PaltaAccent.Amber)

    @Test
    fun rtl() {
        for (page in listOf(boxes, detail)) {
            for (state in layoutStates) record(page, state, "rtl", direction = LayoutDirection.Rtl)
        }
    }

    @Test
    fun fontScaleTwo() {
        for (page in listOf(boxes, detail)) {
            for (state in layoutStates) record(page, state, "font2x", scale = 2f)
        }
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (page in listOf(boxes, detail)) {
            for (state in layoutStates) record(page, state, "320dp")
        }
    }

    @Test
    fun boxesOverTheKeyboard() = recorder.record(boxes, "ime_carbon", insets = PhoneInsets.copy(ime = 300.dp))
}
