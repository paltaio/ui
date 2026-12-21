package io.palta.ui.gallery

import android.os.SystemClock
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "overlays"

@RunWith(AndroidJUnit4::class)
class DropdownMenuDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    private fun shown(text: String): AccessibilityNodeInfo? =
        instrumentation.galleryNodes().firstOrNull { it.text?.toString() == text }

    private fun events() = instrumentation.events(Route)

    /** The clickable item node holding the text [label], whose bounds are the item's. */
    private fun item(label: String): AccessibilityNodeInfo {
        val text = checkNotNull(shown(label)) { "no $label in the menu" }
        return generateSequence(text) { it.parent }.firstOrNull { it.isClickable } ?: text
    }

    /** Taps the header's More button and waits for the menu; returns the button's bounds. */
    private fun openMenu(): android.graphics.Rect {
        val more = checkNotNull(device.wait(Until.findObject(By.desc("More")), 3000)) { "no More button on route $Route" }
        val bounds = more.visibleBounds
        more.click()
        assertTrue("the menu did not open", waitUntil(3000) { shown("Copy address") != null })
        return bounds
    }

    @Test
    fun menuOpensBesideMoreAndAnOutsideTapClosesItWithoutReachingThePage() {
        instrumentation.launchRoute(device, Route)
        // The page's rows are read before the menu opens: its full-screen window hides the
        // Activity window from accessibility while it is on screen.
        val rows = listOf("restart", "forget", "rename", "containers", "long").mapNotNull { key ->
            instrumentation.textNode(key)?.screenBounds()?.let { key to it }
        }
        val more = openMenu()
        SystemClock.sleep(600L)
        device.capture("dropdown-menu_open")
        val first = item("Copy address").screenBounds()
        // More is a 40.dp icon button whose node grows by 4.dp on each side to the 48.dp touch
        // target; the menu anchors to the drawn button, 4.dp inside the node's bounds.
        val moreRight = more.right - px(4f)
        val moreBottom = more.bottom - px(4f)
        assertTrue(
            "menu end ${first.right + px(8f)} is not on More's drawn end $moreRight",
            abs(first.right + px(8f) - moreRight) <= px(3f),
        )
        assertTrue(
            "menu top ${first.top - px(8f)} is not 4.dp under More's drawn bottom $moreBottom",
            abs(first.top - px(8f) - (moreBottom + px(4f))) <= px(3f),
        )

        val last = item("Save logs").screenBounds()
        val row = checkNotNull(rows.firstOrNull { (_, bounds) -> bounds.top > last.bottom + px(16f) }) {
            "no specimen row below the menu"
        }
        device.click(row.second.centerX(), row.second.centerY())
        assertTrue("the outside tap did not close the menu", waitUntil(2000) { shown("Copy address") == null })
        SystemClock.sleep(600L)
        assertEquals("events after the outside tap", listOf("open more", "dismiss more"), events())
    }

    @Test
    fun choosingAnItemRunsItOnceThenCloses() {
        instrumentation.launchRoute(device, Route)
        openMenu()
        device.tap(checkNotNull(shown("Save logs")))
        assertTrue("choosing did not close the menu", waitUntil(2000) { shown("Copy address") == null })
        SystemClock.sleep(600L)
        assertEquals("events after choosing", listOf("open more", "Save logs", "dismiss more"), events())
    }

    @Test
    fun escapeClosesTheMenu() {
        instrumentation.launchRoute(device, Route)
        openMenu()
        device.executeShellCommand("input keyevent KEYCODE_ESCAPE")
        assertTrue("Escape did not close the menu: ${events()}", waitUntil(2000) { shown("Copy address") == null })
        assertEquals("dismiss requests", 1, events().count { it == "dismiss more" })
    }

    @Test
    fun paperMenuDarkensTheStatusBarIcons() {
        instrumentation.launchRoute(device, Route, "appearance" to "paper")
        openMenu()
        SystemClock.sleep(600L)
        device.capture("dropdown-menu_paper-status-bar")
        assertTrue("the status bar icons over a Paper menu are not dark", statusBarIconsAreDark(instrumentation.screenshot()))
    }

    @Test
    fun predictiveBackClosesTheMenu() {
        device.requireGestureNavigation()
        instrumentation.launchRoute(device, Route)
        openMenu()
        instrumentation.backSwipe(device, reach = 0.4f, holdMillis = 300L, cancel = false)
        assertTrue("a committed back left the menu open", waitUntil(2000) { shown("Copy address") == null })
        assertEquals("dismiss requests", 1, events().count { it == "dismiss more" })
    }

    @Test
    fun openAndCloseAtTenfoldAnimatorScaleAreRecorded() {
        instrumentation.launchRoute(device, Route)
        device.withAnimatorScale("10") {
            device.recordScreen("dropdown-menu_motion") {
                openMenu()
                SystemClock.sleep(4000L)
                device.executeShellCommand("input keyevent KEYCODE_ESCAPE")
                SystemClock.sleep(4000L)
            }
        }
        assertTrue("the menu did not close", shown("Copy address") == null)
    }
}
