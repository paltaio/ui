package io.palta.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.junit4.v2.createComposeRule
import io.palta.ui.tokens.PaltaTokens
import java.lang.reflect.Method
import java.lang.reflect.Modifier
import org.junit.Assert.assertEquals
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** Public getters by property name, with the suffix Kotlin adds to value class accessors removed. */
private fun getters(type: Class<*>): Map<String, Method> = type.methods
    .filter {
        it.parameterCount == 0 &&
            !Modifier.isStatic(it.modifiers) &&
            it.declaringClass != Any::class.java &&
            it.name.length > 3 &&
            it.name.startsWith("get") &&
            it.name[3].isUpperCase() &&
            '$' !in it.name
    }
    .associateBy { it.name.substring(3).substringBefore('-').replaceFirstChar(Char::lowercaseChar) }

private fun Map<String, Method>.read(name: String, target: Any): Any? =
    getValue(name).invoke(target)

private fun tokens(appearance: PaltaAppearance): PaltaTokens.Theme = when (appearance) {
    PaltaAppearance.Carbon -> PaltaTokens.carbon
    PaltaAppearance.Graphite -> PaltaTokens.graphite
    PaltaAppearance.Paper -> PaltaTokens.paper
}

private val Combinations = PaltaAppearance.entries.flatMap { appearance ->
    PaltaAccent.entries.map { accent -> appearance to accent }
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [31, 33, 34, 37])
class PaltaTokenMappingTest {
    @get:Rule val compose = createComposeRule()

    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)

    private lateinit var colors: PaltaColors
    private lateinit var elevation: PaltaElevation
    private lateinit var shapes: PaltaShapes
    private lateinit var motion: PaltaMotion

    private fun start() {
        compose.setContent {
            PaltaTheme(appearance, accent) {
                colors = PaltaTheme.colors
                elevation = PaltaTheme.elevation
                shapes = PaltaTheme.shapes
                motion = PaltaTheme.motion
            }
        }
        compose.waitForIdle()
    }

    private fun forEachCombination(verify: (label: String, PaltaAppearance, PaltaAccent) -> Unit) {
        start()
        assertEquals(15, Combinations.size)
        for (order in listOf(Combinations, Combinations.reversed())) {
            for ((nextAppearance, nextAccent) in order) {
                compose.runOnIdle {
                    appearance = nextAppearance
                    accent = nextAccent
                }
                compose.waitForIdle()
                compose.runOnIdle { verify("$nextAppearance/$nextAccent", nextAppearance, nextAccent) }
            }
        }
    }

    @Test
    fun colorsMatchTokens() = forEachCombination { label, nextAppearance, nextAccent ->
        val theme = tokens(nextAppearance)
        val accentTokens = getters(PaltaTokens.Accents::class.java)
            .read(nextAccent.name.replaceFirstChar(Char::lowercaseChar), theme.accents)!!
        assertEquals("$label isDark", nextAppearance != PaltaAppearance.Paper, colors.isDark)

        val roles = getters(PaltaColors::class.java)
        val tones = getters(PaltaTokens.Tones::class.java)
        val surfaces = getters(PaltaTokens.Colors::class.java)
        val accents = getters(PaltaTokens.Accent::class.java)
        var paired = 0
        for ((name, getter) in roles) {
            if (name in tones) continue
            val expected = when (name) {
                in surfaces -> surfaces.read(name, theme.colors)
                in accents -> accents.read(name, accentTokens)
                else -> {
                    fail("$label: PaltaColors.$name has no token field")
                    null
                }
            }
            assertEquals("$label $name", expected, getter.invoke(colors))
            paired++
        }
        assertEquals("$label paired color properties", surfaces.size + accents.size, paired)
    }

    @Test
    fun toneColorsMatchTokens() = forEachCombination { label, nextAppearance, _ ->
        val theme = tokens(nextAppearance)
        val roles = getters(PaltaColors::class.java)
        val tones = getters(PaltaTokens.Tones::class.java)
        val toneFields = getters(PaltaTokens.Tone::class.java)
        val toneProperties = getters(PaltaToneColors::class.java)
        assertEquals("$label tone property names", toneFields.keys, toneProperties.keys)
        assertEquals("$label tone count", 5, tones.size)
        for (tone in tones.keys) {
            val holder = roles.read(tone, colors)!!
            val expected = tones.read(tone, theme.tones)!!
            for (name in toneFields.keys) {
                assertEquals("$label $tone.$name", toneFields.read(name, expected), toneProperties.read(name, holder))
            }
        }
    }

    @Test
    fun elevationMatchesTokens() = forEachCombination { label, nextAppearance, _ ->
        val theme = tokens(nextAppearance)
        val tokenLists = getters(PaltaTokens.Elevation::class.java)
        val lists = getters(PaltaElevation::class.java)
        val tokenLayer = getters(PaltaTokens.Layer::class.java)
        val layer = getters(PaltaShadowLayer::class.java)
        assertEquals("$label elevation list names", tokenLists.keys, lists.keys)
        assertEquals("$label layer field names", tokenLayer.keys, layer.keys)
        assertEquals("$label elevation list count", 6, lists.size)
        for (name in tokenLists.keys) {
            val expected = tokenLists.read(name, theme.elevation) as List<*>
            val actual = lists.read(name, elevation) as List<*>
            assertEquals("$label $name length", expected.size, actual.size)
            for (index in expected.indices) {
                for (field in tokenLayer.keys) {
                    assertEquals(
                        "$label $name[$index].$field",
                        tokenLayer.read(field, expected[index]!!),
                        layer.read(field, actual[index]!!),
                    )
                }
            }
        }
    }

    @Test
    fun shapesMatchTokens() {
        start()
        val radii = getters(PaltaTokens.Radii::class.java)
        val properties = getters(PaltaShapes::class.java) - "smoothing"
        assertEquals("radius names", radii.keys, properties.keys)
        assertEquals("radius count", 7, radii.size)
        for (name in radii.keys) {
            assertEquals(name, radii.read(name, PaltaTokens.radii), properties.read(name, shapes))
        }
        assertEquals("smoothing", PaltaTokens.smoothing, shapes.smoothing, 0f)
    }

    @Test
    fun motionMatchesTokens() {
        start()
        val tokenSprings = getters(PaltaTokens.Motion::class.java) - "pressRelease"
        val springs = getters(PaltaMotion::class.java).filterValues { it.returnType == PaltaSpringSpec::class.java }
        assertEquals("spring names", tokenSprings.keys, springs.keys)
        assertEquals("spring count", 3, springs.size)
        for (name in springs.keys) {
            val expected = tokenSprings.read(name, PaltaTokens.Motion) as PaltaTokens.Spring
            val actual = springs.read(name, motion) as PaltaSpringSpec
            assertEquals("$name damping", expected.damping, actual.dampingRatio, 0f)
            assertEquals("$name stiffness", expected.stiffness, actual.stiffness, 0f)
        }

        val press = PaltaTokens.Motion.pressRelease
        assertEquals("press duration", press.durationMs, motion.pressReleaseDurationMillis)
        val expectedEasing = CubicBezierEasing(press.x1, press.y1, press.x2, press.y2)
        for (step in 1..9) {
            val fraction = step / 10f
            assertEquals(
                "press easing at $fraction",
                expectedEasing.transform(fraction),
                motion.pressReleaseEasing.transform(fraction),
                0f,
            )
        }
    }
}
