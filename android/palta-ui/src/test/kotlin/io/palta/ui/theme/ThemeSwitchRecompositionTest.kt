package io.palta.ui.theme

import android.view.View
import android.view.ViewConfiguration
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.RecomposeScope
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.palta.ui.ScopeRecorder
import io.palta.ui.components.AlertSpecimen
import io.palta.ui.components.AudioOutputs
import io.palta.ui.components.Badge
import io.palta.ui.components.BoxSection
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.Callout
import io.palta.ui.components.CheckboxProbe
import io.palta.ui.components.CodeError
import io.palta.ui.components.CodeInput
import io.palta.ui.components.Field
import io.palta.ui.components.GestureNav
import io.palta.ui.components.HeaderActions
import io.palta.ui.components.Input
import io.palta.ui.components.MediaTab
import io.palta.ui.components.MenuSpecimen
import io.palta.ui.components.MenuTrigger
import io.palta.ui.components.NavTabs
import io.palta.ui.components.NavTabsStyle
import io.palta.ui.components.OverlayHandles
import io.palta.ui.components.OverlayPage
import io.palta.ui.components.Phone
import io.palta.ui.components.Phone412
import io.palta.ui.components.PlaneTag
import io.palta.ui.components.SheetSpecimen
import io.palta.ui.components.Slider
import io.palta.ui.components.SliderProbe
import io.palta.ui.components.SpecimenDialog
import io.palta.ui.components.SpecimenMenu
import io.palta.ui.components.SpecimenSheet
import io.palta.ui.components.SuccessMessage
import io.palta.ui.components.ToastHost
import io.palta.ui.components.ToastHostState
import io.palta.ui.components.dialogRoot
import io.palta.ui.components.dispatchNavInsets
import io.palta.ui.components.expectedMark
import io.palta.ui.components.hasHint
import io.palta.ui.components.ListRow
import io.palta.ui.components.ListRowControl
import io.palta.ui.components.Meter
import io.palta.ui.components.PageHeader
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.RadioGroupStyle
import io.palta.ui.components.RadioProbe
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.Spinner
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.components.Switch
import io.palta.ui.components.assertColor
import io.palta.ui.components.assertColumn
import io.palta.ui.components.assertInk
import io.palta.ui.components.audioDetail
import io.palta.ui.components.isTab
import io.palta.ui.components.segment
import io.palta.ui.components.segmentLabel
import io.palta.ui.components.textBoundsIn
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.boundsIn
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rectIn
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.returnToTouchMode
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.observeCompositions
import kotlin.math.ceil
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val TextTag = "leaf-text"
private const val BoxTag = "leaf-box"
private const val DefaultIconTag = "leaf-icon-default"
private const val ExplicitIconTag = "leaf-icon-explicit"
private const val FloatTag = "leaf-float"
private const val GroupHostTag = "leaf-group-host"
private const val GroupTag = "leaf-group"
private const val FocusHostTag = "leaf-focus-host"
private const val FocusTag = "leaf-focus"
private const val PressTag = "leaf-press"
private const val SpinnerTag = "leaf-spinner"
private const val MeterTag = "leaf-meter"
private const val BadgeTag = "leaf-badge"
private const val FailedTag = "leaf-status-failed"
private const val ClickRowTag = "leaf-row-click"
private const val ToggleRowTag = "leaf-row-toggle"
private const val PressedRowTag = "leaf-row-pressed"
private const val FocusRowTag = "leaf-row-focus"
private const val SeparatorHostTag = "leaf-separators"
private const val HorizontalTag = "leaf-separator-horizontal"
private const val VerticalTag = "leaf-separator-vertical"
private const val PrimaryButtonHostTag = "leaf-button-primary-host"
private const val SoftButtonHostTag = "leaf-button-soft-host"
private const val SoftButtonTag = "leaf-button-soft"
private const val CalloutTag = "leaf-callout"
private const val HeaderTag = "leaf-header"
private const val ScreenRestTag = "leaf-screen-rest"
private const val ScreenCrossingTag = "leaf-screen-crossing"
private const val SwitchOnTag = "leaf-switch-on"
private const val SwitchOffTag = "leaf-switch-off"
private const val SwitchLoadingTag = "leaf-switch-loading"
private const val SegmentedTag = "leaf-segmented"
private const val InputHostTag = "leaf-input-host"
private const val InputTag = "leaf-input"
private const val CodeFieldHostTag = "leaf-code-field-host"
private const val CodeFocusedHostTag = "leaf-code-focused-host"
private const val CodeFocusedTag = "leaf-code-focused"
private const val CheckboxOnTag = "leaf-checkbox-on"
private const val CheckboxOffTag = "leaf-checkbox-off"
private const val CheckboxLoadingTag = "leaf-checkbox-loading"
private const val SelectedRowTag = "leaf-row-selected"
private const val RadioListTag = "leaf-radio-list"
private const val SlidersTag = "leaf-sliders"
private const val DockedTabsTag = "leaf-tabs-docked"
private const val FloatingTabsTag = "leaf-tabs-floating"

private val White = Color(0xFFFFFFFF)
private val PlaneShape = SquircleShape(28.dp)
private val GroupShape = SquircleShape(22.dp)
private val ControlShape = SquircleShape(14.dp)

private val Backdrop = Color(0xFFFF00FF)
private val DarkMarker = Color(0xFFFF0000)
private val LightMarker = Color(0xFF0000FF)
private val Combinations = PaltaAppearance.entries.flatMap { appearance ->
    PaltaAccent.entries.map { accent -> appearance to accent }
}

/** Pixels within 2 channel steps of [expected]. */
private fun Pixels.countNear(expected: Color): Int =
    (0 until height).sumOf { y -> (0 until width).count { x -> channelDistance(this[x, y], expected) <= 2 } }

/** Everything the leaves report back to the test. */
@Stable
private class Instruments(val recorder: ScopeRecorder) {
    var textColorCalls = 0
    var boxDrawCalls = 0
    var tintCalls = 0

    val probeValues = mutableListOf<Color>()
    val coProbeValues = mutableListOf<Color>()
    var flipTick by mutableStateOf(0)
    var colorsRef: PaltaColors? = null
    var elevationRef: PaltaElevation? = null
    var lateColorsRef: PaltaColors? = null
    var lateElevationRef: PaltaElevation? = null
    var showLate by mutableStateOf(false)

    var controlWrapperBodies = 0
    var controlInnerBodies = 0
    var controlInnerScope: RecomposeScope? = null

    val foundation = FoundationHandles()
    val list = ListHandles()
    val screens = ScreenLeafHandles()
}

/** What the screen leaves hand back so the test can scroll one of them to the title crossing. */
private class ScreenLeafHandles {
    lateinit var crossing: LazyListState
}

/** What the list leaves hand back so the test can switch input mode. */
private class ListHandles {
    lateinit var inputModes: InputModeManager
}

/** What the foundation leaves hand back so the test can focus, press and switch input mode. */
private class FoundationHandles {
    val focusRequester = FocusRequester()
    lateinit var inputModes: InputModeManager
    lateinit var view: View
}

@Composable
private fun Leaves(
    x: Instruments,
    withControl: Boolean,
    withFoundation: Boolean,
    withComponents: Boolean,
    withList: Boolean,
    withButtons: Boolean,
    withScreens: Boolean,
    withSwitches: Boolean,
    withInputs: Boolean,
    withCodeInputs: Boolean,
    withCheckboxes: Boolean,
    withRadioList: Boolean,
    withSliders: Boolean,
    withNavTabs: Boolean,
) {
    Row {
        Column {
            TextLeaf(x)
            BoxLeaf(x)
            DefaultIconLeaf()
            ExplicitIconLeaf(x)
            Probe(x)
            CoInvalidatedProbe(x)
            LateHost(x)
            if (withControl) ControlWrapper(x)
        }
        if (withFoundation) {
            Column {
                FloatLeaf()
                GroupLeaf()
                FocusLeaf(x.foundation)
                PressLeaf()
            }
        }
        if (withComponents) ComponentLeaves()
        if (withList) ListLeaves(x.list)
        if (withButtons) ButtonLeaves()
        if (withScreens) ScreenLeaves(x.screens)
        if (withSwitches) SwitchLeaves()
        if (withInputs) InputLeaves(x)
        if (withCodeInputs) CodeInputLeaves()
        if (withCheckboxes) CheckboxLeaves()
        if (withRadioList) RadioListLeaves()
        if (withSliders) SliderLeaves()
        if (withNavTabs) NavTabsLeaves()
    }
}

/** A Screen of plain rows under each style of tabs, with Content selected. */
@Composable
private fun NavTabsLeaves() {
    Column {
        for ((tag, style) in listOf(DockedTabsTag to NavTabsStyle.Docked, FloatingTabsTag to NavTabsStyle.Floating)) {
            Box(Modifier.testTag(tag).width(280.dp).height(380.dp)) {
                Screen(
                    "Media",
                    navTabs = {
                        NavTabs(
                            MediaTab.entries.take(3), MediaTab.Content, {}, { it.label }, { it.icon },
                            style = style, selectedTabIcon = { it.selectedIcon },
                        )
                    },
                ) {
                    item { Section { for (n in 0 until 12) ListRow("Row $n", onClick = {}) } }
                }
            }
        }
    }
}

/** A slider with an icon, one with no value and a disabled one in a Section. */
@Composable
private fun SliderLeaves() {
    Box(Modifier.testTag(SlidersTag).width(288.dp)) {
        Section {
            Slider(50, {}, "Volume", leadingIcon = PaltaIcons.Sound)
            Slider(null, {}, "Brightness")
            Slider(50, {}, "Night ceiling", enabled = false)
        }
    }
}

/** A radio list with details and a disabled one in a Section. */
@Composable
private fun RadioListLeaves() {
    Box(Modifier.testTag(RadioListTag).width(288.dp)) {
        Section {
            RadioGroup(AudioOutputs, "HDMI 1", {}, { it }, style = RadioGroupStyle.List, optionDetail = ::audioDetail)
            RadioGroup(listOf("Stereo", "Surround"), "Stereo", {}, { it }, style = RadioGroupStyle.List, enabled = false)
        }
    }
}

/** A checked, an unchecked and a loading checkbox row, and a selected row with an empty thumbnail, each on white. */
@Composable
private fun CheckboxLeaves() {
    Column {
        Box(Modifier.testTag(CheckboxOnTag).width(288.dp).background(White)) {
            ListRow("Auto-play on boot", checked = true, onCheckedChange = {}, control = ListRowControl.Checkbox)
        }
        Box(Modifier.testTag(CheckboxOffTag).width(288.dp).background(White)) {
            ListRow("Shuffle", checked = false, onCheckedChange = {}, control = ListRowControl.Checkbox)
        }
        Box(Modifier.testTag(CheckboxLoadingTag).width(288.dp).background(White)) {
            ListRow("Sync playlist", checked = false, onCheckedChange = {}, loading = true, control = ListRowControl.Checkbox)
        }
        Box(Modifier.testTag(SelectedRowTag).width(288.dp).background(White)) {
            ListRow("Lobby welcome", onClick = {}, thumbnail = {}, selected = true)
        }
    }
}

/**
 * A ListRow leaf, then an empty Input with an icon and a placeholder in a Field. The Input's text
 * field takes its text style in composition, so the Field and Input scopes are side scopes.
 */
@Composable
private fun InputLeaves(x: Instruments) {
    Column {
        Box(Modifier.width(288.dp).background(White)) {
            ListRow("living-room-tv", subtitle = "Online", leadingIcon = PaltaIcons.Tv, onClick = {})
        }
        x.recorder.beginSide()
        Box(Modifier.testTag(InputHostTag).width(288.dp).background(White).padding(8.dp)) {
            Field("Name") {
                Input(rememberTextFieldState(), Modifier.testTag(InputTag), placeholder = "living-room-tv", leadingIcon = PaltaIcons.Globe)
            }
        }
        x.recorder.endSide()
    }
}

/** A Field with an error around a code input, and a code input with 482 that the test focuses, each on white. */
@Composable
private fun CodeInputLeaves() {
    Column {
        Box(Modifier.testTag(CodeFieldHostTag).width(272.dp).background(White).padding(8.dp)) {
            Field("6-digit code", error = CodeError) { CodeInput(remember { TextFieldState("135790") }) }
        }
        Box(Modifier.testTag(CodeFocusedHostTag).width(272.dp).background(White).padding(8.dp)) {
            CodeInput(remember { TextFieldState("482") }, Modifier.testTag(CodeFocusedTag).semantics { hintText = "PIN" })
        }
    }
}

@Composable
private fun LeafScreen(modifier: Modifier, list: LazyListState) {
    Box(modifier.width(280.dp).height(380.dp)) {
        Screen(
            "Boxes",
            onBack = {},
            backLabel = "Back to boxes",
            listState = list,
            actions = { HeaderActions() },
            bottomBar = {
                Button("Pair a box", onClick = {}, modifier = Modifier.weight(1f), variant = ButtonVariant.Primary, leadingIcon = PaltaIcons.Plus)
            },
        ) {
            item {
                Section(header = "Paired with this phone") {
                    ListRow("living-room-tv", subtitle = "Online, 2 of 3 running", leadingIcon = PaltaIcons.Tv, onClick = {})
                    ListRow("studio-display", subtitle = "Online", leadingIcon = PaltaIcons.Monitor, onClick = {})
                    ListRow("lab-kiosk", subtitle = "Offline, seen 12 min ago", leadingIcon = PaltaIcons.Kiosk, onClick = {})
                    ListRow("garage-cam", subtitle = "Online", leadingIcon = PaltaIcons.Camera, onClick = {})
                }
            }
        }
    }
}

/** A header at half scroll, a Screen at rest and a Screen with its large title half under the header. */
@Composable
private fun ScreenLeaves(h: ScreenLeafHandles) {
    Column {
        PageHeader(
            "living-room-tv", Modifier.testTag(HeaderTag).width(280.dp), onBack = {}, backLabel = "Back to boxes",
            scrollFraction = { 0.5f }, actions = { HeaderActions() },
        )
        LeafScreen(Modifier.testTag(ScreenRestTag), rememberLazyListState())
        LeafScreen(Modifier.testTag(ScreenCrossingTag), rememberLazyListState().also { h.crossing = it })
    }
}

/** An on, an off and a loading Switch, and the Box section with Containers selected, each on white. */
@Composable
private fun SwitchLeaves() {
    Column {
        Box(Modifier.background(White).padding(8.dp)) { Switch(true, {}, "Run jellyfin", Modifier.testTag(SwitchOnTag)) }
        Box(Modifier.background(White).padding(8.dp)) { Switch(false, {}, "Run pihole", Modifier.testTag(SwitchOffTag)) }
        Box(Modifier.background(White).padding(8.dp)) {
            Switch(false, {}, "Run nginx", Modifier.testTag(SwitchLoadingTag), loading = true)
        }
        Box(Modifier.testTag(SegmentedTag).width(288.dp).background(White).padding(8.dp)) {
            RadioGroup(BoxSection, "Containers", {}, { it }, Modifier.fillMaxWidth())
        }
    }
}

/** A Primary button with an icon, a Soft button the test holds pressed, and a Warning callout. */
@Composable
private fun ButtonLeaves() {
    Column {
        Box(Modifier.testTag(PrimaryButtonHostTag).background(White).padding(8.dp)) {
            Button("Install update", onClick = {}, variant = ButtonVariant.Primary, leadingIcon = PaltaIcons.Download)
        }
        Box(Modifier.testTag(SoftButtonHostTag).background(White).padding(8.dp)) {
            Button("Scan again", onClick = {}, modifier = Modifier.testTag(SoftButtonTag))
        }
        Box(Modifier.width(288.dp).background(White)) {
            Callout(
                "Last update rolled back",
                Modifier.testTag(CalloutTag),
                body = "0.4.2 did not start on slot B, so the box went back to 0.4.1 on slot A.",
                tone = PaltaTone.Warning,
            )
        }
    }
}

/** A Section of rows in every state the list draws, and both separators, at the qualifiers' density. */
@Composable
private fun ListLeaves(h: ListHandles) {
    h.inputModes = LocalInputModeManager.current
    Column {
        Box(Modifier.width(288.dp).background(Backdrop)) {
            Section(header = "Paired with this phone", headerAside = "Looking", footer = "Boxes check in once a day.") {
                ListRow(
                    "living-room-tv",
                    Modifier.testTag(ClickRowTag),
                    subtitle = "Online, 2 of 3 running",
                    leadingIcon = PaltaIcons.Tv,
                    leadingStatus = StatusBadgeState.Online,
                    onClick = {},
                    trailing = { Badge("Update", tone = PaltaTone.Info) },
                )
                ListRow("Starts at boot", checked = true, onCheckedChange = {}, modifier = Modifier.testTag(ToggleRowTag))
                ListRow("palta-91c0", subtitle = "Paired with another phone", onClick = {}, enabled = false)
                ListRow("Forget box", leadingIcon = PaltaIcons.Delete, onClick = {}, destructive = true)
                ListRow("studio-display", Modifier.testTag(PressedRowTag), onClick = {})
                ListRow("Screen access", checked = false, onCheckedChange = {}, modifier = Modifier.testTag(FocusRowTag))
            }
        }
        Row(Modifier.testTag(SeparatorHostTag).height(48.dp).background(White)) {
            Box(Modifier.width(120.dp).padding(top = 24.dp)) { Separator(Modifier.testTag(HorizontalTag)) }
            Separator(Modifier.testTag(VerticalTag), orientation = Orientation.Vertical)
        }
    }
}

/** Library components on a fixed backdrop, at density 2.75 so their marks have whole-pixel cores. */
@Composable
private fun ComponentLeaves() {
    CompositionLocalProvider(LocalDensity provides Density(2.75f)) {
        Column {
            Box(Modifier.testTag(SpinnerTag).background(White)) { Spinner(null, size = 48.dp) }
            Box(Modifier.testTag(MeterTag).width(160.dp).background(White)) {
                Meter(0.6f, "Load", tone = PaltaTone.Warning)
            }
            Box(Modifier.testTag(BadgeTag).background(White)) { Badge("Trial boot", tone = PaltaTone.Warning) }
            Box(Modifier.testTag(FailedTag).background(White)) { StatusBadge("Failed", StatusBadgeState.Failed) }
            Box(Modifier.background(White)) { StatusBadge("Offline", StatusBadgeState.Offline) }
        }
    }
}

@Composable
private fun TextLeaf(x: Instruments) {
    val colors = PaltaTheme.colors
    BasicText(
        text = "Aa",
        modifier = Modifier.testTag(TextTag).background(Backdrop),
        style = TextStyle(fontSize = 56.sp, fontWeight = FontWeight.Bold),
        color = {
            x.textColorCalls++
            colors.inkStrong
        },
    )
}

@Composable
private fun BoxLeaf(x: Instruments) {
    val colors = PaltaTheme.colors
    val elevation = PaltaTheme.elevation
    Box(
        Modifier.testTag(BoxTag).size(64.dp).drawBehind {
            x.boxDrawCalls++
            drawRect(colors.group)
            drawRect(
                color = elevation.floatShadow.first().color,
                topLeft = Offset(size.width / 4f, size.height / 4f),
                size = Size(size.width / 2f, size.height / 2f),
            )
            drawRect(
                color = if (colors.isDark) DarkMarker else LightMarker,
                size = Size(size.width / 8f, size.height / 8f),
            )
        },
    )
}

@Composable
private fun DefaultIconLeaf() {
    Box(Modifier.testTag(DefaultIconTag).background(Backdrop)) {
        PaltaIcon(PaltaIcons.Check, null, size = 96.dp)
    }
}

@Composable
private fun ExplicitIconLeaf(x: Instruments) {
    val colors = PaltaTheme.colors
    Box(Modifier.testTag(ExplicitIconTag).background(Backdrop)) {
        PaltaIcon(
            PaltaIcons.Warning,
            null,
            size = 96.dp,
            tint = {
                x.tintCalls++
                colors.danger.ink
            },
        )
    }
}

/** Reads a color in composition on purpose and records what it saw. */
@Composable
private fun Probe(x: Instruments) {
    x.recorder.excludeCurrent()
    val colors = PaltaTheme.colors
    if (x.colorsRef == null) x.colorsRef = colors
    if (x.elevationRef == null) x.elevationRef = PaltaTheme.elevation
    x.probeValues += colors.inkStrong
}

/**
 * Reads [Instruments.flipTick] too, so every flip recomposes it whether or not the color changed.
 * It records the color it composed with: a theme that publishes new values after composition shows
 * up as a stale first value here.
 */
@Composable
private fun CoInvalidatedProbe(x: Instruments) {
    x.recorder.excludeCurrent()
    x.flipTick
    val colors = PaltaTheme.colors
    x.coProbeValues += colors.inkStrong
}

/** Composes a second probe after the flips so the test can compare holder identity. */
@Composable
private fun LateHost(x: Instruments) {
    x.recorder.excludeCurrent()
    if (x.showLate) LateProbe(x)
}

@Composable
private fun LateProbe(x: Instruments) {
    x.lateColorsRef = PaltaTheme.colors
    x.lateElevationRef = PaltaTheme.elevation
}

/** A leaf that reads nothing itself and calls a restartable composable that does. */
@Composable
private fun ControlWrapper(x: Instruments) {
    x.controlWrapperBodies++
    ControlInner(x)
}

@Composable
private fun ControlInner(x: Instruments) {
    if (x.controlInnerScope == null) x.controlInnerScope = x.recorder.currentScope()
    val colors = PaltaTheme.colors
    x.controlInnerBodies++
    check(colors.inkStrong != Color.Unspecified)
}

@Composable
private fun FloatLeaf() {
    val colors = PaltaTheme.colors
    Box(Modifier.background(White).padding(8.dp)) {
        Box(
            Modifier
                .testTag(FloatTag)
                .size(96.dp, 64.dp)
                .squircleSurface(PlaneShape, color = { colors.raised }, shadow = { floatShadow })
                .specularRim(PlaneShape),
        )
    }
}

@Composable
private fun GroupLeaf() {
    val colors = PaltaTheme.colors
    Box(Modifier.testTag(GroupHostTag).background(White).padding(8.dp)) {
        Box(
            Modifier
                .testTag(GroupTag)
                .size(96.dp, 48.dp)
                .squircleSurface(GroupShape, color = { colors.group }, shadow = { groupShadow }),
        )
    }
}

@Composable
private fun FocusLeaf(f: FoundationHandles) {
    f.inputModes = LocalInputModeManager.current
    f.view = LocalView.current
    val colors = PaltaTheme.colors
    val source = remember { MutableInteractionSource() }
    Box(Modifier.testTag(FocusHostTag).background(White).padding(8.dp)) {
        Box(
            Modifier
                .testTag(FocusTag)
                .size(48.dp)
                .focusRing(source, ControlShape, PaltaFocusRingPlacement.Outer)
                .squircleSurface(ControlShape, color = { colors.control })
                .focusRequester(f.focusRequester)
                .focusable(interactionSource = source),
        )
    }
}

@Composable
private fun PressLeaf() {
    val colors = PaltaTheme.colors
    val source = remember { MutableInteractionSource() }
    val press = rememberPaltaPressState()
    Box(Modifier.background(White).padding(8.dp)) {
        Box(
            Modifier
                .testTag(PressTag)
                .size(48.dp)
                .pressFeedback(source, press, pressedScale = 0.97f)
                .squircleSurface(ControlShape, color = { lerp(colors.control, colors.pressed, press.progress) })
                .clickable(interactionSource = source, indication = null) {},
        )
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
@OptIn(ExperimentalComposeRuntimeApi::class)
class ThemeSwitchRecompositionTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = ScopeRecorder()
    private val instruments = Instruments(recorder)
    private var handles: List<CompositionObserverHandle> = emptyList()

    @After
    fun detach() {
        handles.forEach { it.dispose() }
    }

    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var ready by mutableStateOf(false)

    // One instance for the whole run: a changing lambda would make the theme re-enter its content.
    private val content: @Composable () -> Unit = {
        recorder.beginLeaves()
        Leaves(
            instruments, withControl, withFoundation, withComponents, withList, withButtons, withScreens, withSwitches,
            withInputs, withCodeInputs, withCheckboxes, withRadioList, withSliders, withNavTabs,
        )
        recorder.endLeaves()
    }
    private var withControl = false
    private var withFoundation = false
    private var withComponents = false
    private var withList = false
    private var withButtons = false
    private var withScreens = false
    private var withSwitches = false
    private var withInputs = false
    private var withCodeInputs = false
    private var withCheckboxes = false
    private var withRadioList = false
    private var withSliders = false
    private var withNavTabs = false

    /** A spinner is on screen, so the clock stays paused. */
    private val paused get() = withComponents || withSwitches || withCheckboxes

    // With a spinner on screen the clock stays paused, so its frame loop keeps running. Idling first
    // delivers pending state writes to the recomposer, and one explicit frame then recomposes.
    private fun nextFrame() {
        compose.waitForIdle()
        if (paused) compose.mainClock.advanceTimeByFrame()
    }

    private fun start(
        control: Boolean = false,
        foundation: Boolean = false,
        components: Boolean = false,
        list: Boolean = false,
        buttons: Boolean = false,
        screens: Boolean = false,
        switches: Boolean = false,
        inputs: Boolean = false,
        codeInputs: Boolean = false,
        checkboxes: Boolean = false,
        radioList: Boolean = false,
        sliders: Boolean = false,
        navTabs: Boolean = false,
        beforeSettle: () -> Unit = {},
    ) {
        withControl = control
        withFoundation = foundation
        withComponents = components
        withList = list
        withButtons = buttons
        withScreens = screens
        withSwitches = switches
        withInputs = inputs
        withCodeInputs = codeInputs
        withCheckboxes = checkboxes
        withRadioList = radioList
        withSliders = sliders
        withNavTabs = navTabs
        // Lazy list items compose during layout, after the content lambda has returned.
        recorder.recordUntilSettled = screens || navTabs
        compose.waitForIdle()
        handles = observeCompositions(recorder)
        if (paused) compose.mainClock.autoAdvance = false
        compose.setContent {
            if (ready) PaltaTheme(appearance, accent, content)
        }
        compose.runOnIdle { ready = true }
        repeat(if (paused) 3 else 1) { nextFrame() }
        beforeSettle()
        recorder.settle()
        assertTrue("the observer saw no composition events", recorder.eventCount > 0)
        assertTrue(
            "expected the leaves and their inner scopes to be recorded, got ${recorder.leafScopeCount}",
            recorder.leafScopeCount >= 6,
        )
        assertEquals(1, instruments.probeValues.size)
        assertEquals(PaltaAppearance.Carbon.tokens.colors.inkStrong, instruments.probeValues.single())
        assertEquals(1, instruments.coProbeValues.size)
        assertEquals(PaltaAppearance.Carbon.tokens.colors.inkStrong, instruments.coProbeValues.single())
    }

    private fun flip(to: Pair<PaltaAppearance, PaltaAccent>) {
        compose.runOnIdle {
            appearance = to.first
            accent = to.second
            instruments.flipTick++
        }
        nextFrame()
    }

    private fun fiftyFlipsAndABurstToPaperIndigo() {
        repeat(50) { index -> flip(Combinations[(index + 1) % Combinations.size]) }
        compose.runOnIdle {
            appearance = PaltaAppearance.Carbon
            accent = PaltaAccent.Amber
            appearance = PaltaAppearance.Graphite
            accent = PaltaAccent.Violet
            appearance = PaltaAppearance.Paper
            accent = PaltaAccent.Indigo
            instruments.flipTick++
        }
        nextFrame()
    }

    private fun assertRendered(combination: Pair<PaltaAppearance, PaltaAccent>) {
        val tokens = combination.first.tokens
        val label = "$combination"

        val text = compose.onNodeWithTag(TextTag).pixels()
        assertTrue(
            "text at $label should draw inkStrong, matched ${text.countNear(tokens.colors.inkStrong)} pixels",
            text.countNear(tokens.colors.inkStrong) >= 20,
        )

        val box = compose.onNodeWithTag(BoxTag).pixels()
        val group = tokens.colors.group
        val shadow = tokens.elevation.floatShadow.first().color.compositeOver(group)
        val marker = if (combination.first == PaltaAppearance.Paper) LightMarker else DarkMarker
        assertPixel("box center at $label", box, box.width / 2, box.height / 2, shadow, tolerance = 3)
        assertPixel("box marker at $label", box, box.width / 16, box.height / 16, marker)
        assertPixel("box fill at $label", box, box.width - 2, box.height - 2, group)

        val defaultIcon = compose.onNodeWithTag(DefaultIconTag).pixels()
        assertTrue(
            "default icon tint at $label, matched ${defaultIcon.countNear(tokens.colors.inkDefault)} pixels",
            defaultIcon.countNear(tokens.colors.inkDefault) >= 20,
        )

        val explicitIcon = compose.onNodeWithTag(ExplicitIconTag).pixels()
        assertTrue(
            "explicit icon tint at $label, matched ${explicitIcon.countNear(tokens.tones.danger.ink)} pixels",
            explicitIcon.countNear(tokens.tones.danger.ink) >= 20,
        )
    }

    @Test
    fun fiftyFlipsAndABurstLeaveEveryLeafScopeUntouched() {
        start()
        assertEquals(15, Combinations.size)
        val colorsBefore = checkNotNull(instruments.colorsRef)
        val elevationBefore = checkNotNull(instruments.elevationRef)
        val drawsBefore = instruments.boxDrawCalls
        val textBefore = instruments.textColorCalls
        val tintBefore = instruments.tintCalls

        var previous = Combinations[0]
        repeat(50) { index ->
            val next = Combinations[(index + 1) % Combinations.size]
            val recordedBefore = instruments.probeValues.size
            val coRecordedBefore = instruments.coProbeValues.size
            flip(next)
            val expectedInk = next.first.tokens.colors.inkStrong
            val inkChanged = previous.first.tokens.colors.inkStrong != expectedInk
            assertEquals(
                "probe compositions on flip $index to $next",
                if (inkChanged) 1 else 0,
                instruments.probeValues.size - recordedBefore,
            )
            if (inkChanged) assertEquals("probe value on flip $index", expectedInk, instruments.probeValues.last())
            val recorded = instruments.coProbeValues.subList(coRecordedBefore, instruments.coProbeValues.size)
            assertTrue("co-invalidated probe composed on flip $index to $next", recorded.isNotEmpty())
            assertEquals(
                "co-invalidated probe values on flip $index to $next",
                List(recorded.size) { expectedInk },
                recorded.toList(),
            )
            previous = next
        }

        val burst = listOf(
            PaltaAppearance.Carbon to PaltaAccent.Amber,
            PaltaAppearance.Graphite to PaltaAccent.Violet,
            PaltaAppearance.Paper to PaltaAccent.Indigo,
        )
        val recordedBeforeBurst = instruments.probeValues.size
        val coRecordedBeforeBurst = instruments.coProbeValues.size
        compose.runOnIdle {
            burst.forEach { (nextAppearance, nextAccent) ->
                appearance = nextAppearance
                accent = nextAccent
            }
            instruments.flipTick++
        }
        compose.waitForIdle()
        assertEquals("one probe composition for the burst", 1, instruments.probeValues.size - recordedBeforeBurst)
        assertEquals(PaltaAppearance.Paper.tokens.colors.inkStrong, instruments.probeValues.last())
        val burstRecorded = instruments.coProbeValues.subList(coRecordedBeforeBurst, instruments.coProbeValues.size)
        assertTrue("co-invalidated probe composed in the burst", burstRecorded.isNotEmpty())
        assertEquals(
            "co-invalidated probe values in the burst",
            List(burstRecorded.size) { PaltaAppearance.Paper.tokens.colors.inkStrong },
            burstRecorded.toList(),
        )

        assertRendered(burst.last())

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
        assertTrue("text color lambda ran", instruments.textColorCalls > textBefore)
        assertTrue("drawBehind lambda ran", instruments.boxDrawCalls > drawsBefore)
        assertTrue("tint lambda ran", instruments.tintCalls > tintBefore)

        compose.runOnIdle { instruments.showLate = true }
        compose.waitForIdle()
        assertSame("PaltaTheme.colors after the flips", colorsBefore, instruments.lateColorsRef)
        assertSame("PaltaTheme.elevation after the flips", elevationBefore, instruments.lateElevationRef)
        assertEquals("leaf scope entries after the late probe", 0, recorder.leafEntries)
    }

    @Test
    fun accentOnlyFlipKeepsEveryElevationListReference() {
        start()
        val elevation = checkNotNull(instruments.elevationRef)
        fun lists() = compose.runOnIdle {
            listOf(
                elevation.controlEdge,
                elevation.plateEdge,
                elevation.thumbShadow,
                elevation.switchThumbShadow,
                elevation.groupShadow,
                elevation.floatShadow,
            )
        }
        for (current in PaltaAppearance.entries) {
            flip(current to PaltaAccent.Neutral)
            val before = lists()
            for (next in PaltaAccent.entries) {
                flip(current to next)
                val after = lists()
                before.indices.forEach { index ->
                    assertSame("elevation list $index on $current with $next", before[index], after[index])
                }
            }
        }
    }

    @Test
    fun scopeNestedInsideALeafIsDetected() {
        start(control = true)
        val inner = checkNotNull(instruments.controlInnerScope)
        val wrapperBefore = instruments.controlWrapperBodies
        val innerBefore = instruments.controlInnerBodies

        flip(PaltaAppearance.Graphite to PaltaAccent.Neutral)

        assertEquals("wrapper body runs after the first composition", 0, instruments.controlWrapperBodies - wrapperBefore)
        assertEquals("inner body runs", 1, instruments.controlInnerBodies - innerBefore)
        assertTrue("inner scope invalidated", recorder.invalidationsOf(inner) >= 1)
        assertTrue("inner scope entered", recorder.entriesOf(inner) >= 1)
    }

    private fun keyboardMode(f: FoundationHandles) = compose.runOnIdle {
        f.inputModes.requestInputMode(InputMode.Keyboard)
        check(f.inputModes.inputMode == InputMode.Keyboard) { "keyboard mode was not entered" }
    }

    private fun assertFoundationRendered(appearance: PaltaAppearance, accent: PaltaAccent, ringShown: Boolean) {
        val tokens = appearance.tokens
        val colors = tokens.colors
        val label = "$appearance $accent, ring ${if (ringShown) "shown" else "hidden"}"

        val plane = compose.onNodeWithTag(FloatTag).pixels()
        assertPixel("float plane fill at $label", plane, plane.width / 2, plane.height / 2, colors.raised)
        assertPixel("float plane rim at $label", plane, plane.width / 2, 0, colors.rimTop.compositeOver(colors.raised))

        val group = compose.onNodeWithTag(GroupHostTag).pixels()
        val groupBox = compose.boundsIn(GroupHostTag, GroupTag)
        val centerX = (groupBox.left + groupBox.right) / 2
        assertPixel("group fill at $label", group, centerX, (groupBox.top + groupBox.bottom) / 2, colors.group)
        val shadowed = channelDistance(group[centerX, groupBox.bottom], White) > 2
        assertEquals("groupShadow below the group plane at $label", tokens.elevation.groupShadow.isNotEmpty(), shadowed)

        val focus = compose.onNodeWithTag(FocusHostTag).pixels()
        val focusBox = compose.boundsIn(FocusHostTag, FocusTag)
        val k = (2 * compose.density.density).roundToInt().coerceAtLeast(1)
        val g = (2 * compose.density.density).roundToInt()
        val accentFocus = when (accent) {
            PaltaAccent.Neutral -> tokens.accents.neutral.focus
            PaltaAccent.Indigo -> tokens.accents.indigo.focus
            PaltaAccent.Blue -> tokens.accents.blue.focus
            PaltaAccent.Violet -> tokens.accents.violet.focus
            PaltaAccent.Amber -> tokens.accents.amber.focus
        }
        val ring = if (ringShown) accentFocus.compositeOver(White) else White
        val midY = (focusBox.top + focusBox.bottom) / 2
        assertPixel("focus ring start at $label", focus, focusBox.right + g, midY, ring)
        assertPixel("focus ring end at $label", focus, focusBox.right + g + k - 1, midY, ring)

        val press = compose.onNodeWithTag(PressTag).pixels()
        assertPixel("held control fill at $label", press, press.width / 2, press.height / 2, colors.pressed)
    }

    @Test
    fun foundationLeavesStayUntouchedAcrossFlipsAndInputModeSwitches() {
        start(foundation = true)
        val f = instruments.foundation
        compose.onNodeWithTag(PressTag).performTouchInput { down(center) }
        compose.waitForIdle()
        keyboardMode(f)
        compose.runOnIdle { f.focusRequester.requestFocus() }
        compose.waitForIdle()
        compose.onNodeWithTag(FocusTag).assertIsFocused()
        assertFoundationRendered(PaltaAppearance.Carbon, PaltaAccent.Neutral, ringShown = true)
        recorder.resetCounts()

        fiftyFlipsAndABurstToPaperIndigo()
        assertFoundationRendered(PaltaAppearance.Paper, PaltaAccent.Indigo, ringShown = true)

        compose.runOnIdle { returnToTouchMode(f.view) }
        compose.waitForIdle()
        compose.runOnIdle { check(f.inputModes.inputMode == InputMode.Touch) { "touch mode was not restored" } }
        compose.onNodeWithTag(FocusTag).assertIsFocused()
        assertFoundationRendered(PaltaAppearance.Paper, PaltaAccent.Indigo, ringShown = false)

        keyboardMode(f)
        compose.waitForIdle()
        assertFoundationRendered(PaltaAppearance.Paper, PaltaAccent.Indigo, ringShown = true)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    fun componentLeavesRedrawWithoutRecomposing() {
        start(components = true)
        repeat(50) { index -> flip(Combinations[(index + 1) % Combinations.size]) }
        flip(PaltaAppearance.Paper to PaltaAccent.Amber)

        val paper = PaltaAppearance.Paper.tokens
        val expected = listOf(
            SpinnerTag to paper.colors.inkMuted,
            MeterTag to paper.tones.warning.inkMuted,
            BadgeTag to paper.tones.warning.tint.compositeOver(White),
            FailedTag to paper.tones.danger.inkMuted,
        )
        for ((tag, color) in expected) {
            val matched = compose.onNodeWithTag(tag).pixels().countNear(color)
            assertTrue("$tag pixels in the Paper color, matched $matched", matched >= 20)
        }
        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun listLeavesRedrawWithoutRecomposing() {
        start(list = true)
        val h = instruments.list
        compose.onNodeWithTag(PressedRowTag).performTouchInput { down(center) }
        compose.waitForIdle()
        compose.runOnIdle {
            h.inputModes.requestInputMode(InputMode.Keyboard)
            check(h.inputModes.inputMode == InputMode.Keyboard) { "keyboard mode was not entered" }
        }
        compose.onNode(hasText("Screen access")).requestFocus()
        compose.waitForIdle()
        compose.onNode(hasText("Screen access")).assertIsFocused()
        recorder.resetCounts()

        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val indigo = paper.accents.indigo
        val dp = compose.density.density

        val pressed = compose.onNodeWithTag(PressedRowTag).pixels()
        assertPixel("held row fill", pressed, (8 * dp).roundToInt(), pressed.height / 2, colors.pressed)

        val focused = compose.onNodeWithTag(FocusRowTag).pixels()
        assertPixel("focus ring", focused, 4, focused.height / 2, indigo.focus.compositeOver(colors.group))
        assertPixel("plane", focused, focused.width / 2, focused.height / 2, colors.group)

        val toggle = compose.onNodeWithTag(ToggleRowTag).pixels()
        val trackStart = toggle.width - (62 * dp).roundToInt()
        assertPixel("on track", toggle, trackStart + (5 * dp).roundToInt(), toggle.height / 2, indigo.switchTrackOn, tolerance = 3)

        val row = compose.onNodeWithTag(ClickRowTag).pixels()
        assertTrue("title in inkStrong", row.countNear(colors.inkStrong) >= 20)
        val dotX = ((16 + 22) * dp).toInt()
        val dotY = ((row.height - (22 * dp).roundToInt()) / 2f + 21 * dp).toInt()
        assertPixel("status dot in Paper's success mark", row, dotX, dotY, paper.tones.success.inkMuted)

        val lines = compose.onNodeWithTag(SeparatorHostTag).pixels()
        val hairline = colors.hairline.compositeOver(White)
        val horizontal = compose.boundsIn(SeparatorHostTag, HorizontalTag)
        val vertical = compose.boundsIn(SeparatorHostTag, VerticalTag)
        assertPixel("horizontal separator", lines, horizontal.center.x, horizontal.top, hairline)
        assertPixel("vertical separator", lines, vertical.left, vertical.center.y, hairline)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun buttonAndCalloutLeavesRedrawWithoutRecomposing() {
        start(buttons = true)
        compose.onNodeWithTag(SoftButtonTag).performTouchInput { down(center) }
        compose.waitForIdle()
        recorder.resetCounts()

        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        // Each button starts 8.dp into its host; its fill shows 8.dp further in, at mid-height.
        val probe = (16 * compose.density.density).roundToInt()

        val primary = compose.onNodeWithTag(PrimaryButtonHostTag).pixels()
        assertPixel("Primary fill", primary, probe, primary.height / 2, paper.accents.indigo.accent)
        // Only inside the button: the white host around it is within a few channels of onAccent.
        val inset = (10 * compose.density.density).roundToInt()
        var ink = 0
        for (y in inset until primary.height - inset) {
            for (x in inset until primary.width - inset) {
                if (channelDistance(primary[x, y], paper.accents.indigo.onAccent) <= 2) ink++
            }
        }
        assertTrue("Primary label and icon in Paper Indigo's onAccent, matched $ink pixels", ink >= 20)

        val soft = compose.onNodeWithTag(SoftButtonHostTag).pixels()
        assertPixel("held Soft fill", soft, probe, soft.height / 2, colors.pressed)

        val callout = compose.onNodeWithTag(CalloutTag).pixels()
        assertTrue("Warning badge in Paper's tint", callout.countNear(paper.tones.warning.tint) >= 20)
        assertTrue("Warning glyph in Paper's mark", callout.countNear(paper.tones.warning.inkMuted) >= 20)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun pageHeaderAndScreenLeavesRedrawWithoutRecomposing() {
        start(screens = true) {
            // Half of the 38.sp title's height past its 4.dp anchor.
            val density = compose.density
            val crossing = with(density) { 4.dp.roundToPx() + ceil(38.sp.toPx()) / 2f }
            compose.runOnIdle { instruments.screens.crossing.dispatchRawDelta(crossing) }
            nextFrame()
        }
        fiftyFlipsAndABurstToPaperIndigo()

        val colors = PaltaAppearance.Paper.tokens.colors
        val halfGroup = colors.group.copy(alpha = 0.5f).compositeOver(colors.base)

        val header = compose.onNodeWithTag(HeaderTag).pixels()
        assertPixel("header surface at half scroll", header, 2, header.height / 2, halfGroup)
        val hairline = colors.hairline.copy(alpha = colors.hairline.alpha * 0.5f).compositeOver(halfGroup)
        assertPixel("header hairline at half scroll", header, 2, header.height - 1, hairline)

        val bottom = (6 * compose.density.density).roundToInt()
        val rest = compose.onNodeWithTag(ScreenRestTag).pixels()
        assertPixel("header surface of the screen at rest", rest, 2, 2, colors.base)
        assertPixel("bottom bar over content", rest, rest.width / 2, rest.height - bottom, colors.group)
        // Between the 56.dp header and the first row, so the rows' own inkStrong titles cannot stand in for it.
        val dp = compose.density.density
        val band = (56 * dp).roundToInt() until (110 * dp).roundToInt()
        val ink = band.sumOf { y -> (0 until rest.width).count { x -> channelDistance(rest[x, y], colors.inkStrong) <= 2 } }
        assertTrue("large title in Paper's inkStrong, matched $ink pixels", ink >= 20)

        val crossing = compose.onNodeWithTag(ScreenCrossingTag).pixels()
        assertPixel("header surface of the screen at the crossing", crossing, 2, 2, colors.group)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun switchAndSegmentedLeavesRedrawWithoutRecomposing() {
        start(switches = true)
        repeat(50) { index -> flip(Combinations[(index + 1) % Combinations.size]) }
        flip(PaltaAppearance.Paper to PaltaAccent.Indigo)

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val trackOn = paper.accents.indigo.switchTrackOn
        val dp = compose.density.density
        fun px(value: Float) = (value * dp).toInt()

        // 5.dp in from the end the thumb is away from.
        val on = compose.onNodeWithTag(SwitchOnTag).pixels()
        assertPixel("on track", on, px(5f), on.height / 2, trackOn, tolerance = 3)
        val off = compose.onNodeWithTag(SwitchOffTag).pixels()
        assertPixel("off track", off, px(41f), off.height / 2, colors.switchOff, tolerance = 3)
        val ring = colors.switchOffEdge.compositeOver(colors.switchOff)
        for (y in 0 until 3) assertPixel("off track ring ${y}px down", off, px(23f), y, ring, tolerance = 3)
        val loading = compose.onNodeWithTag(SwitchLoadingTag).pixels()
        assertPixel("loading track", loading, px(41f), loading.height / 2, lerp(colors.switchOff, trackOn, 0.55f), tolerance = 3)

        val segmented = compose.onNodeWithTag(SegmentedTag).pixels()
        val containers = compose.rectIn(SegmentedTag, compose.segment(SegmentedTag, "Containers"))
        val system = compose.rectIn(SegmentedTag, compose.segment(SegmentedTag, "System"))
        assertPixel("thumb under Containers", segmented, containers.left + px(6f), containers.center.y, colors.thumb, tolerance = 3)
        assertPixel("track in the end padding", segmented, system.right + px(2f), system.center.y, colors.track, tolerance = 3)
        val containersLabel = compose.rectIn(SegmentedTag, compose.segmentLabel(SegmentedTag, "Containers"))
        assertInk("Containers label in Paper's inkStrong", segmented, containersLabel, colors.thumb, colors.inkStrong)
        val statusLabel = compose.rectIn(SegmentedTag, compose.segmentLabel(SegmentedTag, "Status"))
        assertInk("Status label in Paper's inkMuted", segmented, statusLabel, colors.track, colors.inkMuted)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun checkboxAndThumbnailRowsRedrawWithoutRecomposing() {
        start(checkboxes = true)
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val trackOn = paper.accents.indigo.switchTrackOn
        val dp = compose.density.density
        fun checkbox(tag: String): CheckboxProbe {
            val pixels = compose.onNodeWithTag(tag).pixels()
            return CheckboxProbe(pixels, IntRect(0, 0, pixels.width, pixels.height), dp)
        }

        val on = checkbox(CheckboxOnTag)
        assertColor("checked fill", on.fill, trackOn)
        assertColor("check mark", on.mark, colors.switchThumb)
        assertColor("unchecked ring", checkbox(CheckboxOffTag).ring, colors.borderFocus.compositeOver(White))
        val loading = checkbox(CheckboxLoadingTag)
        assertInk("loading spinner", loading.pixels, loading.spinner, White, colors.inkMuted, tolerance = 8)

        val selected = checkbox(SelectedRowTag)
        assertColor("selected fill", selected.fill, trackOn)
        val row = selected.pixels
        val start = (16 * dp).roundToInt()
        assertPixel("thumbnail backing", row, start + (20 * dp).roundToInt(), row.height / 2, colors.control)
        assertPixel("thumbnail edge", row, start + 1, row.height / 2, colors.hairline.compositeOver(colors.control))

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun radioListLeavesRedrawWithoutRecomposing() {
        start(radioList = true)
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val group = colors.group
        val trackOn = paper.accents.indigo.switchTrackOn
        val pixels = compose.onNodeWithTag(RadioListTag).pixels()
        fun row(label: String) = compose.rectIn(RadioListTag, compose.segment(RadioListTag, label))
        fun circle(label: String) = RadioProbe(pixels, row(label), compose.density.density)
        fun text(label: String) = compose.rectIn(RadioListTag, compose.segmentLabel(RadioListTag, label))

        val on = circle("HDMI 1")
        assertColor("selected fill", on.fill, trackOn)
        assertColor("selected dot", on.dot, colors.switchThumb)
        assertColor("unselected ring", circle("Optical").ring, colors.borderFocus.compositeOver(group))
        assertColor("disabled fill", circle("Stereo").fill, lerp(trackOn, group, 0.6f))
        assertInk("title", pixels, text("HDMI 1"), group, colors.inkStrong)
        assertInk("detail", pixels, text("Fixed volume"), group, colors.inkMuted)
        assertInk("disabled title", pixels, text("Surround"), group, colors.inkFaint)
        val optical = row("Optical")
        assertPixel("hairline between options", pixels, optical.center.x, optical.top, colors.hairline.compositeOver(group))

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun sliderLeavesRedrawWithoutRecomposing() {
        start(sliders = true)
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val group = colors.group
        val trackOn = paper.accents.indigo.switchTrackOn
        val pixels = compose.onNodeWithTag(SlidersTag).pixels()
        fun slider(label: String, startDp: Float) = SliderProbe(
            pixels, compose.rectIn(SlidersTag, compose.onNodeWithContentDescription(label)), compose.density.density, startDp,
        )
        fun assertText(text: String, ink: Color) =
            assertInk(text, pixels, compose.textBoundsIn(SlidersTag, text), group, ink)

        val volume = slider("Volume", 54f)
        val middle = volume.length / 2
        assertColor("fill", volume.at(middle / 2), trackOn)
        assertColor("track", volume.at(middle * 1.5f), colors.meterTrack.compositeOver(group))
        assertColor("thumb", volume.at(middle), colors.switchThumb)
        assertColor("thumb's outline", volume.at(middle, -11.2f), trackOn)
        assertText("Volume", colors.inkStrong)

        val brightness = slider("Brightness", 16f)
        assertColor("outline with no value", brightness.at(40f, -2.65f), colors.inkMuted)
        assertColor("inside the outline", brightness.at(40f), group)
        assertText("Unknown", colors.inkMuted)

        val faded = trackOn.copy(alpha = 0.4f).compositeOver(group)
        assertColor("disabled fill", slider("Night ceiling", 16f).at(40f), faded)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone)
    fun navTabsLeavesRedrawWithoutRecomposing() {
        start(navTabs = true)
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val indigo = paper.accents.indigo
        val dp = compose.density.density
        fun px(value: Float) = (value * dp).roundToInt()
        fun cell(host: String, tab: MediaTab) =
            compose.rectIn(host, compose.onNode(isTab(tab) and hasAnyAncestor(hasTestTag(host))))
        fun cellTop(host: String) = cell(host, MediaTab.Tvs).top
        for ((host, fill) in listOf(DockedTabsTag to colors.group, FloatingTabsTag to colors.raised)) {
            val pixels = compose.onNodeWithTag(host).pixels()
            fun text(tab: MediaTab) = compose.rectIn(
                host,
                compose.onNode(
                    hasText(tab.label) and SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult) and
                        hasAnyAncestor(hasTestTag(host)),
                    useUnmergedTree = true,
                ),
            )
            val content = cell(host, MediaTab.Content)
            val pill = indigo.accentSoft.compositeOver(fill)
            assertPixel("$host pill", pixels, content.left + px(4f), content.center.y, pill, tolerance = 3)
            assertPixel("$host fill", pixels, cell(host, MediaTab.Tvs).left + px(4f), content.center.y, fill, tolerance = 3)
            val middle = content.center.x
            val icon = IntRect(middle - px(11f), content.top + px(7f), middle + px(11f), content.top + px(29f))
            assertInk("$host selected icon", pixels, icon, pill, indigo.accent)
            assertInk("$host selected label", pixels, text(MediaTab.Content), pill, colors.inkStrong)
            assertInk("$host label", pixels, text(MediaTab.Tvs), fill, colors.inkMuted)
        }

        val docked = compose.onNodeWithTag(DockedTabsTag).pixels()
        assertPixel("docked hairline", docked, 2, cellTop(DockedTabsTag) - px(8f), colors.hairline.compositeOver(colors.group), tolerance = 3)
        // On the rows' start edge, clear of their text: a fade left on a dark base would show at once.
        val floating = compose.onNodeWithTag(FloatingTabsTag).pixels()
        val dock = cellTop(FloatingTabsTag) - px(6f)
        assertPixel("fade above the dock", floating, px(22f), dock - px(4f), lerp(colors.group, colors.base, 0.37f), tolerance = 8)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    /** The top edge of the cell centered [cellCenterDp] dp from the start of [box]: [rows] px of [edge]. */
    private fun assertCellEdge(label: String, pixels: Pixels, box: IntRect, cellCenterDp: Float, rows: Int, edge: Color) {
        val x = box.left + (cellCenterDp * compose.density.density).roundToInt()
        assertColumn(label, pixels, x, box.top, rows, edge)
    }

    @Test
    @Config(qualifiers = Phone)
    fun inputLeafRecomposesAtMostOncePerFlipAndTheRowBesideItNever() {
        start(inputs = true)
        recorder.resetCounts()
        repeat(50) { index -> flip(Combinations[(index + 1) % Combinations.size]) }
        flip(PaltaAppearance.Paper to PaltaAccent.Indigo)
        val flips = 51

        val colors = PaltaAppearance.Paper.tokens.colors
        val field = colors.field.compositeOver(White)
        val muted = colors.inkMuted.compositeOver(field)
        val dp = compose.density.density
        fun px(value: Float) = (value * dp).roundToInt()
        val host = compose.onNodeWithTag(InputHostTag).pixels()
        val well = compose.boundsIn(InputHostTag, InputTag)
        assertPixel("well fill", host, well.right - px(20f), well.center.y, field)
        assertColumn("rest edge", host, well.center.x, well.top, 3, colors.border.compositeOver(field))
        assertPixel("fill under the edge", host, well.center.x, well.top + 3, field)
        assertInk("leading icon", host, IntRect(well.left + px(14f), well.top + px(14f), well.left + px(34f), well.bottom - px(14f)), field, muted)
        assertInk("placeholder", host, IntRect(well.left + px(44f), well.center.y - px(6f), well.left + px(140f), well.center.y + px(6f)), field, muted)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
        assertTrue("expected Input scopes to be recorded", recorder.sideScopeCount > 0)
        assertTrue(
            "an Input scope recomposed ${recorder.mostSideEntries} times over $flips flips",
            recorder.mostSideEntries <= flips,
        )
    }

    @Test
    @Config(qualifiers = Phone)
    fun fieldAndCodeInputLeavesRedrawWithoutRecomposing() {
        start(codeInputs = true) {
            compose.onNodeWithTag(CodeFocusedTag).requestFocus()
            compose.waitForIdle()
            compose.onNodeWithTag(CodeFocusedTag).assertIsFocused()
        }
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val colors = paper.colors
        val field = colors.field.compositeOver(White)
        val danger = paper.tones.danger.ink.compositeOver(White)
        val dp = compose.density.density
        fun px(value: Float) = (value * dp).roundToInt()
        val line = with(compose.density) { 18.sp.toPx() }.roundToInt()

        val withError = compose.onNodeWithTag(CodeFieldHostTag).pixels()
        assertInk("label with an error", withError, IntRect(px(8f), px(8f), withError.width - px(8f), px(8f) + line), White, danger)
        val code = compose.rectIn(CodeFieldHostTag, compose.onNode(hasHint("6-digit code")))
        val errorText = compose.rectIn(CodeFieldHostTag, compose.onNode(hasText(CodeError), useUnmergedTree = true))
        assertInk("error text", withError, errorText, White, danger)
        assertInk("error icon", withError, IntRect(px(8f), errorText.top, px(24f), errorText.top + line), White, danger)
        for (i in 0 until 6) {
            assertCellEdge("invalid cell $i", withError, code, i * 44f + 18f, 4, paper.tones.danger.solid.compositeOver(field))
        }

        val focused = compose.onNodeWithTag(CodeFocusedHostTag).pixels()
        val cells = compose.boundsIn(CodeFocusedHostTag, CodeFocusedTag)
        assertCellEdge("active cell lift", focused, cells, 3 * 44f + 18f, 4, colors.borderFocus.compositeOver(field))
        assertCellEdge("cell 0 edge", focused, cells, 18f, 3, colors.border.compositeOver(field))
        assertPixel("cell 0 fill under the edge", focused, cells.left + px(18f), cells.top + 3, field)
        assertInk("digit in cell 0", focused, IntRect(cells.left + px(6f), cells.top + px(8f), cells.left + px(30f), cells.bottom - px(8f)), field, colors.inkStrong)
        assertPixel("caret in the active cell", focused, cells.left + px(3 * 44f + 18f), cells.center.y, colors.inkStrong, tolerance = 3)

        assertEquals("leaf scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("leaf scope entries", 0, recorder.leafEntries)
    }

    // Set before startOverlay composes it; the lambda below reads it once per composition.
    private var overlayContent: @Composable () -> Unit = {}

    // One instance for the whole run, as [content].
    private val overlayLeaves: @Composable () -> Unit = {
        recorder.beginLeaves()
        overlayContent()
        recorder.endLeaves()
    }

    /** Composes [leaves] with an overlay open, runs [beforeSettle], then counts from there on. */
    private fun startOverlay(leaves: @Composable () -> Unit, beforeSettle: () -> Unit) {
        overlayContent = leaves
        // The overlay window composes after the content lambda returns.
        recorder.recordUntilSettled = true
        compose.waitForIdle()
        handles = observeCompositions(recorder)
        compose.setContent {
            if (ready) PaltaTheme(appearance, accent, overlayLeaves)
        }
        compose.runOnIdle { ready = true }
        compose.waitForIdle()
        beforeSettle()
        recorder.settle()
        assertTrue("overlay scopes recorded: ${recorder.leafScopeCount}", recorder.leafScopeCount >= 6)
        recorder.resetCounts()
    }

    @Test
    @Config(qualifiers = Phone412)
    fun alertDialogRedrawsWithoutRecomposing() {
        val h = OverlayHandles()
        startOverlay({ OverlayPage(h) { SpecimenDialog(AlertSpecimen.Restart, true, h) } }) {
            compose.onNodeWithText("Restart").performTouchInput { down(center) }
            compose.waitForIdle()
        }
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val plane = compose.onNodeWithTag(PlaneTag).pixels()
        val dp = compose.density.density
        assertPixel("plane fill above the title", plane, plane.width / 2, (12 * dp).roundToInt(), paper.colors.raised)
        val confirm = compose.rectIn(PlaneTag, compose.onNodeWithText("Restart"))
        assertPixel(
            "held confirm fill", plane, confirm.left + (8 * dp).roundToInt(), confirm.center.y,
            paper.accents.indigo.actionPressed,
        )
        assertEquals("overlay scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("overlay scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun dropdownMenuRedrawsWithoutRecomposing() {
        val h = OverlayHandles()
        var anchor by mutableStateOf(Rect.Zero)
        startOverlay(
            {
                OverlayPage(h) {
                    MenuTrigger(356.dp, 32.dp, 40.dp, 40.dp) { anchor = it }
                    SpecimenMenu(MenuSpecimen.Actions, true, anchor, h)
                }
            },
        ) {
            compose.onNodeWithTag("Copy address").performTouchInput { down(center) }
            // Inside the plane's scroll container the press waits out the tap timeout.
            compose.mainClock.advanceTimeBy(200)
            compose.runOnIdle {
                h.inputModes.requestInputMode(InputMode.Keyboard)
                check(h.inputModes.inputMode == InputMode.Keyboard)
            }
            compose.onNodeWithTag("Save logs").requestFocus()
            compose.waitForIdle()
        }
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val raised = paper.colors.raised
        val plane = compose.onNodeWithTag(PlaneTag).pixels()
        val pressed = compose.rectIn(PlaneTag, compose.onNodeWithTag("Copy address"))
        assertPixel(
            "held item fill", plane, pressed.right - (4 * compose.density.density).roundToInt(), pressed.center.y,
            paper.colors.pressed.compositeOver(raised),
        )
        val focused = compose.rectIn(PlaneTag, compose.onNodeWithTag("Save logs"))
        assertPixel("focused item ring", plane, focused.left + 1, focused.center.y, paper.accents.indigo.focus.compositeOver(raised))
        assertEquals("menu scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("menu scope entries", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetRedrawsWithoutRecomposingWhileHeldDraggedAndLifted() {
        val h = OverlayHandles()
        startOverlay({ OverlayPage(h) { SpecimenSheet(SheetSpecimen.Container, true, h) } }) {
            val restart = compose.onNodeWithText("Restart").fetchSemanticsNode().boundsInRoot.center
            val plane = compose.onNodeWithTag(PlaneTag).fetchSemanticsNode().boundsInRoot
            val slop = ViewConfiguration.get(h.host.context).scaledTouchSlop.toFloat()
            compose.dialogRoot().performTouchInput {
                down(0, restart)
                down(1, Offset(plane.center.x, plane.top + 12.dp.toPx()))
                moveBy(1, Offset(0f, slop + 40.dp.toPx()))
            }
            compose.waitForIdle()
        }
        fiftyFlipsAndABurstToPaperIndigo()

        val paper = PaltaAppearance.Paper.tokens
        val plane = compose.onNodeWithTag(PlaneTag).pixels()
        val dp = compose.density.density
        assertPixel("plane fill beside the handle", plane, plane.width / 4, (12 * dp).roundToInt(), paper.colors.raised)
        assertEquals("sheet scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("sheet scope entries", 0, recorder.leafEntries)

        recorder.resetCounts()
        for (step in 0..(16 * dp).roundToInt()) {
            compose.runOnIdle { dispatchNavInsets(h.window.decorView, GestureNav.copy(ime = (step / dp).dp)) }
            compose.waitForIdle()
        }
        assertEquals("sheet scope invalidations over the keyboard sweep", 0, recorder.leafInvalidations)
        assertEquals("sheet scope entries over the keyboard sweep", 0, recorder.leafEntries)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun toastRedrawsWithoutRecomposing() {
        val state = ToastHostState()
        startOverlay({ Box(Modifier.fillMaxSize()) { ToastHost(state, Modifier.fillMaxSize()) } }) {
            compose.runOnIdle { state.show(SuccessMessage, PaltaTone.Success, 60_000L) }
            compose.waitForIdle()
        }
        fiftyFlipsAndABurstToPaperIndigo()

        val plane = compose.onNodeWithText(SuccessMessage).pixels()
        val mark = expectedMark(PaltaAppearance.Paper, PaltaTone.Success)
        var marks = 0
        for (y in 0 until plane.height) for (x in 0 until plane.width) if (channelDistance(plane[x, y], mark) <= 3) marks++
        assertTrue("Paper success icon pixels: $marks", marks >= 20)
        assertEquals("toast scope invalidations", 0, recorder.leafInvalidations)
        assertEquals("toast scope entries", 0, recorder.leafEntries)
    }
}
