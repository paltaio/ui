package io.palta.ui.components

import android.view.View
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import io.palta.ui.ScopeRecorder
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.observeCompositions
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "header"
private const val Title = "living-room-tv"
private const val BackLabel = "Back to boxes"
private val Carbon = tokensOf(PaltaAppearance.Carbon).colors

/** [color] at [alpha] over [under], as a translucent draw leaves it. */
private fun Color.at(alpha: Float, under: Color) = copy(alpha = this.alpha * alpha).compositeOver(under)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
@OptIn(ExperimentalComposeRuntimeApi::class)
class PageHeaderTest {
    @get:Rule val compose = createComposeRule()

    private var handles: List<CompositionObserverHandle> = emptyList()

    @After
    fun detach() {
        handles.forEach { it.dispose() }
    }

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(matcher: SemanticsMatcher): Rect = compose.onNode(matcher).fetchSemanticsNode().boundsInRoot

    private fun inHeader(tag: String, matcher: SemanticsMatcher) = bounds(matcher and hasAnyAncestor(hasTestTag(tag)))

    /** [box] in the pixel space of the capture of the header. */
    private fun local(box: Rect): IntRect {
        val origin = bounds(hasTestTag(Host))
        return IntRect(
            (box.left - origin.left).roundToInt(), (box.top - origin.top).roundToInt(),
            (box.right - origin.left).roundToInt(), (box.bottom - origin.top).roundToInt(),
        )
    }

    /** First pixel row in [area] where some pixel sits more than half of [ink]'s distance away from [surface]. */
    private fun Pixels.inkTop(area: IntRect, surface: Color, ink: Color): Int {
        val threshold = channelDistance(ink.toArgb(), surface) / 2
        for (y in area.top until area.bottom) {
            for (x in area.left until area.right) {
                if (channelDistance(this[x, y], surface) > threshold) return y
            }
        }
        throw AssertionError("no ink in $area")
    }

    @Test
    fun barSitsUnderTheStatusBarWithBackTitleAndActionsOnTheInsetGrid() {
        lateinit var view: View
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                Column {
                    PageHeader(Title, Modifier.testTag("ltr"), onBack = {}, backLabel = BackLabel, actions = { HeaderActions() })
                    PageHeader("Boxes", Modifier.testTag("plain"))
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                        PageHeader(Title, Modifier.testTag("rtl"), onBack = {}, backLabel = BackLabel, actions = { HeaderActions() })
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.applyInsets(view, PhoneInsets)
        compose.waitForIdle()

        for (tag in listOf("ltr", "plain", "rtl")) {
            assertEquals("$tag header height", px(24f + 56f), bounds(hasTestTag(tag)).height, 1f)
        }

        val ltr = bounds(hasTestTag("ltr"))
        val back = inHeader("ltr", hasContentDescription(BackLabel))
        assertEquals("back start", px(16f), back.left - ltr.left, 1f)
        assertEquals("back centered in the bar row", px(24f + 28f), back.center.y - ltr.top, 1f)
        assertEquals("title start after back", px(68f), inHeader("ltr", hasText(Title)).left - ltr.left, 1f)
        val refresh = inHeader("ltr", hasContentDescription("Refresh status"))
        val more = inHeader("ltr", hasContentDescription("More"))
        assertEquals("last action end", px(396f), more.right - ltr.left, 1f)
        assertEquals("gap between actions", px(4f), more.left - refresh.right, 1f)

        val plain = bounds(hasTestTag("plain"))
        assertEquals("title start without back", px(16f), inHeader("plain", hasText("Boxes")).left - plain.left, 1f)

        val rtl = bounds(hasTestTag("rtl"))
        val rtlBack = inHeader("rtl", hasContentDescription(BackLabel))
        assertEquals("RTL back at the right", px(16f), rtl.right - rtlBack.right, 1f)
        assertEquals("RTL title start", px(68f), rtl.right - inHeader("rtl", hasText(Title)).right, 1f)
        val rtlRefresh = inHeader("rtl", hasContentDescription("Refresh status"))
        val rtlMore = inHeader("rtl", hasContentDescription("More"))
        assertEquals("RTL last action at the left", px(16f), rtlMore.left - rtl.left, 1f)
        assertEquals("RTL gap between actions", px(4f), rtlRefresh.left - rtlMore.right, 1f)
    }

    @Test
    fun providersDriveTitleAlphaAndSlideAndTheSurfaceClamped() {
        var visibility by mutableFloatStateOf(1f)
        var fraction by mutableFloatStateOf(0f)
        compose.setContent {
            PaltaTheme {
                PageHeader(
                    Title, Modifier.testTag(Host), onBack = {}, backLabel = BackLabel,
                    titleVisibility = { visibility }, scrollFraction = { fraction },
                )
            }
        }
        fun show(v: Float, f: Float): Pixels {
            compose.runOnIdle {
                visibility = v
                fraction = f
            }
            compose.waitForIdle()
            return compose.onNodeWithTag(Host).pixels()
        }

        val text = local(bounds(hasText(Title)))
        // The title slides down by up to 4.dp, so its ink is searched below the text box too.
        val titleArea = IntRect(text.left, text.top, text.right, text.bottom + px(4f).roundToInt())
        val backArea = local(bounds(hasContentDescription(BackLabel)))
        val group = Carbon.group
        val base = Carbon.base
        val hairline = Carbon.hairline

        val hidden = show(0f, 0f)
        val bare = hidden.farthestFrom(base, titleArea)
        assertTrue("title ink at visibility 0: ${hex(bare)}", channelDistance(bare, base) <= 3)
        assertEquals("visibility the header drew with", 0f, ScreenDrawStats.titleVisibility, 0f)
        val glyph = hidden.farthestFrom(base, backArea)
        assertTrue("back glyph at visibility 0: ${hex(glyph)}", channelDistance(glyph, Carbon.inkDefault) <= 3)
        val mid = hidden.height / 2
        assertPixel("surface at rest", hidden, 2, mid, base)
        for (row in 1..3) assertPixel("no hairline at rest, row $row from the bottom", hidden, 2, hidden.height - row, base)

        val shown = show(1f, 1f)
        val ink = shown.farthestFrom(group, titleArea)
        assertTrue("title ink at visibility 1: ${hex(ink)}", channelDistance(ink, Carbon.inkStrong) <= 3)
        assertPixel("surface scrolled", shown, 2, mid, group)
        for (row in 1..3) {
            assertPixel("hairline row $row from the bottom", shown, 2, shown.height - row, hairline.compositeOver(group))
        }
        assertPixel("surface above the hairline", shown, 2, shown.height - 4, group)
        val fullTop = shown.inkTop(titleArea, group, Carbon.inkStrong)

        val half = show(0.5f, 0.5f)
        val halfSurface = group.at(0.5f, base)
        assertPixel("surface half scrolled", half, 2, mid, halfSurface)
        val halfInk = Carbon.inkStrong.at(0.5f, halfSurface)
        val core = half.farthestFrom(halfSurface, titleArea)
        assertTrue("title ink at visibility 0.5: ${hex(core)}", channelDistance(core, halfInk) <= 3)
        val halfTop = half.inkTop(titleArea, halfSurface, halfInk)
        assertEquals("title slide at visibility 0.5", px(2f), (halfTop - fullTop).toFloat(), 1f)

        val over = show(1.7f, 1.7f)
        assertPixel("surface with fraction 1.7", over, 2, mid, group)
        val overInk = over.farthestFrom(group, titleArea)
        assertTrue("title ink at visibility 1.7: ${hex(overInk)}", channelDistance(overInk, Carbon.inkStrong) <= 3)
        assertEquals("visibility 1.7 drawn as", 1f, ScreenDrawStats.titleVisibility, 0f)
        assertEquals("fraction 1.7 drawn as", 1f, ScreenDrawStats.topFraction, 0f)

        val nan = show(Float.NaN, Float.NaN)
        assertPixel("surface with fraction NaN", nan, 2, mid, base)
        val nanInk = nan.farthestFrom(base, titleArea)
        assertTrue("title ink at visibility NaN: ${hex(nanInk)}", channelDistance(nanInk, base) <= 3)
        assertEquals("visibility NaN drawn as", 0f, ScreenDrawStats.titleVisibility, 0f)
        assertEquals("fraction NaN drawn as", 0f, ScreenDrawStats.topFraction, 0f)
    }

    @Test
    fun providerChangesRedrawWithoutRecomposing() {
        var visibility by mutableFloatStateOf(0f)
        var fraction by mutableFloatStateOf(1f)
        val recorder = ScopeRecorder()
        compose.waitForIdle()
        handles = observeCompositions(recorder)
        compose.setContent {
            PaltaTheme {
                recorder.beginLeaves()
                PageHeader(
                    Title, Modifier.testTag(Host), onBack = {}, backLabel = BackLabel,
                    titleVisibility = { visibility }, scrollFraction = { fraction }, actions = { HeaderActions() },
                )
            }
        }
        compose.waitForIdle()
        recorder.settle()
        assertTrue("header scopes recorded: ${recorder.leafScopeCount}", recorder.leafScopeCount >= 3)

        repeat(100) { step ->
            val v = step / 99f
            compose.runOnIdle {
                visibility = v
                fraction = 1f - v
            }
            compose.waitForIdle()
            val pixels = compose.onNodeWithTag(Host).pixels()
            assertPixel("surface at step $step", pixels, 2, pixels.height / 2, Carbon.group.at(1f - v, Carbon.base))
            assertEquals("visibility drawn at step $step", v, ScreenDrawStats.titleVisibility, 0f)
        }
        assertEquals("header scope invalidations", 0, recorder.leafInvalidations)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun titleStaysOneEllipsizedLineAtDoubleFontScaleAndNarrowWidth() {
        lateinit var view: View
        compose.setContent {
            view = LocalView.current
            CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, 2f)) {
                PaltaTheme {
                    PageHeader(Title, Modifier.testTag(Host), onBack = {}, backLabel = BackLabel, actions = { HeaderActions() })
                }
            }
        }
        compose.waitForIdle()
        compose.applyInsets(view, PhoneInsets)
        compose.waitForIdle()

        val layout = compose.onNode(hasText(Title)).textLayout()
        assertEquals("title lines", 1, layout.lineCount)
        assertTrue("title is cut with an ellipsis", layout.hasVisualOverflow)
        val title = bounds(hasText(Title))
        assertEquals("title width", px(148f), title.width, 1f)
        assertEquals("header height", px(24f + 56f), bounds(hasTestTag(Host)).height, 1f)
        val back = bounds(hasContentDescription(BackLabel))
        val refresh = bounds(hasContentDescription("Refresh status"))
        assertTrue("title starts ${title.left - back.right} px after back", title.left >= back.right + px(12f) - 1f)
        assertTrue("title ends ${refresh.left - title.right} px before the actions", title.right <= refresh.left - px(4f) + 1f)
    }

    @Test
    fun tapsOnTheBarNeverReachContentBehindIt() {
        var clicks = 0
        compose.setContent {
            PaltaTheme {
                Box(Modifier.fillMaxSize()) {
                    Box(Modifier.fillMaxSize().clickable { clicks++ })
                    PageHeader("Boxes", Modifier.testTag(Host))
                }
            }
        }
        compose.waitForIdle()
        val header = bounds(hasTestTag(Host))
        compose.onRoot().performTouchInput { click(Offset(header.center.x, header.center.y)) }
        compose.waitForIdle()
        assertEquals("clicks from a tap on the bar", 0, clicks)
        compose.onRoot().performTouchInput { click(Offset(header.center.x, header.bottom + px(40f))) }
        compose.waitForIdle()
        assertEquals("clicks from a tap below the bar", 1, clicks)
    }
}
