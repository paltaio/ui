package io.palta.ui.gallery

import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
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
private const val BoxName = "Box name"
private const val BoxNameError = "Use lowercase letters, digits and dashes."

private const val TalkBack = "com.google.android.marvin.talkback"
private const val TalkBackService = "$TalkBack/com.google.android.marvin.talkback.TalkBackService"

/** The accessibility settings saved before TalkBack is turned on, kept on the device until they are put back. */
private const val AccessibilityBackup = "/data/local/tmp/palta-ui-a11y.bak"

@RunWith(AndroidJUnit4::class)
class FieldDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    private fun shell(command: String) = device.executeShellCommand(command).trim()

    private fun boxName() = checkNotNull(instrumentation.editable(BoxName)) { "$BoxName is not on screen" }

    /** Every non-empty text in the window, for failure messages. */
    private fun screenTexts() = instrumentation.nodes().mapNotNull { it.text?.toString()?.takeIf(String::isNotEmpty) }

    @Test
    fun anUppercaseLetterShowsTheErrorAsAPoliteLiveRegion() {
        instrumentation.launchRoute(device, Route)
        device.tap(instrumentation.reveal(device, BoxName))
        assertTrue("the keyboard did not open", waitUntil(3000) { instrumentation.readout(Route) == ImeShown })
        device.executeShellCommand("input text Living")
        assertTrue("no error after typing an uppercase letter", waitUntil(3000) { instrumentation.textNode(BoxNameError) != null })
        val error = checkNotNull(instrumentation.textNode(BoxNameError))
        assertEquals("error live region", View.ACCESSIBILITY_LIVE_REGION_POLITE, error.liveRegion)
        assertEquals("error on the field", BoxNameError, boxName().error?.toString())
        instrumentation.hideKeyboard(device, Route)
    }

    @Test
    fun toggleErrorIsRecordedAtTenTimesSlowerAnimation() {
        device.withAnimatorScale("10") {
            instrumentation.launchRoute(device, Route)
            // At 10x the window's enter transition runs about 3 s, past launchRoute's own wait, and
            // swallows any touch sent during it.
            SystemClock.sleep(3_500L)
            instrumentation.reveal(device, BoxName)
            val toggle = checkNotNull(device.wait(Until.findObject(By.text("Toggle error")), 3000)) { "no Toggle error button" }
            device.recordScreen("field_toggle-error_x10") {
                toggle.click()
                assertTrue(
                    "Toggle error did not set the error; texts on screen: ${screenTexts()}",
                    waitUntil(3000) { instrumentation.textNode(BoxNameError) != null },
                )
                SystemClock.sleep(3_000L)
                toggle.click()
                assertTrue(
                    "Toggle error did not clear the error; texts on screen: ${screenTexts()}",
                    waitUntil(3000) { instrumentation.textNode(BoxNameError) == null },
                )
                SystemClock.sleep(3_000L)
            }
        }
    }

    /** Sets the enabled services list, deleting the setting for an empty list. */
    private fun enableServices(services: List<String>) {
        if (services.isEmpty()) {
            device.executeShellCommand("settings delete secure enabled_accessibility_services")
        } else {
            device.executeShellCommand("settings put secure enabled_accessibility_services ${services.joinToString(":")}")
        }
    }

    /**
     * Runs [block] with TalkBack on, then turns it off and puts back the accessibility settings
     * found before, whatever [block] does.
     */
    private fun withTalkBack(block: () -> Unit) {
        check(shell("pm path $TalkBack").startsWith("package:")) { "TalkBack is not installed" }
        val keys = listOf("secure" to "enabled_accessibility_services", "secure" to "accessibility_enabled")
        device.withSettingsSaved(AccessibilityBackup, keys) {
            val others = shell("settings get secure enabled_accessibility_services")
                .split(':').filter { it.isNotEmpty() && it != "null" && it != TalkBackService }
            try {
                enableServices(others)
                device.executeShellCommand("am force-stop $TalkBack")
                enableServices(others + TalkBackService)
                device.executeShellCommand("settings put secure accessibility_enabled 1")
                check(waitUntil(10_000) { shell("pidof $TalkBack").isNotEmpty() }) { "TalkBack did not start" }
                SystemClock.sleep(3_000L)
                block()
            } finally {
                enableServices(others)
                device.executeShellCommand("am force-stop $TalkBack")
            }
        }
    }

    /**
     * What TalkBack logs about speech while [action] runs and for two seconds after. TalkBack logs
     * speech only at its verbose log level (`pref_log_level` 2), which must be set on the device
     * before the run.
     */
    private fun spoken(action: () -> Unit): String {
        device.executeShellCommand("logcat -c")
        action()
        SystemClock.sleep(2_000L)
        val pid = shell("pidof $TalkBack")
        val speech = device.executeShellCommand("logcat -d --pid=$pid")
            .lines()
            .filter { Regex("(?i)speak|utterance|tts").containsMatchIn(it) }
            .joinToString("\n")
        assertTrue("TalkBack logged no speech; check that its pref_log_level is 2", speech.isNotEmpty())
        return speech
    }

    private fun moveAccessibilityFocusTo(node: AccessibilityNodeInfo) {
        node.performAction(AccessibilityNodeInfo.ACTION_CLEAR_ACCESSIBILITY_FOCUS)
        SystemClock.sleep(300L)
        check(node.performAction(AccessibilityNodeInfo.ACTION_ACCESSIBILITY_FOCUS)) { "accessibility focus was refused" }
    }

    @Test
    fun talkBackReadsTheLabelFromTheHintAndTheValueWhenFilled() {
        instrumentation.launchRoute(device, Route)
        instrumentation.reveal(device, BoxName)
        val empty = boxName()
        assertEquals("hint text while empty", BoxName, empty.hintText?.toString())
        assertNull("content description while empty", empty.contentDescription)

        withTalkBack {
            // TalkBack can open its own window on top when it turns on.
            if (instrumentation.editable(BoxName) == null) {
                instrumentation.launchRoute(device, Route)
                instrumentation.reveal(device, BoxName)
            }
            val whenEmpty = spoken { moveAccessibilityFocusTo(boxName()) }
            assertTrue("TalkBack did not say $BoxName for the empty field:\n$whenEmpty", whenEmpty.contains(BoxName))

            val args = Bundle().apply {
                putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "living-room-tv")
            }
            check(boxName().performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)) { "set text was refused" }
            assertTrue("$BoxName was not filled", waitUntil(3000) { boxName().text?.toString() == "living-room-tv" })
            val filled = boxName()
            assertEquals("hint text when filled", BoxName, filled.hintText?.toString())
            assertNull("content description when filled", filled.contentDescription)

            val whenFilled = spoken { moveAccessibilityFocusTo(boxName()) }
            assertTrue("TalkBack did not say the value:\n$whenFilled", whenFilled.contains("living-room-tv"))
            assertTrue("TalkBack did not say $BoxName with the value:\n$whenFilled", whenFilled.contains(BoxName))
        }
    }
}
