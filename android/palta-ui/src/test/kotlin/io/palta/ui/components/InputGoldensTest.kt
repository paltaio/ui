package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@Composable
private fun Fields(content: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) { content() }
}

@Composable
private fun CopyAddress() {
    Button("Copy address", {}, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Link)
}

/** Three Fields in a Section, inside one padded column. */
private val ThreeFields = GoldenGroup("fields", "Input and field") {
    Section {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Field("Name", hint = "Lowercase letters, digits and dashes, up to 32.") {
                Input(rememberTextFieldState(), placeholder = "living-room-tv")
            }
            Field("Wi-Fi password") {
                Input(rememberTextFieldState("hallway-router-5g"), leadingIcon = PaltaIcons.Wifi, password = true)
            }
            Field("Container name", error = KitError) {
                Input(rememberTextFieldState("Living Room"))
            }
        }
    }
}

/** Disabled, read-only with a copy button, and empty with an icon, on `base`. */
private val States = GoldenGroup("states", "States") {
    Fields {
        Field("Device ID") { Input(rememberTextFieldState("palta-91c0"), enabled = false) }
        Field("Address") { Input(rememberTextFieldState("192.0.2.143"), readOnly = true, trailing = { CopyAddress() }) }
        Field("Update server") { Input(rememberTextFieldState(), placeholder = "https://", leadingIcon = PaltaIcons.Globe) }
    }
}

/** A digits-only Port field with a readout of the last IME action. */
private val Keyboard = GoldenGroup("keyboard", "Keyboard") {
    var last by remember { mutableStateOf("none") }
    val colors = PaltaTheme.colors
    Fields {
        Field("Port") {
            Input(
                rememberTextFieldState(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
                onKeyboardAction = object : KeyboardActionHandler {
                    override fun onKeyboardAction(performDefaultAction: () -> Unit) {
                        last = "Done"
                    }
                },
                inputTransformation = DigitsOnly,
            )
        }
        BasicText("Last IME action: $last", style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class InputGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "input")
    private val modes = InputModes()

    /** One Field per state page; keyboard pages read the input mode manager. */
    private fun page(key: String, title: String, content: @Composable () -> Unit) = GoldenGroup(key, title) {
        modes.manager = LocalInputModeManager.current
        content()
    }

    private val name = page("touch-focused", "Touch focus") { Field("Name") { Input(rememberTextFieldState(), placeholder = "living-room-tv") } }
    private val nameKeyboard = page("keyboard-focused", "Keyboard focus") { Field("Name") { Input(rememberTextFieldState(), placeholder = "living-room-tv") } }
    private val invalid = page("invalid", "Invalid") { Field("Container name", error = KitError) { Input(rememberTextFieldState("Living Room")) } }
    private val invalidKeyboard = page("invalid-keyboard", "Invalid, keyboard focus") {
        Field("Container name", error = KitError) { Input(rememberTextFieldState("Living Room")) }
    }

    @Composable
    private fun Password() {
        Field("Wi-Fi password") {
            Input(rememberTextFieldState("hallway-router-5g"), leadingIcon = PaltaIcons.Wifi, password = true)
        }
    }

    private val revealed = page("revealed", "Revealed") { Password() }
    private val revealKeyboard = page("reveal-keyboard-focused", "Reveal button, keyboard focus") { Password() }

    @Composable
    private fun Address() {
        Field("Address") { Input(rememberTextFieldState("192.0.2.143"), readOnly = true, trailing = { CopyAddress() }) }
    }

    private val trailingKeyboard = page("trailing-keyboard-focused", "Trailing button, keyboard focus") { Address() }
    private val readOnly = page("readonly", "Read-only") { Address() }
    private val disabled = page("disabled", "Disabled") {
        Fields {
            Field("Device ID") { Input(rememberTextFieldState("palta-91c0"), enabled = false) }
            Field("Wi-Fi password") { Input(rememberTextFieldState("hallway-router-5g"), password = true, enabled = false) }
        }
    }

    private fun ComposeContentTestRule.settle() = mainClock.advanceTimeBy(800)

    private fun ComposeContentTestRule.focusNameByKeyboard() {
        enterKeyboardMode(modes)
        onNode(hasHint("Name")).requestFocus()
        settle()
    }

    private fun states(look: PaltaAppearance) {
        val variant = look.name.lowercase()
        recorder.record(name, variant, look) {
            onNode(hasHint("Name")).performTouchInput { click() }
            settle()
        }
        recorder.record(invalid, variant, look)
        recorder.record(revealed, variant, look) {
            onNode(hasContentDescription("Show password")).performTouchInput { click() }
            settle()
        }
        recorder.record(readOnly, variant, look)
        recorder.record(disabled, variant, look)
        recorder.record(nameKeyboard, variant, look) { focusNameByKeyboard() }
        recorder.record(invalidKeyboard, variant, look) {
            enterKeyboardMode(modes)
            onNode(hasHint("Container name")).requestFocus()
            settle()
        }
        recorder.record(revealKeyboard, variant, look) {
            enterKeyboardMode(modes)
            onNode(hasContentDescription("Show password")).requestFocus()
            settle()
        }
        recorder.record(trailingKeyboard, variant, look) {
            enterKeyboardMode(modes)
            onNode(hasContentDescription("Copy address")).requestFocus()
            settle()
        }
    }

    @Test
    fun groupsInEachAppearance() {
        for (group in listOf(ThreeFields, States, Keyboard)) {
            for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        }
    }

    @Test
    fun keyboardFocusWithAnAccent() {
        recorder.record(nameKeyboard, "carbon-indigo", accentColor = PaltaAccent.Indigo) { focusNameByKeyboard() }
    }

    @Test
    fun fieldsAndStatesInRtlAndAtDoubleFontScale() {
        for (group in listOf(ThreeFields, States)) {
            recorder.record(group, "rtl", layoutDirection = LayoutDirection.Rtl)
            recorder.record(group, "font2x", scale = 2f)
        }
    }

    @Test
    @Config(qualifiers = Phone320)
    fun fieldsAndStatesAt320Dp() {
        for (group in listOf(ThreeFields, States)) recorder.record(group, "320dp")
    }

    @Test fun statesCarbon() = states(PaltaAppearance.Carbon)

    @Test fun statesGraphite() = states(PaltaAppearance.Graphite)

    @Test fun statesPaper() = states(PaltaAppearance.Paper)
}
