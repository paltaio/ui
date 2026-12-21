package io.palta.ui.gallery

import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "inputs"
private const val KitError = "Use lowercase letters, digits and dashes. \"screen\" is reserved."

@RunWith(AndroidJUnit4::class)
class InputDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    private fun text(hint: String) = instrumentation.editable(hint)?.text?.toString()

    @Test
    fun tappingAFieldOpensTheKeyboardAndShellInputFillsIt() {
        instrumentation.launchRoute(device, Route)
        assertEquals("readout before any tap", ImeHidden, instrumentation.readout(Route))
        device.tap(instrumentation.reveal(device, "Name"))
        assertTrue(
            "the keyboard did not open: readout '${instrumentation.readout(Route)}'",
            waitUntil(3000) { instrumentation.readout(Route) == ImeShown },
        )
        device.executeShellCommand("input text living-room-tv")
        assertTrue("Name holds '${text("Name")}'", waitUntil(3000) { text("Name") == "living-room-tv" })
        instrumentation.hideKeyboard(device, Route)
    }

    @Test
    fun pasteFromTheTextToolbarInsertsTheClipboard() {
        instrumentation.launchRoute(device, Route)
        instrumentation.setClipboard("studio-display")
        val bounds = instrumentation.reveal(device, "Name").screenBounds()
        device.pasteFromToolbar(bounds.centerX(), bounds.centerY())
        assertTrue("Name holds '${text("Name")}' after Paste", waitUntil(3000) { text("Name") == "studio-display" })
        instrumentation.hideKeyboard(device, Route)
    }

    @Test
    fun rotationKeepsTheTextAndTheRevealedPassword() {
        instrumentation.launchRoute(device, Route)
        device.tap(instrumentation.reveal(device, "Name"))
        assertTrue("the keyboard did not open", waitUntil(3000) { instrumentation.readout(Route) == ImeShown })
        device.executeShellCommand("input text living-room-tv")
        assertTrue("Name holds '${text("Name")}'", waitUntil(3000) { text("Name") == "living-room-tv" })
        instrumentation.hideKeyboard(device, Route)
        val show = checkNotNull(device.wait(Until.findObject(By.desc("Show password")), 3000)) { "no Show password button" }
        show.click()
        assertTrue("the password was not revealed", device.wait(Until.hasObject(By.desc("Hide password")), 3000))

        device.inLandscape {
            assertTrue(
                "the route did not come back in landscape",
                device.wait(Until.hasObject(By.desc("route:$Route")), 5000),
            )
            assertTrue("Name holds '${text("Name")}' in landscape", waitUntil(3000) { text("Name") == "living-room-tv" })
            assertTrue("the password is hidden again in landscape", device.wait(Until.hasObject(By.desc("Hide password")), 3000))
        }
        assertTrue("the route did not come back in portrait", device.wait(Until.hasObject(By.desc("route:$Route")), 5000))
        SystemClock.sleep(300L)
        assertTrue("Name holds '${text("Name")}' back in portrait", waitUntil(3000) { text("Name") == "living-room-tv" })
    }

    @Test
    fun containerNameIsNamedByItsHintAndCarriesTheError() {
        instrumentation.launchRoute(device, Route)
        val node = instrumentation.reveal(device, "Container name")
        assertEquals("hint text", "Container name", node.hintText?.toString())
        assertNull("content description", node.contentDescription)
        assertEquals("error", KitError, node.error?.toString())
        assertEquals("text", "Living Room", node.text?.toString())
    }
}
