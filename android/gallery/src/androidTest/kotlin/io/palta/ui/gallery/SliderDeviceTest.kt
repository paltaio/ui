package io.palta.ui.gallery

import android.graphics.Insets
import android.graphics.Rect
import android.os.SystemClock
import android.view.MotionEvent
import android.view.WindowInsets
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.UiDevice
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "controls"
private const val BackInsetBackup = "/data/local/tmp/palta-ui-back-inset.bak"

/** Text and icon space before the track of a slider with an icon, and the space after every track, in dp. */
private const val IconTrackStart = 54f
private const val TrackEnd = 16f

private val Percent = Regex("\\d+%")

@RunWith(AndroidJUnit4::class)
class SliderDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    /** The slider named [label]: the one node with that description and a range. */
    private fun slider(label: String): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitUntil(2000) {
            found = instrumentation.nodes().firstOrNull { it.contentDescription?.toString() == label && it.rangeInfo != null }
            found != null
        }
        return checkNotNull(found) { "no slider named $label on screen" }
    }

    private fun state(label: String): String = slider(label).stateDescription?.toString().orEmpty()

    /** Everything written on the line of the row titled [title]. */
    private fun rowText(title: String): String {
        val nodes = instrumentation.nodes()
        val row = checkNotNull(nodes.firstOrNull { it.text?.contains(title) == true }) { "$title is not on screen" }.screenBounds()
        return nodes.filter { it.text != null && it.screenBounds().centerY() in row.top..row.bottom }.joinToString(" ") { it.text }
    }

    private fun rowPercent(title: String): String? = Percent.find(rowText(title))?.value

    private fun awaitRowPercent(title: String, expected: String) = assertTrue(
        "$title shows ${rowText(title)}, not $expected",
        waitUntil(2000) { rowPercent(title) == expected },
    )

    /** A slider's track on screen, from its row's bounds. The track's middle is `24.dp` above the row's bottom. */
    private inner class TrackOnScreen(label: String, startDp: Float = IconTrackStart) {
        private val row: Rect = slider(label).screenBounds()
        val left = row.left + px(startDp)
        val right = row.right - px(TrackEnd)
        val y = row.bottom - px(24f)

        fun x(share: Float): Int = left + ((right - left) * share).toInt()
    }

    /**
     * Drags a real touch from ([fromX], [fromY]) to ([toX], [toY]) over about 400 ms and holds still, runs
     * [beforeLift], then lifts.
     */
    private fun drag(fromX: Int, fromY: Int, toX: Int, toY: Int, beforeLift: () -> Unit = {}) {
        val downTime = SystemClock.uptimeMillis()
        instrumentation.touch(downTime, MotionEvent.ACTION_DOWN, fromX.toFloat(), fromY.toFloat())
        try {
            for (step in 1..25) {
                SystemClock.sleep(16L)
                val x = fromX + (toX - fromX) * step / 25f
                val y = fromY + (toY - fromY) * step / 25f
                instrumentation.touch(downTime, MotionEvent.ACTION_MOVE, x, y)
            }
            repeat(10) {
                SystemClock.sleep(20L)
                instrumentation.touch(downTime, MotionEvent.ACTION_MOVE, toX.toFloat(), toY.toFloat())
            }
            beforeLift()
        } finally {
            instrumentation.touch(downTime, MotionEvent.ACTION_UP, toX.toFloat(), toY.toFloat())
        }
    }

    @Test
    fun knownSliderAppliesItsLevelOnceTheFingerLifts() {
        instrumentation.launchRoute(device, Route)
        assertEquals("Volume when the page opens", "40%", state("Volume"))
        awaitRowPercent("Applied level", "40%")
        val track = TrackOnScreen("Volume")

        var dragged = ""
        drag(track.x(0.4f), track.y, track.x(0.8f), track.y) {
            dragged = state("Volume")
            assertNotEquals("Volume under the finger", "40%", dragged)
            assertEquals("Applied level before the release", "40%", rowPercent("Applied level"))
        }
        awaitRowPercent("Applied level", dragged)
        assertEquals("Volume after the release", dragged, state("Volume"))

        device.click(track.x(0.2f), track.y)
        assertTrue("a tap left Volume at $dragged", waitUntil(2000) { state("Volume") != dragged })
        val tapped = state("Volume")
        assertTrue("a tap a fifth of the way along set $tapped", tapped.removeSuffix("%").toInt() in 10..30)
        awaitRowPercent("Applied level", tapped)
    }

    /** Whether the button around the text "Set" takes clicks. */
    private fun setIsEnabled(): Boolean {
        val label = checkNotNull(instrumentation.textNode("Set")) { "no Set button" }
        return generateSequence(label) { it.parent }.first { it.isClickable || !it.isEnabled }.isEnabled
    }

    @Test
    fun unknownSliderTakesALevelThatSetApplies() {
        instrumentation.launchRoute(device, Route)
        assertEquals("Brightness when the page opens", "Unknown", state("Brightness"))
        assertTrue("Last set shows ${rowText("Last set")}", "Not set" in rowText("Last set"))
        assertFalse("Set is enabled with no level", setIsEnabled())

        val track = TrackOnScreen("Brightness")
        drag(track.x(0.2f), track.y, track.x(0.6f), track.y)
        assertTrue("a drag left Brightness unknown", waitUntil(2000) { Percent.matches(state("Brightness")) })
        assertTrue("Set stayed disabled", waitUntil(2000) { setIsEnabled() })
        assertTrue("the drag changed Last set on its own", "Not set" in rowText("Last set"))

        val level = state("Brightness")
        device.tap(checkNotNull(instrumentation.textNode("Set")))
        awaitRowPercent("Last set", level)
    }

    @Test
    fun disabledSliderIgnoresADragAndATap() {
        instrumentation.launchRoute(device, Route)
        val track = TrackOnScreen("Night ceiling", startDp = 16f)
        drag(track.x(0.6f), track.y, track.x(0.2f), track.y)
        device.click(track.x(0.9f), track.y)
        SystemClock.sleep(600)
        assertEquals("60%", state("Night ceiling"))
    }

    @Test
    fun verticalDragFromTheTrackScrollsThePageAndKeepsTheLevel() {
        instrumentation.launchRoute(device, Route)
        val track = TrackOnScreen("Volume")
        val before = slider("Brightness").screenBounds().bottom
        drag(track.x(0.8f), track.y, track.x(0.8f), track.y - px(120f))
        val after = slider("Brightness").screenBounds().bottom
        assertTrue("the page moved ${before - after} px", before - after >= px(60f))

        // Back to the top, where the level and its row are on screen again.
        val middle = device.displayWidth / 2
        drag(middle, device.displayHeight / 2, middle, device.displayHeight * 3 / 4)
        assertEquals("Volume after the scroll", "40%", state("Volume"))
        assertEquals("Applied level after the scroll", "40%", rowPercent("Applied level"))
    }

    /**
     * The widths of the areas at the screen's left and right sides where the system looks for a back gesture, in px.
     *
     * They come from the system's own gesture handler, because on Android 17 the window's gesture insets leave out the
     * back gesture scale setting. Without the handler's lines, they are the insets at the scale of `1.33`.
     */
    private fun backEdgeWidths(): Pair<Int, Int> {
        val dump = device.executeShellCommand("dumpsys activity service SystemUIService")
        val left = Regex("\\bmEdgeWidthLeft=(\\d+)").find(dump)
        val right = Regex("\\bmEdgeWidthRight=(\\d+)").find(dump)
        if (left != null && right != null) return left.groupValues[1].toInt() to right.groupValues[1].toInt()

        var insets = Insets.NONE
        instrumentation.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
            insets = activity.window.decorView.rootWindowInsets?.getInsets(WindowInsets.Type.systemGestures()) ?: Insets.NONE
        }
        return (insets.left * 1.33f).roundToInt() to (insets.right * 1.33f).roundToInt()
    }

    @Test
    fun dragFromEitherEndOfAnIconlessSliderIsNotABackGestureAtTheWidestBackEdge() {
        device.requireGestureNavigation()
        val label = "Volume limit"
        val keys = listOf("back_gesture_inset_scale_left", "back_gesture_inset_scale_right")
        device.withSettingsSaved(BackInsetBackup, keys.map { "secure" to it }) {
            // The largest scale the system's settings offer.
            for (key in keys) device.executeShellCommand("settings put secure $key 1.33")
            // The system resizes its edge areas some time after the setting changes.
            SystemClock.sleep(1_000)
            instrumentation.launchRoute(device, Route)
            val track = TrackOnScreen(label, startDp = 16f)
            val leftStart = track.left + px(4f)
            val rightStart = track.right - px(4f)
            val (leftWidth, rightWidth) = backEdgeWidths()
            val rightEdge = device.displayWidth - rightWidth
            assertTrue("$leftStart is outside the left back area, which ends at $leftWidth", leftStart < leftWidth)
            assertTrue("$rightStart is outside the right back area, which starts at $rightEdge", rightStart > rightEdge)

            fun level() = state(label).removeSuffix("%").toInt()
            fun dragInwardFrom(start: Int) {
                drag(start, track.y, track.x(0.5f), track.y)
                SystemClock.sleep(600)
                assertTrue(
                    "the drag from $start left the page",
                    instrumentation.galleryNodes().any { it.contentDescription?.toString() == "route:$Route" },
                )
            }

            drag(track.x(0.5f), track.y, track.left - px(8f), track.y)
            assertEquals("$label dragged to its left end", 0, level())
            dragInwardFrom(leftStart)
            assertTrue("$label is ${level()}% after a drag from its left end", level() > 0)

            drag(track.x(0.5f), track.y, track.right + px(8f), track.y)
            assertEquals("$label dragged to its right end", 100, level())
            dragInwardFrom(rightStart)
            assertTrue("$label is ${level()}% after a drag from its right end", level() < 100)
        }
    }
}
