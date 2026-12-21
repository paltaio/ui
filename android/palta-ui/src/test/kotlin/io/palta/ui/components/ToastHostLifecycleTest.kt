package io.palta.ui.components

import androidx.activity.ComponentActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.AccessibilityManager
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalAccessibilityManager
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.v2.createAndroidComposeRule
import androidx.compose.ui.viewinterop.AndroidView
import io.palta.ui.foundation.drawFrame
import io.palta.ui.theme.PaltaTheme
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CountDownLatch
import kotlin.concurrent.thread
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

private const val Frame = 16L

/** One logged frame: the clock, the visible toast's presence and its text. */
private class ToastFrame(val time: Long, val presence: Float, val text: String?)

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33, 34, 37], qualifiers = Phone412)
class ToastHostLifecycleTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val a11y = DoublingAccessibility()
    private var present by mutableStateOf(true)
    private var state by mutableStateOf(ToastHostState())
    private val frames = mutableListOf<ToastFrame>()

    private val now get() = compose.mainClock.currentTime

    /** Composes a host for [state] while [present], under [manager], with the clock paused. */
    private fun host(manager: AccessibilityManager? = a11y) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            PaltaTheme {
                CompositionLocalProvider(LocalAccessibilityManager provides manager) {
                    Box(Modifier.fillMaxSize()) { if (present) ToastHost(state, Modifier.fillMaxSize()) }
                }
            }
        }
        frame()
    }

    private fun frame() {
        compose.mainClock.advanceTimeByFrame()
        compose.runOnIdle {}
        frames += ToastFrame(now, state.presence.value, state.current?.text)
    }

    private fun framesFor(millis: Long) {
        val end = now + millis
        while (now < end) frame()
    }

    /** Runs frames until the visible toast has fully entered; returns that frame's time. */
    private fun untilEntered(): Long {
        repeat(120) {
            frame()
            if (state.presence.value == 1f && !state.presence.isRunning) return now
        }
        error("the toast did not finish entering: presence ${state.presence.value}")
    }

    /** Time of the first logged frame at or after [from] where the presence is below 1. */
    private fun exitStart(from: Long): Long? = frames.firstOrNull { it.time >= from && it.presence < 1f }?.time

    private fun write(block: () -> Unit) = compose.writePaused(block)

    @Test
    fun queueKeepsTheFirstAndDropsTheOldestPendingWhenFull() {
        val queue = ToastHostState()
        for (text in listOf("A", "B", "C", "D", "E")) queue.show(text)
        assertEquals("visible", "A", queue.current?.text)
        assertEquals("pending", listOf("C", "D", "E"), queue.pending.map { it.text })
        val ids = listOf(checkNotNull(queue.current).id) + queue.pending.map { it.id }
        assertEquals("ids in show order", ids.sorted().distinct(), ids)

        queue.dismissCurrent()
        assertEquals("visible after dismissCurrent with no host", "A", queue.current?.text)
        assertEquals("pending after dismissCurrent with no host", listOf("C", "D", "E"), queue.pending.map { it.text })
    }

    @Test
    fun burstInOneFrameShowsTheFirstAndKeepsTheLastThree() {
        host()
        val before = now
        for (n in 1..20) state.show("Message $n")
        assertEquals("frames run during 20 shows", before, now)
        write {}
        assertEquals("visible", "Message 1", state.current?.text)
        assertEquals("pending", listOf("Message 18", "Message 19", "Message 20"), state.pending.map { it.text })
        repeat(3) { frame() }
        compose.onAllNodes(hasText("Message", substring = true)).assertCountEquals(1)
    }

    @Test
    fun accessibilityTimeoutHoldsTheToastAndTheNextOneWaitsForTheExit() {
        host()
        write {
            state.show(SuccessMessage, PaltaTone.Success, 3_000L)
            state.show(NeutralMessage, PaltaTone.Neutral, 3_000L)
        }
        val entered = untilEntered()
        val due = entered + 6_000L
        while (now < due + 1_500L) {
            frame()
            if (now >= due - 4 * Frame) {
                val drawn = compose.onAllNodes(hasText(SuccessMessage) or hasText(NeutralMessage)).fetchSemanticsNodes().size
                assertTrue("$drawn toasts composed at ${now - entered} ms", drawn <= 1)
            }
        }
        for (f in frames.filter { it.time in entered until due - Frame }) {
            assertEquals("presence at ${f.time - entered} ms", 1f, f.presence)
            assertEquals("visible at ${f.time - entered} ms", SuccessMessage, f.text)
        }
        val exit = exitStart(entered)
        assertNotNull("the toast never left", exit)
        assertTrue("the exit started at ${exit!! - entered} ms, not 6000", exit - entered in 6_000L - Frame..6_000L + 3 * Frame)
        val next = frames.first { it.time > exit && it.text == NeutralMessage }.time
        assertTrue("the exit took ${next - exit} ms", next - exit <= 220L + 3 * Frame)
        assertTrue("the success toast asked with icons", a11y.iconRequests.first())
        assertEquals("the neutral toast asked without icons", false, a11y.iconRequests.last())
    }

    @Test
    fun dismissCurrentStartsTheExitAtOnce() {
        host()
        write { state.show(SuccessMessage, PaltaTone.Success) }
        untilEntered()
        framesFor(1_000L)
        write { state.dismissCurrent() }
        repeat(3) { frame() }
        assertTrue("presence 3 frames after dismissCurrent: ${state.presence.value}", state.presence.value < 1f)
    }

    @Test
    fun hostWithoutAnActivityDrawsAndTimesOutInPlace() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            AndroidView(
                factory = { context ->
                    ComposeView(context.applicationContext).apply {
                        setContent {
                            PaltaTheme {
                                CompositionLocalProvider(LocalAccessibilityManager provides a11y) {
                                    ToastHost(state, Modifier.fillMaxSize())
                                }
                            }
                        }
                    }
                },
                modifier = Modifier.fillMaxSize(),
            )
        }
        frame()
        val root = compose.activity.window.decorView
        val drawsBefore = ToastDrawStats.draws.size
        write { state.show(SuccessMessage, PaltaTone.Success, 3_000L) }
        val entered = untilEntered()
        compose.drawFrame(root)
        assertTrue("the toast drew nothing without an Activity", ToastDrawStats.draws.size > drawsBefore)
        while (now < entered + 6_000L + 1_000L) frame()
        val exit = exitStart(entered)
        assertNotNull("the toast never left without an Activity", exit)
        assertTrue("the exit started at ${exit!! - entered} ms, not 6000", exit - entered in 6_000L - Frame..6_000L + 3 * Frame)
        assertNull("visible after the exit", state.current)
    }

    /** Removes the host, checks that nothing runs or changes for 10 s, then composes it again. */
    private fun removeAndReturn(after: String) {
        val id = checkNotNull(state.current) { "no visible toast $after" }.id
        write { present = false }
        frame()
        assertEquals("jobs one frame after removal $after", 0, state.activeJobs)
        // Read after the removal frame, which can still step the animation once before the effect is cancelled.
        val presence = state.presence.value
        compose.mainClock.advanceTimeBy(10_000L)
        assertEquals("visible id 10 s after removal $after", id, state.current?.id)
        assertEquals("presence 10 s after removal $after", presence, state.presence.value)
        assertEquals("jobs 10 s after removal $after", 0, state.activeJobs)

        frames.clear()
        val drawsBefore = ToastDrawStats.draws.size
        write { present = true }
        frame()
        compose.drawFrame(compose.activity.window.decorView)
        assertTrue("the returned host drew nothing $after", ToastDrawStats.draws.size > drawsBefore)
        assertTrue(
            "presence restarted from ${frames.first().presence} instead of $presence $after",
            frames.first().presence >= presence - 0.01f,
        )
        val entered = untilEntered()
        while (now < entered + 3_000L + 500L) frame()
        val exit = exitStart(entered)
        assertNotNull("the toast never left after the host returned $after", exit)
        assertTrue(
            "the toast left ${exit!! - entered} ms after the returned host showed it $after, not a full 3000",
            exit - entered in 3_000L - Frame..3_000L + 3 * Frame,
        )
    }

    @Test
    fun hostRemovedMidTimeoutResumesWithAFullTimeout() {
        host(manager = null)
        write { state.show(SuccessMessage, PaltaTone.Success) }
        untilEntered()
        framesFor(1_000L)
        removeAndReturn("1 s into the timeout")
    }

    @Test
    fun hostRemovedMidEnterResumesFromItsPresence() {
        host(manager = null)
        write { state.show(SuccessMessage, PaltaTone.Success) }
        repeat(4) { frame() }
        check(state.presence.value in 0.05f..0.9f) { "presence ${state.presence.value} is not mid-enter" }
        removeAndReturn("mid-enter")
    }

    @Test
    fun hostRemovedMidExitHoldsAFullTimeoutWhenItReturns() {
        host(manager = null)
        write { state.show(SuccessMessage, PaltaTone.Success) }
        untilEntered()
        write { state.dismissCurrent() }
        repeat(4) { frame() }
        check(state.presence.value in 0.1f..0.95f) { "presence ${state.presence.value} is not mid-exit" }
        removeAndReturn("mid-exit")
    }

    @Test
    fun showFromTwoThreadsKeepsTheQueueConsistent() {
        host(manager = null)
        repeat(20) { round ->
            val queue = ToastHostState()
            write { state = queue }
            frame()
            val start = CountDownLatch(1)
            val errors = ConcurrentLinkedQueue<Throwable>()
            val workers = (0 until 2).map { worker ->
                thread {
                    start.await()
                    try {
                        // A day-long duration keeps the first toast up however slowly the workers run.
                        repeat(500) { queue.show("w$worker-$it", durationMillis = 86_400_000L) }
                    } catch (error: Throwable) {
                        errors += error
                    }
                }
            }
            start.countDown()
            while (workers.any { it.isAlive }) {
                compose.mainClock.advanceTimeByFrame()
                assertTrue("round $round: ${queue.pending.size} pending", queue.pending.size <= 3)
            }
            workers.forEach { it.join() }
            frame()
            assertTrue("round $round: ${errors.toList()}", errors.isEmpty())
            val first = checkNotNull(queue.current) { "round $round: nothing visible" }
            val pending = queue.pending
            assertTrue("round $round: ${pending.size} pending", pending.size <= 3)
            // 1,000 shows numbered once each: the first is visible, the newest three wait and the rest were dropped.
            assertEquals("round $round: pending ids after the first", listOf(997L, 998L, 999L), pending.map { it.id - first.id })
        }
    }
}
