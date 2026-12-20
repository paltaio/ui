package io.palta.ui.gallery

import android.app.Instrumentation
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import org.junit.Test
import org.junit.runner.RunWith

private const val Gallery = "io.palta.ui.gallery"

@RunWith(AndroidJUnit4::class)
class GalleryDeployedPerfTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val args = InstrumentationRegistry.getArguments()
    private val device = UiDevice.getInstance(instrumentation)

    private fun launch(route: String, appearance: String? = null) {
        require(route != "unknown") { "Reserved route marker" }
        val intent = Intent()
            .setClassName(Gallery, "$Gallery.MainActivity")
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            .putExtra("route", route)
        if (appearance != null) intent.putExtra("appearance", appearance)
        instrumentation.targetContext.startActivity(intent)
        check(device.wait(Until.hasObject(By.pkg(Gallery).desc("route:$route")), 5000))
    }

    // The runner can terminate the gallery process before the host reads its frame stats.
    private fun reportFrames() {
        val stats = device.executeShellCommand("dumpsys gfxinfo $Gallery")
            .lineSequence()
            .map { it.trim() }
            .filter {
                it.startsWith("Total frames rendered:") ||
                    it.startsWith("Janky frames:") || it.startsWith("HISTOGRAM:")
            }
            .joinToString("\n")
        instrumentation.sendStatus(0, Bundle().apply {
            putString(Instrumentation.REPORT_KEY_STREAMRESULT, "\n---RUN_START---\n$stats\n---RUN_END---\n")
        })
    }

    @Test
    fun verifyRoute() {
        launch(args.getString("route", "synthetic"), args.getString("appearance"))
    }

    @Test
    fun scrollSyntheticList() {
        launch(args.getString("route", "synthetic"), args.getString("appearance"))
        SystemClock.sleep(300)
        val cx = device.displayWidth / 2
        val h = device.displayHeight
        val bottom = (h * 0.75).toInt()
        val top = (h * 0.22).toInt()
        check(device.swipe(cx, bottom, cx, top, 20))
        check(device.swipe(cx, top, cx, bottom, 20))
        check(device.hasObject(By.pkg(Gallery)))
        reportFrames()
    }

    @Test
    fun animateMotionRoute() {
        launch("motion", args.getString("appearance"))
        val control = checkNotNull(device.wait(Until.findObject(By.text("Trigger motion")), 5000))
        val pause = if (args.getString("slowmo").toBoolean()) 3500L else 500L
        repeat(2) {
            control.click()
            SystemClock.sleep(pause)
        }
        reportFrames()
    }
}
