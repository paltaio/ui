package io.palta.ui.components

import android.view.KeyEvent as NativeKeyEvent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performKeyPress
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Host = "host"
private const val Label = "Volume"
private const val Above = "Output"
private const val Below = "Applied level"

private const val Left = NativeKeyEvent.KEYCODE_DPAD_LEFT
private const val Right = NativeKeyEvent.KEYCODE_DPAD_RIGHT
private const val PageUp = NativeKeyEvent.KEYCODE_PAGE_UP
private const val PageDown = NativeKeyEvent.KEYCODE_PAGE_DOWN
private const val Home = NativeKeyEvent.KEYCODE_MOVE_HOME
private const val End = NativeKeyEvent.KEYCODE_MOVE_END

private val Percent = 0..100

/** A `setProgress` request of [target] at [value], and the value it hands on, or null when it is refused. */
private class ProgressCase(val value: Int?, val range: IntRange, val step: Int, val target: Float, val next: Int?)

/** A press of [key] at [value], and the value it hands on, or null when it changes nothing. */
private class KeyCase(val value: Int?, val key: Int, val next: Int?, val range: IntRange = Percent, val step: Int = 1)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone)
class SliderSemanticsAndKeysTest {
    @get:Rule val compose = createComposeRule()

    private val modes = InputModes()

    /** The slider's callbacks in the order they came: `change 51`, `finish 51`. */
    private val log = mutableListOf<String>()

    private var value by mutableStateOf<Int?>(50)
    private var range by mutableStateOf(Percent)
    private var step by mutableStateOf(1)
    private var enabled by mutableStateOf(true)
    private var shown by mutableStateOf(true)
    private var direction by mutableStateOf(LayoutDirection.Ltr)

    /** Whether the caller keeps what `onValueChange` hands it, or leaves [value] as it is. */
    private var keepsChanges = false

    /** The slider between two rows that take focus, on Carbon's `group`. */
    private fun show() {
        compose.setContent {
            modes.manager = LocalInputModeManager.current
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                PaltaTheme {
                    Column(Modifier.testTag(Host).width(288.dp).background(PaltaTheme.colors.group)) {
                        ListRow(Above, onClick = {})
                        if (shown) {
                            Slider(
                                value,
                                {
                                    log += "change $it"
                                    if (keepsChanges) value = it
                                },
                                Label,
                                onValueChangeFinished = { log += "finish $it" },
                                valueRange = range,
                                step = step,
                                enabled = enabled,
                            )
                        }
                        ListRow(Below, onClick = {})
                    }
                }
            }
        }
        compose.waitForIdle()
    }

    private fun slider() = compose.onNodeWithContentDescription(Label)

    private fun focusSlider() {
        compose.enterKeyboardMode(modes)
        slider().requestFocus()
        compose.waitForIdle()
        slider().assertIsFocused()
    }

    private fun send(action: Int, key: Int, repeat: Int = 0) {
        compose.onNodeWithTag(Host).performKeyPress(KeyEvent(NativeKeyEvent(0L, 0L, action, key, repeat)))
        compose.waitForIdle()
    }

    private fun down(key: Int, repeat: Int = 0) = send(NativeKeyEvent.ACTION_DOWN, key, repeat)

    private fun up(key: Int) = send(NativeKeyEvent.ACTION_UP, key)

    /** Asks for [target] as TalkBack does. */
    private fun setProgress(target: Float): Boolean {
        val action = slider().fetchSemanticsNode().config.getOrNull(SemanticsActions.SetProgress)?.action
        return compose.runOnIdle { action?.invoke(target) ?: false }
    }

    private fun accepted(next: Int?): List<String> = if (next == null) emptyList() else listOf("change $next", "finish $next")

    @Test
    fun stepsAreReportedForTwoToTwentyIntervals() {
        show()
        for ((bounds, by, steps) in listOf(
            Triple(0..1, 1, 0),
            Triple(0..2, 1, 1),
            Triple(0..100, 5, 19),
            Triple(0..21, 1, 0),
        )) {
            compose.runOnIdle {
                value = bounds.last
                range = bounds
                step = by
            }
            val limits = bounds.first.toFloat()..bounds.last.toFloat()
            slider().assert(
                SemanticsMatcher.expectValue(
                    SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(limits.endInclusive, limits, steps),
                ),
            )
        }
    }

    @Test
    fun valueOutsideTheRangeIsReportedAtTheEndAndReadAsItIs() {
        value = 130
        show()
        slider()
            .assert(
                SemanticsMatcher.expectValue(
                    SemanticsProperties.ProgressBarRangeInfo, ProgressBarRangeInfo(100f, 0f..100f, 0),
                ),
            )
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "130"))
    }

    private fun assertProgress(cases: List<ProgressCase>) {
        for (case in cases) {
            compose.runOnIdle {
                value = case.value
                range = case.range
                step = case.step
                log.clear()
            }
            val label = "${case.target} at ${case.value} in ${case.range}"
            assertEquals("$label: result", case.next != null, setProgress(case.target))
            assertEquals("$label: callbacks", accepted(case.next), log)
        }
    }

    @Test
    fun setProgressMovesAtLeastOneStepUnlessThereIsNoneToTake() {
        show()
        assertProgress(
            listOf(
                ProgressCase(50, Percent, 5, target = 73f, next = 75),
                ProgressCase(null, Percent, 1, target = 0f, next = 0),
                ProgressCase(0, 0..1, 1, target = 0.05f, next = 1),
                ProgressCase(1, 0..1, 1, target = 0.95f, next = 0),
                ProgressCase(50, Percent, 5, target = 50f, next = null),
                ProgressCase(100, Percent, 5, target = 105f, next = null),
                ProgressCase(0, Percent, 5, target = -5f, next = null),
                ProgressCase(130, Percent, 5, target = 100f, next = null),
            ),
        )
    }

    @Test
    fun setProgressFromBetweenTwoStepsGoesToTheOneOnTheSideAskedFor() {
        show()
        assertProgress(
            listOf(
                ProgressCase(52, Percent, 5, target = 52.1f, next = 55),
                ProgressCase(52, Percent, 5, target = 51.9f, next = 50),
                ProgressCase(52, Percent, 5, target = 52f, next = null),
            ),
        )
    }

    @Test
    fun setProgressOnADisabledSliderIsRefused() {
        enabled = false
        show()
        assertEquals("result", false, setProgress(75f))
        assertEquals("callbacks", emptyList<String>(), log)
    }

    private fun assertKeys(cases: List<KeyCase>) {
        for (case in cases) {
            compose.runOnIdle {
                value = case.value
                range = case.range
                step = case.step
                log.clear()
            }
            compose.waitForIdle()
            down(case.key)
            up(case.key)
            val name = NativeKeyEvent.keyCodeToString(case.key)
            assertEquals("$name at ${case.value} in ${case.range}, $direction", accepted(case.next), log)
        }
    }

    @Test
    fun keysMoveOneOrTenStepsOrToAnEnd() {
        show()
        focusSlider()
        assertKeys(
            listOf(
                KeyCase(50, Right, 51),
                KeyCase(50, Left, 49),
                KeyCase(50, Right, 55, step = 5),
                KeyCase(50, PageUp, 60),
                KeyCase(50, PageDown, 40),
                KeyCase(95, PageUp, 100),
                KeyCase(4, PageDown, 0),
                KeyCase(50, Home, 0),
                KeyCase(50, End, 100),
                KeyCase(100, Right, null),
                KeyCase(0, Home, null),
                KeyCase(
                    1_000_000_000, PageUp, 2_000_000_000,
                    range = -2_000_000_000..2_000_000_000, step = 1_000_000_000,
                ),
            ),
        )
    }

    @Test
    fun keysFromBetweenTwoStepsGoToTheNextOneOnEitherSide() {
        show()
        focusSlider()
        assertKeys(listOf(KeyCase(52, Right, 55, step = 5), KeyCase(52, Left, 50, step = 5)))
    }

    @Test
    fun keysFromUnknownStartAtTheFirstValue() {
        value = null
        show()
        focusSlider()
        assertKeys(
            listOf(Right, Left, PageDown, Home).map { KeyCase(null, it, 20, range = 20..100) } + listOf(
                KeyCase(null, PageUp, 30, range = 20..100),
                KeyCase(null, PageUp, 24, range = 20..24),
                KeyCase(null, End, 100, range = 20..100),
            ),
        )
    }

    @Test
    fun keysFromOutsideTheRangeStartAtItsNearestEnd() {
        show()
        focusSlider()
        assertKeys(listOf(KeyCase(130, Left, 99), KeyCase(130, PageDown, 90), KeyCase(-20, Right, 1)))
    }

    @Test
    fun rtlMirrorsLeftAndRightOnly() {
        direction = LayoutDirection.Rtl
        show()
        focusSlider()
        assertKeys(listOf(KeyCase(50, Left, 51), KeyCase(50, Right, 49), KeyCase(50, PageUp, 60), KeyCase(50, Home, 0)))
    }

    @Test
    fun upAndDownMoveFocusPastTheSlider() {
        show()
        focusSlider()
        slider().performKeyInput { pressKey(Key.DirectionDown) }
        compose.waitForIdle()
        compose.onNodeWithText(Below).assertIsFocused()

        focusSlider()
        slider().performKeyInput { pressKey(Key.DirectionUp) }
        compose.waitForIdle()
        compose.onNodeWithText(Above).assertIsFocused()
        assertEquals("callbacks", emptyList<String>(), log)
    }

    /** Holds Right long enough for one repeat, leaving the key down. */
    private fun holdRight() {
        keepsChanges = true
        show()
        focusSlider()
        down(Right)
        down(Right, repeat = 1)
        assertEquals("while the key is held", listOf("change 51", "change 52"), log)
    }

    /** Moves focus to the row under the slider and releases Right there. */
    private fun releaseOnTheNextRow() {
        compose.onNodeWithText(Below).requestFocus()
        up(Right)
    }

    @Test
    fun heldKeyFinishesOnceOnItsRelease() {
        holdRight()
        up(Right)
        assertEquals(listOf("change 51", "change 52", "finish 52"), log)
    }

    @Test
    fun losingFocusWhileAKeyIsHeldFinishesOnce() {
        holdRight()
        releaseOnTheNextRow()
        assertEquals("once focus has moved on", listOf("change 51", "change 52", "finish 52"), log)
    }

    @Test
    fun disablingTheSliderWhileAKeyIsHeldNeverFinishes() {
        holdRight()
        compose.runOnIdle { enabled = false }
        releaseOnTheNextRow()
        assertEquals(listOf("change 51", "change 52"), log)
    }

    @Test
    fun removingTheSliderWhileAKeyIsHeldNeverFinishes() {
        holdRight()
        compose.runOnIdle { shown = false }
        releaseOnTheNextRow()
        assertEquals(listOf("change 51", "change 52"), log)
    }

    @Test
    fun focusRingGoesAroundTheThumbOrTheUnknownTrack() {
        show()
        focusSlider()
        val carbon = tokensOf(PaltaAppearance.Carbon)
        val group = carbon.colors.group
        val ring = carbon.accents.neutral.focus.compositeOver(group)
        fun probe() = SliderProbe(
            compose.onNodeWithTag(Host).pixels(), compose.rectIn(Host, slider()), compose.density.density,
        )

        val known = probe()
        val middle = known.length / 2
        assertColor("ring over the thumb", known.at(middle, -15f), ring)
        assertColor("over the track beside the thumb", known.at(middle / 2, -6.2f), group)

        compose.runOnIdle { value = null }
        compose.waitForIdle()
        val unknown = probe()
        assertColor("ring over the unknown track", unknown.at(middle / 2, -6.2f), ring)
        assertColor("where the thumb's ring was", unknown.at(middle, -15f), group)
    }
}
