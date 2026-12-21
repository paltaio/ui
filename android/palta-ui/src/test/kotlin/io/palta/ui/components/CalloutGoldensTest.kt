package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@Composable
private fun Stack(content: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { content() }
}

@Composable
private fun Update() {
    Callout(
        "BoxOS 0.4.2 is ready",
        body = "It starts on the next restart.",
        tone = PaltaTone.Info,
        icon = PaltaIcons.Download,
        actions = {
            Button("Restart to update", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
            Button("Later", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
        },
    )
}

private val UpdateGroup = GoldenGroup("update", "Update") { Update() }

private val WarningGroup = GoldenGroup("warning", "Warning") {
    Callout(
        "Last update rolled back",
        body = "0.4.2 did not start on slot B, so the box went back to 0.4.1 on slot A.",
        tone = PaltaTone.Warning,
    )
}

private val TonesGroup = GoldenGroup("tones", "Tones") {
    Stack {
        Callout("Bluetooth is off", body = "Turn it on to find boxes nearby.")
        Callout("Paired with living-room-tv", tone = PaltaTone.Success)
        Callout(
            "Could not reach the box",
            tone = PaltaTone.Danger,
            actions = { Button("Try again", onClick = {}, size = ButtonSize.Small) },
        )
    }
}

private val TitleOnlyGroup = GoldenGroup("title-only", "Title only") {
    Callout("Scanning for nearby boxes", tone = PaltaTone.Info)
}

private val LongGroup = GoldenGroup("long", "Long") {
    Callout(
        "Update failed on living-room-tv",
        body = "The download stopped at 62% when the box lost its connection. It kept 0.4.1 and is still " +
            "running. Check its network, then try the update again.",
        tone = PaltaTone.Danger,
        actions = {
            Button("Try again", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
            Button("View log", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
        },
    )
}

private val LayoutGroups = listOf(UpdateGroup, WarningGroup, LongGroup)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class CalloutGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "callout")
    private val modes = InputModes()

    private val focusPage = GoldenGroup("update", "Update") {
        modes.manager = LocalInputModeManager.current
        Update()
    }

    private fun everyLook(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
    }

    @Test fun update() = everyLook(UpdateGroup)

    @Test fun warning() = everyLook(WarningGroup)

    @Test fun tones() = everyLook(TonesGroup)

    @Test fun titleOnly() = everyLook(TitleOnlyGroup)

    @Test fun long() = everyLook(LongGroup)

    @Test
    fun rtl() {
        for (group in LayoutGroups) recorder.record(group, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        for (group in LayoutGroups) recorder.record(group, "font2x", scale = 2f)
    }

    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (group in LayoutGroups) recorder.record(group, "320dp")
    }

    @Test
    fun focusedAction() {
        for (look in PaltaAppearance.entries) {
            recorder.record(focusPage, "focused_${look.name.lowercase()}", look) {
                enterKeyboardMode(modes)
                onNodeWithText("Restart to update").requestFocus()
                mainClock.advanceTimeByFrame()
            }
        }
    }
}
