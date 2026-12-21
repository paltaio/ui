package io.palta.ui.components

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import android.view.Window
import androidx.activity.ComponentDialog
import androidx.activity.OnBackPressedDispatcher
import androidx.activity.findViewTreeOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.AccessibilityManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.R
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt
import org.robolectric.shadows.ShadowDialog

/** The same phone as [Phone412], `320.dp` wide. */
internal const val Phone412Narrow = "w320dp-h892dp-440dpi"

/** A `872 x 392.dp` phone in landscape at density `2.75`. */
internal const val Landscape = "w872dp-h392dp-land-440dpi"

/** Test tag on an overlay's plane, through its `modifier`, and on the page beneath it. */
internal const val PlaneTag = "overlay-plane"
internal const val PageTag = "overlay-page"

internal const val RestartTitle = "Restart living-room-tv?"
internal const val RestartBody = "The screen goes dark for about a minute. Running containers stop and start again."

/** What an overlay's content and its caller hand back to the test, and every callback in order. */
internal class OverlayHandles {
    /** The Compose view inside the overlay's window, while it is composed. */
    var view: View? = null

    /** The view of the page that opened the overlay. */
    lateinit var host: View

    lateinit var inputModes: InputModeManager
    lateinit var hostInputModes: InputModeManager

    /** Every callback the overlay made, in order: `confirm`, `dismiss`, or an item's label. */
    val log = mutableListOf<String>()

    fun count(name: String) = log.count { it == name }

    val window: Window get() = (checkNotNull(view) { "no overlay window" }.parent as DialogWindowProvider).window

    val dialog: ComponentDialog
        get() = checkNotNull(view).findViewTreeOnBackPressedDispatcherOwner() as ComponentDialog

    val dispatcher: OnBackPressedDispatcher get() = dialog.onBackPressedDispatcher

    /** The overlay registry on the host Activity's decor view, if one was attached. */
    val registry: OverlayRegistry? get() = host.rootView.getTag(R.id.palta_ui_overlay_registry) as OverlayRegistry?
}

/** Captures the overlay window's view and input mode from inside the overlay's content; lays out nothing. */
@Composable
internal fun OverlayProbe(h: OverlayHandles) {
    val view = LocalView.current
    h.inputModes = LocalInputModeManager.current
    SideEffect { h.view = view }
}

/** Captures the page's view and input mode; lays out nothing. */
@Composable
internal fun HostProbe(h: OverlayHandles) {
    val view = LocalView.current
    h.hostInputModes = LocalInputModeManager.current
    SideEffect { h.host = view }
}

/** Dialogs Robolectric has shown that are still showing. */
internal fun shownDialogs(): Int = ShadowDialog.getShownDialogs().count { it.isShowing }

/**
 * Advances one frame, lets the main thread settle so a newly mounted overlay window composes, and
 * runs a draw pass over the overlay window, so its layer and draw blocks run.
 */
internal fun ComposeTestRule.overlayFrame(h: OverlayHandles) {
    mainClock.advanceTimeByFrame()
    runOnIdle {}
    val view = h.view
    if (view != null && runOnIdle { view.isAttachedToWindow }) drawFrame(view)
}

internal fun ComposeTestRule.dialogRoot(): SemanticsNodeInteraction = onNode(isDialog())

/** Hands [PhoneInsets] to the page and to the overlay window, as the phone's bars would. */
internal fun ComposeTestRule.applyPhoneInsets(h: OverlayHandles) {
    runOnIdle {
        dispatchInsets(h.host, PhoneInsets)
        dispatchInsets(h.window.decorView, PhoneInsets)
    }
    waitForIdle()
}

/**
 * Runs enter frames until the overlay's plane is partly faded in: presence from 0.15 up to 0.4,
 * where its alpha is between 0 and 1.
 */
internal fun ComposeTestRule.frameUntilFading(h: OverlayHandles) {
    OverlayDrawStats.presence = 0f
    repeat(30) {
        overlayFrame(h)
        val presence = OverlayDrawStats.presence
        if (presence >= 0.15f) {
            check(presence < 0.4f) { "presence went from under 0.15 to $presence in one frame" }
            return
        }
    }
    error("presence stayed at ${OverlayDrawStats.presence} for 30 frames")
}

/** Sum of the RGB channels of [argb]: lower is darker. */
internal fun lightness(argb: Int) = ((argb shr 16) and 0xFF) + ((argb shr 8) and 0xFF) + (argb and 0xFF)

/** Pixels of the page with the overlay window drawn over it, as the screen shows them. */
internal fun ComposeTestRule.screenPixels(): Bitmap {
    fun Pixels.bitmap(): Bitmap {
        val argb = IntArray(width * height) { this[it % width, it / width] }
        return Bitmap.createBitmap(argb, width, height, Bitmap.Config.ARGB_8888)
    }
    val screen = onNodeWithTag(PageTag).pixels().bitmap().copy(Bitmap.Config.ARGB_8888, true)
    val overlay = dialogRoot().pixels().bitmap()
    // The overlay window's size rounds on its own and can differ from the page's by 1 px.
    check(abs(overlay.width - screen.width) <= 1 && abs(overlay.height - screen.height) <= 1) {
        "the overlay window ${overlay.width} x ${overlay.height} does not cover the page ${screen.width} x ${screen.height}"
    }
    Canvas(screen).drawBitmap(overlay, 0f, 0f, null)
    return screen
}

/** The page beneath the overlays: the gallery's overlays route, reduced to what a capture shows. */
@Composable
internal fun OverlayPage(h: OverlayHandles, content: @Composable () -> Unit) {
    HostProbe(h)
    val colors = PaltaTheme.colors
    Box(Modifier.testTag(PageTag).fillMaxSize().drawBehind { drawRect(colors.base) }) {
        Column(Modifier.padding(horizontal = 16.dp, vertical = 72.dp)) {
            BasicText("Overlays", style = PaltaTheme.typography.largeTitle, color = { colors.inkStrong })
            Section(header = "Dialogs") {
                ListRow("restart", onClick = {})
                ListRow("forget", onClick = {})
                ListRow("rename", onClick = {})
            }
        }
        content()
    }
}

/** A trigger at ([x], [y]) in the page showing [content], reporting its bounds in the host window to [onBounds]. */
@Composable
internal fun MenuTrigger(
    x: Dp,
    y: Dp,
    width: Dp,
    height: Dp,
    content: @Composable () -> Unit = {},
    onBounds: (Rect) -> Unit,
) {
    Box(
        Modifier
            .offset(x, y)
            .size(width, height)
            .testTag("trigger")
            .onGloballyPositioned { onBounds(it.boundsInWindow()) },
    ) { content() }
}

/** The gallery's dialog specimens. */
internal enum class AlertSpecimen(
    val key: String,
    val title: String,
    val body: String?,
    val confirm: String,
    val variant: ButtonVariant = ButtonVariant.Primary,
) {
    Restart("restart", RestartTitle, RestartBody, "Restart"),
    Forget(
        "forget",
        "Forget living-room-tv?",
        "This phone deletes its saved key for the box. Connecting again asks you to check the key on the box screen.",
        "Forget",
        ButtonVariant.Danger,
    ),
    Rename("rename", "Rename box", null, "Save"),
    Containers("containers", "Containers to stop", "These stop while the box restarts and start again after.", "Restart"),
    LongText(
        "long",
        "Restart living-room-tv now and stop every container on it, then check the update slot and the boot trials once it is up?",
        "The screen goes dark for about a minute while the box restarts. Running containers stop first and start " +
            "again in the order they were added. If the update on slot B fails to start, the box goes back to slot A " +
            "and keeps the version it has now. Phones paired with this box reconnect on their own once it is back. " +
            "Kiosk screens show the boot logo until the first container draws. Logs from before the restart stay on " +
            "the box for seven days and can be saved from the menu on this screen. Restart only when nobody is " +
            "watching a screen on this box, since playback stops at once and does not resume later on.\n\n" +
            "Containers that keep data on the box write it out before they stop. A container that does not stop " +
            "within thirty seconds is stopped anyway, and anything it had not written yet is lost. Check the logs " +
            "of slow containers before you restart if they hold data you need, and save the logs first if you " +
            "want to compare them with the ones written after the restart.\n\n" +
            "The box keeps its address on the local network, so bookmarks and paired phones keep working. If the " +
            "network changed while it was off, the box asks for a new address and this phone finds it again on " +
            "its own within a minute. Until then the box shows as offline here, and its containers show as stopped " +
            "even when they are already running again.",
        "Restart",
    ),
}

/**
 * [specimen] as the gallery opens it, plane tagged [PlaneTag], with [OverlayProbe] first in its
 * content. Every callback goes to [h]'s log; nothing here hides the dialog.
 */
@Composable
internal fun SpecimenDialog(
    specimen: AlertSpecimen,
    visible: Boolean,
    h: OverlayHandles,
    confirmEnabled: Boolean = true,
    confirmLoading: Boolean = false,
    confirmLoadingLabel: String = "Loading",
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val name = rememberTextFieldState()
    AlertDialog(
        visible = visible,
        onDismissRequest = { h.log += "dismiss" },
        title = specimen.title,
        confirmLabel = specimen.confirm,
        onConfirm = { h.log += "confirm" },
        modifier = Modifier.testTag(PlaneTag),
        body = specimen.body,
        confirmVariant = specimen.variant,
        confirmEnabled = confirmEnabled && (specimen != AlertSpecimen.Rename || name.text.isNotEmpty()),
        confirmLoading = confirmLoading,
        confirmLoadingLabel = confirmLoadingLabel,
        content = {
            OverlayProbe(h)
            when (specimen) {
                AlertSpecimen.Rename -> Field("Name", Modifier.padding(top = 16.dp)) { Input(name) }
                AlertSpecimen.Containers -> Column(Modifier.padding(top = 16.dp)) {
                    ContainerRow("jellyfin", "Running")
                    Separator()
                    ContainerRow("kodi-screen", "Running")
                    Separator()
                    ContainerRow("pihole", "Stopped")
                }
                else -> Unit
            }
            content?.invoke(this)
        },
    )
}

/** A name and its status on one line, flush with the dialog's insets. */
@Composable
private fun ContainerRow(name: String, status: String) {
    val colors = PaltaTheme.colors
    val style = PaltaTheme.typography.body.copy(textDirection = TextDirection.Content)
    Row(
        Modifier.fillMaxWidth().padding(vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        BasicText(name, style = style, color = { colors.inkStrong })
        BasicText(status, style = style, color = { colors.inkMuted })
    }
}

/** One item of a menu specimen. */
internal class MenuEntry(
    val label: String,
    val icon: ImageVector,
    val destructive: Boolean = false,
    val enabled: Boolean = true,
)

/** The gallery's menu specimens. */
internal enum class MenuSpecimen(val key: String, val entries: List<MenuEntry>) {
    Actions(
        "actions",
        listOf(
            MenuEntry("Copy address", PaltaIcons.Link),
            MenuEntry("Check for box updates", PaltaIcons.Download),
            MenuEntry("Save logs", PaltaIcons.Layers),
        ),
    ),
    Destructive(
        "menu-destructive",
        listOf(
            MenuEntry("Rename", PaltaIcons.Edit),
            MenuEntry("Restart", PaltaIcons.Refresh),
            MenuEntry("Forget box", PaltaIcons.Delete, destructive = true),
            MenuEntry("Upgrade", PaltaIcons.Download, enabled = false),
        ),
    ),
    LongList("menu-long", List(14) { MenuEntry("Container ${it + 1}", PaltaIcons.Cube) }),
}

/**
 * [specimen]'s items in a [DropdownMenu] anchored to [anchor], plane tagged [PlaneTag], with
 * [OverlayProbe] first in its content. Every callback goes to [h]'s log; nothing here hides the menu.
 */
@Composable
internal fun SpecimenMenu(specimen: MenuSpecimen, visible: Boolean, anchor: Rect, h: OverlayHandles) {
    DropdownMenu(
        visible = visible,
        onDismissRequest = { h.log += "dismiss" },
        anchorBounds = anchor,
        modifier = Modifier.testTag(PlaneTag),
    ) {
        OverlayProbe(h)
        for (entry in specimen.entries) {
            DropdownMenuItem(
                entry.label,
                onClick = { h.log += entry.label },
                modifier = Modifier.testTag(entry.label),
                leadingIcon = entry.icon,
                destructive = entry.destructive,
                enabled = entry.enabled,
            )
        }
    }
}

/**
 * Records `src/test/screenshots/<component>_<name>.png` from [ComposeTestRule.screenPixels]. Fails
 * on a capture where the overlay's plane did not draw (fewer than 2,000 pixels of [plane]) and on
 * one that repeats an earlier capture of the run pixel for pixel.
 */
internal class OverlayGoldens(private val compose: ComposeTestRule, private val component: String) {
    private val seen = HashMap<Int, String>()

    fun record(name: String, plane: Color) {
        compose.waitForIdle()
        val bitmap = compose.screenPixels()
        val argb = IntArray(bitmap.width * bitmap.height)
        bitmap.getPixels(argb, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        val drawn = argb.count { channelDistance(it, plane) <= 2 }
        check(drawn >= 2_000) { "$name: the overlay plane drew $drawn pixels" }
        val hash = argb.contentHashCode()
        seen[hash]?.let { error("$name repeats $it") }
        seen[hash] = name
        bitmap.captureRoboImage("src/test/screenshots/${component}_$name.png")
    }
}

/** Width of [text]'s node in root px: it scales with the plane's layer, so a ratio of two is the plane's scale. */
internal fun ComposeTestRule.textWidth(text: String): Float =
    onNodeWithText(text, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot.width

/** A `900 x 892.dp` window at density `2.75`, wider than a sheet's largest width. */
internal const val Wide900 = "w900dp-h892dp-440dpi"

/** Window insets of a phone, with the tappable bottom inset that 3-button navigation reports. */
internal data class NavInsets(
    val status: Dp = 24.dp,
    val navigation: Dp = 24.dp,
    val tappable: Dp = 0.dp,
    val ime: Dp = 0.dp,
)

/** Gesture navigation: a `24.dp` gesture area that reports no tappable bottom inset. */
internal val GestureNav = NavInsets()

/** 3-button navigation: a `48.dp` bar that is also the tappable bottom inset. */
internal val ThreeButtonNav = NavInsets(navigation = 48.dp, tappable = 48.dp)

/** Hands [insets] to [view] as the window would after a layout. */
internal fun dispatchNavInsets(view: View, insets: NavInsets) {
    val density = view.resources.displayMetrics.density
    fun px(dp: Dp) = (dp.value * density).roundToInt()
    val status = WindowInsetsCompat.Type.statusBars()
    val navigation = WindowInsetsCompat.Type.navigationBars()
    val tappable = WindowInsetsCompat.Type.tappableElement()
    val ime = WindowInsetsCompat.Type.ime()
    val compat = WindowInsetsCompat.Builder()
        .setInsets(status, Insets.of(0, px(insets.status), 0, 0))
        .setInsets(navigation, Insets.of(0, 0, 0, px(insets.navigation)))
        .setInsets(tappable, Insets.of(0, px(insets.status), 0, px(insets.tappable)))
        .setInsets(ime, Insets.of(0, 0, 0, px(insets.ime)))
        .setVisible(status or navigation or ime, true)
        .build()
    ViewCompat.dispatchApplyWindowInsets(view, compat)
}

/** Hands [insets] to the overlay window and sends the writes on, without running a frame. */
internal fun ComposeTestRule.overlayInsets(h: OverlayHandles, insets: NavInsets) = runOnIdle {
    dispatchNavInsets(h.window.decorView, insets)
    Snapshot.sendApplyNotifications()
}

/** Hands [insets] to the page and to the overlay window, as the phone's bars would, and lets layout read them. */
internal fun ComposeTestRule.applyNavInsets(h: OverlayHandles, insets: NavInsets) {
    runOnIdle {
        dispatchNavInsets(h.host, insets)
        h.view?.let { dispatchNavInsets(h.window.decorView, insets) }
    }
    waitForIdle()
}

/** Display corners that report fixed physical bottom radii, in px. */
internal class TestDisplayCorners(private val left: Int, private val right: Int) : DisplayCorners {
    override fun bottomRadii(view: View): IntArray = intArrayOf(left, right)
}

/** A phone with `126 px` bottom display corners. */
internal val PhoneCorners = TestDisplayCorners(126, 126)

/** A display whose corner radii are unknown. */
internal val UnknownCorners = DisplayCorners { null }

/** The docked bottom radius in dp for a physical corner of [radiusPx] at [density]. */
internal fun dockedRadius(radiusPx: Int, density: Float): Float = max(radiusPx / density - 8f, 24f)

/** Inset, on each axis, of the point where a corner of [radius] crosses its diagonal, in px. */
internal fun cornerDiagonal(radius: Dp, density: Float) = radius.value * density * (1f - 1f / sqrt(2f))

/**
 * Fails unless each corner of [rect] in [pixels] follows a squircle of its radius in [radii]
 * (top-left, top-right, bottom-right, bottom-left): [fill] just inside its diagonal point and
 * [backdrop] just outside it.
 */
internal fun assertCornerRadii(
    label: String,
    pixels: Pixels,
    rect: IntRect,
    radii: List<Dp>,
    fill: Color,
    backdrop: Color,
    density: Float,
) {
    val corners = listOf("top-left" to (1 to 1), "top-right" to (-1 to 1), "bottom-right" to (-1 to -1), "bottom-left" to (1 to -1))
    for ((index, corner) in corners.withIndex()) {
        val (name, sign) = corner
        val d = cornerDiagonal(radii[index], density)
        fun at(inset: Int): Pair<Int, Int> {
            val x = if (sign.first > 0) rect.left + inset else rect.right - 1 - inset
            val y = if (sign.second > 0) rect.top + inset else rect.bottom - 1 - inset
            return x to y
        }
        val inside = at(ceil(d + 1.5f).toInt())
        val outside = at(floor(d - 1.5f).toInt())
        assertPixel("$label $name inside its ${radii[index]} corner", pixels, inside.first, inside.second, fill, 3)
        assertPixel("$label $name outside its ${radii[index]} corner", pixels, outside.first, outside.second, backdrop, 3)
    }
}

internal const val PairTitle = "Pair a box"
internal const val PairSubtitle = "Use the code on the box screen"
internal const val PairCodeLabel = "6-digit code"
internal const val PairCodeHint = "Shown on the box screen"
internal const val ContainerTitle = "jellyfin"
internal const val NetworkTitle = "Network"
internal const val PlainText = "Boxes on this network show up here once they finish starting."

/** The gallery's sheet specimens. */
internal enum class SheetSpecimen(val key: String, val title: String?, val subtitle: String?) {
    Pair("pair", PairTitle, PairSubtitle),
    Container("container", ContainerTitle, "jellyfin 10.10.3, signed"),
    Network("network", NetworkTitle, "living-room-tv"),
    Plain("plain", null, null),
    LongText("long", "Update notes", null),
}

private val LogShape = SquircleShape(14.dp)

private val LogLines = listOf(
    "[info] Starting Jellyfin 10.10.3",
    "[info] Loading plugins: 4 found",
    "[info] Startup complete 0:00:03",
)

/** One of the long specimen's paragraphs, numbered from 1. */
internal fun longParagraph(n: Int) =
    "$n. The update keeps your containers and their data. Boxes restart one at a time, so a screen stays on while the next one updates."

/**
 * [specimen] as the gallery opens it, plane tagged [PlaneTag], with [OverlayProbe] first in its
 * content and [corners] as the display's corners. Every callback goes to [h]'s log through
 * [onDismissRequest] and the buttons; nothing here hides the sheet. With [focusCode], the pair
 * sheet focuses its code input when it opens.
 */
@Composable
internal fun SpecimenSheet(
    specimen: SheetSpecimen,
    visible: Boolean,
    h: OverlayHandles,
    corners: DisplayCorners = PhoneCorners,
    focusCode: Boolean = false,
    onDismissRequest: () -> Unit = { h.log += "dismiss" },
) {
    val footer: (@Composable RowScope.() -> Unit)? = when (specimen) {
        SheetSpecimen.Pair -> {
            { Button("Pair", { h.log += "Pair" }, Modifier.weight(1f), ButtonVariant.Primary) }
        }
        SheetSpecimen.Container -> {
            {
                Button("Remove", { h.log += "Remove" }, Modifier.weight(1f), ButtonVariant.DangerSoft, leadingIcon = PaltaIcons.Delete)
                Button("Restart", { h.log += "Restart" }, Modifier.weight(1f), ButtonVariant.Soft, leadingIcon = PaltaIcons.Refresh)
            }
        }
        SheetSpecimen.LongText -> {
            { Button("Done", { h.log += "Done" }, Modifier.weight(1f), ButtonVariant.Primary) }
        }
        else -> null
    }
    CompositionLocalProvider(LocalDisplayCorners provides corners) {
        Sheet(
            visible = visible,
            onDismissRequest = onDismissRequest,
            modifier = Modifier.testTag(PlaneTag),
            title = specimen.title,
            subtitle = specimen.subtitle,
            footer = footer,
        ) {
            OverlayProbe(h)
            val colors = PaltaTheme.colors
            val body = PaltaTheme.typography.body.copy(textDirection = TextDirection.Content)
            when (specimen) {
                SheetSpecimen.Pair -> PairBody(h, focusCode)
                SheetSpecimen.Container -> ContainerBody(h)
                SheetSpecimen.Network -> Column(Modifier.padding(top = 16.dp)) {
                    KeyValueRow("Ethernet", "192.0.2.143")
                    Separator()
                    KeyValueRow("Wi-Fi", "Off")
                    Separator()
                    KeyValueRow("Bluetooth", "00:00:5E:00:53:07")
                }
                SheetSpecimen.Plain -> BasicText(
                    PlainText, Modifier.padding(top = 4.dp),
                    style = body.copy(lineBreak = LineBreak.Heading), color = { colors.inkDefault },
                )
                SheetSpecimen.LongText -> for (n in 1..40) {
                    BasicText(
                        longParagraph(n), Modifier.padding(top = if (n == 1) 4.dp else 12.dp),
                        style = body, color = { colors.inkDefault },
                    )
                }
            }
        }
    }
}

/** The pair sheet's body; the code's state lives in the sheet's content, as the gallery's does. */
@Composable
private fun ColumnScope.PairBody(h: OverlayHandles, focusCode: Boolean) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    val code = rememberTextFieldState()
    val focus = remember { FocusRequester() }
    Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        PaltaIcon(PaltaIcons.Bluetooth, null, size = 20.dp, tint = { colors.inkMuted })
        BasicText(
            "palta-3f2a", Modifier.padding(start = 10.dp),
            style = type.bodyStrong.copy(textDirection = TextDirection.Content), color = { colors.inkStrong },
        )
        Spacer(Modifier.weight(1f))
        StatusBadge("Ready", StatusBadgeState.Online)
    }
    Button(
        "Scan the QR code", { h.log += "scan" }, Modifier.fillMaxWidth().padding(top = 12.dp),
        ButtonVariant.Soft, leadingIcon = PaltaIcons.Scan,
    )
    Row(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Separator(Modifier.weight(1f))
        BasicText("or enter the code", Modifier.padding(horizontal = 12.dp), style = type.secondaryStrong, color = { colors.inkMuted })
        Separator(Modifier.weight(1f))
    }
    Field(PairCodeLabel, hint = PairCodeHint) { CodeInput(code, Modifier.focusRequester(focus)) }
    if (focusCode) LaunchedEffect(Unit) { focus.requestFocus() }
}

@Composable
private fun ContainerBody(h: OverlayHandles) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    StatusBadge("Running", StatusBadgeState.Online, Modifier.padding(top = 12.dp))
    Column(Modifier.padding(top = 12.dp)) {
        KeyValueRow("Image", "jellyfin/jellyfin:10.10.3")
        Separator()
        KeyValueRow("Ports", "8096")
        Separator()
        KeyValueRow("Up for", "6 d 14 h")
        Separator()
        KeyValueRow("Memory", "412 MB")
    }
    Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        BasicText("Output", Modifier.weight(1f), style = type.secondaryStrong, color = { colors.inkMuted })
        Button(
            "Save output", { h.log += "save output" }, variant = ButtonVariant.Ghost,
            size = ButtonSize.Icon, leadingIcon = PaltaIcons.Download,
        )
    }
    BasicText(
        LogLines.joinToString("\n"),
        Modifier.fillMaxWidth().padding(top = 4.dp).squircleSurface(LogShape, { colors.base }).padding(12.dp),
        style = type.mono.copy(textDirection = TextDirection.Ltr),
        color = { colors.inkDefault },
    )
}

/** A label and its value on one line, flush with the overlay body's insets. */
@Composable
internal fun KeyValueRow(label: String, value: String) {
    val colors = PaltaTheme.colors
    val style = PaltaTheme.typography.body.copy(textDirection = TextDirection.Content)
    Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        BasicText(label, style = style, color = { colors.inkMuted })
        BasicText(value, style = style, color = { colors.inkStrong })
    }
}

/** The gallery's toast messages. */
internal const val SuccessMessage = "jellyfin restarted"
internal const val InfoMessage = "Restarting. Back in about a minute."
internal const val WarningMessage = "Update paused while the box is busy"
internal const val DangerMessage = "Could not reach living-room-tv"
internal const val NeutralMessage = "Copied"
internal const val LongMessage =
    "living-room-tv restarted and the three containers are running again. jellyfin, kodi-screen and pihole answered their health checks in the first minute of uptime"

/** Each tone with the message the gallery shows in it. */
internal val ToneMessages = listOf(
    PaltaTone.Success to SuccessMessage,
    PaltaTone.Info to InfoMessage,
    PaltaTone.Warning to WarningMessage,
    PaltaTone.Danger to DangerMessage,
    PaltaTone.Neutral to NeutralMessage,
)

/**
 * An accessibility manager that doubles the time of anything with icons and records the
 * `containsIcons` of every request.
 */
internal class DoublingAccessibility : AccessibilityManager {
    val iconRequests = mutableListOf<Boolean>()

    override fun calculateRecommendedTimeoutMillis(
        originalTimeoutMillis: Long,
        containsIcons: Boolean,
        containsText: Boolean,
        containsControls: Boolean,
    ): Long {
        iconRequests += containsIcons
        return if (containsIcons) originalTimeoutMillis * 2 else originalTimeoutMillis
    }
}

/** Distinct windows that drew a toast plane since [from] entries of [ToastDrawStats.draws]. */
internal fun toastWindowsSince(from: Int): Set<Int> =
    ToastDrawStats.draws.drop(from).map { it.second }.toSet()
