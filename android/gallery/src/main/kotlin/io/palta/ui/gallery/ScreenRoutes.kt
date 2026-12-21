package io.palta.ui.gallery

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Badge
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.ListRow
import io.palta.ui.components.PageHeader
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Screen
import io.palta.ui.components.Section
import io.palta.ui.components.Spinner
import io.palta.ui.components.ToastHost
import io.palta.ui.components.ToastHostState
import io.palta.ui.components.rememberToastHostState
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.delay

internal fun Modifier.route(name: String, readout: String) = semantics {
    contentDescription = "route:$name"
    stateDescription = readout
}

@Composable
private fun HeaderActions(onAction: (String) -> Unit) {
    Button(
        "Refresh status", onClick = { onAction("Refresh status") }, variant = ButtonVariant.Ghost,
        size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh,
    )
    Button(
        "More", onClick = { onAction("More") }, variant = ButtonVariant.Ghost,
        size = ButtonSize.Icon, leadingIcon = PaltaIcons.MoreVertical,
    )
}

@Composable
internal fun PageHeaderRoute() {
    val colors = PaltaTheme.colors
    var readout by rememberSaveable { mutableStateOf("") }
    var fraction by rememberSaveable { mutableFloatStateOf(1f) }
    val consumed = Modifier.consumeWindowInsets(WindowInsets.safeDrawing)
    Column(Modifier.fillMaxSize().route("page-header", readout).drawBehind { drawRect(colors.base) }) {
        PageHeader("Boxes")
        val actions: @Composable RowScope.() -> Unit = { HeaderActions { readout = it } }
        PageHeader(
            "living-room-tv", consumed, onBack = { readout = "back 2" }, backLabel = "Back to boxes",
            scrollFraction = { 1f }, actions = actions,
        )
        PageHeader(
            "living-room-tv", consumed, onBack = { readout = "back 3" }, backLabel = "Back to boxes",
            titleVisibility = { 0.5f }, scrollFraction = { 0.5f }, actions = actions,
        )
        PageHeader(
            "garage-cam-above-the-side-entrance-door", consumed.width(320.dp),
            onBack = { readout = "back 4" }, backLabel = "Back to boxes", actions = actions,
        )
        PageHeader("kitchen-frame", consumed, titleVisibility = { fraction }, scrollFraction = { fraction })
        Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            for (label in listOf("0", "0.25", "0.5", "1")) {
                Button(label, onClick = { fraction = label.toFloat() }, size = ButtonSize.Small)
            }
        }
    }
}

@Composable
internal fun ScreenRoutes(
    route: String,
    largeTitle: Boolean,
    bottomBar: Boolean,
    scroll: Int,
    busy: Boolean,
    open: String?,
    ime: Boolean,
    corners: CornerMode,
    appearance: PaltaAppearance,
    accent: PaltaAccent,
    onAppearanceChange: (PaltaAppearance) -> Unit,
    onAccentChange: (PaltaAccent) -> Unit,
) {
    var page by rememberSaveable { mutableStateOf(route) }
    var overlay by remember { mutableStateOf(open.takeIf { page == route }) }
    var mode by rememberSaveable { mutableStateOf(corners) }
    val initial = remember { pairedBoxes() }
    val catalog = remember { (initial + nearbyBox()).associateBy { it.name } }
    var pairedNames by rememberSaveable { mutableStateOf(initial.map { it.name }) }
    var selectedName by rememberSaveable { mutableStateOf(initial.first().name) }
    val boxes = remember(pairedNames) { pairedNames.mapNotNull(catalog::get) }
    val selected = catalog[selectedName] ?: initial.first()
    val list = rememberLazyListState()
    val settings = rememberLazyListState()
    val phone = remember { PhoneSettings() }
    val toast = rememberToastHostState()
    val scope = rememberCoroutineScope()
    fun navigate(destination: String) {
        overlay = null
        page = destination
    }
    val back = { navigate(if (page == "kit" || page == "squircle-ab") "settings" else "boxes") }
    BackHandler(enabled = page != "boxes", onBack = back)
    Box(Modifier.fillMaxSize()) {
        when (page) {
            "boxes" -> BoxesRoute(
                boxes, list, largeTitle, bottomBar, if (route == "boxes") scroll else 0,
                pairOpen = overlay == "pair", ime = ime, toast = toast,
                onPair = {
                    if (PairTarget in pairedNames) {
                        toast.show("No other boxes are ready to pair", PaltaTone.Info)
                    } else {
                        overlay = "pair"
                    }
                },
                onDismiss = { overlay = null },
                onPaired = {
                    overlay = null
                    if (PairTarget !in pairedNames) pairedNames = listOf(PairTarget) + pairedNames
                    toast.show("Paired with $PairTarget", PaltaTone.Success)
                },
                onSettings = { navigate("settings") },
                onOpen = {
                    selectedName = it.name
                    navigate("detail")
                },
            )
            "detail" -> DetailRoute(
                selected, largeTitle, busy, if (route == "detail") scroll else 0,
                overlay, { overlay = it }, toast, scope, back,
                onForget = {
                    pairedNames = pairedNames - selected.name
                    toast.show("Forgot ${selected.name}", PaltaTone.Success)
                    back()
                },
            )
            "settings" -> SettingsRoute(
                settings, if (route == "settings") scroll else 0, phone, appearance, accent,
                onAppearanceChange, onAccentChange, mode, { mode = it },
                toast, back, onOpenKit = { navigate("kit") }, onOpenBenchmark = { navigate("squircle-ab") },
            )
            "kit" -> KitRoute(toast, back)
            "squircle-ab" -> CornerBenchmark(mode, { mode = it }, back)
        }
        ToastHost(toast, Modifier.fillMaxSize())
    }
}

@Composable
internal fun InitialScroll(list: LazyListState, offset: Int) {
    if (offset <= 0) return
    LaunchedEffect(list, offset) {
        withFrameNanos {}
        if (!list.canScrollBackward) list.scrollToItem(0, offset)
    }
}

@Composable
private fun BoxesRoute(
    boxes: List<PairedBox>,
    list: LazyListState,
    largeTitle: Boolean,
    bottomBar: Boolean,
    scroll: Int,
    pairOpen: Boolean,
    ime: Boolean,
    toast: ToastHostState,
    onPair: () -> Unit,
    onDismiss: () -> Unit,
    onPaired: () -> Unit,
    onSettings: () -> Unit,
    onOpen: (PairedBox) -> Unit,
) {
    InitialScroll(list, scroll)
    val online = boxes.count { it.online }
    val updates = boxes.count { it.update }
    val updateCount = if (updates == 1) "1 update" else "$updates updates"
    val paired = boxes.any { it.name == PairTarget }
    var scanning by remember { mutableStateOf(false) }
    if (scanning) LaunchedEffect(Unit) {
        delay(2000)
        scanning = false
    }
    val bar: (@Composable RowScope.() -> Unit)? = if (bottomBar) {
        {
            Button(
                "Pair a box", onClick = onPair, modifier = Modifier.weight(1f),
                variant = ButtonVariant.Primary, size = ButtonSize.Default, leadingIcon = PaltaIcons.Plus,
            )
        }
    } else {
        null
    }
    Box(Modifier.fillMaxSize().then(if (pairOpen) Modifier.consumeWindowInsets(WindowInsets.ime) else Modifier)) {
        Screen(
            title = "Boxes",
            modifier = Modifier.route("boxes", ""),
            largeTitle = largeTitle,
            subtitle = if (largeTitle) "$online online, $updateCount ready" else null,
            listState = list,
            actions = {
                Button(
                    "Settings", onClick = onSettings, variant = ButtonVariant.Ghost,
                    size = ButtonSize.Icon, leadingIcon = PaltaIcons.Settings,
                )
            },
            bottomBar = bar,
        ) {
            if (boxes.isNotEmpty()) item(key = "paired") {
                Section(header = "Paired with this phone") {
                    for (box in boxes) {
                        ListRow(
                            box.name, subtitle = box.subtitle, leadingIcon = box.icon, leadingStatus = box.status,
                            onClick = { onOpen(box) },
                            trailing = if (box.update) ({ Badge("Update", tone = PaltaTone.Info) }) else null,
                        )
                    }
                }
            }
            item(key = "nearby") {
                Section(
                    header = "Nearby",
                    headerAside = if (scanning) "Looking" else null,
                    actions = {
                        if (scanning) Spinner(null) else Button(
                            "Scan again", onClick = { scanning = true }, variant = ButtonVariant.Ghost,
                            size = ButtonSize.Small, leadingIcon = PaltaIcons.Refresh,
                        )
                    },
                ) {
                    if (!paired) ListRow(
                        PairTarget, subtitle = "Ready to pair", leadingIcon = PaltaIcons.Bluetooth,
                        actions = { Button("Pair", onClick = onPair, size = ButtonSize.Small) },
                    )
                    ListRow(
                        "palta-91c0", subtitle = "Paired with another phone", leadingIcon = PaltaIcons.Bluetooth,
                        onClick = {}, enabled = false,
                    )
                }
            }
            item(key = "phone") {
                Section(header = "This phone") {
                    ListRow(
                        "My code", subtitle = "Key 7f3a 91c2 0d4e", leadingIcon = PaltaIcons.QrCode,
                        onClick = { toast.show("Phone key 7f3a 91c2 0d4e 58b1", PaltaTone.Info) },
                    )
                    ListRow(
                        "Scan a phone's code", subtitle = "Let another phone manage your boxes",
                        leadingIcon = PaltaIcons.Phone, onClick = { toast.show("Open My code on the other phone", PaltaTone.Info) },
                    )
                }
            }
        }
    }
    PairSheet(pairOpen, ime, onDismiss, onPaired)
}
