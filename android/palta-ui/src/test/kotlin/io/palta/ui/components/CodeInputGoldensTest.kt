package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.click
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val CodeLabel = "6-digit code"
private const val CodeHint = "Shown on the box screen"

/** The pair sheet: the code Field holding [initial], a full-width Pair button and the code to try. */
private fun pairing(initial: String = "") = GoldenGroup("pairing", "Pairing") {
    val colors = PaltaTheme.colors
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Field(CodeLabel, hint = CodeHint) { CodeInput(rememberTextFieldState(initial)) }
        Button("Pair", {}, Modifier.fillMaxWidth(), variant = ButtonVariant.Primary)
        BasicText("Try 135790", style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
    }
}

/** Disabled with 4821, a 4-digit PIN, and a programmatic value with separators. */
private val States = GoldenGroup("states", "States") {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Field("Last code") { CodeInput(rememberTextFieldState("4821"), enabled = false) }
        Field("PIN") { CodeInput(rememberTextFieldState(), length = 4) }
        Field("Pasted code") { CodeInput(remember { TextFieldState("48-21 77") }) }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class CodeInputGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "code-input")
    private val modes = InputModes()

    private fun page(
        key: String,
        title: String,
        value: String,
        error: String? = null,
        invalid: Boolean = false,
        enabled: Boolean = true,
    ) = GoldenGroup(key, title) {
        modes.manager = LocalInputModeManager.current
        Field(CodeLabel, hint = CodeHint, error = error) {
            CodeInput(rememberTextFieldState(value), invalid = invalid, enabled = enabled)
        }
    }

    private val emptyFocused = page("empty-focused", "Empty, focused", "")
    private val typing = page("typing", "Typing", "482")
    private val full = page("full", "Full", "135790")
    private val invalid = page("invalid", "Invalid", "135790", error = CodeError)
    private val keyboardFocused = page("keyboard-focused", "Keyboard focus", "48")
    private val invalidKeyboard = page("invalid-keyboard", "Invalid, keyboard focus", "135790", invalid = true)
    private val disabled = page("disabled", "Disabled", "4821", enabled = false)

    private fun ComposeContentTestRule.focusByKeyboard() {
        enterKeyboardMode(modes)
        onNode(hasHint(CodeLabel)).requestFocus()
        mainClock.advanceTimeBy(300)
    }

    private fun states(look: PaltaAppearance) {
        val variant = look.name.lowercase()
        for (focused in listOf(emptyFocused, typing)) {
            recorder.record(focused, variant, look) {
                onNode(hasHint(CodeLabel)).performTouchInput { click() }
                mainClock.advanceTimeBy(300)
            }
        }
        recorder.record(full, variant, look)
        recorder.record(invalid, variant, look)
        recorder.record(disabled, variant, look)
        recorder.record(keyboardFocused, variant, look) { focusByKeyboard() }
        recorder.record(invalidKeyboard, variant, look) { focusByKeyboard() }
    }

    @Test
    fun groupsInEachAppearance() {
        for (group in listOf(pairing(), States)) {
            for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        }
        recorder.record(pairing(), "carbon-blue", accentColor = PaltaAccent.Blue)
    }

    @Test
    fun keyboardFocusWithAnAccent() {
        recorder.record(keyboardFocused, "carbon-blue", accentColor = PaltaAccent.Blue) { focusByKeyboard() }
    }

    @Test
    fun pairingInRtlAndAtDoubleFontScale() {
        recorder.record(pairing(initial = "482"), "rtl", layoutDirection = LayoutDirection.Rtl)
        recorder.record(pairing(initial = "482"), "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun pairingAt320Dp() {
        recorder.record(pairing(initial = "482"), "320dp")
    }

    @Test fun statesCarbon() = states(PaltaAppearance.Carbon)

    @Test fun statesGraphite() = states(PaltaAppearance.Graphite)

    @Test fun statesPaper() = states(PaltaAppearance.Paper)
}
