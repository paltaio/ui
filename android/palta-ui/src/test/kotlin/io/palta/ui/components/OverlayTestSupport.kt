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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogWindowProvider
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.R
import io.palta.ui.foundation.Pixels
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.drawFrame
import io.palta.ui.foundation.pixels
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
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
