package io.palta.ui.foundation

import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.ReusableContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import io.palta.ui.components.BoxSection
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.Corner
import io.palta.ui.components.ListRow
import io.palta.ui.components.PlaneMask
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.Switch
import io.palta.ui.components.letPressFade
import io.palta.ui.components.segment
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val Control = "control"
private const val Danger = "danger"
private const val Row = "row"
private const val Field = "field"
private const val ListRowTag = "list-row"
private const val ButtonTag = "button"
private const val SwitchTag = "switch"

private val ControlShape = SquircleShape(14.dp)
private val RowShape = SquircleShape(10.dp)

/** Ring stroke and gap at density 2.75: `2.dp` rounds to 6px. */
private const val K = 6
private const val G = 6

private val Carbon = PaltaAppearance.Carbon.tokens
private val Base = Carbon.colors.base
private val Focus = Carbon.accents.neutral.focus

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = "w392dp-h872dp-440dpi")
class FocusRingTest {
    @get:Rule val compose = createComposeRule()

    private lateinit var inputModes: InputModeManager
    private lateinit var view: View
    private val requesters = mapOf(Control to FocusRequester(), Danger to FocusRequester(), Row to FocusRequester(), Field to FocusRequester())

    private fun showTargets() {
        compose.setContent {
            inputModes = LocalInputModeManager.current
            view = LocalView.current
            PaltaTheme {
                val colors = PaltaTheme.colors
                Column(
                    Modifier.testTag(Host).background(Base).padding(24.dp),
                    verticalArrangement = Arrangement.spacedBy(24.dp),
                ) {
                    for (tag in listOf(Control, Danger)) {
                        val source = remember { MutableInteractionSource() }
                        Box(
                            Modifier
                                .testTag(tag)
                                .size(120.dp, 48.dp)
                                .focusRing(source, ControlShape, danger = tag == Danger)
                                .squircleSurface(ControlShape, color = { colors.control })
                                .focusRequester(requesters.getValue(tag))
                                .clickable(interactionSource = source, indication = null) {},
                        )
                    }
                    val rowSource = remember { MutableInteractionSource() }
                    Box(
                        Modifier
                            .testTag(Row)
                            .fillMaxWidth()
                            .height(64.dp)
                            .focusRing(rowSource, RowShape, PaltaFocusRingPlacement.Inner)
                            .squircleSurface(RowShape, color = { colors.group })
                            .focusRequester(requesters.getValue(Row))
                            .clickable(interactionSource = rowSource, indication = null) {},
                    )
                    val fieldSource = remember { MutableInteractionSource() }
                    var text by remember { mutableStateOf("") }
                    BasicTextField(
                        value = text,
                        onValueChange = { text = it },
                        modifier = Modifier
                            .testTag(Field)
                            .size(200.dp, 48.dp)
                            .focusRing(fieldSource, ControlShape)
                            .squircleSurface(ControlShape, color = { colors.field })
                            .focusRequester(requesters.getValue(Field)),
                        interactionSource = fieldSource,
                    )
                }
            }
        }
        compose.waitForIdle()
        assertEquals("density of the qualifiers", 2.75f, compose.density.density)
    }

    private fun keyboardMode() = compose.runOnIdle {
        inputModes.requestInputMode(InputMode.Keyboard)
        check(inputModes.inputMode == InputMode.Keyboard) { "keyboard mode was not entered" }
    }

    private fun focus(tag: String) {
        compose.runOnIdle { requesters.getValue(tag).requestFocus() }
        compose.waitForIdle()
        compose.onNodeWithTag(tag).assertIsFocused()
    }

    /** Checks the `K` px band starting `G` px outside the right and bottom edges, and the gap before it. */
    private fun assertOuterRing(tag: String, ring: Color?) {
        val pixels = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, tag)
        val midY = (box.top + box.bottom) / 2
        val midX = (box.left + box.right) / 2
        val expected = ring?.compositeOver(Base) ?: Base
        for (i in 0 until G) {
            assertPixel("$tag gap right +$i", pixels, box.right + i, midY, Base)
            assertPixel("$tag gap below +$i", pixels, midX, box.bottom + i, Base)
        }
        for (i in G until G + K) {
            assertPixel("$tag ring right +$i", pixels, box.right + i, midY, expected)
            assertPixel("$tag ring below +$i", pixels, midX, box.bottom + i, expected)
        }
        assertPixel("$tag beyond the ring", pixels, box.right + G + K, midY, Base)
    }

    @Test
    fun touchFocusDrawsNoRing() {
        showTargets()
        compose.runOnIdle { check(inputModes.inputMode == InputMode.Touch) { "the window did not start in touch mode" } }
        compose.onNodeWithTag(Field).performTouchInput { click() }
        compose.waitForIdle()
        compose.onNodeWithTag(Field).assertIsFocused()
        assertOuterRing(Field, ring = null)
    }

    @Test
    fun outerRingSitsBeyondTheGap() {
        showTargets()
        keyboardMode()
        focus(Control)
        assertOuterRing(Control, Focus)
    }

    @Test
    fun dangerRingUsesFocusDanger() {
        showTargets()
        keyboardMode()
        focus(Danger)
        assertOuterRing(Danger, Carbon.colors.focusDanger)
    }

    @Test
    fun innerRingCoversTheRowEdge() {
        showTargets()
        keyboardMode()
        focus(Row)
        val pixels = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, Row)
        val fill = Carbon.colors.group
        val ring = Focus.compositeOver(fill)
        val midY = (box.top + box.bottom) / 2
        val midX = (box.left + box.right) / 2
        for (i in 0 until K) {
            assertPixel("ring ${i}px inside the right edge", pixels, box.right - 1 - i, midY, ring)
            assertPixel("ring ${i}px inside the top edge", pixels, midX, box.top + i, ring)
        }
        assertPixel("fill ${K}px inside the right edge", pixels, box.right - 1 - K, midY, fill)
        assertPixel("fill ${K}px inside the top edge", pixels, midX, box.top + K, fill)
        assertPixel("nothing outside the right edge", pixels, box.right, midY, Base)
    }

    @Test
    fun ringFollowsInputModeWhileFocused() {
        showTargets()
        keyboardMode()
        focus(Field)
        assertOuterRing(Field, Focus)

        compose.runOnIdle { returnToTouchMode(view) }
        compose.waitForIdle()
        compose.runOnIdle { check(inputModes.inputMode == InputMode.Touch) { "touch mode was not restored" } }
        compose.onNodeWithTag(Field).assertIsFocused()
        assertOuterRing(Field, ring = null)

        keyboardMode()
        compose.waitForIdle()
        compose.onNodeWithTag(Field).assertIsFocused()
        assertOuterRing(Field, Focus)
    }

    @Test
    fun reusedNodeDropsAStaleRing() {
        val source = MutableInteractionSource()
        val requester = FocusRequester()
        var key by mutableIntStateOf(0)
        compose.setContent {
            inputModes = LocalInputModeManager.current
            PaltaTheme {
                val colors = PaltaTheme.colors
                Box(Modifier.testTag(Host).background(Base).padding(24.dp)) {
                    // The focus target stays outside the reused content, so swapping the key emits no Unfocus.
                    Box(Modifier.focusRequester(requester).focusable(interactionSource = source)) {
                        ReusableContent(key) {
                            Box(
                                Modifier
                                    .testTag(Control)
                                    .size(120.dp, 48.dp)
                                    .focusRing(source, ControlShape)
                                    .squircleSurface(ControlShape, color = { colors.control }),
                            )
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        keyboardMode()
        compose.runOnIdle { requester.requestFocus() }
        compose.waitForIdle()
        assertOuterRing(Control, Focus)

        compose.runOnIdle { key++ }
        compose.waitForIdle()
        assertOuterRing(Control, ring = null)
    }

    @Test
    fun standaloneListRowDrawsTheInnerRingAndClicksOnEnter() {
        var clicks = 0
        compose.setContent {
            inputModes = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).background(Base).padding(24.dp)) {
                    ListRow("living-room-tv", Modifier.testTag(ListRowTag), onClick = { clicks++ })
                }
            }
        }
        compose.waitForIdle()
        keyboardMode()
        val row = compose.onNodeWithText("living-room-tv")
        row.requestFocus()
        compose.waitForIdle()
        row.assertIsFocused()

        val pixels = compose.onNodeWithTag(Host).pixels()
        val box = compose.boundsIn(Host, ListRowTag)
        val ring = Focus.compositeOver(Base)
        val midY = (box.top + box.bottom) / 2
        val midX = (box.left + box.right) / 2
        for (i in 0 until K) {
            assertPixel("ring ${i}px inside the left edge", pixels, box.left + i, midY, ring)
            assertPixel("ring ${i}px inside the right edge", pixels, box.right - 1 - i, midY, ring)
            assertPixel("ring ${i}px inside the top edge", pixels, midX, box.top + i, ring)
            assertPixel("ring ${i}px inside the bottom edge", pixels, midX, box.bottom - 1 - i, ring)
        }
        assertPixel("no ring ${K}px inside the right edge", pixels, box.right - 1 - K, midY, Base)
        assertPixel("nothing outside the right edge", pixels, box.right, midY, Base)

        row.performKeyInput { pressKey(Key.Enter) }
        compose.waitForIdle()
        assertEquals("clicks from Enter", 1, clicks)
    }

    @Test
    fun smallButtonDrawsTheOuterRingOnlyInKeyboardMode() {
        var clicks = 0
        compose.setContent {
            inputModes = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).background(Base).padding(24.dp)) {
                    Button("Stop", onClick = { clicks++ }, modifier = Modifier.testTag(ButtonTag), size = ButtonSize.Small)
                }
            }
        }
        compose.waitForIdle()
        compose.onNodeWithTag(ButtonTag).performTouchInput { click() }
        compose.letPressFade()
        assertEquals("clicks from the tap", 1, clicks)
        assertOuterRing(ButtonTag, ring = null)

        keyboardMode()
        compose.onNodeWithText("Stop").requestFocus()
        compose.waitForIdle()
        compose.onNodeWithTag(ButtonTag).assertIsFocused()
        assertOuterRing(ButtonTag, Focus)
    }

    @Test
    fun switchDrawsTheOuterRingOnlyInKeyboardMode() {
        var calls = 0
        compose.setContent {
            inputModes = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).background(Base).padding(24.dp)) {
                    Switch(false, { calls++ }, "Run pihole", Modifier.testTag(SwitchTag))
                }
            }
        }
        compose.waitForIdle()
        compose.onNodeWithTag(SwitchTag).performTouchInput { click() }
        compose.letPressFade()
        assertEquals("toggles from the tap", 1, calls)
        assertOuterRing(SwitchTag, ring = null)

        keyboardMode()
        compose.onNodeWithTag(SwitchTag).requestFocus()
        compose.waitForIdle()
        compose.onNodeWithTag(SwitchTag).assertIsFocused()
        assertOuterRing(SwitchTag, Focus)
    }

    @Test
    fun segmentDrawsTheInnerRingInsideItsBoxOnlyInKeyboardMode() {
        var calls = 0
        compose.setContent {
            inputModes = LocalInputModeManager.current
            PaltaTheme {
                Box(Modifier.testTag(Host).background(Base).padding(24.dp)) {
                    RadioGroup(BoxSection, "Status", { calls++ }, { it }, Modifier.width(312.dp))
                }
            }
        }
        compose.waitForIdle()
        val segment = compose.segment(Host, "Containers")
        val box = compose.rectIn(Host, segment)
        val track = Carbon.colors.track
        val ring = Focus.compositeOver(track)
        val midY = (box.top + box.bottom) / 2
        val midX = (box.left + box.right) / 2

        fun assertEdges(state: String, expected: Color) {
            val pixels = compose.onNodeWithTag(Host).pixels()
            for (i in 0 until K) {
                assertPixel("$state ${i}px inside the end edge", pixels, box.right - 1 - i, midY, expected)
                assertPixel("$state ${i}px inside the top edge", pixels, midX, box.top + i, expected)
            }
        }

        segment.performTouchInput { click() }
        compose.waitForIdle()
        assertEquals("selections from the tap", 1, calls)
        assertEdges("after a tap", track)

        keyboardMode()
        segment.requestFocus()
        compose.waitForIdle()
        segment.assertIsFocused()
        assertEdges("focused", ring)
        val pixels = compose.onNodeWithTag(Host).pixels()
        assertPixel("track ${K}px inside the end edge", pixels, box.right - 1 - K, midY, track)
        assertPixel("track ${K}px inside the top edge", pixels, midX, box.top + K, track)
        assertPixel("nothing at the end edge", pixels, box.right, midY, track)
        assertPixel("nothing ${G}px past the end edge", pixels, box.right + G, midY, track)

        // The top-end corner, away from the selected segment's thumb and its shadow.
        val mask = PlaneMask(box.width, box.height, compose.density.density, radiusDp = 10f)
        val corner = Corner.TopRight
        fun at(t: Int) = box.left + mask.x(corner, t) to box.top + mask.y(corner, t)
        val edge = mask.diagonalEdge(corner)
        val inside = (edge until edge + K).first { mask.coverage(mask.x(corner, it), mask.y(corner, it)) == 255 }
        val outside = (0 until edge).last { mask.clearOfContour(mask.x(corner, it), mask.y(corner, it)) }
        val (ix, iy) = at(inside)
        assertPixel("ring just inside the 10.dp corner", pixels, ix, iy, ring, tolerance = 3)
        val (ox, oy) = at(outside)
        assertPixel("no ring outside the 10.dp corner", pixels, ox, oy, track)
    }
}
