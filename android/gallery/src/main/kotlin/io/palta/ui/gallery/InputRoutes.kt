package io.palta.ui.gallery

import android.content.ClipData
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.CodeInput
import io.palta.ui.components.Field
import io.palta.ui.components.Input
import io.palta.ui.components.Section
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.launch

private const val NameHint = "Lowercase letters, digits and dashes, up to 32."
private val DigitsOnly = InputTransformation {
    val digits = asCharSequence().filter { it.isDigit() }
    if (digits.length != length) replace(0, length, digits)
}

@Composable
internal fun InputRoute() {
    val ime = WindowInsets.ime
    val density = LocalDensity.current
    Column(
        Modifier.fillMaxSize().semantics {
            contentDescription = "route:inputs"
            stateDescription = if (ime.getBottom(density) > 0) "ime shown" else "ime hidden"
        }.verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(24.dp),
    ) {
        Section(header = "Input and field") {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Field("Name", hint = NameHint) {
                    Input(rememberTextFieldState(), placeholder = "living-room-tv")
                }
                Field("Wi-Fi password") {
                    Input(rememberTextFieldState("hallway-router-5g"), leadingIcon = PaltaIcons.Wifi, password = true)
                }
                Field("Container name", error = "Use lowercase letters, digits and dashes. \"screen\" is reserved.") {
                    Input(rememberTextFieldState("Living Room"))
                }
            }
        }
        Group("States") {
            Field("Device ID") { Input(rememberTextFieldState("palta-91c0"), enabled = false) }
            Field("Address") { AddressInput() }
            Field("Update server") {
                Input(rememberTextFieldState(), leadingIcon = PaltaIcons.Globe, placeholder = "https://")
            }
        }
        Group("Keyboard") { PortInput() }
        Group("Live validation") { BoxNameInput() }
        Group("Long text") {
            Field(
                "Hostname other devices on the local network use for this box",
                error = "Use lowercase letters, digits and dashes. Start with a letter. Keep it under 32 characters.",
            ) { Input(rememberTextFieldState()) }
        }
        Group("Pairing") { PairingInput() }
        Group("Code input states") {
            Field("Last code") { CodeInput(rememberTextFieldState("4821"), enabled = false) }
            Field("PIN") { CodeInput(rememberTextFieldState(), length = 4) }
            Field("Pasted code") { CodeInput(rememberTextFieldState("48-21 77")) }
        }
    }
}

@Composable
private fun AddressInput() {
    val address = rememberTextFieldState("192.0.2.143")
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    Input(
        address, readOnly = true,
        trailing = {
            Button(
                "Copy address",
                onClick = {
                    val entry = ClipEntry(ClipData.newPlainText("Address", address.text.toString()))
                    scope.launch { clipboard.setClipEntry(entry) }
                },
                variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Link,
            )
        },
    )
}

@Composable
private fun PortInput() {
    val colors = PaltaTheme.colors
    var lastAction by rememberSaveable { mutableStateOf("none") }
    Field("Port") {
        Input(
            rememberTextFieldState(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number, imeAction = ImeAction.Done),
            onKeyboardAction = { lastAction = "Done" },
            inputTransformation = DigitsOnly,
        )
    }
    BasicText("Last IME action: $lastAction", style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
}

@Composable
private fun BoxNameInput() {
    val name = rememberTextFieldState()
    var forced by rememberSaveable { mutableStateOf(false) }
    val invalid = forced || name.text.any { it.isUpperCase() || it == ' ' }
    val error = if (invalid) "Use lowercase letters, digits and dashes." else null
    Field("Box name", hint = NameHint, error = error) { Input(name) }
    Button("Toggle error", onClick = { forced = !forced }, variant = ButtonVariant.Soft, size = ButtonSize.Small)
}

@Composable
private fun PairingInput() {
    val colors = PaltaTheme.colors
    val code = rememberTextFieldState()
    var error by rememberSaveable(code.text.toString()) { mutableStateOf<String?>(null) }
    fun submitPair() {
        error = if (code.text.toString() == "135790") null else "Wrong code. 2 tries left before pairing locks."
    }
    Field("6-digit code", hint = "Shown on the box screen", error = error) {
        CodeInput(code, onKeyboardAction = { submitPair() })
    }
    Button("Pair", onClick = { submitPair() }, modifier = Modifier.fillMaxWidth(), variant = ButtonVariant.Primary)
    BasicText("Try 135790", style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
}
