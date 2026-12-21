package io.palta.ui.gallery

import android.os.SystemClock
import android.text.InputType
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Route = "inputs"
private const val Code = "6-digit code"
private const val WrongCode = "Wrong code. 2 tries left before pairing locks."

@RunWith(AndroidJUnit4::class)
class CodeInputDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    private fun digits() = instrumentation.editable(Code)?.text?.toString()

    @Test
    fun cellsOpenANumericKeyboardAndShellInputFillsThem() {
        instrumentation.launchRoute(device, Route)
        device.tap(instrumentation.reveal(device, Code))
        assertTrue("the keyboard did not open", waitUntil(3000) { instrumentation.readout(Route) == ImeShown })
        device.executeShellCommand("input text 4821")
        assertTrue("the code holds '${digits()}'", waitUntil(3000) { digits() == "4821" })
        val info = instrumentation.focusedEditorInfo()
        assertEquals("keyboard class", InputType.TYPE_CLASS_NUMBER, info.inputType and InputType.TYPE_MASK_CLASS)
        instrumentation.hideKeyboard(device, Route)
    }

    @Test
    fun pasteFromTheTextToolbarReplacesTheCode() {
        instrumentation.launchRoute(device, Route)
        device.tap(instrumentation.reveal(device, Code))
        assertTrue("the keyboard did not open", waitUntil(3000) { instrumentation.readout(Route) == ImeShown })
        device.executeShellCommand("input text 4821")
        assertTrue("the code holds '${digits()}'", waitUntil(3000) { digits() == "4821" })
        instrumentation.hideKeyboard(device, Route)

        instrumentation.setClipboard("48-21 77")
        val cells = instrumentation.reveal(device, Code).screenBounds()
        // Cell 0, over the digits, so the long press selects them.
        device.pasteFromToolbar(cells.left + px(18f), cells.centerY())
        assertTrue("the code holds '${digits()}' after Paste", waitUntil(3000) { digits() == "482177" })
        instrumentation.hideKeyboard(device, Route)
    }

    @Test
    fun rotationKeepsTheDigits() {
        instrumentation.launchRoute(device, Route)
        device.tap(instrumentation.reveal(device, Code))
        assertTrue("the keyboard did not open", waitUntil(3000) { instrumentation.readout(Route) == ImeShown })
        device.executeShellCommand("input text 482177")
        assertTrue("the code holds '${digits()}'", waitUntil(3000) { digits() == "482177" })
        instrumentation.hideKeyboard(device, Route)

        device.inLandscape {
            assertTrue("the route did not come back in landscape", device.wait(Until.hasObject(By.desc("route:$Route")), 5000))
            instrumentation.reveal(device, Code)
            assertEquals("digits in landscape", "482177", digits())
        }
        assertTrue("the route did not come back in portrait", device.wait(Until.hasObject(By.desc("route:$Route")), 5000))
        instrumentation.reveal(device, Code)
        assertEquals("digits back in portrait", "482177", digits())
    }

    @Test
    fun wrongCodeIsRecordedAtTenTimesSlowerAnimation() {
        device.withAnimatorScale("10") {
            instrumentation.launchRoute(device, Route)
            device.tap(instrumentation.reveal(device, Code))
            assertTrue("the keyboard did not open", waitUntil(3000) { instrumentation.readout(Route) == ImeShown })
            device.executeShellCommand("input text 482177")
            assertTrue("the code holds '${digits()}'", waitUntil(3000) { digits() == "482177" })
            instrumentation.hideKeyboard(device, Route)
            val pair = checkNotNull(device.wait(Until.findObject(By.text("Pair")), 3000)) { "no Pair button" }
            device.recordScreen("code-input_wrong-code_x10") {
                pair.click()
                SystemClock.sleep(6_000L)
            }
            assertTrue("Pair did not show the error", instrumentation.textNode(WrongCode) != null)
            assertEquals("error on the code field", WrongCode, instrumentation.editable(Code)?.error?.toString())
        }
    }
}
