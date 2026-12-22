package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.test.platform.app.InstrumentationRegistry
import io.palta.ui.icons.PaltaIcons
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import io.palta.ui.theme.tokens
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone412)
class OverlayRowGoldensTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val goldens = OverlayGoldens(compose, "overlay-row")
    private val h = OverlayHandles()
    private var visible by mutableStateOf(false)
    private var overlay by mutableStateOf(RowOverlay.Sheet)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var started = false

    /** Closes whatever is open, then opens [next] in [look] and lets its enter finish. */
    private fun show(
        next: RowOverlay,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
    ) {
        if (!started) {
            compose.setContent {
                CompositionLocalProvider(
                    LocalLayoutDirection provides direction,
                    LocalDisplayCorners provides PhoneCorners,
                ) {
                    PaltaTheme(appearance) {
                        OverlayPage(h) {
                            overlay.Show(visible, h) {
                                Column(Modifier.padding(top = 16.dp)) {
                                    ListRow(
                                        "Release channel", value = "Stable",
                                        leadingIcon = PaltaIcons.Download, onClick = {},
                                    )
                                    Separator()
                                    ListRow("Starts at boot", checked = true, onCheckedChange = {})
                                }
                            }
                        }
                    }
                }
            }
            started = true
        }
        compose.runOnIdle { visible = false }
        compose.waitForIdle()
        compose.runOnIdle {
            overlay = next
            appearance = look
            direction = layoutDirection
            visible = true
        }
        compose.waitForIdle()
        compose.applyNavInsets(h, GestureNav)
    }

    private fun record(name: String) = goldens.record("${overlay.key}_$name", appearance.tokens.colors.raised)

    @Test
    fun rowsInEveryLookAndRightToLeft() {
        for (look in PaltaAppearance.entries) {
            show(RowOverlay.Sheet, look)
            record(look.name.lowercase())
        }
        show(RowOverlay.Dialog)
        record("carbon")
        for (next in RowOverlay.entries) {
            show(next, layoutDirection = LayoutDirection.Rtl)
            record("rtl")
        }
    }

    @Test
    fun pressedAndFocusedRowsInEveryAppearance() {
        for (look in PaltaAppearance.entries) {
            show(RowOverlay.Sheet, look)
            val row = compose.onNodeWithText("Release channel")
            row.performTouchInput { down(center) }
            // Inside the body's scroll container the press waits out the tap timeout.
            compose.mainClock.advanceTimeBy(200)
            record("pressed_${look.name.lowercase()}")
            row.performTouchInput { up() }
        }
        // Keyboard mode last: every overlay opened after it is in it too.
        compose.runOnIdle { InstrumentationRegistry.getInstrumentation().setInTouchMode(false) }
        for (look in PaltaAppearance.entries) {
            show(RowOverlay.Sheet, look)
            check(compose.runOnIdle { h.inputModes.inputMode } == InputMode.Keyboard) { "the sheet opened in touch mode" }
            compose.onNodeWithText("Starts at boot").requestFocus()
            record("focused_${look.name.lowercase()}")
        }
    }
}
