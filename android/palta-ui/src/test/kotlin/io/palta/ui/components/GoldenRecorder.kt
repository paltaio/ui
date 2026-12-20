package io.palta.ui.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.junit4.ComposeContentTestRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.github.takahirom.roborazzi.captureRoboImage
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.specularRim
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.theme.PaltaAccent
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme

/** One golden page: a titled group drawn on `base`. */
internal class GoldenGroup(val key: String, val title: String, val content: @Composable () -> Unit)

/**
 * Records `src/test/screenshots/<component>_<group>_<variant>.png`. The clock stays paused and each
 * page is captured `100 ms` after it was composed, so a turning spinner always shows the same angle.
 * [record]'s `act` runs after those `100 ms` and before the capture, to press or focus part of the page.
 */
internal class GoldenRecorder(private val compose: ComposeContentTestRule, private val component: String) {
    private var group by mutableStateOf<GoldenGroup?>(null)
    private var appearance by mutableStateOf(PaltaAppearance.Carbon)
    private var accent by mutableStateOf(PaltaAccent.Neutral)
    private var direction by mutableStateOf(LayoutDirection.Ltr)
    private var fontScale by mutableFloatStateOf(1f)
    private var generation by mutableIntStateOf(0)
    private var started = false

    fun record(
        page: GoldenGroup,
        variant: String,
        look: PaltaAppearance = PaltaAppearance.Carbon,
        accentColor: PaltaAccent = PaltaAccent.Neutral,
        layoutDirection: LayoutDirection = LayoutDirection.Ltr,
        scale: Float = 1f,
        act: (ComposeContentTestRule.() -> Unit)? = null,
    ) {
        fun select() {
            group = page
            appearance = look
            accent = accentColor
            direction = layoutDirection
            fontScale = scale
        }
        if (!started) {
            select()
            compose.mainClock.autoAdvance = false
            compose.setContent {
                key(generation) {
                    val density = LocalDensity.current
                    CompositionLocalProvider(
                        LocalLayoutDirection provides direction,
                        LocalDensity provides Density(density.density, fontScale),
                    ) {
                        PaltaTheme(appearance, accent) { group?.let { GoldenPage(it) } }
                    }
                }
            }
            started = true
        } else {
            compose.runOnIdle {
                select()
                generation++
                // With the clock paused, the first swap after setContent is otherwise not applied
                // before the next frame, and the capture shows the previous page.
                Snapshot.sendApplyNotifications()
            }
            compose.mainClock.advanceTimeByFrame()
        }
        compose.mainClock.advanceTimeBy(100)
        act?.invoke(compose)
        compose.onRoot().captureRoboImage("src/test/screenshots/${component}_${page.key}_$variant.png")
    }
}

@Composable
private fun GoldenPage(group: GoldenGroup) {
    val colors = PaltaTheme.colors
    Column(Modifier.fillMaxSize().drawBehind { drawRect(colors.base) }.padding(16.dp)) {
        BasicText(group.title, style = PaltaTheme.typography.secondaryStrong, color = { colors.inkMuted })
        Spacer(Modifier.height(12.dp))
        group.content()
    }
}

/** A `group` plane with its rim and `16.dp` padding. */
@Composable
internal fun GoldenPlane(content: @Composable ColumnScope.() -> Unit) {
    val colors = PaltaTheme.colors
    val radius = PaltaTheme.shapes.plane
    val shape = remember(radius) { SquircleShape(radius) }
    Column(
        Modifier
            .fillMaxWidth()
            .squircleSurface(shape, color = { colors.group })
            .specularRim(shape)
            .padding(16.dp),
        content = content,
    )
}
