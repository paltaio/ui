package io.palta.ui.foundation

import android.view.View
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.theme.PaltaAppearance
import io.palta.ui.theme.PaltaTheme
import java.lang.ref.WeakReference
import kotlin.random.Random
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private val ItemShape = SquircleShape(22.dp)

/** Counts the item node sets Compose creates: one count per new item, none per reuse. */
private class NodeCounter {
    var instances = 0
}

private class CountingNode : Modifier.Node()

private data class CountingElement(val counter: NodeCounter) : ModifierNodeElement<CountingNode>() {
    override fun create(): CountingNode {
        counter.instances++
        return CountingNode()
    }

    override fun update(node: CountingNode) = Unit
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37])
class SquircleCacheGrowthTest {
    @get:Rule val compose = createComposeRule()

    @Test
    fun pathsStayBoundedByNodeInstancesAndAreReleasedWithTheList() {
        val random = Random(1505)
        val heights = List(40) { random.nextInt(52, 301).dp }
        val counter = NodeCounter()
        // The state holds the last layout's items, so it is dropped along with the list.
        var state: LazyListState? = LazyListState()
        lateinit var view: View
        var showList by mutableStateOf(true)
        var hostWidth by mutableStateOf(392.dp)
        var direction by mutableStateOf(LayoutDirection.Ltr)

        val allocated = mutableListOf<WeakReference<Path>>()
        val allocationsBefore = FoundationDrawStats.pathAllocations
        FoundationDrawStats.pathAllocationObserver = { allocated += WeakReference(it) }
        try {
            compose.setContent {
                view = LocalView.current
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    PaltaTheme(PaltaAppearance.Paper) {
                        val colors = PaltaTheme.colors
                        if (showList) {
                            LazyColumn(Modifier.width(hostWidth).height(640.dp), state = checkNotNull(state)) {
                                items(heights.size, contentType = { 0 }) { index ->
                                    Box(
                                        Modifier
                                            .fillMaxWidth()
                                            .height(heights[index])
                                            .then(CountingElement(counter))
                                            .squircleSurface(ItemShape, color = { colors.group }, shadow = { groupShadow })
                                            .specularRim(ItemShape),
                                    )
                                }
                            }
                        }
                    }
                }
            }
            compose.waitForIdle()
            compose.drawFrame(view)
            val maxStep = with(compose.density) { 1200.dp.toPx() }

            repeat(500) { cycle ->
                compose.runOnIdle {
                    checkNotNull(state).dispatchRawDelta(random.nextFloat() * 2f * maxStep - maxStep)
                    hostWidth = random.nextInt(320, 413).dp
                    if (cycle % 50 == 49) {
                        direction = if (direction == LayoutDirection.Ltr) LayoutDirection.Rtl else LayoutDirection.Ltr
                    }
                }
                compose.waitForIdle()
                compose.drawFrame(view)
                val allocations = FoundationDrawStats.pathAllocations - allocationsBefore
                assertTrue(
                    "cycle $cycle: $allocations paths for ${counter.instances} node instances",
                    allocations <= 3 * counter.instances,
                )
            }
            assertTrue("the list drew and allocated paths", allocated.isNotEmpty())
            assertEquals(
                "the observer saw every allocation",
                FoundationDrawStats.pathAllocations - allocationsBefore,
                allocated.size,
            )

            compose.runOnIdle { showList = false }
            state = null
            compose.waitForIdle()
            repeat(2) { compose.mainClock.advanceTimeByFrame() }
            compose.waitForIdle()
            // Until the next draw, the root's cached drawing order still lists the removed list.
            compose.drawFrame(view)
        } finally {
            FoundationDrawStats.pathAllocationObserver = null
        }

        for (attempt in 1..10) {
            if (allocated.all { it.get() == null }) break
            System.gc()
            System.runFinalization()
        }
        val alive = allocated.count { it.get() != null }
        assertEquals("paths still reachable after the list left the composition", 0, alive)
    }
}
