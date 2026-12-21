package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAppearance
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val BoxNameHint = "Lowercase letters, digits and dashes, up to 32."
private const val LongLabel = "Hostname other devices on the local network use for this box"
private const val LongError = "Use lowercase letters, digits and dashes. Start with a letter. Keep it under 32 characters."

/** Box name with its hint, and the Toggle error button. */
private val Validation = GoldenGroup("validation", "Live validation") {
    var error by remember { mutableStateOf<String?>(null) }
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Field("Box name", hint = BoxNameHint, error = error) { Input(rememberTextFieldState("living-room-tv")) }
        Button(
            "Toggle error",
            { error = if (error == null) "Use lowercase letters, digits and dashes." else null },
            variant = ButtonVariant.Soft,
            size = ButtonSize.Small,
        )
    }
}

/** A 60-character label over a three-sentence error. */
private val LongText = GoldenGroup("long", "Long text") {
    Field(LongLabel, error = LongError) { Input(rememberTextFieldState("Living Room")) }
}

private val ErrorPage = GoldenGroup("error", "Error") {
    Field("Box name", hint = BoxNameHint, error = "Use lowercase letters, digits and dashes.") {
        Input(rememberTextFieldState("Living Room"))
    }
}

private val HintPage = GoldenGroup("hint", "Hint") {
    Field("Box name", hint = BoxNameHint) { Input(rememberTextFieldState("living-room-tv")) }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class FieldGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "field")

    @Test
    fun groupsAndNotesInEachAppearance() {
        for (group in listOf(Validation, LongText, ErrorPage, HintPage)) {
            for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        }
    }

    @Test
    fun longTextInRtlAndAtDoubleFontScale() {
        recorder.record(LongText, "rtl", layoutDirection = LayoutDirection.Rtl)
        recorder.record(LongText, "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun longTextAt320Dp() {
        recorder.record(LongText, "320dp")
    }
}
