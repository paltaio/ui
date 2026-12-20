package io.palta.ui.gallery

import android.view.KeyEvent
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class SectionDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    @Test
    fun firstRowHeldAndKeyboardFocused() {
        instrumentation.launchListRoute(device)
        val row = checkNotNull(device.wait(Until.findObject(By.clickable(true).hasDescendant(By.textContains("living-room-tv"))), 5000)) {
            "the first row of the paired group is not on screen"
        }
        val bounds = row.visibleBounds
        instrumentation.holdTouch(bounds.exactCenterX(), bounds.exactCenterY()) { device.capture("section_pressed_first") }
        device.waitForIdle()

        fun focused() = By.focused(true).hasDescendant(By.textContains("living-room-tv"))
        var tabs = 0
        while (!device.hasObject(focused()) && tabs < 10) {
            device.pressKeyCode(KeyEvent.KEYCODE_TAB)
            device.wait(Until.hasObject(focused()), 500)
            tabs++
        }
        assertTrue("Tab did not reach the first row of the paired group", device.hasObject(focused()))
        device.capture("section_focused_first")
    }
}
