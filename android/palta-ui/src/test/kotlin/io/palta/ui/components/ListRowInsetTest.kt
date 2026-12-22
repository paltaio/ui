package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.pixels
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private val Carbon = tokensOf(PaltaAppearance.Carbon)
private val Base = Carbon.colors.base
private val Group = Carbon.colors.group
private val Raised = Carbon.colors.raised

/** The overlays whose body takes rows directly, plane tagged [PlaneTag], with [OverlayProbe] first in the body. */
internal enum class RowOverlay(val key: String) {
    Sheet("sheet"),
    Dialog("dialog");

    @Composable
    fun Show(visible: Boolean, h: OverlayHandles, content: @Composable ColumnScope.() -> Unit) {
        val body: @Composable ColumnScope.() -> Unit = {
            OverlayProbe(h)
            content()
        }
        val plane = Modifier.testTag(PlaneTag)
        when (this) {
            Sheet -> Sheet(visible, onDismissRequest = {}, modifier = plane, title = NetworkTitle, content = body)
            Dialog -> AlertDialog(
                visible, onDismissRequest = {}, title = NetworkTitle, confirmLabel = "Save", onConfirm = {},
                modifier = plane, content = body,
            )
        }
    }
}

/** Two rows in one Section child that hands its own slot and their offsets on to them. */
@Composable
private fun ForwardedRows() {
    val parent = remember { SectionSlot() }
    Layout(
        content = {
            ListRow("upper", Modifier.testTag("upper"), onClick = {})
            ListRow("lower", Modifier.testTag("lower"), onClick = {})
        },
        modifier = Modifier.sectionSlot(parent),
    ) { children, bounds ->
        val rows = children.map { it.measure(bounds) }
        layout(bounds.maxWidth, rows.sumOf { it.height }) {
            var y = 0
            rows.forEachIndexed { index, row ->
                val slot = children[index].parentData as SectionSlot
                slot.parent = parent
                slot.offsetInParent = y
                row.place(0, y)
                y += row.height
            }
        }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class ListRowInsetTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private var overlay by mutableStateOf(RowOverlay.Sheet)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var siblingFirst by mutableStateOf(true)

    private fun px(dp: Float) = dp * compose.density.density

    private fun bounds(tag: String): Rect = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot

    private fun textBounds(text: String): Rect =
        compose.onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot

    private fun startGap(outer: Rect, inner: Rect) =
        if (direction == LayoutDirection.Ltr) inner.left - outer.left else outer.right - inner.right

    private fun endGap(outer: Rect, inner: Rect) =
        if (direction == LayoutDirection.Ltr) outer.right - inner.right else inner.left - outer.left

    private fun showInOverlay(content: @Composable ColumnScope.() -> Unit) = compose.setContent {
        CompositionLocalProvider(LocalLayoutDirection provides direction) {
            PaltaTheme { overlay.Show(visible = true, h, content) }
        }
    }

    @Composable
    private fun SplitRow() {
        ListRow(
            "jellyfin", value = "Running", onClick = {},
            actions = {
                TestActionSwitch(
                    checked = true, onCheckedChange = {}, description = "Run jellyfin",
                    modifier = Modifier.testTag("action"),
                )
            },
        )
    }

    /** The split row's title and action sit [insetDp] from [outer]; its target ends 8.dp past the value and 8.dp before the action. */
    private fun assertSplitRow(label: String, outer: Rect, insetDp: Float) {
        val target = compose.onNodeWithText("jellyfin").fetchSemanticsNode().boundsInRoot
        val action = bounds("action")
        assertEquals("$label title start", px(insetDp), startGap(outer, textBounds("jellyfin")), 1f)
        assertEquals("$label action end", px(insetDp), endGap(outer, action), 1f)
        assertEquals("$label padding after the value", px(8f), endGap(target, textBounds("Running")), 1f)
        val gap = if (direction == LayoutDirection.Ltr) action.left - target.right else target.left - action.right
        assertEquals("$label gap before the action", px(8f), gap, 1f)
    }

    @Test
    fun rowsInAnOverlayBodyStartAndEndAtItsPadding() {
        showInOverlay {
            ListRow("Starts at boot", checked = true, onCheckedChange = {}, modifier = Modifier.testTag("toggle"))
            SplitRow()
        }
        for (next in RowOverlay.entries) {
            for (side in LayoutDirection.entries) {
                compose.runOnIdle {
                    overlay = next
                    direction = side
                }
                compose.waitForIdle()
                val label = "$next $side"
                val plane = bounds(PlaneTag)
                assertEquals("$label toggle title start", px(20f), startGap(plane, textBounds("Starts at boot")), 1f)
                assertSplitRow(label, plane, 20f)

                val pixels = compose.onNodeWithTag(PlaneTag).pixels()
                val y = compose.boundsIn(PlaneTag, "toggle").center.y
                // Starts inside the plane's rim.
                val rim = px(4f).roundToInt()
                val ltr = side == LayoutDirection.Ltr
                val track = pixels.inkColumn(
                    y..y, from = if (ltr) pixels.width - 1 - rim else rim, until = pixels.width / 2, fill = Raised,
                )
                assertNotNull("$label switch track", track)
                val gap = if (ltr) pixels.width - 1 - track!! else track!!
                assertNear("$label switch end", px(20f).roundToInt(), gap)
            }
        }
    }

    @Test
    fun splitRowInASectionKeepsItsInsets() {
        compose.setContent {
            PaltaTheme { Box(Modifier.testTag(Host).width(288.dp)) { Section { SplitRow() } } }
        }
        assertSplitRow("Section", bounds(Host), 16f)
    }

    /**
     * [fill] reaches 12.dp past the row's sides and stops 4.dp short of its top and bottom, inside 14.dp corners.
     * The overlay's surface shows at the row's top and bottom, where a [Separator] can sit, and 2.dp past the fill's sides.
     */
    private fun assertExtended(label: String, fill: Color) {
        val pixels = compose.onNodeWithTag(PlaneTag).pixels()
        val row = compose.boundsIn(PlaneTag, "row")
        val reach = px(12f).roundToInt()
        val clear = px(2f).roundToInt()
        val insetY = px(4f).roundToInt()
        val shape = IntRect(row.left - reach, row.top + insetY, row.right + reach, row.bottom - insetY)
        val y = row.center.y
        assertPixel("$label left edge", pixels, shape.left + 1, y, fill, 3)
        assertPixel("$label right edge", pixels, shape.right - 2, y, fill, 3)
        assertPixel("$label past the left edge", pixels, shape.left - clear, y, Raised)
        assertPixel("$label past the right edge", pixels, shape.right - 1 + clear, y, Raised)
        assertPixel("$label clear of the row's top", pixels, row.center.x, row.top + 1, Raised)
        assertPixel("$label clear of the row's bottom", pixels, row.center.x, row.bottom - 2, Raised)
        assertCornerRadii(label, pixels, shape, List(4) { 14.dp }, fill, Raised, compose.density.density)
    }

    private fun showClickableRow() = showInOverlay {
        ListRow("Release channel", Modifier.testTag("row"), onClick = {})
    }

    @Test
    fun pressedFillReachesPastTheRowInAnOverlayBody() {
        showClickableRow()
        for (next in RowOverlay.entries) {
            compose.runOnIdle { overlay = next }
            compose.waitForIdle()
            compose.holdPress(compose.onNodeWithTag("row"))
            assertExtended("$next pressed fill", Carbon.colors.pressed.compositeOver(Raised))
            compose.release(compose.onNodeWithTag("row"))
        }
    }

    @Test
    fun focusRingReachesPastTheRowInAnOverlayBody() {
        showClickableRow()
        for (next in RowOverlay.entries) {
            compose.runOnIdle { overlay = next }
            compose.waitForIdle()
            compose.runOnIdle {
                h.inputModes.requestInputMode(InputMode.Keyboard)
                check(h.inputModes.inputMode == InputMode.Keyboard) { "keyboard mode was not entered" }
            }
            compose.onNodeWithText("Release channel").requestFocus()
            compose.waitForIdle()
            assertExtended("$next focus ring", Carbon.accents.neutral.focus.compositeOver(Raised))
        }
    }

    /** Shows [ForwardedRows] after or before a sibling row, by [siblingFirst]. */
    private fun showForwardedRows() = compose.setContent {
        PaltaTheme {
            Box(Modifier.testTag(Host).background(Base).padding(8.dp).width(288.dp)) {
                Section {
                    if (siblingFirst) ListRow("sibling", Modifier.testTag("sibling"), onClick = {})
                    ForwardedRows()
                    if (!siblingFirst) ListRow("sibling", Modifier.testTag("sibling"), onClick = {})
                }
            }
        }
    }

    /** Presses [tag] and checks its [corners] against the plane's when [onPlane], or for square ones when not. */
    private fun assertPressedCorners(tag: String, onPlane: Boolean, corners: List<Corner>) {
        compose.holdPress(compose.onNodeWithTag(tag))
        val pixels = compose.onNodeWithTag(Host).pixels()
        val row = compose.boundsIn(Host, tag)
        compose.release(compose.onNodeWithTag(tag))
        val pressed = Carbon.colors.pressed.compositeOver(Group)
        // Three rows of one height make the plane.
        val mask = PlaneMask(row.width, row.height * 3, compose.density.density)
        for (corner in corners) {
            fun at(inset: Int): Pair<Int, Int> =
                (if (corner.right) row.right - 1 - inset else row.left + inset) to
                    (if (corner.bottom) row.bottom - 1 - inset else row.top + inset)
            if (onPlane) {
                val edge = mask.diagonalEdge(corner)
                val outside = at(edge - 2)
                val inside = at(edge + px(4f / 1.4142f).roundToInt())
                assertPixel("$tag outside the plane's $corner", pixels, outside.first, outside.second, Base)
                assertPixel("$tag inside the plane's $corner", pixels, inside.first, inside.second, pressed)
            } else {
                // Clear of the plane's rim and well outside a 22.dp corner.
                val (x, y) = at(px(2f).roundToInt())
                assertPixel("$tag square $corner", pixels, x, y, pressed)
            }
        }
    }

    @Test
    fun forwardedRowsTakeThePlanesCornersWhereTheyMeetThem() {
        val top = listOf(Corner.TopLeft, Corner.TopRight)
        val bottom = listOf(Corner.BottomLeft, Corner.BottomRight)
        siblingFirst = false
        showForwardedRows()
        assertPressedCorners("upper", onPlane = true, top)
        assertPressedCorners("lower", onPlane = false, bottom)

        // The plane keeps its size and the group its own offsets, so only the group's top changes.
        compose.runOnIdle { siblingFirst = true }
        compose.waitForIdle()
        assertPressedCorners("upper", onPlane = false, top)
        assertPressedCorners("lower", onPlane = true, bottom)
    }

    @Test
    fun hairlinesSeparateForwardedRowsFromTheirSiblings() {
        showForwardedRows()
        val hairline = Carbon.colors.hairline.compositeOver(Group)
        fun assertTop(label: String, tag: String, expected: Color) {
            val row = compose.boundsIn(Host, tag)
            assertPixel(label, compose.onNodeWithTag(Host).pixels(), row.center.x, row.top, expected)
        }
        assertTop("hairline between the sibling and the group", "upper", hairline)
        assertTop("no forwarded hairline inside the group", "lower", Group)

        compose.runOnIdle { siblingFirst = false }
        compose.waitForIdle()
        assertTop("hairline between the group and the sibling", "sibling", hairline)
    }
}
