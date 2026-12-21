package io.palta.ui.foundation

import android.view.View
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import io.palta.ui.components.Button
import io.palta.ui.components.ButtonVariant
import io.palta.ui.components.ContainerTitle
import io.palta.ui.components.GestureNav
import io.palta.ui.components.ListRow
import io.palta.ui.components.LocalDisplayCorners
import io.palta.ui.components.OverlayHandles
import io.palta.ui.components.OverlayPage
import io.palta.ui.components.OverlayProbe
import io.palta.ui.components.Phone412
import io.palta.ui.components.PhoneCorners
import io.palta.ui.components.PlaneTag
import io.palta.ui.components.Section
import io.palta.ui.components.Sheet
import io.palta.ui.components.SheetSpecimen
import io.palta.ui.components.SpecimenSheet
import io.palta.ui.components.dispatchNavInsets
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val PlaneShape = SquircleShape(28.dp)
private val ControlShape = SquircleShape(14.dp)
private val GroupShape = SquircleShape(22.dp)
private const val ListTag = "sections"

private data class Delta(val builds: Int, val allocations: Int, val masks: Int = 0)

/** Counter deltas expected for one box on each kind of appearance flip. */
private class FlipCosts(val firstToPaper: Delta, val toCarbon: Delta, val laterToPaper: Delta)

private enum class Specimen(val costs: FlipCosts) {
    /** `200 x 120.dp` raised plane: floatShadow, rim and an Outer ring, focused in keyboard mode. */
    A(FlipCosts(Delta(0, 0), Delta(0, 0), Delta(0, 0))),

    /** `48.dp` control with controlEdge: one inset layer on dark, an inset ring and a drop row on Paper. */
    B(FlipCosts(Delta(2, 1), Delta(1, 0), Delta(2, 0))),

    /** `200 x 120.dp` group plane with groupShadow: no layers on dark, one drop layer on Paper. */
    C(FlipCosts(Delta(1, 1), Delta(0, 0), Delta(1, 0))),

    /** Specimen A with an equal copy of floatShadow: the same layers, drawn without masks. */
    D(FlipCosts(Delta(0, 0), Delta(0, 0), Delta(0, 0))),
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class SquircleAllocationTest {
    @get:Rule val compose = createComposeRule()

    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var tick by mutableIntStateOf(0)
    private var planeWidth by mutableStateOf(200.dp)
    private var planeHeight by mutableStateOf(120.dp)
    private var colorReads = 0
    private var firstDraw = Delta(0, 0)

    private lateinit var inputModes: InputModeManager
    private lateinit var view: View
    private val focusRequester = FocusRequester()

    private fun measure(block: () -> Unit): Delta {
        val builds = FoundationDrawStats.pathBuilds
        val allocations = FoundationDrawStats.pathAllocations
        val masks = FoundationDrawStats.maskBuilds
        block()
        return Delta(
            FoundationDrawStats.pathBuilds - builds,
            FoundationDrawStats.pathAllocations - allocations,
            FoundationDrawStats.maskBuilds - masks,
        )
    }

    /** Applies [change] and draws the next frame. */
    private fun frame(change: () -> Unit) {
        compose.runOnIdle(change)
        compose.waitForIdle()
        compose.drawFrame(view)
    }

    /** Shows [specimen] and draws it once; returns what that first draw built. */
    private fun show(specimen: Specimen): Delta = measure {
        compose.setContent {
            inputModes = LocalInputModeManager.current
            view = LocalView.current
            PaltaTheme(appearance, accent) {
                val colors = PaltaTheme.colors
                Box(Modifier.padding(48.dp)) {
                    when (specimen) {
                        Specimen.A, Specimen.D -> {
                            val source = remember { MutableInteractionSource() }
                            Box(
                                Modifier
                                    .size(planeWidth, planeHeight)
                                    .focusRing(source, PlaneShape)
                                    .squircleSurface(
                                        PlaneShape,
                                        color = { tick; colorReads++; colors.raised },
                                        shadow = if (specimen == Specimen.A) {
                                            { floatShadow }
                                        } else {
                                            { floatShadow.toList() }
                                        },
                                    )
                                    .specularRim(PlaneShape)
                                    .focusRequester(focusRequester)
                                    .focusable(interactionSource = source),
                            )
                        }
                        Specimen.B -> Box(
                            Modifier.size(48.dp).squircleSurface(
                                ControlShape,
                                color = { tick; colorReads++; colors.control },
                                shadow = { controlEdge },
                            ),
                        )
                        Specimen.C -> Box(
                            Modifier.size(200.dp, 120.dp).squircleSurface(
                                GroupShape,
                                color = { tick; colorReads++; colors.group },
                                shadow = { groupShadow },
                            ),
                        )
                    }
                }
            }
        }
        compose.waitForIdle()
        if (specimen == Specimen.A || specimen == Specimen.D) {
            compose.runOnIdle {
                inputModes.requestInputMode(InputMode.Keyboard)
                check(inputModes.inputMode == InputMode.Keyboard)
            }
            compose.runOnIdle { focusRequester.requestFocus() }
            compose.waitForIdle()
        }
        compose.drawFrame(view)
    }

    private fun flipAppearance(to: PaltaAppearance) = measure { frame { appearance = to } }

    /** Runs the draw and flip steps on [specimen]; [firstDraw] holds what its first draw built. */
    private fun runFlips(specimen: Specimen) {
        firstDraw = show(specimen)

        val readsBefore = colorReads
        assertEquals(
            "100 draw invalidations",
            Delta(0, 0),
            measure { repeat(100) { frame { tick++ } } },
        )
        assertTrue(
            "the color lambda ran on every invalidation, ran ${colorReads - readsBefore} times",
            colorReads - readsBefore >= 100,
        )

        val accents = PaltaAccent.entries
        assertEquals(
            "20 accent flips on Carbon",
            Delta(0, 0),
            measure { repeat(20) { index -> frame { accent = accents[(index + 1) % accents.size] } } },
        )
        frame { accent = PaltaAccent.Neutral }
        assertEquals(
            "10 Carbon and Graphite flips",
            Delta(0, 0),
            measure {
                repeat(10) { index ->
                    frame { appearance = if (index % 2 == 0) PaltaAppearance.Graphite else PaltaAppearance.Carbon }
                }
            },
        )
        check(appearance == PaltaAppearance.Carbon)

        val costs = specimen.costs
        assertEquals("first Carbon to Paper flip", costs.firstToPaper, flipAppearance(PaltaAppearance.Paper))
        assertEquals("Paper to Carbon", costs.toCarbon, flipAppearance(PaltaAppearance.Carbon))
        repeat(5) { trip ->
            assertEquals("Carbon to Paper, round trip ${trip + 2}", costs.laterToPaper, flipAppearance(PaltaAppearance.Paper))
            assertEquals("Paper to Carbon, round trip ${trip + 2}", costs.toCarbon, flipAppearance(PaltaAppearance.Carbon))
        }
    }

    @Test
    fun planeWithShadowRimAndRingBuildsOnlyOnASizeChange() {
        runFlips(Specimen.A)
        assertEquals("the first draw builds one mask per blurred drop layer", 2, firstDraw.masks)
        val wider = measure { frame { planeWidth = 220.dp } }
        assertTrue("a size change rebuilds paths, got $wider", wider.builds > 0)
        assertEquals("a size change allocates nothing", 0, wider.allocations)
        assertEquals("a width change, both masks collapsed along x", 0, wider.masks)
        // At 120.dp the ambient mask's y axis is not collapsed: 390 x 294 becomes 390 x 321.
        val taller = measure { frame { planeHeight = 140.dp } }
        assertEquals("a height change rebuilds only the ambient mask", 1, taller.masks)
    }

    @Test
    fun tallDockedPlaneBuildsNoMaskWhileItsHeightChanges() {
        var height by mutableStateOf(300.dp)
        var bottom by mutableStateOf(37.8.dp)
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                val colors = PaltaTheme.colors
                val shape = SquircleShape(28.dp, 28.dp, bottom, bottom)
                Box(Modifier.padding(48.dp)) {
                    Box(
                        Modifier
                            .size(376.7.dp, height)
                            .squircleSurface(shape, color = { tick; colors.raised }, shadow = { floatShadow }),
                    )
                }
            }
        }
        compose.waitForIdle()
        compose.drawFrame(view)
        val sweep = measure { repeat(20) { frame { height += 15.dp } } }
        check(height == 600.dp)
        assertEquals("masks built over the 300..600.dp sweep", 0, sweep.masks)
        assertEquals("paths allocated over the sweep", 0, sweep.allocations)
        val corners = measure { frame { bottom = 28.dp } }
        assertEquals("masks built when the bottom radii change", 2, corners.masks)
        val back = measure { frame { bottom = 37.8.dp } }
        assertEquals("masks built when the bottom radii change back", 0, back.masks)
    }

    @Test
    fun shapeProviderWithEqualShapesBuildsNothing() {
        compose.setContent {
            view = LocalView.current
            PaltaTheme {
                val colors = PaltaTheme.colors
                val shape = remember { { SquircleShape(28.dp) } }
                Box(Modifier.padding(48.dp)) {
                    Box(
                        Modifier
                            .size(200.dp, 120.dp)
                            .squircleSurface(shape, color = { tick; colors.raised }, shadow = { floatShadow }),
                    )
                }
            }
        }
        compose.waitForIdle()
        compose.drawFrame(view)
        val draws = measure { repeat(100) { frame { tick++ } } }
        assertEquals("100 draws with a new equal shape each time", Delta(0, 0), draws)
    }

    @Test
    fun equalCopyOfFloatShadowNeverBuildsMasks() {
        runFlips(Specimen.D)
        val resize = measure { frame { planeWidth = 220.dp } }
        assertTrue("a size change rebuilds, got $resize", resize.builds > 0)
        assertEquals("a size change builds no masks", 0, resize.masks)
    }

    @Test
    fun controlEdgeRebuildsItsSlotsOnDarkAndPaperFlips() = runFlips(Specimen.B)

    @Test
    fun groupShadowAllocatesOnlyTheFirstPaperSlot() = runFlips(Specimen.C)

    @Test
    fun warmedLazyColumnScrollsWithoutBuildingOrAllocatingPaths() {
        val state = LazyListState()
        compose.setContent {
            view = LocalView.current
            PaltaTheme(PaltaAppearance.Paper) {
                val colors = PaltaTheme.colors
                LazyColumn(Modifier.fillMaxWidth().height(640.dp), state = state) {
                    items(60, contentType = { 0 }) {
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .height(64.dp)
                                .squircleSurface(GroupShape, color = { colors.group }, shadow = { groupShadow })
                                .specularRim(GroupShape),
                        )
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.drawFrame(view)
        val step = with(compose.density) { 32.dp.toPx() }

        fun scrollToEnd(direction: Float) {
            val more = { if (direction > 0) state.canScrollForward else state.canScrollBackward }
            while (compose.runOnIdle(more)) frame { state.dispatchRawDelta(direction * step) }
        }

        val warmUp = measure {
            scrollToEnd(1f)
            scrollToEnd(-1f)
        }
        assertTrue("items entering the viewport during warm-up drew and built paths, got $warmUp", warmUp.builds > 0)

        val scrolled = measure {
            repeat(10) {
                scrollToEnd(1f)
                scrollToEnd(-1f)
            }
        }
        assertEquals("10 round trips through a warmed list", Delta(0, 0), scrolled)
    }

    @Test
    fun warmedListOfSectionsScrollsWithoutBuildingOrAllocatingPaths() {
        val state = LazyListState()
        compose.setContent {
            view = LocalView.current
            PaltaTheme(PaltaAppearance.Paper) {
                LazyColumn(
                    Modifier.testTag(ListTag).fillMaxWidth().height(640.dp).padding(horizontal = 16.dp),
                    state = state,
                ) {
                    items(20, contentType = { 0 }) { section ->
                        Section(header = "Group $section") {
                            repeat(5) { row ->
                                ListRow(
                                    "Row $row",
                                    Modifier.testTag("row $section $row"),
                                    leadingIcon = PaltaIcons.Cube,
                                    onClick = {},
                                )
                            }
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.drawFrame(view)
        val step = with(compose.density) { 64.dp.toPx() }

        val warmUp = measure { scrollRoundTrip(state, step) }
        assertTrue("Sections entering the viewport during warm-up built paths, got $warmUp", warmUp.builds > 0)

        val scrolled = measure { repeat(10) { scrollRoundTrip(state, step) } }
        assertEquals("10 round trips through a warmed list of Sections", Delta(0, 0), scrolled)

        // Rows reused by the list still know their place: the second row of the first Section draws its hairline.
        val colors = PaltaAppearance.Paper.tokens.colors
        val row = compose.boundsIn(ListTag, "row 0 1")
        assertPixel(
            "hairline above the second row after the scrolls",
            compose.onNodeWithTag(ListTag).pixels(), row.center.x, row.top,
            colors.hairline.compositeOver(colors.group),
        )
    }

    /** Scrolls [state] to its end and back, drawing every frame. */
    private fun scrollRoundTrip(state: LazyListState, step: Float) {
        for (direction in floatArrayOf(1f, -1f)) {
            val more = { if (direction > 0) state.canScrollForward else state.canScrollBackward }
            while (compose.runOnIdle(more)) frame { state.dispatchRawDelta(direction * step) }
        }
    }

    @Test
    @Config(qualifiers = Phone412)
    fun sheetPlaneBuildsNoMaskWhileItsHeightChanges() {
        val h = OverlayHandles()
        var spacer by mutableStateOf(100.dp)
        compose.setContent {
            PaltaTheme {
                OverlayPage(h) {
                    CompositionLocalProvider(LocalDisplayCorners provides PhoneCorners) {
                        Sheet(
                            visible = true,
                            onDismissRequest = {},
                            modifier = Modifier.testTag(PlaneTag),
                            title = ContainerTitle,
                            subtitle = "jellyfin 10.10.3, signed",
                            footer = { Button("Restart", {}, Modifier.weight(1f), ButtonVariant.Soft) },
                        ) {
                            OverlayProbe(h)
                            Box(Modifier.fillMaxWidth().height(spacer))
                        }
                    }
                }
            }
        }
        compose.waitForIdle()
        val dp = compose.density.density
        fun planeHeight(): Dp = (compose.onNodeWithTag(PlaneTag).fetchSemanticsNode().size.height / dp).dp
        val overhead = planeHeight() - 100.dp
        compose.runOnIdle { spacer = 300.dp - overhead }
        compose.waitForIdle()
        compose.drawFrame(checkNotNull(h.view))
        check(kotlin.math.abs(planeHeight().value - 300f) < 1f) { "the plane is ${planeHeight()} tall, not 300.dp" }

        val sweep = measure {
            repeat(20) {
                compose.runOnIdle { spacer += 15.dp }
                compose.waitForIdle()
                compose.drawFrame(checkNotNull(h.view))
            }
        }
        check(kotlin.math.abs(planeHeight().value - 600f) < 1f) { "the plane is ${planeHeight()} tall, not 600.dp" }
        assertEquals("masks built over the 300..600.dp sweep", 0, sweep.masks)
    }

    @Test
    @Config(qualifiers = Phone412)
    fun dockedSheetBuildsOneShadowMaskOnItsFirstKeyboardLiftAndNoneAfter() {
        val h = OverlayHandles()
        compose.setContent { PaltaTheme { OverlayPage(h) { SpecimenSheet(SheetSpecimen.Container, true, h, PhoneCorners) } } }
        compose.waitForIdle()
        val dp = compose.density.density
        fun keyboard(px: Int) {
            compose.runOnIdle { dispatchNavInsets(h.window.decorView, GestureNav.copy(ime = (px / dp).dp)) }
            compose.waitForIdle()
            compose.drawFrame(checkNotNull(h.view))
        }
        keyboard(0)
        val steps = (16 * dp).roundToInt()
        fun up() = measure { for (px in 0..steps) keyboard(px) }
        fun down() = measure { for (px in steps downTo 0) keyboard(px) }

        // The shadow's key contour snaps from the docked to the floating radius once; its ambient
        // contour stays floating.
        assertEquals("masks built as the keyboard lifts the docked sheet", 1, up().masks)
        assertEquals("masks built as the keyboard closes", 0, down().masks)
        assertEquals("masks built on a second keyboard lift", 0, up().masks)
        assertEquals("masks built as the keyboard closes again", 0, down().masks)
    }
}
