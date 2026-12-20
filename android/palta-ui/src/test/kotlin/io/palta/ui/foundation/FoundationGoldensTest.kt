package io.palta.ui.foundation

import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private fun goldenPath(name: String): String = "src/test/screenshots/$name.png"

private enum class Group(val key: String, val title: String) {
    Radii("radii", "Radii"),
    Asymmetric("asymmetric", "Asymmetric and pill"),
    Rim("rim", "Rim"),
    Elevation("elevation", "Elevation"),
    Press("press", "Press"),
    Focus("focus", "Focus"),
}

private val PressTags = listOf("press-plate", "press-compact", "press-icon", "press-row")

private enum class FocusTarget(val key: String) { Control("control"), Row("row"), Segment("segment"), Field("field_danger") }

/** Focus requesters of the focus group, one per target. */
private class FocusTargets {
    val requesters = FocusTarget.entries.associateWith { FocusRequester() }
    lateinit var inputModes: InputModeManager
}

@Composable
private fun Page(group: Group, targets: FocusTargets) {
    val colors = PaltaTheme.colors
    val typography = PaltaTheme.typography
    Column(Modifier.fillMaxSize().drawBehind { drawRect(colors.base) }.padding(16.dp)) {
        BasicText(group.title, style = typography.secondaryStrong, color = { colors.inkMuted })
        Spacer(Modifier.height(12.dp))
        when (group) {
            Group.Radii -> RadiiGroup()
            Group.Asymmetric -> AsymmetricGroup()
            Group.Rim -> RimGroup()
            Group.Elevation -> ElevationGroup()
            Group.Press -> PressGroup()
            Group.Focus -> FocusGroup(targets)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun RadiiGroup() {
    val shapes = PaltaTheme.shapes
    val radii = listOf(
        shapes.inner, shapes.switchTrack, shapes.control, shapes.menuItem, shapes.plane, shapes.toast, shapes.floating,
    )
    FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        for (radius in radii) RadiusSpecimen(radius)
    }
}

/** A squircle fill with the circular rounded rect of the same radius stroked over it. */
@Composable
private fun RadiusSpecimen(radius: Dp) {
    val colors = PaltaTheme.colors
    val shape = remember(radius) { SquircleShape(radius) }
    Box(
        Modifier
            .size(96.dp)
            .squircleSurface(shape, color = { colors.group })
            .drawWithContent {
                drawContent()
                val half = 0.5f
                drawRoundRect(
                    color = colors.inkFaint,
                    topLeft = Offset(half, half),
                    size = Size(size.width - 2 * half, size.height - 2 * half),
                    cornerRadius = CornerRadius(radius.toPx() - half),
                    style = Stroke(width = 1f),
                )
            },
    )
}

@Composable
private fun AsymmetricGroup() {
    val colors = PaltaTheme.colors
    val sheet = SquircleShape(28.dp, 28.dp, 17.8.dp, 17.8.dp)
    val footer = SquircleShape(14.dp, 14.dp, 14.dp, max(14.dp, 17.8.dp - 20.dp))
    val startOnly = SquircleShape(28.dp, 6.dp, 6.dp, 6.dp)
    val pill = SquircleShape(12.dp)
    val clampedPill = SquircleShape(40.dp)
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.fillMaxWidth().height(120.dp).squircleSurface(sheet, color = { colors.group }))
        Box(Modifier.size(160.dp, 48.dp).squircleSurface(footer, color = { colors.control }, shadow = { controlEdge }))
        Box(Modifier.size(160.dp, 96.dp).squircleSurface(startOnly, color = { colors.group }))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(96.dp, 24.dp).squircleSurface(pill, color = { colors.control }, shadow = { controlEdge }))
            Box(Modifier.size(96.dp, 24.dp).squircleSurface(clampedPill, color = { colors.control }, shadow = { controlEdge }))
        }
    }
}

@Composable
private fun RimGroup() {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.floating)
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        repeat(3) {
            Box(Modifier.size(200.dp, 120.dp).squircleSurface(shape, color = { colors.raised }).specularRim(shape))
        }
    }
}

@Composable
private fun ElevationGroup() {
    val colors = PaltaTheme.colors
    val shapes = PaltaTheme.shapes
    val control = SquircleShape(shapes.control)
    val segment = SquircleShape(shapes.inner)
    val switchTrack = SquircleShape(shapes.switchTrack)
    val switchThumb = SquircleShape(10.dp)
    val group = SquircleShape(shapes.plane)
    val floating = SquircleShape(shapes.floating)
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Box(Modifier.size(160.dp, 48.dp).squircleSurface(control, color = { colors.control }, shadow = { controlEdge }))
        Box(Modifier.size(160.dp, 48.dp).squircleSurface(control, color = { colors.accent }, shadow = { plateEdge }))
        Box(Modifier.size(200.dp, 40.dp).squircleSurface(control, color = { colors.track }).padding(4.dp)) {
            Box(Modifier.size(96.dp, 32.dp).squircleSurface(segment, color = { colors.thumb }, shadow = { thumbShadow }))
        }
        Box(Modifier.size(46.dp, 26.dp).squircleSurface(switchTrack, color = { colors.switchOff }).padding(3.dp)) {
            Box(Modifier.size(20.dp).squircleSurface(switchThumb, color = { colors.switchThumb }, shadow = { switchThumbShadow }))
        }
        Box(Modifier.size(200.dp, 64.dp).squircleSurface(group, color = { colors.group }, shadow = { groupShadow }))
        Box(
            Modifier
                .size(200.dp, 96.dp)
                .squircleSurface(floating, color = { colors.raised }, shadow = { floatShadow })
                .specularRim(floating),
        )
    }
}

@Composable
private fun PressGroup() {
    val colors = PaltaTheme.colors
    val shapes = PaltaTheme.shapes
    val control = SquircleShape(shapes.control)
    val plane = SquircleShape(shapes.plane)
    val typography = PaltaTheme.typography
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        val plateSource = remember { MutableInteractionSource() }
        val plate = rememberPaltaPressState()
        Box(
            Modifier
                .testTag(PressTags[0])
                .fillMaxWidth()
                .height(48.dp)
                .pressFeedback(plateSource, plate, pressedScale = 0.985f)
                .squircleSurface(control, color = { lerp(colors.accent, colors.actionPressed, plate.progress) }, shadow = { plateEdge })
                .clickable(interactionSource = plateSource, indication = null) {},
        )
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            val compactSource = remember { MutableInteractionSource() }
            val compact = rememberPaltaPressState()
            Box(
                Modifier
                    .testTag(PressTags[1])
                    .size(120.dp, 48.dp)
                    .pressFeedback(compactSource, compact, pressedScale = 0.97f)
                    .squircleSurface(control, color = { lerp(colors.control, colors.pressed, compact.progress) }, shadow = { controlEdge })
                    .clickable(interactionSource = compactSource, indication = null) {},
            )
            val iconSource = remember { MutableInteractionSource() }
            val icon = rememberPaltaPressState()
            Box(
                Modifier
                    .testTag(PressTags[2])
                    .size(40.dp)
                    .pressFeedback(iconSource, icon, pressedScale = 0.94f)
                    .squircleSurface(control, color = { lerp(colors.control, colors.pressed, icon.progress) }, shadow = { controlEdge })
                    .clickable(interactionSource = iconSource, indication = null) {},
                contentAlignment = Alignment.Center,
            ) {
                PaltaIcon(PaltaIcons.Settings, null)
            }
        }
        val rowSource = remember { MutableInteractionSource() }
        val row = rememberPaltaPressState()
        Box(Modifier.fillMaxWidth().squircleSurface(plane, color = { colors.group })) {
            Box(
                Modifier
                    .testTag(PressTags[3])
                    .fillMaxWidth()
                    .height(64.dp)
                    .pressFeedback(rowSource, row)
                    .squircleSurface(plane, color = { colors.pressed.copy(alpha = colors.pressed.alpha * row.progress) })
                    .clickable(interactionSource = rowSource, indication = null) {}
                    .padding(horizontal = 16.dp),
                contentAlignment = Alignment.CenterStart,
            ) {
                BasicText("Row", style = typography.body, color = { colors.inkStrong })
            }
        }
    }
}

@Composable
private fun FocusGroup(targets: FocusTargets) {
    targets.inputModes = LocalInputModeManager.current
    val colors = PaltaTheme.colors
    val shapes = PaltaTheme.shapes
    val control = SquircleShape(shapes.control)
    val plane = SquircleShape(shapes.plane)
    val segment = SquircleShape(shapes.inner)
    val typography = PaltaTheme.typography
    fun requester(target: FocusTarget) = targets.requesters.getValue(target)
    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        val controlSource = remember { MutableInteractionSource() }
        Box(
            Modifier
                .size(120.dp, 48.dp)
                .focusRing(controlSource, control)
                .squircleSurface(control, color = { colors.control }, shadow = { controlEdge })
                .focusRequester(requester(FocusTarget.Control))
                .clickable(interactionSource = controlSource, indication = null) {},
        )
        val rowSource = remember { MutableInteractionSource() }
        Box(Modifier.fillMaxWidth().squircleSurface(plane, color = { colors.group })) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(64.dp)
                    .focusRing(rowSource, plane, PaltaFocusRingPlacement.Inner)
                    .focusRequester(requester(FocusTarget.Row))
                    .clickable(interactionSource = rowSource, indication = null) {}
                    .padding(horizontal = 16.dp),
                contentAlignment = Alignment.CenterStart,
            ) {
                BasicText("Row", style = typography.body, color = { colors.inkStrong })
            }
        }
        val segmentSource = remember { MutableInteractionSource() }
        Row(Modifier.size(200.dp, 40.dp).squircleSurface(control, color = { colors.track }).padding(4.dp)) {
            Box(
                Modifier
                    .size(96.dp, 32.dp)
                    .focusRing(segmentSource, segment, PaltaFocusRingPlacement.Inner)
                    .squircleSurface(segment, color = { colors.thumb }, shadow = { thumbShadow })
                    .focusRequester(requester(FocusTarget.Segment))
                    .clickable(interactionSource = segmentSource, indication = null) {},
            )
        }
        val fieldSource = remember { MutableInteractionSource() }
        Box(
            Modifier
                .size(200.dp, 48.dp)
                .focusRing(fieldSource, control, danger = true)
                .squircleSurface(control, color = { colors.field })
                .focusRequester(requester(FocusTarget.Field))
                .focusable(interactionSource = fieldSource),
        )
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = "w392dp-h872dp-440dpi")
class FoundationGoldensTest {
    @get:Rule val compose = createComposeRule()

    private val targets = FocusTargets()
    private var group by mutableStateOf(Group.Radii)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var fontScale by mutableFloatStateOf(1f)
    private var started = false

    /** Shows one page; the content is set once per test and later pages only change its state. */
    private fun show(
        page: Group,
        look: PaltaAppearance,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        scale: Float = 1f,
    ) {
        if (!started) {
            group = page
            appearance = look
            direction = layoutDirection
            fontScale = scale
            compose.setContent {
                val density = LocalDensity.current
                CompositionLocalProvider(
                    LocalLayoutDirection provides direction,
                    LocalDensity provides Density(density.density, fontScale),
                ) {
                    PaltaTheme(appearance) { Page(group, targets) }
                }
            }
            started = true
        } else {
            compose.runOnIdle {
                group = page
                appearance = look
                direction = layoutDirection
                fontScale = scale
            }
        }
        compose.waitForIdle()
    }

    private fun capture(name: String) = compose.onRoot().captureRoboImage(goldenPath(name))

    private fun golden(
        page: Group,
        look: PaltaAppearance,
        variant: String = look.name.lowercase(),
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        scale: Float = 1f,
    ) {
        show(page, look, layoutDirection, scale)
        capture("foundation_${page.key}_$variant")
    }

    private fun pressed(look: PaltaAppearance) {
        show(Group.Press, look)
        val origin = compose.onRoot().fetchSemanticsNode().boundsInRoot.topLeft
        val centers = PressTags.map { compose.onNodeWithTag(it).fetchSemanticsNode().boundsInRoot.center - origin }
        compose.onRoot().performTouchInput { centers.forEachIndexed { pointer, center -> down(pointer, center) } }
        compose.waitForIdle()
        capture("foundation_press_${look.name.lowercase()}_pressed")
        compose.onRoot().performTouchInput { centers.indices.forEach { up(it) } }
    }

    private fun focused(look: PaltaAppearance) {
        show(Group.Focus, look)
        compose.runOnIdle {
            targets.inputModes.requestInputMode(InputMode.Keyboard)
            check(targets.inputModes.inputMode == InputMode.Keyboard) { "keyboard mode was not entered" }
        }
        for (target in FocusTarget.entries) {
            compose.runOnIdle { targets.requesters.getValue(target).requestFocus() }
            compose.waitForIdle()
            capture("foundation_focus_${look.name.lowercase()}_${target.key}")
        }
    }

    private fun everyAppearance(page: Group) {
        for (look in PaltaAppearance.entries) golden(page, look)
    }

    @Test fun radii() = everyAppearance(Group.Radii)

    @Test fun asymmetric() = everyAppearance(Group.Asymmetric)

    @Test fun rim() = everyAppearance(Group.Rim)

    @Test fun elevation() = everyAppearance(Group.Elevation)

    @Test fun press() = everyAppearance(Group.Press)

    @Test fun focus() = everyAppearance(Group.Focus)

    @Test
    fun rtl() {
        golden(Group.Radii, PaltaAppearance.Carbon, "carbon_rtl", LayoutDirection.Rtl)
        golden(Group.Asymmetric, PaltaAppearance.Carbon, "carbon_rtl", LayoutDirection.Rtl)
    }

    @Test
    @Config(qualifiers = "w320dp-h872dp-440dpi")
    fun everyGroupAt320dp() {
        for (page in Group.entries) golden(page, PaltaAppearance.Carbon, "carbon_w320")
    }

    @Test
    fun everyGroupAtFontScaleTwo() {
        for (page in Group.entries) golden(page, PaltaAppearance.Carbon, "carbon_font_scale_2", scale = 2f)
    }

    @Test fun pressHeldCarbon() = pressed(PaltaAppearance.Carbon)

    @Test fun pressHeldGraphite() = pressed(PaltaAppearance.Graphite)

    @Test fun pressHeldPaper() = pressed(PaltaAppearance.Paper)

    @Test fun focusedCarbon() = focused(PaltaAppearance.Carbon)

    @Test fun focusedGraphite() = focused(PaltaAppearance.Graphite)

    @Test fun focusedPaper() = focused(PaltaAppearance.Paper)
}
