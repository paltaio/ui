package io.palta.ui.gallery

import android.content.pm.ApplicationInfo
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import androidx.compose.ui.unit.sp
import io.palta.ui.components.NavTabsStyle
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.pressFeedback
import io.palta.ui.foundation.rememberPaltaPressState
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaFontUi
import io.palta.ui.theme.PaltaTheme

private val Title = TextStyle(
    fontFamily = PaltaFontUi,
    fontSize = 16.sp,
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val route = intent.getStringExtra("route") ?: "boxes"
        val corners = CornerMode.entries.firstOrNull { it.key == intent.getStringExtra("corners") } ?: CornerMode.Squircle
        fun flag(name: String, default: Boolean = false) =
            intent.getStringExtra(name)?.toBooleanStrictOrNull() ?: intent.getBooleanExtra(name, default)
        val jank = flag("jank")
        val appearance = PaltaAppearance.entries.firstOrNull {
            it.name.equals(intent.getStringExtra("appearance"), ignoreCase = true)
        } ?: PaltaAppearance.Carbon
        val accent = PaltaAccent.entries.firstOrNull {
            it.name.equals(intent.getStringExtra("accent"), ignoreCase = true)
        } ?: PaltaAccent.Neutral
        val rtl = flag("rtl")
        val largeTitle = flag("largetitle", true)
        val bottomBar = flag("bottombar", true)
        val scroll = intent.getStringExtra("scroll")?.toIntOrNull() ?: intent.getIntExtra("scroll", 0)
        val busy = flag("busy")
        val open = intent.getStringExtra("open")
        val debug = applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0
        val drag = if (debug) {
            intent.getStringExtra("drag")?.toIntOrNull() ?: intent.getIntExtra("drag", 0)
        } else 0
        val ime = flag("ime")
        val toast = intent.getStringExtra("toast")
        val navStyle = NavTabsStyle.entries.firstOrNull {
            it.name.equals(intent.getStringExtra("navStyle"), ignoreCase = true)
        } ?: NavTabsStyle.Docked
        val tab = MediaTab.entries.firstOrNull {
            it.name.equals(intent.getStringExtra("tab"), ignoreCase = true)
        } ?: MediaTab.Tvs
        val back = if (debug) {
            val progress = intent.getStringExtra("back")?.toIntOrNull() ?: intent.getIntExtra("back", -1)
            progress.takeIf { it in 0..100 }
        } else null
        setBarAppearance(appearance)
        setContent {
            var current by remember { mutableStateOf(appearance) }
            var currentAccent by remember { mutableStateOf(accent) }
            PaltaTheme(current, currentAccent) {
                val colors = PaltaTheme.colors
                val direction = if (rtl) LayoutDirection.Rtl else LayoutDirection.Ltr
                if (route == "overlays" || route == "sheet" || route == "toast" ||
                    route == "boxes" || route == "detail" || route == "page-header" ||
                    route == "settings" || route == "kit" || route == "squircle-ab" ||
                    route == "media" || route == "controls"
                ) {
                    CompositionLocalProvider(LocalLayoutDirection provides direction) {
                        when (route) {
                            "overlays" -> OverlayRoute(open, back)
                            "sheet" -> SheetRoute(open, ime, drag, back)
                            "toast" -> ToastRoute(toast)
                            "page-header" -> PageHeaderRoute()
                            "media" -> MediaRoute(navStyle, tab)
                            "controls" -> ControlsRoute()
                            else -> ScreenRoutes(
                                route, largeTitle, bottomBar, scroll, busy, open, ime, corners, current, currentAccent,
                                onAppearanceChange = {
                                    current = it
                                    setBarAppearance(it)
                                },
                                onAccentChange = { currentAccent = it },
                            )
                        }
                    }
                    return@PaltaTheme
                }
                Box(Modifier.fillMaxSize().drawBehind { drawRect(colors.base) }.safeDrawingPadding()) {
                    when (route) {
                        "synthetic" -> SyntheticList(jank)
                        "motion" -> Motion()
                        "primitives", "spinner", "meter", "badge", "status-badge", "list", "button", "callout",
                        "switch", "radio-group", "inputs" ->
                            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                                when (route) {
                                    "primitives" -> Primitives()
                                    "list" -> ListRoute()
                                    "button" -> ButtonRoute()
                                    "callout" -> CalloutRoute()
                                    "switch" -> SwitchRoute(current)
                                    "inputs" -> InputRoute()
                                    "radio-group" -> RadioGroupRoute(current) {
                                        current = it
                                        setBarAppearance(it)
                                    }
                                    else -> DisplayRoute(route)
                                }
                            }
                        "primitives-motion" -> ShadowMotion()
                        else -> UnknownRoute(route)
                    }
                }
            }
        }
    }

    private fun setBarAppearance(appearance: PaltaAppearance) {
        val transparent = android.graphics.Color.TRANSPARENT
        val bars = if (appearance == PaltaAppearance.Paper) {
            SystemBarStyle.light(transparent, transparent)
        } else {
            SystemBarStyle.dark(transparent)
        }
        enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
    }
}

@Composable
private fun UnknownRoute(route: String) {
    val colors = PaltaTheme.colors
    BasicText(
        "Unknown route: $route",
        modifier = Modifier.semantics { contentDescription = "route:unknown" }.padding(16.dp),
        style = Title,
        color = { colors.inkStrong },
    )
}

@Composable
private fun SyntheticList(jank: Boolean) {
    val state = rememberLazyListState()
    val colors = PaltaTheme.colors
    val muted = colors.inkMuted
    val cubePainter = rememberVectorPainter(PaltaIcons.Cube)
    val mutedTint = remember(muted) { ColorFilter.tint(muted) }
    val rowModifier = Modifier.fillMaxWidth().background(colors.group)
        .heightIn(min = 64.dp).padding(horizontal = 16.dp, vertical = 8.dp)
    val iconModifier = Modifier.size(22.dp)
    val titleStyle = Title.copy(color = colors.inkStrong)
    val subtitleStyle = Title.copy(color = muted, fontSize = 14.sp)
    LazyColumn(
        modifier = Modifier.fillMaxSize().semantics { contentDescription = "route:synthetic" },
        state = state,
        contentPadding = PaddingValues(16.dp),
    ) {
        items(200, key = { it }, contentType = { "row" }) { index ->
            if (jank) {
                remember(index) {
                    if (Snapshot.withoutReadObservation { state.isScrollInProgress }) {
                        Thread.sleep(28L)
                    }
                }
            }
            Row(
                modifier = rowModifier,
                horizontalArrangement = Arrangement.spacedBy(16.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Image(
                    painter = cubePainter,
                    contentDescription = null,
                    modifier = iconModifier,
                    colorFilter = mutedTint,
                )
                Column {
                    BasicText("Box ${index + 1}", style = titleStyle)
                    BasicText("Rack ${index / 10 + 1}, slot ${index % 10 + 1}", style = subtitleStyle)
                }
            }
        }
    }
}

@Composable
private fun Motion() {
    val colors = PaltaTheme.colors
    var active by remember { mutableStateOf(false) }
    val distance by animateDpAsState(if (active) 160.dp else 0.dp, tween(durationMillis = 300))
    val color by animateColorAsState(
        if (active) colors.success.ink else colors.inkMuted,
        tween(durationMillis = 300),
    )
    Column(
        modifier = Modifier.fillMaxSize().semantics { contentDescription = "route:motion" },
        verticalArrangement = Arrangement.spacedBy(32.dp, Alignment.CenterVertically),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.width(208.dp)) {
            Box(Modifier.offset(x = distance).size(48.dp).background(color, RoundedCornerShape(14.dp)))
        }
        BasicText(
            "Trigger motion",
            modifier = Modifier.clip(RoundedCornerShape(14.dp)).background(colors.group)
                .clickable(role = Role.Button) { active = !active }
                .padding(horizontal = 24.dp, vertical = 16.dp),
            style = Title,
            color = { colors.inkStrong },
        )
    }
}

@Composable
private fun ShadowMotion() {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.floating)
    val progress by rememberInfiniteTransition().animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(600), RepeatMode.Reverse),
    )
    Box(
        Modifier.fillMaxSize().semantics { contentDescription = "route:primitives-motion" },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.size(320.dp, 240.dp)
                .graphicsLayer {
                    scaleX = 0.94f + 0.06f * progress
                    scaleY = scaleX
                    translationX = 0.5.dp.toPx() * progress
                    translationY = translationX
                }
                .squircleSurface(shape, color = { colors.raised }, shadow = { floatShadow })
                .specularRim(shape),
        )
    }
}

@Composable
private fun Primitives() {
    val colors = PaltaTheme.colors
    val floating = SquircleShape(PaltaTheme.shapes.floating)
    Column(
        Modifier.fillMaxSize().semantics { contentDescription = "route:primitives" }
            .verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(32.dp),
    ) {
        Group("Radii") { Radii() }
        Group("Asymmetric and pill") { Asymmetric() }
        Group("Rim") {
            repeat(3) {
                Box(Modifier.size(200.dp, 120.dp).squircleSurface(floating, { colors.raised }).specularRim(floating))
            }
        }
        Group("Elevation") { Elevation() }
        Group("Press") { Press() }
        Group("Focus") { Focus() }
    }
}

@Composable
internal fun Group(title: String, content: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        BasicText(title, style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted })
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) { content() }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Radii() {
    val colors = PaltaTheme.colors
    val radii = with(PaltaTheme.shapes) { listOf(inner, switchTrack, control, menuItem, plane, toast, floating) }
    FlowRow(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        for (radius in radii) {
            Box(
                Modifier.size(96.dp).squircleSurface(SquircleShape(radius), { colors.group })
                    .drawWithContent {
                        drawContent()
                        drawRoundRect(
                            colors.inkFaint,
                            topLeft = Offset(0.5f, 0.5f),
                            size = Size(size.width - 1f, size.height - 1f),
                            cornerRadius = CornerRadius(radius.toPx() - 0.5f),
                            style = Stroke(1f),
                        )
                    },
            )
        }
    }
}

@Composable
private fun Asymmetric() {
    val colors = PaltaTheme.colors
    val shapes = PaltaTheme.shapes
    val sheet = SquircleShape(shapes.floating, shapes.floating, 17.8.dp, 17.8.dp)
    val radius = shapes.control
    val footer = SquircleShape(radius, radius, radius, max(radius, 17.8.dp - 20.dp))
    val start = SquircleShape(shapes.floating, 6.dp, 6.dp, 6.dp)
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.fillMaxWidth().height(120.dp).squircleSurface(sheet, { colors.group }))
        Box(Modifier.size(160.dp, 48.dp).squircleSurface(footer, { colors.control }, shadow = { controlEdge }))
        Box(Modifier.size(160.dp, 96.dp).squircleSurface(start, { colors.group }))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            for (pill in listOf(12.dp, 40.dp)) {
                Box(Modifier.size(96.dp, 24.dp).squircleSurface(SquircleShape(pill), { colors.control }, shadow = { controlEdge }))
            }
        }
    }
}

@Composable
private fun Elevation() {
    val colors = PaltaTheme.colors
    val shapes = PaltaTheme.shapes
    val control = SquircleShape(shapes.control)
    val floating = SquircleShape(shapes.floating)
    val button = Modifier.size(160.dp, 48.dp)
    Box(button.squircleSurface(control, { colors.control }) { controlEdge })
    Box(button.squircleSurface(control, { colors.accent }) { plateEdge })
    Segment(focusable = false)
    Box(Modifier.size(46.dp, 26.dp).squircleSurface(SquircleShape(shapes.switchTrack), { colors.switchOff }).padding(3.dp)) {
        Box(Modifier.size(20.dp).squircleSurface(SquircleShape(10.dp), { colors.switchThumb }) { switchThumbShadow })
    }
    Box(Modifier.size(200.dp, 64.dp).squircleSurface(SquircleShape(shapes.plane), { colors.group }) { groupShadow })
    Box(Modifier.size(200.dp, 96.dp).squircleSurface(floating, { colors.raised }) { floatShadow }.specularRim(floating))
}

@Composable
private fun Segment(focusable: Boolean) {
    val colors = PaltaTheme.colors
    val control = SquircleShape(PaltaTheme.shapes.control)
    val thumb = SquircleShape(PaltaTheme.shapes.inner)
    val source = remember { MutableInteractionSource() }
    val ring = if (focusable) Modifier.focusRing(source, thumb, PaltaFocusRingPlacement.Inner) else Modifier
    Box(Modifier.size(200.dp, 40.dp).squircleSurface(control, { colors.track }).padding(4.dp)) {
        Box(
            Modifier.size(96.dp, 32.dp).then(ring)
                .squircleSurface(thumb, { colors.thumb }) { thumbShadow }
                .then(if (focusable) Modifier.semantics { contentDescription = "Segment" }.focusable(interactionSource = source) else Modifier),
        )
    }
}

@Composable
private fun Press() {
    PressControl(Modifier.fillMaxWidth().height(48.dp), "Plate", 0.985f, plate = true)
    Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
        PressControl(Modifier.size(120.dp, 48.dp), "Compact", 0.97f)
        PressControl(Modifier.size(40.dp), "Settings", 0.94f) { PaltaIcon(PaltaIcons.Settings, null) }
    }
    SampleRow(pressable = true)
}

@Composable
private fun PressControl(
    modifier: Modifier,
    label: String,
    scale: Float,
    plate: Boolean = false,
    content: @Composable () -> Unit = {},
) {
    val source = remember { MutableInteractionSource() }
    val state = rememberPaltaPressState()
    val shape = SquircleShape(PaltaTheme.shapes.control)
    val colors = PaltaTheme.colors
    Box(
        modifier.semantics { contentDescription = label }
            .focusRing(source, shape)
            .pressFeedback(source, state, scale)
            .squircleSurface(
                shape,
                color = {
                    if (plate) lerp(colors.accent, colors.actionPressed, state.progress)
                    else lerp(colors.control, colors.pressed, state.progress)
                },
                shadow = { if (plate) plateEdge else controlEdge },
            )
            .clickable(interactionSource = source, indication = null, role = Role.Button) {},
        contentAlignment = Alignment.Center,
    ) { content() }
}

@Composable
private fun SampleRow(pressable: Boolean) {
    val colors = PaltaTheme.colors
    val plane = SquircleShape(PaltaTheme.shapes.plane)
    val source = remember { MutableInteractionSource() }
    val feedback = if (pressable) {
        val state = rememberPaltaPressState()
        Modifier.pressFeedback(source, state)
            .squircleSurface(plane, { colors.pressed.copy(alpha = colors.pressed.alpha * state.progress) })
            .clickable(interactionSource = source, indication = null, role = Role.Button) {}
    } else {
        Modifier.focusable(interactionSource = source)
    }
    Box(
        Modifier.fillMaxWidth().height(64.dp)
            .squircleSurface(plane, { colors.group })
            .focusRing(source, plane, PaltaFocusRingPlacement.Inner)
            .then(feedback).padding(horizontal = 16.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        BasicText("Row", style = PaltaTheme.typography.body, color = { colors.inkStrong })
    }
}

@Composable
private fun Focus() {
    val colors = PaltaTheme.colors
    val shape = SquircleShape(PaltaTheme.shapes.control)
    val compact = remember { MutableInteractionSource() }
    val field = remember { MutableInteractionSource() }
    Box(
        Modifier.size(120.dp, 48.dp).semantics { contentDescription = "Compact" }
            .focusRing(compact, shape)
            .squircleSurface(shape, { colors.control }) { controlEdge }
            .focusable(interactionSource = compact),
    )
    SampleRow(pressable = false)
    Segment(focusable = true)
    Box(
        Modifier.size(200.dp, 48.dp).semantics { contentDescription = "Invalid field" }
            .focusRing(field, shape, danger = true)
            .squircleSurface(shape, { colors.field })
            .focusable(interactionSource = field),
    )
}
