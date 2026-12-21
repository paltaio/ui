package io.palta.ui.components

import androidx.activity.BackEventCompat
import androidx.activity.ComponentActivity
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.test.platform.app.InstrumentationRegistry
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

private val Looks = listOf(
    "carbon" to (PaltaAppearance.Carbon to PaltaAccent.Neutral),
    "graphite" to (PaltaAppearance.Graphite to PaltaAccent.Neutral),
    "paper" to (PaltaAppearance.Paper to PaltaAccent.Neutral),
    "carbon-amber" to (PaltaAppearance.Carbon to PaltaAccent.Amber),
)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone412)
class AlertDialogGoldensTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val goldens = OverlayGoldens(compose, "alert-dialog")
    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var specimen by mutableStateOf(AlertSpecimen.Restart)
    private var loading by mutableStateOf(false)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var started = false

    /** Closes whatever is open, then opens [next] in [look] and lets its enter finish. */
    private fun show(
        next: AlertSpecimen,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        accentColor: PaltaAccent = PaltaAccent.Neutral,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        confirmLoading: Boolean = false,
    ) {
        if (!started) {
            compose.setContent {
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    PaltaTheme(appearance, accent) {
                        OverlayPage(h) { SpecimenDialog(specimen, visible, h, confirmLoading = loading) }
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
            loading = confirmLoading
            visible = true
        }
        compose.waitForIdle()
        compose.applyPhoneInsets(h)
    }

    private fun record(name: String) = goldens.record(name, appearance.tokens.colors.raised)

    @Test
    fun specimensInEveryLookAndRightToLeft() {
        for (next in AlertSpecimen.entries) {
            for ((variant, look) in Looks) {
                // Forget's Danger and Soft buttons draw no accent color, so an accent changes nothing.
                if (next == AlertSpecimen.Forget && look.second != PaltaAccent.Neutral) continue
                show(next, look.first, look.second)
                record("${next.key}_$variant")
            }
        }
        for (next in listOf(AlertSpecimen.Restart, AlertSpecimen.Rename)) {
            show(next, layoutDirection = LayoutDirection.Rtl)
            record("${next.key}_rtl")
        }
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun specimensAt320Dp() {
        for (next in listOf(AlertSpecimen.Restart, AlertSpecimen.Rename)) {
            show(next)
            record("${next.key}_320dp")
        }
    }

    @Test
    fun specimensAtFontScale2() {
        RuntimeEnvironment.setFontScale(2f)
        for (next in listOf(AlertSpecimen.Restart, AlertSpecimen.Rename)) {
            show(next)
            record("${next.key}_font2x")
        }
    }

    @Test
    fun statesInEveryAppearance() {
        val appearances = listOf("carbon" to PaltaAppearance.Carbon, "graphite" to PaltaAppearance.Graphite, "paper" to PaltaAppearance.Paper)
        for ((variant, look) in appearances) {
            show(AlertSpecimen.Restart, look, confirmLoading = true)
            record("loading_$variant")

            show(AlertSpecimen.Restart, look)
            compose.runOnIdle {
                h.dispatcher.dispatchOnBackStarted(BackEventCompat(0f, 0f, 0f, BackEventCompat.EDGE_LEFT))
                h.dispatcher.dispatchOnBackProgressed(BackEventCompat(0f, 0f, 0.5f, BackEventCompat.EDGE_LEFT))
            }
            record("back50_$variant")
            compose.runOnIdle { h.dispatcher.dispatchOnBackCancelled() }
        }
        // Keyboard mode last: an overlay opened in it focuses its dismiss button.
        compose.runOnIdle { InstrumentationRegistry.getInstrumentation().setInTouchMode(false) }
        for ((variant, look) in appearances) {
            show(AlertSpecimen.Restart, look)
            check(compose.runOnIdle { h.inputModes.inputMode } == InputMode.Keyboard) { "the dialog opened in touch mode" }
            record("focused_dismiss_$variant")
            compose.onNodeWithText("Restart").requestFocus()
            record("focused_confirm_$variant")
        }
    }
}
