package io.palta.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.hex
import io.palta.ui.foundation.pixels
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Title = "BoxOS 0.4.2 is ready"
private const val Body = "It starts on the next restart."
private const val Restart = "Restart to update"
private const val Later = "Later"
private const val RolledBack = "Last update rolled back"
private const val RolledBackBody = "0.4.2 did not start on slot B, so the box went back to 0.4.1 on slot A."

private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Paper = tokensOf(PaltaAppearance.Paper)

private val DefaultGlyphs = listOf(
    PaltaTone.Neutral to PaltaIcons.Info,
    PaltaTone.Info to PaltaIcons.Info,
    PaltaTone.Success to PaltaIcons.CheckCircle,
    PaltaTone.Warning to PaltaIcons.Warning,
    PaltaTone.Danger to PaltaIcons.WarningCircle,
)

/** The update callout: Info, a download glyph, and a primary and a ghost action. */
@Composable
private fun UpdateCallout(modifier: Modifier = Modifier) {
    Callout(
        Title,
        modifier,
        body = Body,
        tone = PaltaTone.Info,
        icon = PaltaIcons.Download,
        actions = {
            Button(Restart, onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
            Button(Later, onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
        },
    )
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class CalloutTest {
    @get:Rule val compose = createComposeRule()

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    private fun textIn(tag: String, text: String) =
        compose.onNode(hasText(text) and hasAnyAncestor(hasTestTag(tag)), useUnmergedTree = true)

    private fun textBounds(tag: String, text: String): Rect = textIn(tag, text).fetchSemanticsNode().boundsInRoot

    /** The action button labeled [text] inside [tag], from the merged tree. */
    private fun actionBounds(tag: String, text: String): Rect =
        compose.onNode(hasText(text) and hasAnyAncestor(hasTestTag(tag))).fetchSemanticsNode().boundsInRoot

    /**
     * Bounds, in the capture's pixels, of the badge disc drawn in [tint] on [group], searched from
     * 12.dp to 64.dp in from the callout's start and top edges: inside the plane's corner curve and
     * clear of its rim. A pixel counts when it is nearer [tint] than [group], so antialiased edges
     * count when they are half covered, and the glyph inside the disc and anything outside the
     * plane do not count.
     */
    private fun Pixels.badge(tint: Color, group: Color, rtl: Boolean = false): IntRect {
        val reach = px(64f).toInt()
        val skip = px(12f).toInt()
        val columns = if (rtl) (width - reach) until (width - skip) else skip until reach
        var left = Int.MAX_VALUE
        var top = Int.MAX_VALUE
        var right = Int.MIN_VALUE
        var bottom = Int.MIN_VALUE
        for (y in skip until reach) {
            for (x in columns) {
                val pixel = this[x, y]
                if (channelDistance(pixel, tint) < channelDistance(pixel, group)) {
                    left = minOf(left, x)
                    top = minOf(top, y)
                    right = maxOf(right, x + 1)
                    bottom = maxOf(bottom, y + 1)
                }
            }
        }
        check(left <= right) { "no badge in the corner" }
        return IntRect(left, top, right, bottom)
    }

    @Test
    fun badgeTitleBodyAndActionsSitOnTheGridAndMirror() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for (direction in LayoutDirection.entries) {
                        CompositionLocalProvider(LocalLayoutDirection provides direction) {
                            Box(Modifier.width(360.dp)) { UpdateCallout(Modifier.testTag("$direction")) }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        val tint = Carbon.tones.info.tint
        val group = Carbon.colors.group
        for (direction in LayoutDirection.entries) {
            val tag = "$direction"
            val ltr = direction == LayoutDirection.Ltr
            val plane = bounds(tag)
            val badge = compose.onNodeWithTag(tag).pixels().badge(tint, group, rtl = !ltr)
            val title = textBounds(tag, Title)
            val body = textBounds(tag, Body)
            val restart = actionBounds(tag, Restart)

            val badgeStart = if (ltr) badge.left.toFloat() else plane.width - badge.right
            val titleStart = if (ltr) title.left - plane.left else plane.right - title.right
            val actionStart = if (ltr) restart.left - plane.left else plane.right - restart.right
            assertEquals("$direction badge start", px(16f), badgeStart, 1f)
            assertEquals("$direction badge top", px(16f), badge.top.toFloat(), 1f)
            assertEquals("$direction badge size", px(36f), badge.width.toFloat(), 1f)
            assertEquals("$direction title start", px(66f), titleStart, 1f)

            // A first line shorter than the badge gets half the difference above it.
            val line = textIn(tag, Title).textLayout()
            val firstLine = line.getLineBottom(0) - line.getLineTop(0)
            assertTrue("$direction first line $firstLine px is shorter than the badge", firstLine < px(36f))
            assertEquals("$direction title top", px(16f) + (px(36f) - firstLine) / 2f, title.top - plane.top, 1f)
            val lineCenter = title.top - plane.top + (line.getLineTop(0) + line.getLineBottom(0)) / 2f
            assertEquals("$direction badge center on the title's first line", lineCenter, (badge.top + badge.bottom) / 2f, 1f)

            assertEquals("$direction body under the title", px(2f), body.top - title.bottom, 1f)
            assertEquals("$direction first action under the body", px(14f), restart.top - body.bottom, 1f)
            assertEquals("$direction first action at the text column", titleStart, actionStart, 1f)
            assertEquals("$direction plane below the actions", px(16f), plane.bottom - restart.bottom, 1f)
        }
    }

    @Test
    fun atFontScaleTwoTheBadgeStaysOnTheFirstLineAndTheActionsWrap() {
        compose.setContent {
            PaltaTheme {
                CompositionLocalProvider(LocalDensity provides Density(2.75f, 2f)) {
                    Box(Modifier.width(288.dp)) { UpdateCallout(Modifier.testTag("callout")) }
                }
            }
        }
        compose.waitForIdle()
        val plane = bounds("callout")
        val badge = compose.onNodeWithTag("callout").pixels().badge(Carbon.tones.info.tint, Carbon.colors.group)
        val title = textBounds("callout", Title)
        val body = textBounds("callout", Body)
        val restart = actionBounds("callout", Restart)
        val later = actionBounds("callout", Later)

        // A first line taller than the badge puts the title at the padding and the badge half the difference below.
        val line = textIn("callout", Title).textLayout()
        val firstLine = line.getLineBottom(0) - line.getLineTop(0)
        assertTrue("first line $firstLine px is taller than the badge", firstLine > px(36f))
        assertEquals("title top", px(16f), title.top - plane.top, 1f)
        assertEquals("badge top below the title's top", (firstLine - px(36f)) / 2f, badge.top - (title.top - plane.top), 1f)
        val lineCenter = title.top - plane.top + (line.getLineTop(0) + line.getLineBottom(0)) / 2f
        assertEquals("badge center on the title's first line", lineCenter, (badge.top + badge.bottom) / 2f, 1f)
        assertEquals("second action on its own line", px(8f), later.top - restart.bottom, 1f)
        assertEquals("first action at the text column", title.left, restart.left, 1f)
        assertEquals("second action at the text column", title.left, later.left, 1f)
        for ((name, box) in listOf("title" to title, "body" to body, "first action" to restart, "second action" to later)) {
            assertTrue(
                "$name $box leaves the plane $plane",
                box.left >= plane.left - 0.5f && box.right <= plane.right + 0.5f &&
                    box.top >= plane.top - 0.5f && box.bottom <= plane.bottom + 0.5f,
            )
        }
    }

    @Test
    fun rimBadgeAndGlyphColors() {
        compose.setContent {
            Column {
                PaltaTheme(PaltaAppearance.Carbon) {
                    Box(Modifier.background(PaltaTheme.colors.base).padding(16.dp)) {
                        UpdateCallout(Modifier.testTag("carbon"))
                    }
                }
                PaltaTheme(PaltaAppearance.Paper) {
                    Box(Modifier.background(PaltaTheme.colors.base).padding(16.dp)) {
                        Callout(RolledBack, Modifier.testTag("paper"), body = RolledBackBody, tone = PaltaTone.Warning)
                    }
                }
            }
        }
        compose.waitForIdle()
        for ((tag, theme, tone) in listOf(
            Triple("carbon", Carbon, PaltaTone.Info),
            Triple("paper", Paper, PaltaTone.Warning),
        )) {
            val colors = theme.colors
            val group = colors.group
            val tint = theme.tones.of(tone).tint.compositeOver(group)
            val pixels = compose.onNodeWithTag(tag).pixels()
            val center = pixels.width / 2

            // The rim is a 1.dp stroke drawn just inside the edge; its middle row is the second pixel row.
            val rim = pixels[center, 1]
            if (tag == "carbon") {
                assertTrue("Carbon rim ${hex(rim)} is the plane's fill", channelDistance(rim, group) > 3)
                assertPixel("Carbon rim at the top", pixels, center, 1, colors.rimTop.compositeOver(group), tolerance = 3)
            } else {
                assertPixel("Paper rim at the top", pixels, center, 1, colors.rimEdge.compositeOver(group))
            }

            val badge = pixels.badge(tint, group)
            assertPixel("$tag badge inside its edge", pixels, badge.left + px(3f).roundToInt(), badge.center.y, tint)

            if (tag == "paper") {
                val size = px(20f).roundToInt()
                val glyph = IntRect(badge.center.x - size / 2, badge.center.y - size / 2, badge.center.x + size / 2, badge.center.y + size / 2)
                val found = pixels.farthestFrom(tint, glyph)
                val mark = Paper.tones.warning.inkMuted
                assertTrue(
                    "Paper Warning glyph: expected ${hex(mark.toArgb())}, got ${hex(found)}",
                    channelDistance(found, mark) <= 3,
                )
            }
        }
    }

    @Test
    fun eachToneDrawsItsDefaultGlyphAndAnIconReplacesIt() {
        val cases: List<Triple<String, PaltaTone, ImageVector>> =
            DefaultGlyphs.map { (tone, glyph) -> Triple("$tone", tone, glyph) } +
                Triple("custom", PaltaTone.Info, PaltaIcons.Download)
        compose.setContent {
            PaltaTheme {
                val colors = PaltaTheme.colors
                Column {
                    for ((key, tone, glyph) in cases) {
                        Box(Modifier.width(360.dp)) {
                            Callout(
                                "Title $key",
                                Modifier.testTag("callout $key"),
                                tone = tone,
                                icon = if (key == "custom") glyph else null,
                            )
                        }
                    }
                    for ((key, tone, glyph) in cases) {
                        val tint = colors.tone(tone).tint
                        Box(Modifier.testTag("reference $key").size(20.dp).background(colors.group).background(tint)) {
                            PaltaIcon(glyph, null, size = 20.dp, tint = { colors.toneMark(tone) })
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        // At fontScale 1 the badge sits 16.dp from the start and top and centers its 20.dp glyph.
        val origin = px(16f + 8f).roundToInt()
        for ((key, _, _) in cases) {
            val reference = compose.onNodeWithTag("reference $key").pixels()
            val pixels = compose.onNodeWithTag("callout $key").pixels()
            var worst = 0
            for (y in 0 until reference.height) {
                for (x in 0 until reference.width) {
                    worst = maxOf(worst, channelDistance(pixels[origin + x, origin + y], Color(reference[x, y])))
                }
            }
            assertTrue("$key glyph differs from its reference by $worst channel steps", worst <= 3)
        }
    }
}
