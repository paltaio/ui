package io.palta.ui.components

import android.view.ViewConfiguration
import androidx.activity.BackEventCompat
import androidx.activity.ComponentActivity
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val Appearances = listOf(
    "carbon" to PaltaAppearance.Carbon,
    "graphite" to PaltaAppearance.Graphite,
    "paper" to PaltaAppearance.Paper,
)

/** Specimens whose footer draws the accent; only these get an accent variant. */
private val AccentSpecimens = setOf(SheetSpecimen.Pair, SheetSpecimen.LongText)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone412)
class SheetGoldensTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val goldens = OverlayGoldens(compose, "sheet")
    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var specimen by mutableStateOf(SheetSpecimen.Pair)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var started = false

    /** Closes whatever is open, then opens [next] in [look] under [insets] and lets its enter finish. */
    private fun show(
        next: SheetSpecimen,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        accentColor: PaltaAccent = PaltaAccent.Neutral,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        insets: NavInsets = GestureNav,
    ) {
        if (!started) {
            compose.setContent {
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    PaltaTheme(appearance, accent) {
                        OverlayPage(h) { SpecimenSheet(specimen, visible, h) }
                    }
                }
            }
            started = true
        }
        compose.runOnIdle { visible = false }
        compose.waitForIdle()
        compose.runOnIdle {
            specimen = next
            appearance = look
            accent = accentColor
            direction = layoutDirection
            visible = true
        }
        compose.waitForIdle()
        compose.applyNavInsets(h, insets)
    }

    private fun record(name: String) = goldens.record(name, appearance.tokens.colors.raised)

    @Test
    fun specimensInEveryLookAndRightToLeft() {
        val specimens = SheetSpecimen.entries
        for (next in specimens) {
            for ((variant, look) in Appearances) {
                show(next, look)
                record("${next.key}_$variant")
            }
            if (next in AccentSpecimens) {
                show(next, accentColor = PaltaAccent.Blue)
                record("${next.key}_carbon-blue")
            }
        }
        for (next in listOf(SheetSpecimen.Pair, SheetSpecimen.Container)) {
            show(next, layoutDirection = LayoutDirection.Rtl)
            record("${next.key}_rtl")
        }
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun specimensAt320Dp() {
        for (next in listOf(SheetSpecimen.Pair, SheetSpecimen.Container)) {
            show(next)
            record("${next.key}_320dp")
        }
    }

    @Test
    fun specimensAtFontScale2() {
        RuntimeEnvironment.setFontScale(2f)
        for (next in listOf(SheetSpecimen.Pair, SheetSpecimen.Container)) {
            show(next)
            record("${next.key}_font2x")
        }
    }

    @Test
    fun statesInEveryAppearance() {
        for ((variant, look) in Appearances) {
            show(SheetSpecimen.Pair, look, insets = GestureNav.copy(ime = 300.dp))
            record("pair_ime-$variant")

            show(SheetSpecimen.Container, look, insets = ThreeButtonNav)
            record("container_3button-$variant")

            show(SheetSpecimen.Container, look)
            val slop = ViewConfiguration.get(h.host.context).scaledTouchSlop.toFloat()
            compose.onNodeWithTag(PlaneTag).performTouchInput {
                down(Offset(width / 2f, 12.dp.toPx()))
                moveBy(Offset(0f, slop + 40.dp.toPx()))
            }
            compose.waitForIdle()
            record("container_drag40-$variant")
            // A pause before lifting leaves no release speed, so the sheet settles back.
            compose.onNodeWithTag(PlaneTag).performTouchInput {
                advanceEventTime(300)
                up()
            }
            compose.waitForIdle()

            show(SheetSpecimen.Container, look)
            compose.runOnIdle {
                h.dispatcher.dispatchOnBackStarted(BackEventCompat(0f, 0f, 0f, BackEventCompat.EDGE_LEFT))
                h.dispatcher.dispatchOnBackProgressed(BackEventCompat(0f, 0f, 0.5f, BackEventCompat.EDGE_LEFT))
            }
            record("container_back50-$variant")
            compose.runOnIdle { h.dispatcher.dispatchOnBackCancelled() }
        }
    }
}
