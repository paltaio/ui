package io.palta.ui.components

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.foundation.channelDistance
import io.palta.ui.foundation.pixels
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

/** The five tones and the long message, each with its file name. */
private val Toasts = ToneMessages.map { (tone, message) -> Triple(tone.name.lowercase(), tone, message) } +
    Triple("long", PaltaTone.Success, LongMessage)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [37], qualifiers = Phone412)
class ToastGoldensTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val h = OverlayHandles()
    private val screen = ScreenHandles()
    private var state by mutableStateOf(ToastHostState())
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var bar by mutableStateOf(false)
    private var started = false
    private val seen = HashMap<Int, String>()

    /** Shows [message] in a fresh host state over the page in [look] and lets it enter. */
    private fun show(
        message: String,
        tone: PaltaTone,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        withBar: Boolean = false,
        insets: NavInsets = ThreeButtonNav,
    ) {
        if (!started) {
            compose.setContent {
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    PaltaTheme(appearance) {
                        val colors = PaltaTheme.colors
                        Box(Modifier.testTag(PageTag).fillMaxSize().drawBehind { drawRect(colors.base) }) {
                            HostProbe(h)
                            if (bar) BoxesScreen(screen)
                            ToastHost(state, Modifier.fillMaxSize())
                        }
                    }
                }
            }
            started = true
        }
        compose.runOnIdle {
            appearance = look
            direction = layoutDirection
            bar = withBar
            state = ToastHostState().also { it.show(message, tone, 60_000L) }
        }
        compose.waitForIdle()
        compose.runOnIdle { dispatchNavInsets(h.host, insets) }
        compose.waitForIdle()
    }

    /**
     * Records `src/test/screenshots/toast_<name>.png` from the page. Fails on a capture where the
     * toast's plane did not draw and on one that repeats an earlier capture pixel for pixel.
     */
    private fun record(name: String) {
        val pixels = compose.onNodeWithTag(PageTag).pixels()
        val argb = IntArray(pixels.width * pixels.height) { pixels[it % pixels.width, it / pixels.width] }
        val raised = appearance.tokens.colors.raised
        val drawn = argb.count { channelDistance(it, raised) <= 2 }
        check(drawn >= 2_000) { "$name: the toast plane drew $drawn pixels" }
        val hash = argb.contentHashCode()
        seen[hash]?.let { error("$name repeats $it") }
        seen[hash] = name
        Bitmap.createBitmap(argb, pixels.width, pixels.height, Bitmap.Config.ARGB_8888)
            .captureRoboImage("src/test/screenshots/toast_$name.png")
    }

    @Test
    fun tonesAndTheLongMessageInEveryAppearance() {
        for ((key, tone, message) in Toasts) {
            for ((variant, look) in Appearances) {
                show(message, tone, look)
                record("${key}_$variant")
            }
        }
        for ((key, tone, message) in Toasts.filter { it.first == "success" || it.first == "long" }) {
            show(message, tone, layoutDirection = LayoutDirection.Rtl)
            record("${key}_rtl")
        }
        show(SuccessMessage, PaltaTone.Success, withBar = true)
        record("above-bar")
        show(SuccessMessage, PaltaTone.Success, insets = ThreeButtonNav.copy(ime = 300.dp))
        record("ime")
    }

    @Test
    @Config(qualifiers = Phone412Narrow)
    fun successAndLongAt320Dp() {
        show(SuccessMessage, PaltaTone.Success)
        record("success_320dp")
        show(LongMessage, PaltaTone.Success)
        record("long_320dp")
    }

    @Test
    fun successAndLongAtFontScale2() {
        RuntimeEnvironment.setFontScale(2f)
        show(SuccessMessage, PaltaTone.Success)
        record("success_font2x")
        show(LongMessage, PaltaTone.Success)
        record("long_font2x")
    }
}
