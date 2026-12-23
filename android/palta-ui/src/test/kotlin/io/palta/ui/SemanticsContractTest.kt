package io.palta.ui

import android.view.View
import android.view.accessibility.AccessibilityManager
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.semantics.hintText
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onChildren
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.components.AlertSpecimen
import io.palta.ui.components.AudioOutputs
import io.palta.ui.components.Badge
import io.palta.ui.components.BoxSection
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonSize
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.BoxesScreen
import io.palta.ui.components.Callout
import io.palta.ui.components.CodeError
import io.palta.ui.components.CodeInput
import io.palta.ui.components.DetailScreen
import io.palta.ui.components.EthernetRow
import io.palta.ui.components.Field
import io.palta.ui.components.HeaderActions
import io.palta.ui.components.Input
import io.palta.ui.components.JellyfinRow
import io.palta.ui.components.KitError
import io.palta.ui.components.ListRow
import io.palta.ui.components.LivingRoomTvRow
import io.palta.ui.components.MediaTab
import io.palta.ui.components.MediaTabs
import io.palta.ui.components.MenuSpecimen
import io.palta.ui.components.MenuTrigger
import io.palta.ui.components.NavTabsStyle
import io.palta.ui.components.OverlayHandles
import io.palta.ui.components.OverlayPage
import io.palta.ui.components.PageHeader
import io.palta.ui.components.PairSubtitle
import io.palta.ui.components.PairTitle
import io.palta.ui.components.PaltaTone
import io.palta.ui.components.Phone
import io.palta.ui.components.Phone320
import io.palta.ui.components.Phone412
import io.palta.ui.components.RadioGroup
import io.palta.ui.components.RadioGroupStyle
import io.palta.ui.components.RestartBody
import io.palta.ui.components.RestartTitle
import io.palta.ui.components.ScreenHandles
import io.palta.ui.components.Section
import io.palta.ui.components.Separator
import io.palta.ui.components.Sheet
import io.palta.ui.components.SheetSpecimen
import io.palta.ui.components.Slider
import io.palta.ui.components.SliderProbe
import io.palta.ui.components.SpecimenDialog
import io.palta.ui.components.SpecimenMenu
import io.palta.ui.components.SpecimenSheet
import io.palta.ui.components.StartsAtBootRow
import io.palta.ui.components.StatusBadge
import io.palta.ui.components.StatusBadgeState
import io.palta.ui.components.SuccessMessage
import io.palta.ui.components.Switch
import io.palta.ui.components.TabbedHandles
import io.palta.ui.components.ToastHost
import io.palta.ui.components.ToastHostState
import io.palta.ui.components.audioDetail
import io.palta.ui.components.compositionError
import io.palta.ui.components.isTab
import io.palta.ui.components.scrollList
import io.palta.ui.components.textBoundsIn
import io.palta.ui.components.textLayout
import io.palta.ui.components.tokensOf
import io.palta.ui.foundation.assertPixel
import io.palta.ui.foundation.pixels
import io.palta.ui.foundation.rectIn
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val RowTag = "merged-row"
private const val SectionTag = "section"

/** Children of the node in traversal order: by `traversalIndex`, then layout order. */
private fun SemanticsNode.traversal(): List<SemanticsNode> =
    children.sortedBy { it.config.getOrNull(SemanticsProperties.TraversalIndex) ?: 0f }

private fun SemanticsNode.texts(): List<String> =
    config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text }

/** Names and texts of the node and everything under it, as a reader reaches them. */
private fun SemanticsNode.readingOrder(): List<String> =
    config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() + texts() + traversal().flatMap { it.readingOrder() }

/** True for a node that has any semantics of its own, as opposed to an emptied one. */
private fun SemanticsNode.hasProperties(): Boolean = config.iterator().hasNext()

/** Every node under this one, depth first, in traversal order. */
private fun SemanticsNode.descendants(): List<SemanticsNode> = traversal().flatMap { listOf(it) + it.descendants() }

private fun SemanticsNode.isEditable() = SemanticsProperties.EditableText in config

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class SemanticsContractTest {
    @get:Rule val compose = createComposeRule()

    @Test
    fun badgeIsPlainTextThatJoinsAMergingRow() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Badge("Signed")
                    Row(Modifier.testTag(RowTag).semantics(mergeDescendants = true) {}) {
                        BasicText("living-room-tv")
                        Badge("Update", tone = PaltaTone.Info)
                    }
                }
            }
        }
        compose.onAllNodes(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.Focused) or
                SemanticsMatcher.keyIsDefined(SemanticsProperties.Role),
            useUnmergedTree = true,
        ).assertCountEquals(0)
        compose.onNodeWithTag(RowTag).assertTextEquals("living-room-tv", "Update")
    }

    @Test
    fun statusBadgeAddsOnlyItsLabelToAMergingRow() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(RowTag).semantics(mergeDescendants = true) {}) {
                    StatusBadge("Connecting", StatusBadgeState.Starting)
                }
            }
        }
        compose.mainClock.advanceTimeByFrame()
        compose.onNodeWithTag(RowTag)
            .assertTextEquals("Connecting")
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ContentDescription))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ProgressBarRangeInfo))
    }

    @Test
    fun sectionHeaderIsAHeadingAndTheFooterReadsAfterTheRows() {
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag(SectionTag)) {
                    Section(header = "Paired with this phone", footer = "Boxes check in once a day.") {
                        ListRow("living-room-tv", onClick = {})
                        ListRow("studio-display", onClick = {})
                    }
                }
            }
        }
        compose.onNode(isHeading()).assertTextEquals("Paired with this phone")
        val order = compose.onNodeWithTag(SectionTag).fetchSemanticsNode().traversal().map { it.texts() }
        assertEquals(
            listOf(
                listOf("Paired with this phone"),
                listOf("living-room-tv"),
                listOf("studio-display"),
                listOf("Boxes check in once a day."),
            ),
            order,
        )
    }

    @Test
    fun rowsExposeOneStopEachAndActionsAfterThem() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("clickable")) { LivingRoomTvRow() }
                    Box(Modifier.testTag("split")) { JellyfinRow() }
                    Box(Modifier.testTag("toggle")) { StartsAtBootRow() }
                    Box(Modifier.testTag("static")) { EthernetRow() }
                    Box(Modifier.testTag("disabled")) {
                        ListRow("palta-91c0", subtitle = "Paired with another phone", onClick = {}, enabled = false)
                    }
                    Box(Modifier.testTag("disabled toggle")) {
                        ListRow("Privileged", checked = true, onCheckedChange = {}, enabled = false)
                    }
                }
            }
        }
        fun stops(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().traversal()
        fun SemanticsNode.role() = config.getOrNull(SemanticsProperties.Role)

        val clickable = stops("clickable").single()
        assertEquals("clickable row role", Role.Button, clickable.role())
        assertEquals("clickable row text", listOf("living-room-tv", "Online, 2 of 3 running", "Update"), clickable.texts())
        assertTrue("clickable row has no node of its own below it", clickable.children.isEmpty())

        val (row, action) = stops("split")
        assertEquals("split row role", Role.Button, row.role())
        assertEquals("action role", Role.Switch, action.role())
        assertEquals("action name", listOf("Run jellyfin"), action.config.getOrNull(SemanticsProperties.ContentDescription))

        val toggle = stops("toggle").single()
        assertEquals("toggle row role", Role.Switch, toggle.role())
        assertEquals("toggle row state", ToggleableState.On, toggle.config.getOrNull(SemanticsProperties.ToggleableState))
        assertTrue("the drawn switch adds no node", toggle.children.isEmpty())

        val static = stops("static").single()
        assertNull("static row role", static.role())
        assertTrue("static row is not focusable", SemanticsProperties.Focused !in static.config)
        assertEquals("static row text", listOf("Ethernet", "192.0.2.143"), static.texts())

        for (tag in listOf("disabled", "disabled toggle")) {
            assertTrue("$tag row is disabled", SemanticsProperties.Disabled in stops(tag).single().config)
        }
    }

    @Test
    fun separatorAddsNoNodeAndNoText() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag(RowTag).semantics(mergeDescendants = true) {}) {
                        Column {
                            BasicText("Network")
                            Separator()
                        }
                    }
                    Box(Modifier.testTag("alone")) { Separator() }
                }
            }
        }
        compose.onNodeWithTag(RowTag).assertTextEquals("Network")
        compose.onNodeWithTag(RowTag, useUnmergedTree = true).onChildren().assertCountEquals(1)
        compose.onNodeWithTag("alone", useUnmergedTree = true).onChildren().assertCountEquals(0)
    }

    @Test
    fun buttonIsOneNodeNamedByItsLabelWithDecorativeIcons() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("default")) {
                        Button(
                            "Install update", onClick = {},
                            variant = ButtonVariant.Primary, leadingIcon = PaltaIcons.Download,
                        )
                    }
                    Box(Modifier.testTag("icon")) {
                        Button("Refresh", onClick = {}, size = ButtonSize.Icon, leadingIcon = PaltaIcons.Refresh)
                    }
                }
            }
        }
        fun stop(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().traversal().single()

        val default = stop("default")
        assertEquals("Default role", Role.Button, default.config.getOrNull(SemanticsProperties.Role))
        assertEquals("Default text", listOf("Install update"), default.texts())
        assertNull(
            "Default content description",
            default.config.getOrNull(SemanticsProperties.ContentDescription),
        )

        val icon = stop("icon")
        assertEquals("Icon role", Role.Button, icon.config.getOrNull(SemanticsProperties.Role))
        assertEquals("Icon name", listOf("Refresh"), icon.config.getOrNull(SemanticsProperties.ContentDescription))
        assertTrue("Icon has no text", SemanticsProperties.Text !in icon.config)
    }

    @Test
    fun calloutReadsAsOneTextStopThenItsActions() {
        compose.setContent {
            PaltaTheme {
                Box(Modifier.testTag("callout")) {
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
            }
        }
        val stops = compose.onNodeWithTag("callout").fetchSemanticsNode().traversal()
        assertEquals("stops", 3, stops.size)
        val (text, restart, later) = stops
        assertEquals("text stop", listOf("BoxOS 0.4.2 is ready", "It starts on the next restart."), text.texts())
        assertTrue("the text stop is not focusable", SemanticsProperties.Focused !in text.config)
        assertNull("the text stop has no role", text.config.getOrNull(SemanticsProperties.Role))
        assertNull("the text stop has no description", text.config.getOrNull(SemanticsProperties.ContentDescription))
        for ((node, label) in listOf(restart to "Restart to update", later to "Later")) {
            assertEquals("$label role", Role.Button, node.config.getOrNull(SemanticsProperties.Role))
            assertEquals("$label text", listOf(label), node.texts())
        }
        compose.onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.LiveRegion), useUnmergedTree = true)
            .assertCountEquals(0)
    }

    @Test
    fun pageHeaderIsAGroupReadFirstWithItsHeadingKeptWhileHidden() {
        compose.setContent {
            PaltaTheme {
                PageHeader(
                    "living-room-tv", Modifier.testTag("header"), onBack = {}, backLabel = "Back to boxes",
                    titleVisibility = { 0f }, actions = { HeaderActions() },
                )
            }
        }
        val tagged = compose.onNodeWithTag("header").fetchSemanticsNode()
        val header = if (SemanticsProperties.IsTraversalGroup in tagged.config) tagged else tagged.children.single()
        assertEquals("traversal group", true, header.config.getOrNull(SemanticsProperties.IsTraversalGroup))
        assertEquals("traversal index", -1f, header.config.getOrNull(SemanticsProperties.TraversalIndex))
        val stops = header.traversal()
        assertEquals("header stops", 4, stops.size)
        val (back, title, refresh, more) = stops
        assertEquals("back role", Role.Button, back.config.getOrNull(SemanticsProperties.Role))
        assertEquals("back name", listOf("Back to boxes"), back.config.getOrNull(SemanticsProperties.ContentDescription))
        assertTrue("title is a heading while hidden", SemanticsProperties.Heading in title.config)
        assertEquals("title text", listOf("living-room-tv"), title.texts())
        for ((node, label) in listOf(refresh to "Refresh status", more to "More")) {
            assertEquals("$label role", Role.Button, node.config.getOrNull(SemanticsProperties.Role))
            assertEquals("$label name", listOf(label), node.config.getOrNull(SemanticsProperties.ContentDescription))
        }
    }

    @Test
    @Config(qualifiers = Phone)
    fun screenReadsItsHeaderFirstAndKeepsOneHeadingWhileScrolled() {
        val h = ScreenHandles()
        compose.setContent { PaltaTheme { DetailScreen(h) } }
        compose.waitForIdle()
        assertEquals(
            "reading order",
            listOf("Back to boxes", "living-room-tv", "Refresh status", "More", "Box M1, BoxOS 0.4.1", "Online", "Slot A"),
            compose.onRoot().fetchSemanticsNode().readingOrder().take(7),
        )
        fun assertOneTitle() {
            compose.onAllNodes(hasText("living-room-tv"), useUnmergedTree = true).assertCountEquals(1)
            compose.onAllNodes(isHeading() and hasText("living-room-tv"), useUnmergedTree = true).assertCountEquals(1)
        }
        assertOneTitle()
        compose.scrollList(h.list, 2000f)
        compose.waitForIdle()
        assertOneTitle()
    }

    @Test
    @Config(qualifiers = Phone)
    fun screenBottomBarIsAGroupReadLast() {
        val h = ScreenHandles()
        compose.setContent { PaltaTheme { BoxesScreen(h) } }
        compose.waitForIdle()
        val button = compose.onNode(hasText("Pair a box")).fetchSemanticsNode()
        val bar = checkNotNull(generateSequence(button.parent) { it.parent }.firstOrNull {
            it.config.getOrNull(SemanticsProperties.IsTraversalGroup) == true
        }) { "the bottom bar's button has no traversal group above it" }
        assertEquals("bottom bar traversal index", 1f, bar.config.getOrNull(SemanticsProperties.TraversalIndex))
    }

    @Test
    @Config(qualifiers = Phone)
    fun hiddenCompactTitlesStayVisibleToAccessibilityServices() {
        val h = ScreenHandles()
        lateinit var view: View
        // Compose builds node info only while a touch exploration service is on.
        val accessibility = shadowOf(RuntimeEnvironment.getApplication().getSystemService(AccessibilityManager::class.java))
        accessibility.setEnabled(true)
        accessibility.setTouchExplorationEnabled(true)
        try {
            compose.setContent {
                view = LocalView.current
                PaltaTheme {
                    Column {
                        PageHeader("living-room-tv", titleVisibility = { 0f })
                        Box(Modifier.weight(1f)) { BoxesScreen(h) }
                    }
                }
            }
            compose.waitForIdle()
            val provider = compose.runOnIdle { checkNotNull(view.accessibilityNodeProvider) { "no node provider" } }
            for (title in listOf("living-room-tv", "Boxes")) {
                val id = compose.onNode(isHeading() and hasText(title)).fetchSemanticsNode().id
                val info = compose.runOnIdle { checkNotNull(provider.createAccessibilityNodeInfo(id)) { "no node info for $title" } }
                assertTrue("$title is visible to accessibility services at visibility 0", info.isVisibleToUser)
                assertTrue("$title is a heading to accessibility services", info.isHeading)
            }
        } finally {
            accessibility.setTouchExplorationEnabled(false)
            accessibility.setEnabled(false)
        }
    }

    @Test
    fun switchIsOneNamedToggleThatStaysFocusableWhileLoading() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("idle")) { Switch(false, {}, "Run pihole") }
                    Box(Modifier.testTag("loading")) { Switch(true, {}, "Run nginx", loading = true) }
                    Box(Modifier.testTag("disabled")) { Switch(true, {}, "Run unbound", enabled = false) }
                }
            }
        }
        compose.mainClock.advanceTimeByFrame()
        fun stop(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().traversal().single()
        for ((tag, name, state) in listOf(
            Triple("idle", "Run pihole", ToggleableState.Off),
            Triple("loading", "Run nginx", ToggleableState.On),
            Triple("disabled", "Run unbound", ToggleableState.On),
        )) {
            val node = stop(tag)
            assertEquals("$tag role", Role.Switch, node.config.getOrNull(SemanticsProperties.Role))
            assertEquals("$tag state", state, node.config.getOrNull(SemanticsProperties.ToggleableState))
            assertEquals("$tag name", listOf(name), node.config.getOrNull(SemanticsProperties.ContentDescription))
        }

        val idle = stop("idle")
        assertTrue("idle switch is focusable", SemanticsProperties.Focused in idle.config)
        assertNull("idle state description", idle.config.getOrNull(SemanticsProperties.StateDescription))

        val loading = stop("loading")
        assertEquals("loading state description", "Loading", loading.config.getOrNull(SemanticsProperties.StateDescription))
        assertTrue("loading switch is focusable", SemanticsProperties.Focused in loading.config)
        assertTrue("loading switch is not disabled", SemanticsProperties.Disabled !in loading.config)

        val disabled = stop("disabled")
        assertTrue("disabled switch is disabled", SemanticsProperties.Disabled in disabled.config)
        assertTrue("disabled switch is not focusable", SemanticsProperties.Focused !in disabled.config)
    }

    @Test
    fun segmentedGroupIsANonFocusableCollectionOfRadioStops() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("enabled")) { RadioGroup(BoxSection, "Containers", {}, { it }) }
                    Box(Modifier.testTag("disabled")) { RadioGroup(BoxSection, "Containers", {}, { it }, enabled = false) }
                }
            }
        }
        for (tag in listOf("enabled", "disabled")) {
            val group = compose.onNodeWithTag(tag).fetchSemanticsNode().traversal().single()
            assertTrue("$tag group is not focusable", SemanticsProperties.Focused !in group.config)
            val info = checkNotNull(group.config.getOrNull(SemanticsProperties.CollectionInfo)) { "$tag group has no collection info" }
            assertEquals("$tag group rows", 1, info.rowCount)
            assertEquals("$tag group columns", 3, info.columnCount)

            val segments = group.traversal()
            assertEquals("$tag segment texts", BoxSection.map { listOf(it) }, segments.map { it.texts() })
            segments.forEachIndexed { index, segment ->
                val label = "$tag ${BoxSection[index]}"
                assertEquals("$label role", Role.RadioButton, segment.config.getOrNull(SemanticsProperties.Role))
                assertEquals("$label selected", index == 1, segment.config.getOrNull(SemanticsProperties.Selected))
                val item = checkNotNull(segment.config.getOrNull(SemanticsProperties.CollectionItemInfo)) { "$label has no item info" }
                assertEquals(
                    "$label item info",
                    listOf(0, 1, index, 1),
                    listOf(item.rowIndex, item.rowSpan, item.columnIndex, item.columnSpan),
                )
                val disabled = tag == "disabled"
                assertEquals("$label disabled", disabled, SemanticsProperties.Disabled in segment.config)
                assertEquals("$label focusable", !disabled, SemanticsProperties.Focused in segment.config)
            }
        }
    }

    @Test
    fun radioListIsANonFocusableColumnOfRadioStopsReadWithTheirDetails() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for (enabled in listOf(true, false)) {
                        Box(Modifier.testTag("enabled $enabled")) {
                            RadioGroup(
                                AudioOutputs, "Optical", {}, { it }, style = RadioGroupStyle.List, enabled = enabled,
                                optionDetail = ::audioDetail,
                            )
                        }
                    }
                }
            }
        }
        for (enabled in listOf(true, false)) {
            val tag = "enabled $enabled"
            val group = compose.onNodeWithTag(tag).fetchSemanticsNode().traversal().single()
            assertTrue("$tag group is not focusable", SemanticsProperties.Focused !in group.config)
            val info = checkNotNull(group.config.getOrNull(SemanticsProperties.CollectionInfo)) { "$tag group has no collection info" }
            assertEquals("$tag group rows and columns", 3 to 1, info.rowCount to info.columnCount)

            val rows = group.traversal()
            assertEquals("$tag row texts", AudioOutputs.map { listOfNotNull(it, audioDetail(it)) }, rows.map { it.texts() })
            rows.forEachIndexed { index, row ->
                val label = "$tag ${AudioOutputs[index]}"
                assertTrue("$label: the drawn circle adds a node", row.children.isEmpty())
                assertEquals("$label role", Role.RadioButton, row.config.getOrNull(SemanticsProperties.Role))
                assertEquals("$label selected", index == 1, row.config.getOrNull(SemanticsProperties.Selected))
                val item = checkNotNull(row.config.getOrNull(SemanticsProperties.CollectionItemInfo)) { "$label has no item info" }
                assertEquals(
                    "$label item info",
                    listOf(index, 1, 0, 1),
                    listOf(item.rowIndex, item.rowSpan, item.columnIndex, item.columnSpan),
                )
                assertEquals("$label disabled", !enabled, SemanticsProperties.Disabled in row.config)
                assertEquals("$label focusable", enabled, SemanticsProperties.Focused in row.config)
            }
        }
    }

    @Test
    fun sliderIsOneNodeThatReadsItsLabelOnceWithItsValueAsState() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("known")) {
                        Slider(40, {}, "Volume", valueText = { "$it%" }, leadingIcon = PaltaIcons.Sound)
                    }
                    Box(Modifier.testTag("unknown")) { Slider(null, {}, "Brightness", step = 5, unknownLabel = "Not set") }
                    Box(Modifier.testTag("disabled")) { Slider(60, {}, "Night ceiling", enabled = false) }
                }
            }
        }
        for ((tag, reading, progress) in listOf(
            Triple("known", listOf("Volume", "40%"), ProgressBarRangeInfo(40f, 0f..100f, 0)),
            Triple("unknown", listOf("Brightness", "Not set"), ProgressBarRangeInfo(0f, 0f..100f, 19)),
            Triple("disabled", listOf("Night ceiling", "60"), ProgressBarRangeInfo(60f, 0f..100f, 0)),
        )) {
            val nodes = compose.onNodeWithTag(tag).fetchSemanticsNode().descendants()
            assertEquals("$tag nodes", 1, nodes.size)
            val config = nodes.single().config
            assertEquals("$tag name", listOf(reading.first()), config.getOrNull(SemanticsProperties.ContentDescription))
            assertEquals("$tag state", reading.last(), config.getOrNull(SemanticsProperties.StateDescription))
            assertNull("$tag text read beside the name", config.getOrNull(SemanticsProperties.Text))
            assertEquals("$tag range", progress, config.getOrNull(SemanticsProperties.ProgressBarRangeInfo))
            val enabled = tag != "disabled"
            assertEquals("$tag disabled", !enabled, SemanticsProperties.Disabled in config)
            assertEquals("$tag focusable", enabled, SemanticsProperties.Focused in config)
            assertEquals("$tag takes focus requests", enabled, SemanticsActions.RequestFocus in config)
        }
    }

    @Test
    @Config(qualifiers = Phone320)
    fun sliderAtFontScaleTwoStacksItsValueUnderItsLabelOverAFullTrack() {
        var direction by mutableStateOf(LayoutDirection.Ltr)
        compose.setContent {
            CompositionLocalProvider(
                LocalLayoutDirection provides direction,
                LocalDensity provides Density(LocalDensity.current.density, fontScale = 2f),
            ) {
                PaltaTheme {
                    Box(Modifier.testTag("host").width(288.dp).background(PaltaTheme.colors.group)) {
                        Slider(100, {}, "Volume limit", valueText = { "$it%" })
                    }
                }
            }
        }
        val dp = compose.density.density
        for (side in LayoutDirection.entries) {
            compose.runOnIdle { direction = side }
            compose.waitForIdle()
            for (text in listOf("Volume limit", "100%")) {
                val layout = compose.onNodeWithText(text, useUnmergedTree = true).textLayout()
                assertTrue("$side: \"$text\" is cut off", !layout.hasVisualOverflow)
            }
            val row = compose.rectIn("host", compose.onNodeWithContentDescription("Volume limit"))
            val label = compose.textBoundsIn("host", "Volume limit")
            val value = compose.textBoundsIn("host", "100%")
            assertTrue("$side: the value at ${value.top} px overlaps the label down to ${label.bottom} px", value.top >= label.bottom)
            assertTrue("$side: the value reaches into the touch band", value.bottom <= row.bottom - 48 * dp + 1)
            val starts = listOf(label, value).map { if (side == LayoutDirection.Ltr) it.left / dp else (row.right - it.right) / dp }
            for (start in starts) assertEquals("$side: text start in dp", 16f, start, 0.5f)

            val thumb = checkNotNull(SliderProbe(compose.onNodeWithTag("host").pixels(), row, dp).thumb) { "$side: no thumb" }
            assertEquals("$side: thumb of the last value in dp", if (side == LayoutDirection.Ltr) 244f else 12f, thumb.center, 0.5f)
        }
    }

    @Test
    fun inputIsOneEditableNodeNamedByItsHintWithTheRevealButtonAfterIt() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("field")) {
                        Field("Update server") {
                            Input(TextFieldState("https://"), leadingIcon = PaltaIcons.Globe)
                        }
                    }
                    Box(Modifier.testTag("password")) {
                        Field("Wi-Fi password") {
                            Input(TextFieldState("hallway-router-5g"), leadingIcon = PaltaIcons.Wifi, password = true)
                        }
                    }
                    Box(Modifier.testTag("disabled")) {
                        Field("Device ID") { Input(TextFieldState("palta-91c0"), enabled = false) }
                    }
                    Box(Modifier.testTag("standalone")) {
                        Input(TextFieldState(), Modifier.semantics { hintText = "Search boxes" })
                    }
                }
            }
        }
        fun editable(tag: String) =
            compose.onNodeWithTag(tag).fetchSemanticsNode().descendants().filter { it.isEditable() }

        val field = editable("field").single()
        assertEquals("text", "https://", field.config.getOrNull(SemanticsProperties.EditableText)?.text)
        assertTrue("the leading icon adds a node", field.descendants().none { it.hasProperties() })

        val password = compose.onNodeWithTag("password").fetchSemanticsNode()
        val stops = password.descendants().filter { it.isEditable() || SemanticsProperties.Role in it.config }
        assertEquals("password stops", 2, stops.size)
        val (text, reveal) = stops
        assertTrue("the text field comes first", text.isEditable())
        assertEquals("reveal role", Role.Button, reveal.config.getOrNull(SemanticsProperties.Role))
        assertEquals("reveal name", listOf("Show password"), reveal.config.getOrNull(SemanticsProperties.ContentDescription))
        assertNull("error without an error", text.config.getOrNull(SemanticsProperties.Error))

        val disabled = editable("disabled").single()
        assertTrue("disabled", SemanticsProperties.Disabled in disabled.config)
        assertTrue("disabled is not focusable", SemanticsProperties.Focused !in disabled.config)

        val standalone = compose.onNodeWithTag("standalone").fetchSemanticsNode().descendants().filter { it.hasProperties() }
        assertEquals("standalone nodes", 1, standalone.size)
        assertTrue("standalone node is editable", standalone.single().isEditable())
        assertEquals("standalone hint", "Search boxes", standalone.single().config.getOrNull(SemanticsProperties.HintText))
        assertNull("standalone content description", standalone.single().config.getOrNull(SemanticsProperties.ContentDescription))
    }

    @Test
    fun fieldLabelIsTheHintAndTheErrorIsAPoliteLiveRegion() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("input error")) {
                        Field("Container name", error = KitError) { Input(TextFieldState("Living Room")) }
                    }
                    Box(Modifier.testTag("input hint")) {
                        Field("Box name", hint = "Lowercase letters, digits and dashes, up to 32.") { Input(TextFieldState()) }
                    }
                    Box(Modifier.testTag("code error")) {
                        Field("6-digit code", error = CodeError) { CodeInput(TextFieldState("135790")) }
                    }
                    Box(Modifier.testTag("code hint")) {
                        Field("PIN", hint = "Shown on the box screen") { CodeInput(TextFieldState(), length = 4) }
                    }
                }
            }
        }
        compose.waitForIdle()
        for ((kind, label, error) in listOf(
            Triple("input", "Container name", KitError),
            Triple("code", "6-digit code", CodeError),
        )) {
            compose.onAllNodes(hasText(label, substring = true), useUnmergedTree = true).assertCountEquals(0)
            compose.onAllNodes(hasContentDescription(label, substring = true), useUnmergedTree = true).assertCountEquals(0)
            val nodes = compose.onNodeWithTag("$kind error").fetchSemanticsNode().descendants()
            val field = nodes.single { it.isEditable() }
            assertEquals("$kind hint", label, field.config.getOrNull(SemanticsProperties.HintText))
            assertNull("$kind content description", field.config.getOrNull(SemanticsProperties.ContentDescription))
            assertEquals("$kind error", error, field.config.getOrNull(SemanticsProperties.Error))
            val notes = nodes.filter { error in it.texts() }
            assertEquals("$kind error text nodes", 1, notes.size)
            assertEquals("$kind error live region", LiveRegionMode.Polite, notes.single().config.getOrNull(SemanticsProperties.LiveRegion))
        }
        for ((kind, hint) in listOf("input" to "Lowercase letters, digits and dashes, up to 32.", "code" to "Shown on the box screen")) {
            val order = compose.onNodeWithTag("$kind hint").fetchSemanticsNode().descendants().filter { it.hasProperties() }
            val field = order.indexOfFirst { it.isEditable() }
            val note = order.indexOfFirst { hint in it.texts() }
            assertTrue("$kind: the hint is not read after the field: ${order.map { it.texts() }}", field >= 0 && note > field)
            assertNull("$kind: error without an error", order[field].config.getOrNull(SemanticsProperties.Error))
        }
    }

    @Test
    fun codeInputIsOneEditableNodeWithAMaxLengthAndNoCellNodes() {
        compose.setContent {
            PaltaTheme {
                Column {
                    Box(Modifier.testTag("field")) {
                        Field("6-digit code") { CodeInput(TextFieldState("482177")) }
                    }
                    Box(Modifier.testTag("standalone")) {
                        CodeInput(TextFieldState("4821"), Modifier.semantics { hintText = "PIN" }, length = 4)
                    }
                }
            }
        }
        compose.waitForIdle()
        val nodes = compose.onNodeWithTag("field").fetchSemanticsNode().descendants()
        val field = nodes.single { it.isEditable() }
        assertEquals("max length", 6, field.config.getOrNull(SemanticsProperties.MaxTextLength))
        assertEquals(
            "nodes under the code input's Field besides the field",
            emptyList<List<String>>(),
            nodes.filter { it.hasProperties() && !it.isEditable() }.map { it.texts() },
        )

        val standalone = compose.onNodeWithTag("standalone").fetchSemanticsNode().descendants().filter { it.hasProperties() }
        assertEquals("standalone nodes", 1, standalone.size)
        val pin = standalone.single()
        assertTrue("standalone node is editable", pin.isEditable())
        assertEquals("standalone hint", "PIN", pin.config.getOrNull(SemanticsProperties.HintText))
        assertNull("standalone content description", pin.config.getOrNull(SemanticsProperties.ContentDescription))
        assertEquals("standalone max length", 4, pin.config.getOrNull(SemanticsProperties.MaxTextLength))
    }

    @Test
    @Config(qualifiers = Phone412)
    fun alertDialogIsOnePaneNamedByItsTitleAndReadTitleFirst() {
        val h = OverlayHandles()
        var visible by mutableStateOf(false)
        compose.setContent { PaltaTheme { OverlayPage(h) { SpecimenDialog(AlertSpecimen.Restart, visible, h) } } }
        compose.onAllNodes(hasText(RestartTitle) or hasText(RestartBody), useUnmergedTree = true).assertCountEquals(0)

        compose.runOnIdle { visible = true }
        compose.waitForIdle()
        compose.onAllNodes(isDialog()).assertCountEquals(1)
        compose.onAllNodes(
            SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, RestartTitle) and
                (isDialog() or hasAnyAncestor(isDialog())),
        ).assertCountEquals(1)
        compose.onNodeWithText(RestartTitle, useUnmergedTree = true).assert(isHeading())
        val read = compose.onNode(isDialog()).fetchSemanticsNode().readingOrder()
            .filter { it in setOf(RestartTitle, RestartBody, "Cancel", "Restart") }
        assertEquals("reading order", listOf(RestartTitle, RestartBody, "Cancel", "Restart"), read)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun dropdownMenuOffersDismissAndReadsEachItemAsOneButton() {
        val h = OverlayHandles()
        var anchor by mutableStateOf(Rect.Zero)
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) {
                    MenuTrigger(356.dp, 32.dp, 40.dp, 40.dp) { anchor = it }
                    SpecimenMenu(MenuSpecimen.Destructive, true, anchor, h)
                }
            }
        }
        compose.waitForIdle()
        for (entry in MenuSpecimen.Destructive.entries) {
            val item = compose.onNodeWithTag(entry.label).fetchSemanticsNode()
            assertEquals("${entry.label} role", Role.Button, item.config.getOrNull(SemanticsProperties.Role))
            assertEquals("${entry.label} text", listOf(entry.label), item.texts())
            assertNull("${entry.label} description", item.config.getOrNull(SemanticsProperties.ContentDescription))
            val described = compose.onNodeWithTag(entry.label, useUnmergedTree = true).fetchSemanticsNode().descendants()
                .filter { it.config.getOrNull(SemanticsProperties.ContentDescription) != null }
            assertEquals("${entry.label} children with a description", 0, described.size)
            assertEquals(
                "${entry.label} disabled",
                !entry.enabled,
                SemanticsProperties.Disabled in item.config,
            )
        }
        compose.onNode(SemanticsMatcher.keyIsDefined(SemanticsActions.Dismiss) and hasAnyAncestor(isDialog()))
            .performSemanticsAction(SemanticsActions.Dismiss)
        compose.waitForIdle()
        assertEquals("dismiss requests from the dismiss action", 1, h.count("dismiss"))
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetIsOnePaneNamedByItsTitleWithADismissAction() {
        val h = OverlayHandles()
        compose.setContent { PaltaTheme { OverlayPage(h) { SpecimenSheet(SheetSpecimen.Pair, true, h) } } }
        compose.waitForIdle()
        compose.onAllNodes(isDialog()).assertCountEquals(1)
        compose.onAllNodes(
            SemanticsMatcher.expectValue(SemanticsProperties.PaneTitle, PairTitle) and
                (isDialog() or hasAnyAncestor(isDialog())),
        ).assertCountEquals(1)
        compose.onNodeWithText(PairTitle, useUnmergedTree = true).assert(isHeading())
        val read = compose.onNode(isDialog()).fetchSemanticsNode().readingOrder()
            .filter { it in setOf(PairTitle, PairSubtitle, "palta-3f2a", "Pair") }
        assertEquals("reading order", listOf(PairTitle, PairSubtitle, "palta-3f2a", "Pair"), read)

        val dismiss = compose.onNode(SemanticsMatcher.keyIsDefined(SemanticsActions.Dismiss) and hasAnyAncestor(isDialog()))
        assertEquals("dismiss action label", "Dismiss", dismiss.fetchSemanticsNode().config[SemanticsActions.Dismiss].label)
        dismiss.performSemanticsAction(SemanticsActions.Dismiss)
        compose.waitForIdle()
        assertEquals("dismiss requests from the dismiss action", 1, h.count("dismiss"))
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetWithoutATitleHasNoPaneTitleAndTheHandleHasNoNode() {
        val h = OverlayHandles()
        compose.setContent { PaltaTheme { OverlayPage(h) { SpecimenSheet(SheetSpecimen.Plain, true, h) } } }
        compose.waitForIdle()
        compose.onAllNodes(
            SemanticsMatcher.keyIsDefined(SemanticsProperties.PaneTitle) and (isDialog() or hasAnyAncestor(isDialog())),
        ).assertCountEquals(0)
        val described = compose.onNode(isDialog()).fetchSemanticsNode().descendants()
            .mapNotNull { it.config.getOrNull(SemanticsProperties.ContentDescription) }
        assertEquals("described nodes in a sheet of plain text", emptyList<List<String>>(), described)
    }

    @Test
    fun sheetSubtitleWithoutATitleIsRejected() {
        val error = compose.compositionError {
            PaltaTheme { Sheet(visible = false, onDismissRequest = {}, subtitle = "living-room-tv") {} }
        }
        assertEquals("Sheet subtitle needs a title", error.message)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun toastReadsAfterThePageEvenWhenComposedBeforeIt() {
        val state = ToastHostState()
        compose.setContent {
            PaltaTheme {
                Box(Modifier.fillMaxSize()) {
                    ToastHost(state, Modifier.fillMaxSize())
                    Column {
                        BasicText("Page content")
                        Button("Restart box", onClick = {})
                    }
                }
            }
        }
        compose.runOnIdle { state.show(SuccessMessage, PaltaTone.Success, 60_000L) }
        compose.waitForIdle()
        val read = compose.onRoot().fetchSemanticsNode().readingOrder()
            .filter { it in setOf("Page content", "Restart box", SuccessMessage) }
        assertEquals("reading order", listOf("Page content", "Restart box", SuccessMessage), read)
        val toast = compose.onNodeWithText(SuccessMessage).fetchSemanticsNode()
        val host = checkNotNull(generateSequence(toast.parent) { it.parent }.firstOrNull {
            it.config.getOrNull(SemanticsProperties.IsTraversalGroup) == true
        }) { "the toast has no traversal group above it" }
        assertEquals("toast host traversal index", 1f, host.config.getOrNull(SemanticsProperties.TraversalIndex))
    }

    @Test
    @Config(qualifiers = Phone412)
    fun toastIsOnePoliteNodeWithNoActionsAndItsCopyInASheetIsSilent() {
        val h = OverlayHandles()
        val state = ToastHostState()
        var sheet by mutableStateOf(false)
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) {
                    SpecimenSheet(SheetSpecimen.Container, sheet, h)
                    ToastHost(state, Modifier.fillMaxSize())
                }
            }
        }
        compose.runOnIdle { state.show(SuccessMessage, PaltaTone.Success, 60_000L) }
        compose.waitForIdle()
        val node = compose.onNodeWithText(SuccessMessage).fetchSemanticsNode()
        assertEquals("toast texts", listOf(SuccessMessage), node.texts())
        assertEquals("toast live region", LiveRegionMode.Polite, node.config.getOrNull(SemanticsProperties.LiveRegion))
        assertTrue("the toast is focusable", SemanticsProperties.Focused !in node.config)
        assertTrue("the toast has a click action", SemanticsActions.OnClick !in node.config)
        assertTrue("the toast takes focus requests", SemanticsActions.RequestFocus !in node.config)
        assertNull("toast icon description", node.config.getOrNull(SemanticsProperties.ContentDescription))

        compose.runOnIdle { sheet = true }
        compose.waitForIdle()
        val routed = compose.onNode(hasText(SuccessMessage) and hasAnyAncestor(isDialog())).fetchSemanticsNode()
        assertNull("live region on the toast moved into the sheet", routed.config.getOrNull(SemanticsProperties.LiveRegion))
    }

    /** The tabs of the [NavTabsStyle] whose name is the tag [host], in order. */
    private fun tabNodes(host: String, tabs: List<MediaTab>): List<SemanticsNode> =
        tabs.map { compose.onNode(isTab(it) and hasAnyAncestor(hasTestTag(host))).fetchSemanticsNode() }

    @Test
    @Config(qualifiers = Phone412)
    fun navTabsAreOneRowOfSingleTabStopsInAGroupReadLast() {
        compose.setContent {
            PaltaTheme {
                Column {
                    for (style in NavTabsStyle.entries) {
                        Box(Modifier.testTag(style.name)) { MediaTabs(TabbedHandles(style, selected = MediaTab.Content)) }
                    }
                }
            }
        }
        val tabs = MediaTab.entries.take(3)
        for (style in NavTabsStyle.entries) {
            val nodes = tabNodes(style.name, tabs)
            val group = checkNotNull(generateSequence(nodes.first().parent) { it.parent }.firstOrNull {
                it.config.getOrNull(SemanticsProperties.IsTraversalGroup) == true
            }) { "$style: no traversal group above the tabs" }
            assertEquals("$style traversal index", 1f, group.config.getOrNull(SemanticsProperties.TraversalIndex))

            val row = checkNotNull(nodes.first().parent)
            val info = checkNotNull(row.config.getOrNull(SemanticsProperties.CollectionInfo)) { "$style: no collection info" }
            assertEquals("$style rows and columns", 1 to 3, info.rowCount to info.columnCount)
            assertTrue("$style: the row is focusable", SemanticsProperties.Focused !in row.config)
            assertEquals("$style: nodes in the row", nodes.map { it.id }, row.traversal().map { it.id })

            nodes.forEachIndexed { index, node ->
                val label = "$style ${tabs[index].label}"
                assertEquals("$label texts", listOf(tabs[index].label), node.texts())
                assertNull("$label: its icon is described", node.config.getOrNull(SemanticsProperties.ContentDescription))
                assertTrue("$label: more than one stop", node.children.isEmpty())
                assertEquals("$label selected", index == 1, node.config.getOrNull(SemanticsProperties.Selected))
                val item = checkNotNull(node.config.getOrNull(SemanticsProperties.CollectionItemInfo)) { "$label: no item info" }
                assertEquals(
                    "$label item info",
                    listOf(0, 1, index, 1),
                    listOf(item.rowIndex, item.rowSpan, item.columnIndex, item.columnSpan),
                )
            }
        }
    }

    @Test
    @Config(qualifiers = Phone320)
    fun fiveNavTabsAtDoubleFontScaleShareOneLabelSizeAndMirrorInRtl() {
        var direction by mutableStateOf(LayoutDirection.Ltr)
        compose.setContent {
            CompositionLocalProvider(
                LocalLayoutDirection provides direction,
                LocalDensity provides Density(LocalDensity.current.density, fontScale = 2f),
            ) {
                PaltaTheme {
                    Column(Modifier.fillMaxSize().background(PaltaTheme.colors.base)) {
                        for (style in NavTabsStyle.entries) {
                            Box(Modifier.testTag(style.name)) {
                                MediaTabs(TabbedHandles(style, count = 5, selected = MediaTab.Content))
                            }
                        }
                    }
                }
            }
        }
        val dp = compose.density.density
        val carbon = tokensOf(PaltaAppearance.Carbon)
        for (side in LayoutDirection.entries) {
            compose.runOnIdle { direction = side }
            compose.waitForIdle()
            for (style in NavTabsStyle.entries) {
                val label = "$side $style"
                val cells = tabNodes(style.name, MediaTab.entries).map { it.boundsInRoot }
                val ordered = if (side == LayoutDirection.Ltr) cells else cells.reversed()
                ordered.zipWithNext().forEach { (a, b) -> assertTrue("$label: cells $a and $b overlap", a.right <= b.left + 0.5f) }

                val sizes = MediaTab.entries.mapIndexed { index, tab ->
                    val text = compose.onNode(
                        hasText(tab.label) and SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult) and
                            hasAnyAncestor(hasTestTag(style.name)),
                        useUnmergedTree = true,
                    )
                    val bounds = text.fetchSemanticsNode().boundsInRoot
                    val cell = cells[index]
                    assertTrue(
                        "$label: ${tab.label} at $bounds leaves its cell $cell",
                        bounds.left >= cell.left && bounds.right <= cell.right && bounds.top >= cell.top && bounds.bottom <= cell.bottom,
                    )
                    val layout = text.textLayout()
                    assertEquals("$label: ${tab.label} lines", 1, layout.lineCount)
                    // didOverflowHeight is also true for a line that only ends in an ellipsis.
                    assertTrue(
                        "$label: ${tab.label} is cut off at the bottom",
                        layout.getLineBottom(0) <= layout.size.height + 0.5f,
                    )
                    val input = layout.layoutInput
                    val size = with(input.density) { input.style.fontSize.toPx() } / dp
                    // A label may only be cut short once the shared size has reached its floor.
                    if (layout.hasVisualOverflow) assertEquals("$label: ${tab.label} cut at this size", 11f, size, 0.2f)
                    size
                }
                assertTrue("$label: label sizes in dp: $sizes", sizes.min() >= 10.95f && abs(sizes.max() - sizes.min()) <= 0.05f)

                val fill = if (style == NavTabsStyle.Docked) carbon.colors.base else carbon.colors.raised
                val pill = carbon.accents.neutral.accentSoft.compositeOver(fill)
                val pixels = compose.onNodeWithTag(style.name).pixels()
                MediaTab.entries.forEachIndexed { index, tab ->
                    val cell = compose.rectIn(style.name, compose.onNode(isTab(tab) and hasAnyAncestor(hasTestTag(style.name))))
                    val expected = if (index == 1) pill else fill
                    assertPixel("$label: fill of ${tab.label}", pixels, cell.left + (3 * dp).toInt(), cell.center.y, expected, 3)
                }
            }
        }
    }
}
