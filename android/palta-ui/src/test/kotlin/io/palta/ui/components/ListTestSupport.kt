package io.palta.ui.components

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.ViewConfiguration
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asAndroidPath
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaFocusRingPlacement
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.addSquircle
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.squircleCorner
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.ceil
import kotlin.math.min

private val TrackShape = SquircleShape(13.dp)
private val ActionShape = SquircleShape(12.dp)

/** A small labeled button with its own `Outer` ring, for a Section's or a row's `actions`. */
@Composable
internal fun TestActionButton(label: String, onClick: () -> Unit, icon: ImageVector? = null) {
    val colors = PaltaTheme.colors
    val source = remember { MutableInteractionSource() }
    Row(
        Modifier
            .height(32.dp)
            .focusRing(source, ActionShape, PaltaFocusRingPlacement.Outer)
            .squircleSurface(ActionShape, color = { colors.control })
            .clickable(interactionSource = source, indication = null, role = Role.Button, onClick = onClick)
            .padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) PaltaIcon(icon, null, size = 16.dp)
        BasicText(label, style = PaltaTheme.typography.subheadStrong, color = { colors.inkStrong })
    }
}

/** The row-embedded switch drawing made into its own named control, for a row's `actions`. */
@Composable
internal fun TestActionSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    description: String,
    modifier: Modifier = Modifier,
    loading: Boolean = false,
) {
    val source = remember { MutableInteractionSource() }
    SwitchVisual(
        checked = checked,
        enabled = true,
        loading = loading,
        modifier = modifier
            .focusRing(source, TrackShape, PaltaFocusRingPlacement.Outer)
            .toggleable(
                value = checked,
                interactionSource = source,
                indication = null,
                role = Role.Switch,
                onValueChange = { if (!loading) onCheckedChange(it) },
            )
            .semantics { contentDescription = description },
    )
}

/** The first row of the "Paired with this phone" group. */
@Composable
internal fun LivingRoomTvRow() {
    ListRow(
        "living-room-tv",
        subtitle = "Online, 2 of 3 running",
        leadingIcon = PaltaIcons.Tv,
        leadingStatus = StatusBadgeState.Online,
        onClick = {},
        trailing = { Badge("Update", tone = PaltaTone.Info) },
    )
}

/** The first row of the "Containers" group: a clickable row with a switch action. */
@Composable
internal fun JellyfinRow() {
    ListRow(
        "jellyfin",
        subtitle = "Running",
        leadingIcon = PaltaIcons.Cube,
        onClick = {},
        actions = { TestActionSwitch(checked = true, onCheckedChange = {}, description = "Run jellyfin") },
    )
}

/** The first row of the "Switch" group. */
@Composable
internal fun StartsAtBootRow() {
    ListRow("Starts at boot", checked = true, onCheckedChange = {}, compact = true, emphasis = false)
}

/** The first row of the "Network" group: a static row with a value. */
@Composable
internal fun EthernetRow() {
    ListRow("Ethernet", value = "192.0.2.143", leadingIcon = PaltaIcons.Plug, compact = true, emphasis = false)
}

@Composable
internal fun PairedSection() {
    Section(header = "Paired with this phone") {
        LivingRoomTvRow()
        ListRow(
            "studio-display",
            subtitle = "Online",
            leadingIcon = PaltaIcons.Monitor,
            leadingStatus = StatusBadgeState.Online,
            onClick = {},
        )
        ListRow(
            "lab-kiosk",
            subtitle = "Offline, seen 12 min ago",
            leadingIcon = PaltaIcons.Kiosk,
            leadingStatus = StatusBadgeState.Offline,
            onClick = {},
            trailing = { Badge("Update", tone = PaltaTone.Info) },
        )
        ListRow(
            "garage-cam",
            subtitle = "Connecting",
            leadingIcon = PaltaIcons.Camera,
            leadingStatus = StatusBadgeState.Starting,
            onClick = {},
        )
    }
}

@Composable
private fun NearbyRows() {
    ListRow(
        "palta-3f2a",
        subtitle = "Ready to pair",
        leadingIcon = PaltaIcons.Bluetooth,
        actions = { TestActionButton("Pair", onClick = {}) },
    )
    ListRow(
        "palta-91c0",
        subtitle = "Paired with another phone",
        leadingIcon = PaltaIcons.Bluetooth,
        onClick = {},
        enabled = false,
    )
}

/** "Nearby" twice: once with an aside, once with a header action. */
@Composable
internal fun NearbySections() {
    Section(header = "Nearby", headerAside = "Looking") { NearbyRows() }
    Section(
        header = "Nearby",
        actions = { TestActionButton("Scan again", onClick = {}, icon = PaltaIcons.Refresh) },
    ) { NearbyRows() }
}

@Composable
internal fun SwitchSection() {
    Section(header = "Switch") {
        StartsAtBootRow()
        ListRow(
            "Screen access",
            checked = false,
            onCheckedChange = {},
            subtitle = "Shows the box screen on this phone while you set it up and test it",
        )
        ListRow("Privileged", checked = true, onCheckedChange = {}, enabled = false)
        ListRow("Host network", checked = false, onCheckedChange = {}, enabled = false)
        ListRow("Watchdog", checked = false, onCheckedChange = {}, loading = true)
    }
}

@Composable
internal fun NetworkSection() {
    Section(header = "Network") {
        EthernetRow()
        ListRow("Wi-Fi", value = "Off", leadingIcon = PaltaIcons.Wifi, compact = true, emphasis = false)
        ListRow(
            "Bluetooth",
            value = "00:00:5E:00:53:07",
            leadingIcon = PaltaIcons.Bluetooth,
            compact = true,
            emphasis = false,
        )
        ListRow("Forget box", leadingIcon = PaltaIcons.Delete, onClick = {}, compact = true, destructive = true)
    }
}

@Composable
internal fun ContainersSection() {
    val colors = PaltaTheme.colors
    Section(header = "Containers", actions = { TestActionButton("Add", onClick = {}, icon = PaltaIcons.Plus) }) {
        JellyfinRow()
        ListRow(
            "kodi-screen",
            subtitle = "Running",
            leadingIcon = PaltaIcons.Monitor,
            onClick = {},
            actions = { TestActionSwitch(checked = true, onCheckedChange = {}, description = "Run kodi-screen") },
        )
        ListRow(
            "pihole",
            subtitle = "Stopped",
            leadingIcon = PaltaIcons.Cube,
            leadingStatus = StatusBadgeState.Offline,
            onClick = {},
            actions = { TestActionSwitch(checked = false, onCheckedChange = {}, description = "Run pihole") },
        )
        ListRow(
            "nginx",
            leadingIcon = PaltaIcons.Cube,
            onClick = {},
            trailing = {
                Spinner(null, size = 14.dp)
                Spacer(Modifier.width(6.dp))
                BasicText("Starting", style = PaltaTheme.typography.secondary, color = { colors.inkMuted })
            },
            actions = {
                TestActionSwitch(checked = false, onCheckedChange = {}, description = "Run nginx", loading = true)
            },
        )
    }
}

@Composable
internal fun UpdateSourceSection() {
    Section(header = "Update source", footer = "Boxes check this address for BoxOS updates once a day.") {
        ListRow("Release channel", value = "Stable", leadingIcon = PaltaIcons.Download, onClick = {})
    }
}

/** Holds the window's input mode manager, read from `LocalInputModeManager` in the content. */
internal class InputModes {
    lateinit var manager: InputModeManager
}

internal fun ComposeTestRule.enterKeyboardMode(modes: InputModes) = runOnIdle {
    modes.manager.requestInputMode(InputMode.Keyboard)
    check(modes.manager.inputMode == InputMode.Keyboard) { "keyboard mode was not entered" }
}

/** Presses [node] at its center and holds it past the tap timeout with the clock paused. */
internal fun ComposeTestRule.holdPress(node: SemanticsNodeInteraction) {
    mainClock.autoAdvance = false
    node.performTouchInput { down(center) }
    mainClock.advanceTimeBy(ViewConfiguration.getTapTimeout() + 32L)
}

/**
 * Runs the clock past the pressed fill's hold and fade. Idling alone does not reach the end of the
 * hold's `delay`.
 */
internal fun ComposeTestRule.letPressFade() {
    mainClock.advanceTimeBy(ViewConfiguration.getPressedStateDuration() + 500L)
    waitForIdle()
}

/** Lifts the pointer that [holdPress] put down and lets the fill fade. */
internal fun ComposeTestRule.release(node: SemanticsNodeInteraction) {
    node.performTouchInput { up() }
    letPressFade()
    mainClock.autoAdvance = true
    waitForIdle()
}

/** The error a composition throws, found through the causes the test rule may wrap it in. */
internal fun ComposeContentTestRule.compositionError(content: @Composable () -> Unit): IllegalArgumentException {
    val thrown = runCatching {
        setContent(content)
        waitForIdle()
    }.exceptionOrNull()
    return generateSequence(thrown) { it.cause }.filterIsInstance<IllegalArgumentException>().firstOrNull()
        ?: throw AssertionError("expected an IllegalArgumentException, got $thrown")
}

internal fun SemanticsNodeInteraction.textLayout(): TextLayoutResult {
    val layouts = mutableListOf<TextLayoutResult>()
    val action = fetchSemanticsNode().config[SemanticsActions.GetTextLayoutResult].action
    checkNotNull(action).invoke(layouts)
    return layouts.single()
}

/** A corner of a plane, as seen on screen. */
internal enum class Corner(val right: Boolean, val bottom: Boolean) {
    TopLeft(false, false),
    TopRight(true, false),
    BottomRight(true, true),
    BottomLeft(false, true),
}

/**
 * Antialiased coverage, `0..255`, of a squircle contour, the `22.dp` plane's by default, drawn into a
 * [width] x [height] px box with the library's own squircle geometry.
 */
internal class PlaneMask(val width: Int, val height: Int, density: Float, radiusDp: Float = 22f) {
    private val radius = radiusDp * density
    private val alpha = IntArray(width * height)

    /** Pixels from a corner along each edge that the corner curve spans. */
    val extent: Int = ceil(squircleCorner(radius, PaltaTokens.smoothing, min(width, height) / 2f).p).toInt()

    init {
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val path = Path().apply {
            addSquircle(
                0f, 0f, width.toFloat(), height.toFloat(),
                radius, radius, radius, radius, PaltaTokens.smoothing,
            )
        }
        Canvas(bitmap).drawPath(path.asAndroidPath(), android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG))
        val argb = IntArray(width * height)
        bitmap.getPixels(argb, 0, width, 0, 0, width, height)
        for (i in argb.indices) alpha[i] = argb[i] ushr 24
    }

    fun coverage(x: Int, y: Int): Int = alpha[y * width + x]

    /** Plane x of the pixel [u] columns in from [corner]'s vertical edge. */
    fun x(corner: Corner, u: Int) = if (corner.right) width - 1 - u else u

    /** Plane y of the pixel [v] rows in from [corner]'s horizontal edge. */
    fun y(corner: Corner, v: Int) = if (corner.bottom) height - 1 - v else v

    /** True when the pixel and its eight neighbors have no coverage: at least 1 px clear of the contour. */
    fun clearOfContour(x: Int, y: Int): Boolean {
        for (ny in y - 1..y + 1) {
            for (nx in x - 1..x + 1) {
                if (nx in 0 until width && ny in 0 until height && coverage(nx, ny) > 0) return false
            }
        }
        return true
    }

    /** Steps along [corner]'s diagonal until the pixel is at least half inside the contour. */
    fun diagonalEdge(corner: Corner): Int {
        var t = 0
        while (coverage(x(corner, t), y(corner, t)) < 128) t++
        return t
    }
}

/**
 * Center, in px, of the light switch thumb along pixel row [y] between columns [from] and [until].
 * Each pixel weighs by how far its RGB sum sits from [track] toward [thumb], so antialiased edges count
 * by their share and the darker thumb shadow counts as nothing.
 */
internal fun Pixels.thumbCenter(y: Int, from: Int, until: Int, thumb: Color, track: Color): Float {
    fun sum(argb: Int) = ((argb shr 16) and 0xFF) + ((argb shr 8) and 0xFF) + (argb and 0xFF)
    val low = sum(track.toArgb()).toFloat()
    val high = sum(thumb.toArgb()).toFloat()
    var weight = 0f
    var moment = 0f
    for (x in from until until) {
        val share = ((sum(this[x, y]) - low) / (high - low)).coerceIn(0f, 1f)
        weight += share
        moment += share * (x + 0.5f)
    }
    check(weight > 0f) { "no thumb pixels on row $y" }
    return moment / weight
}
