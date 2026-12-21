package io.palta.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The Default label each variant carries on the Variants page. */
private val VariantLabels = mapOf(
    ButtonVariant.Primary to "Install update",
    ButtonVariant.Soft to "Scan again",
    ButtonVariant.Ghost to "Change source",
    ButtonVariant.Danger to "Forget box",
    ButtonVariant.DangerSoft to "Remove",
)

@Composable
private fun Variants() {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Button("Install update", onClick = {}, modifier = Modifier.fillMaxWidth(), variant = ButtonVariant.Primary)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button("Scan again", onClick = {}, modifier = Modifier.weight(1f))
            Button("Change source", onClick = {}, modifier = Modifier.weight(1f), variant = ButtonVariant.Ghost)
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button("Forget box", onClick = {}, modifier = Modifier.weight(1f), variant = ButtonVariant.Danger)
            Button(
                "Remove", onClick = {}, modifier = Modifier.weight(1f),
                variant = ButtonVariant.DangerSoft, leadingIcon = PaltaIcons.Delete,
            )
        }
    }
}

@Composable
private fun Wrapping(content: @Composable () -> Unit) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) { content() }
}

private val VariantsGroup = GoldenGroup("variants", "Variants") { Variants() }

private val SmallGroup = GoldenGroup("small", "Small") {
    Wrapping {
        Button("Start", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small, leadingIcon = PaltaIcons.Play)
        Button("Stop", onClick = {}, size = ButtonSize.Small)
        Button("Upgrade", onClick = {}, size = ButtonSize.Small, enabled = false)
    }
}

private val IconGroup = GoldenGroup("icon", "Icon") {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Button("Refresh", onClick = {}, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
        Button(
            "More", onClick = {}, variant = ButtonVariant.Ghost,
            size = ButtonSize.Icon, leadingIcon = PaltaIcons.MoreVertical,
        )
    }
}

private val StatesGroup = GoldenGroup("states", "States") {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Wrapping {
            Button("Install", onClick = {}, variant = ButtonVariant.Primary, leadingIcon = PaltaIcons.Download, loading = true)
            Button("Install", onClick = {}, variant = ButtonVariant.Primary, loading = true)
            Button("Scan again", onClick = {}, leadingIcon = PaltaIcons.Refresh, loading = true)
            Button("Scan again", onClick = {}, loading = true)
        }
        Wrapping {
            for ((variant, label) in VariantLabels) Button(label, onClick = {}, variant = variant, enabled = false)
        }
    }
}

private val PlaneGroup = GoldenGroup("plane", "In a plane") {
    GoldenPlane {
        Wrapping {
            Button("Restart to update", onClick = {}, variant = ButtonVariant.Primary, size = ButtonSize.Small)
            Button("Later", onClick = {}, variant = ButtonVariant.Ghost, size = ButtonSize.Small)
        }
    }
}

/** Groups that draw the accent, so they also get an accent capture. */
private val AccentGroups = listOf(VariantsGroup, SmallGroup, StatesGroup, PlaneGroup)
private val LayoutGroups = listOf(VariantsGroup, SmallGroup, PlaneGroup)

/** Loading pages for Small and Icon; the States group shows Default loading. */
private fun loadingPage(size: ButtonSize) = GoldenGroup("loading", "Loading") {
    Wrapping {
        if (size == ButtonSize.Icon) {
            Button("Refresh", onClick = {}, size = size, leadingIcon = PaltaIcons.Refresh, loading = true)
            Button("More", onClick = {}, variant = ButtonVariant.Ghost, size = size, leadingIcon = PaltaIcons.MoreVertical, loading = true)
        } else {
            Button("Install", onClick = {}, variant = ButtonVariant.Primary, size = size, leadingIcon = PaltaIcons.Download, loading = true)
            Button("Install", onClick = {}, variant = ButtonVariant.Primary, size = size, loading = true)
            Button("Scan again", onClick = {}, size = size, leadingIcon = PaltaIcons.Refresh, loading = true)
            Button("Scan again", onClick = {}, size = size, loading = true)
        }
    }
}

private val DisabledIcons = mapOf(
    ButtonVariant.Primary to PaltaIcons.Download,
    ButtonVariant.Soft to PaltaIcons.Refresh,
    ButtonVariant.Ghost to PaltaIcons.Edit,
    ButtonVariant.Danger to PaltaIcons.Delete,
    ButtonVariant.DangerSoft to PaltaIcons.Delete,
)

/** Every variant disabled at Small with an icon; the States group shows them at Default. */
private val DisabledSmall = GoldenGroup("disabled", "Disabled") {
    Wrapping {
        for ((variant, label) in VariantLabels) {
            Button(
                label, onClick = {}, variant = variant, size = ButtonSize.Small,
                leadingIcon = DisabledIcons.getValue(variant), enabled = false,
            )
        }
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone)
class ButtonGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = GoldenRecorder(compose, "button")
    private val modes = InputModes()

    private val sizes = GoldenGroup("focused", "Sizes") {
        modes.manager = LocalInputModeManager.current
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Button("Scan again", onClick = {})
            Button("Stop", onClick = {}, size = ButtonSize.Small)
            Button("Refresh", onClick = {}, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
        }
    }

    private fun ComposeContentTestRule.sizeNode(size: ButtonSize): SemanticsNodeInteraction = when (size) {
        ButtonSize.Default -> onNodeWithText("Scan again")
        ButtonSize.Small -> onNodeWithText("Stop")
        ButtonSize.Icon -> onNodeWithContentDescription("Refresh")
    }

    private fun everyLook(group: GoldenGroup) {
        for (look in PaltaAppearance.entries) recorder.record(group, look.name.lowercase(), look)
        if (group in AccentGroups) {
            recorder.record(group, "carbon-blue", accentColor = PaltaAccent.Blue)
            recorder.record(group, "paper-amber", PaltaAppearance.Paper, PaltaAccent.Amber)
        }
    }

    private fun pressed(look: PaltaAppearance) {
        val page = GoldenGroup("pressed", "Variants") { Variants() }
        for ((variant, label) in VariantLabels) {
            recorder.record(page, "${variant.name.lowercase()}_${look.name.lowercase()}", look) {
                holdPress(onNodeWithText(label))
            }
            compose.onNodeWithText(label).performTouchInput { up() }
        }
    }

    private fun focused(look: PaltaAppearance) {
        for (size in ButtonSize.entries) {
            recorder.record(sizes, "${size.name.lowercase()}_${look.name.lowercase()}", look) {
                enterKeyboardMode(modes)
                sizeNode(size).requestFocus()
                mainClock.advanceTimeByFrame()
            }
        }
    }

    private fun loading(look: PaltaAppearance) {
        for (size in listOf(ButtonSize.Small, ButtonSize.Icon)) {
            recorder.record(loadingPage(size), "${size.name.lowercase()}_${look.name.lowercase()}", look)
        }
    }

    private fun disabled(look: PaltaAppearance) = recorder.record(DisabledSmall, "small_${look.name.lowercase()}", look)

    @Test fun variants() = everyLook(VariantsGroup)

    @Test fun small() = everyLook(SmallGroup)

    @Test fun icon() = everyLook(IconGroup)

    @Test fun states() = everyLook(StatesGroup)

    @Test fun inAPlane() = everyLook(PlaneGroup)

    @Test
    fun rtl() {
        for (group in LayoutGroups) recorder.record(group, "rtl", layoutDirection = LayoutDirection.Rtl)
    }

    @Test
    fun fontScaleTwo() {
        for (group in LayoutGroups) recorder.record(group, "font2x", scale = 2f)
    }

    // The Small row is under 288.dp wide, so at 320.dp it draws as it does at full width.
    @Test
    @Config(qualifiers = Phone320)
    fun at320dp() {
        for (group in listOf(VariantsGroup, PlaneGroup)) recorder.record(group, "320dp")
    }

    @Test fun pressedCarbon() = pressed(PaltaAppearance.Carbon)

    @Test fun pressedGraphite() = pressed(PaltaAppearance.Graphite)

    @Test fun pressedPaper() = pressed(PaltaAppearance.Paper)

    @Test fun focusedCarbon() = focused(PaltaAppearance.Carbon)

    @Test fun focusedGraphite() = focused(PaltaAppearance.Graphite)

    @Test fun focusedPaper() = focused(PaltaAppearance.Paper)

    @Test fun loadingCarbon() = loading(PaltaAppearance.Carbon)

    @Test fun loadingGraphite() = loading(PaltaAppearance.Graphite)

    @Test fun loadingPaper() = loading(PaltaAppearance.Paper)

    @Test fun disabledCarbon() = disabled(PaltaAppearance.Carbon)

    @Test fun disabledGraphite() = disabled(PaltaAppearance.Graphite)

    @Test fun disabledPaper() = disabled(PaltaAppearance.Paper)
}
