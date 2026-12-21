package io.palta.ui.gallery

import android.os.SystemClock
import android.view.MotionEvent
import android.view.ViewConfiguration
import androidx.activity.BackEventCompat
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertDialog
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.CodeInput
import io.palta.ui.components.Field
import io.palta.ui.components.ListRow
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.Sheet
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.components.ToastHost
import io.palta.ui.components.rememberToastHostState
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first

private enum class Example(val key: String, val title: String?, val subtitle: String? = null) {
    Pair("pair", "Pair a box", "Use the code on the box screen"),
    Container("container", "jellyfin", "jellyfin 10.10.3, signed"),
    Network("network", "Network", "living-room-tv"),
    Plain("plain", null),
    LongText("long", "Update notes"),
    Nested("nested", "living-room-tv"),
}

private class SheetExamples(initial: String?) {
    var selected by mutableStateOf(Example.entries.firstOrNull { it.key == initial } ?: Example.Pair)
    var visible by mutableStateOf(selected.key == initial)
    private var events by mutableStateOf(if (visible) listOf("open $initial") else emptyList())
    val readout get() = events.joinToString(", ")
    var plane: LayoutCoordinates? = null

    fun log(event: String) {
        events = events.takeLast(63) + event
    }

    fun open(example: Example) {
        selected = example
        visible = true
        log("open ${example.key}")
    }

    fun dismiss() {
        log("dismiss ${selected.key}")
        visible = false
    }
}

@Composable
internal fun SheetRoute(initial: String?, ime: Boolean, drag: Int, back: Int?) {
    val examples = remember { SheetExamples(initial) }
    val state = rememberToastHostState()
    val description = Modifier.semantics {
        contentDescription = "route:sheet"
        stateDescription = examples.readout
    }
    Box(Modifier.fillMaxSize().then(description)) {
        Screen("Sheets") {
            item {
                Section(header = "Examples") {
                    for (example in Example.entries) ListRow(example.key, onClick = { examples.open(example) })
                }
            }
        }
        val current = examples.selected
        var loading by remember(current, examples.visible) { mutableStateOf(false) }
        fun finish(message: String) {
            examples.dismiss()
            state.show(message, PaltaTone.Success)
        }
        val footer: (@Composable RowScope.() -> Unit)? = when (current) {
            Example.Pair -> {
                {
                    Button(
                        "Pair", { loading = true }, Modifier.weight(1f), ButtonVariant.Primary,
                        loading = loading, loadingLabel = "Pairing",
                    )
                }
            }
            Example.Container -> {
                {
                    Button(
                        "Remove", { finish("jellyfin removed") }, Modifier.weight(1f),
                        ButtonVariant.DangerSoft, leadingIcon = PaltaIcons.Delete,
                    )
                    Button(
                        "Restart", { finish("jellyfin restarted") }, Modifier.weight(1f),
                        ButtonVariant.Soft, leadingIcon = PaltaIcons.Refresh,
                    )
                }
            }
            Example.LongText -> {
                { Button("Done", examples::dismiss, Modifier.weight(1f), ButtonVariant.Primary) }
            }
            Example.Nested -> {
                { ForgetBox { finish("Forgot living-room-tv") } }
            }
            else -> null
        }
        val plane = if (drag == 0) description else description.onGloballyPositioned { examples.plane = it }
        Sheet(examples.visible, examples::dismiss, plane, current.title, current.subtitle, footer = footer) {
            if (back != null || drag != 0) HoldGesture(examples, drag, back)
            when (current) {
                Example.Pair -> PairBody(examples, ime, loading) { paired ->
                    loading = false
                    if (paired) finish("Paired with palta-3f2a")
                }
                Example.Container -> ContainerBody { state.show("Output saved to Downloads", PaltaTone.Success) }
                Example.Network -> Column(Modifier.padding(top = 16.dp)) {
                    KeyValue("Ethernet", "192.0.2.143")
                    Separator()
                    KeyValue("Wi-Fi", "Off")
                    Separator()
                    KeyValue("Bluetooth", "00:00:5E:00:53:07")
                }
                Example.Plain -> Paragraph(
                    "Boxes on this network show up here once they finish starting.",
                    top = 4.dp, lineBreak = LineBreak.Heading,
                )
                Example.LongText -> for (n in 1..40) {
                    Paragraph("$n. The update keeps your containers and their data. Boxes restart one at a time.")
                }
                Example.Nested -> Paragraph("This phone is paired with living-room-tv.")
            }
        }
        ToastHost(state, Modifier.fillMaxSize())
    }
}

@Composable
private fun PairBody(examples: SheetExamples, focusCode: Boolean, loading: Boolean, result: (Boolean) -> Unit) {
    val code = rememberTextFieldState()
    val focus = remember { FocusRequester() }
    val ime = WindowInsets.ime
    val density = LocalDensity.current
    var error by remember(code.text) { mutableStateOf<String?>(null) }
    LaunchedEffect(ime, density) {
        snapshotFlow { ime.getBottom(density) }.collect { examples.log("ime $it") }
    }
    if (focusCode) FocusWhenWindowReady(focus)
    if (loading && examples.visible) LaunchedEffect(code.text) {
        delay(1_100L)
        val paired = code.text.toString() == PairCode
        if (!paired) error = "Wrong code. Check the box screen and try again."
        result(paired)
    }
    PairFields(loading = false, scan = { examples.log("scan") }) {
        Field("6-digit code", hint = "Shown on the box screen", error = error) {
            CodeInput(code, Modifier.focusRequester(focus))
        }
    }
}

@Composable
internal fun FocusWhenWindowReady(focus: FocusRequester) {
    val window = LocalWindowInfo.current
    LaunchedEffect(window, focus) {
        snapshotFlow { window.isWindowFocused }.first { it }
        focus.requestFocus()
    }
}

@Composable
internal fun PairFields(loading: Boolean, scan: () -> Unit, field: @Composable () -> Unit) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        PaltaIcon(PaltaIcons.Bluetooth, null, size = 20.dp, tint = { colors.inkMuted })
        BasicText(
            "palta-3f2a", Modifier.padding(start = 10.dp),
            style = type.bodyStrong, color = { colors.inkStrong },
        )
        Spacer(Modifier.weight(1f))
        StatusBadge("Ready", StatusBadgeState.Online)
    }
    Button(
        "Scan the QR code", scan, Modifier.fillMaxWidth().padding(top = 12.dp),
        ButtonVariant.Soft, leadingIcon = PaltaIcons.Scan, loading = loading,
    )
    Row(Modifier.fillMaxWidth().padding(top = 18.dp, bottom = 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Separator(Modifier.weight(1f))
        BasicText("or enter the code", Modifier.padding(horizontal = 12.dp), style = type.secondaryStrong, color = { colors.inkMuted })
        Separator(Modifier.weight(1f))
    }
    field()
}

@Composable
private fun ContainerBody(save: () -> Unit) {
    StatusBadge("Running", StatusBadgeState.Online, Modifier.padding(top = 12.dp))
    Column(Modifier.padding(top = 12.dp)) {
        KeyValue("Image", "jellyfin/jellyfin:10.10.3")
        Separator()
        KeyValue("Ports", "8096")
        Separator()
        KeyValue("Up for", "6 d 14 h")
        Separator()
        KeyValue("Memory", "412 MB")
    }
    ContainerOutputBlock(
        "[info] Starting Jellyfin 10.10.3\n[info] Loading plugins: 4 found\n[info] Startup complete 0:00:03",
        save,
    )
}

@Composable
internal fun ContainerOutputBlock(logs: String, onSave: () -> Unit) {
    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    Row(Modifier.fillMaxWidth().padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        BasicText("Output", Modifier.weight(1f), style = type.secondaryStrong, color = { colors.inkMuted })
        Button("Save output", onSave, variant = ButtonVariant.Ghost, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Download)
    }
    val shape = SquircleShape(PaltaTheme.shapes.control)
    BasicText(
        logs,
        Modifier.fillMaxWidth().padding(top = 4.dp).squircleSurface(shape, { colors.base }).padding(12.dp),
        style = type.mono.copy(textDirection = TextDirection.Ltr), color = { colors.inkDefault },
    )
}

@Composable
internal fun KeyValue(label: String, value: String) {
    val colors = PaltaTheme.colors
    val style = PaltaTheme.typography.body.copy(textDirection = TextDirection.Content)
    Row(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        BasicText(label, style = style, color = { colors.inkMuted })
        BasicText(value, style = style, color = { colors.inkStrong })
    }
}

@Composable
private fun Paragraph(text: String, top: Dp = 12.dp, lineBreak: LineBreak = PaltaTheme.typography.body.lineBreak) {
    val colors = PaltaTheme.colors
    BasicText(
        text, Modifier.padding(top = top), style = PaltaTheme.typography.body.copy(lineBreak = lineBreak),
        color = { colors.inkDefault },
    )
}

@Composable
private fun RowScope.ForgetBox(confirm: () -> Unit) {
    var visible by remember { mutableStateOf(false) }
    var details by remember { mutableStateOf(false) }
    Button("Forget", { visible = true }, Modifier.weight(1f), ButtonVariant.DangerSoft)
    AlertDialog(
        visible, { visible = false }, "Forget living-room-tv?", "Forget",
        {
            visible = false
            confirm()
        },
        confirmVariant = ButtonVariant.Danger,
    ) {
        Button("Details", { details = !details }, Modifier.padding(top = 16.dp))
        if (details) Paragraph("Connecting again requires the code on the box screen.")
    }
}

@Composable
private fun HoldGesture(examples: SheetExamples, drag: Int, back: Int?) {
    val dispatcher = LocalOnBackPressedDispatcherOwner.current?.onBackPressedDispatcher
    val view = LocalView.current
    val density = LocalDensity.current.density
    LaunchedEffect(Unit) {
        if (drag != 0) {
            delay(900)
            val plane = examples.plane?.takeIf { it.isAttached }?.boundsInWindow() ?: return@LaunchedEffect
            val time = SystemClock.uptimeMillis()
            val y = plane.top + 12f * density
            val slop = ViewConfiguration.get(view.context).scaledTouchSlop
            fun send(action: Int, position: Float) {
                val event = MotionEvent.obtain(time, SystemClock.uptimeMillis(), action, plane.center.x, position, 0)
                try {
                    view.rootView.dispatchTouchEvent(event)
                } finally {
                    event.recycle()
                }
            }
            send(MotionEvent.ACTION_DOWN, y)
            send(MotionEvent.ACTION_MOVE, y + drag * density + if (drag > 0) slop else -slop)
        }
        if (back != null && dispatcher != null) {
            dispatcher.dispatchOnBackStarted(BackEventCompat(0f, 0f, 0f, BackEventCompat.EDGE_LEFT))
            dispatcher.dispatchOnBackProgressed(BackEventCompat(0f, 0f, back / 100f, BackEventCompat.EDGE_LEFT))
        }
    }
}
