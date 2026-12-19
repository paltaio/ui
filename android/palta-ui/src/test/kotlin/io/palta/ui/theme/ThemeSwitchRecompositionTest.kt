package io.palta.ui.theme

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.ExperimentalComposeRuntimeApi
import androidx.compose.runtime.RecomposeScope
import androidx.compose.runtime.Recomposer
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.tooling.CompositionObserver
import androidx.compose.runtime.tooling.CompositionObserverHandle
import androidx.compose.runtime.tooling.CompositionRegistrationObserver
import androidx.compose.runtime.tooling.ObservableComposition
import androidx.compose.runtime.tooling.observe
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.tokens.PaltaTokens
import kotlin.math.abs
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

private val Backdrop = Color(0xFFFF00FF)
private val DarkMarker = Color(0xFFFF0000)
private val LightMarker = Color(0xFF0000FF)
private val Combinations = PaltaAppearance.entries.flatMap { appearance ->
    PaltaAccent.entries.map { accent -> appearance to accent }
}

private fun themeTokens(appearance: PaltaAppearance): PaltaTokens.Theme = when (appearance) {
    PaltaAppearance.Carbon -> PaltaTokens.carbon
    PaltaAppearance.Graphite -> PaltaTokens.graphite
    PaltaAppearance.Paper -> PaltaTokens.paper
}

private fun IntArray.countNear(expected: Color, tolerance: Int = 2): Int {
    val target = expected.toArgb()
    return count { channelsWithin(it, target, tolerance) }
}

private fun channelsWithin(actual: Int, expected: Int, tolerance: Int): Boolean {
    for (shift in intArrayOf(0, 8, 16)) {
        if (abs(((actual shr shift) and 0xFF) - ((expected shr shift) and 0xFF)) > tolerance) return false
    }
    return true
}

/** Records scope entries and invalidations reported by the composition observer. */
@OptIn(ExperimentalComposeRuntimeApi::class)
private class ScopeRecorder : CompositionObserver {
    private var lastEntered: RecomposeScope? = null
    private var recording = false
    private var steady = false
    private val leafScopes = HashSet<RecomposeScope>()
    private val entries = HashMap<RecomposeScope, Int>()
    private val invalidations = HashMap<RecomposeScope, Int>()

    var eventCount = 0
        private set

    val leafScopeCount get() = leafScopes.size
    val leafEntries get() = entries.values.sum()
    val leafInvalidations get() = invalidations.values.sum()

    /** The scope whose body is running now, valid only as the first statement of a restartable composable. */
    fun currentScope(): RecomposeScope? = lastEntered

    /** Called first in the content lambda: every scope entered from here until [endLeaves] is a leaf scope. */
    fun beginLeaves() {
        if (!steady) recording = true
    }

    fun endLeaves() {
        recording = false
    }

    /** Called first in a restartable composable the test itself reads state in. */
    fun excludeCurrent() {
        lastEntered?.let(leafScopes::remove)
    }

    /** After this, entries and invalidations of leaf scopes are counted. */
    fun settle() {
        recording = false
        steady = true
    }

    fun entriesOf(scope: RecomposeScope) = entries[scope] ?: 0
    fun invalidationsOf(scope: RecomposeScope) = invalidations[scope] ?: 0

    override fun onBeginComposition(composition: ObservableComposition) {
        eventCount++
    }

    override fun onScopeEnter(scope: RecomposeScope) {
        eventCount++
        lastEntered = scope
        if (recording) leafScopes += scope
        if (steady && scope in leafScopes) entries.merge(scope, 1, Int::plus)
    }

    override fun onReadInScope(scope: RecomposeScope, value: Any) = Unit

    override fun onScopeExit(scope: RecomposeScope) = Unit

    override fun onEndComposition(composition: ObservableComposition) = Unit

    override fun onScopeInvalidated(scope: RecomposeScope, value: Any?) {
        if (steady && scope in leafScopes) invalidations.merge(scope, 1, Int::plus)
    }

    override fun onScopeDisposed(scope: RecomposeScope) = Unit
}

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
}

@Composable
private fun Leaves(x: Instruments, withControl: Boolean) {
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

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
@OptIn(ExperimentalComposeRuntimeApi::class)
class ThemeSwitchRecompositionTest {
    @get:Rule val compose = createComposeRule()

    private val recorder = ScopeRecorder()
    private val instruments = Instruments(recorder)
    private val handles = mutableListOf<CompositionObserverHandle>()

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
        Leaves(instruments, withControl)
        recorder.endLeaves()
    }
    private var withControl = false

    private fun attachObserver() {
        val registration = object : CompositionRegistrationObserver {
            override fun onCompositionRegistered(composition: ObservableComposition) {
                handles += composition.setObserver(recorder)
            }

            override fun onCompositionUnregistered(composition: ObservableComposition) = Unit
        }
        for (recomposer in Recomposer.runningRecomposers.value) {
            recomposer.observe(registration)?.let(handles::add)
        }
        assertTrue("no running recomposer to observe", handles.isNotEmpty())
    }

    private fun start(control: Boolean = false) {
        withControl = control
        compose.waitForIdle()
        attachObserver()
        compose.setContent {
            if (ready) PaltaTheme(appearance, accent, content)
        }
        compose.runOnIdle { ready = true }
        compose.waitForIdle()
        recorder.settle()
        assertTrue("the observer saw no composition events", recorder.eventCount > 0)
        assertTrue(
            "expected the leaves and their inner scopes to be recorded, got ${recorder.leafScopeCount}",
            recorder.leafScopeCount >= 6,
        )
        assertEquals(1, instruments.probeValues.size)
        assertEquals(themeTokens(PaltaAppearance.Carbon).colors.inkStrong, instruments.probeValues.single())
        assertEquals(1, instruments.coProbeValues.size)
        assertEquals(themeTokens(PaltaAppearance.Carbon).colors.inkStrong, instruments.coProbeValues.single())
    }

    private fun flip(to: Pair<PaltaAppearance, PaltaAccent>) {
        compose.runOnIdle {
            appearance = to.first
            accent = to.second
            instruments.flipTick++
        }
        compose.waitForIdle()
    }

    private fun pixels(tag: String): Pair<IntArray, Pair<Int, Int>> {
        val bitmap = compose.onNodeWithTag(tag).captureToImage().asAndroidBitmap()
        val out = IntArray(bitmap.width * bitmap.height)
        bitmap.getPixels(out, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        return out to (bitmap.width to bitmap.height)
    }

    private fun assertRendered(combination: Pair<PaltaAppearance, PaltaAccent>) {
        val tokens = themeTokens(combination.first)
        val label = "$combination"

        val text = pixels(TextTag).first
        assertTrue(
            "text at $label should draw inkStrong, matched ${text.countNear(tokens.colors.inkStrong)} pixels",
            text.countNear(tokens.colors.inkStrong) >= 20,
        )

        val (box, size) = pixels(BoxTag)
        val (width, height) = size
        val group = tokens.colors.group
        val shadow = tokens.elevation.floatShadow.first().color.compositeOver(group)
        val marker = if (combination.first == PaltaAppearance.Paper) LightMarker else DarkMarker
        fun at(x: Int, y: Int) = box[y * width + x]
        assertTrue("box center at $label", channelsWithin(at(width / 2, height / 2), shadow.toArgb(), 3))
        assertTrue("box marker at $label", channelsWithin(at(width / 16, height / 16), marker.toArgb(), 2))
        assertTrue("box fill at $label", channelsWithin(at(width - 2, height - 2), group.toArgb(), 2))

        val defaultIcon = pixels(DefaultIconTag).first
        assertTrue(
            "default icon tint at $label, matched ${defaultIcon.countNear(tokens.colors.inkDefault)} pixels",
            defaultIcon.countNear(tokens.colors.inkDefault) >= 20,
        )

        val explicitIcon = pixels(ExplicitIconTag).first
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
            val expectedInk = themeTokens(next.first).colors.inkStrong
            val inkChanged = themeTokens(previous.first).colors.inkStrong != expectedInk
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
        assertEquals(themeTokens(PaltaAppearance.Paper).colors.inkStrong, instruments.probeValues.last())
        val burstRecorded = instruments.coProbeValues.subList(coRecordedBeforeBurst, instruments.coProbeValues.size)
        assertTrue("co-invalidated probe composed in the burst", burstRecorded.isNotEmpty())
        assertEquals(
            "co-invalidated probe values in the burst",
            List(burstRecorded.size) { themeTokens(PaltaAppearance.Paper).colors.inkStrong },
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
}
