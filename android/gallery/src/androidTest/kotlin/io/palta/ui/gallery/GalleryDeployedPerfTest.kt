package io.palta.ui.gallery

import android.app.Instrumentation
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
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

    private fun launch(route: String?) {
        require(route != "unknown") { "Reserved route marker" }
        val intent = Intent()
            .setClassName(Gallery, "$Gallery.MainActivity")
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        if (route != null) {
            intent.putExtra("route", route)
            for (key in listOf("appearance", "accent", "corners", "open", "ime", "navStyle", "tab")) {
                args.getString(key)?.let { intent.putExtra(key, it) }
            }
        }
        instrumentation.targetContext.startActivity(intent)
        check(waitUntil(5000) {
            instrumentation.galleryNodes().any { it.contentDescription?.toString() == "route:${route ?: "boxes"}" }
        }) { "The gallery did not open ${route ?: "boxes"}" }
        if (route == "squircle-ab") awaitCorners(args.getString("corners", "squircle"))
    }

    private fun awaitCorners(mode: String) {
        check(waitUntil(3000) { instrumentation.readout("squircle-ab") == mode }) { "Expected $mode fill" }
    }

    private fun find(selector: BySelector) =
        checkNotNull(device.wait(Until.findObject(selector), 5000)) { "Missing $selector" }

    private fun checked(selector: BySelector) = waitUntil(4000) {
        var node = device.findObject(selector)
        while (node != null && !node.isCheckable) node = node.parent
        node?.isChecked == true
    }

    private fun reveal(selector: BySelector) {
        val h = device.displayHeight
        val x = device.displayWidth / 2
        repeat(6) {
            val bounds = device.findObject(selector)?.visibleBounds
            if (bounds != null && bounds.height() > 0 && bounds.bottom < h - px(24f)) return
            check(device.drag(x, h * 3 / 4, x, h / 2, 40))
            device.waitForIdle()
        }
        error("Could not scroll to $selector")
    }

    @Test
    fun productShowcaseWalkthrough() {
        launch(null)
        device.waitForIdle()
        // Wait for the window enter transition before tapping the bottom bar.
        SystemClock.sleep(400)
        find(By.text("Boxes"))
        find(By.text("Pair a box")).click()
        val instruction = By.text("Use the code on the box screen")
        find(instruction)
        device.pressBack()
        check(device.wait(Until.gone(instruction), 3000))

        find(By.textContains("living-room-tv")).click()
        find(By.desc("route:detail"))
        for (label in listOf("Memory", "Storage", "CPU", "Containers")) find(By.text(label))
        val toggle = By.desc("Run pihole")
        reveal(toggle)
        find(toggle).click()
        check(checked(toggle)) { "pihole did not start" }
        find(By.textContains("jellyfin")).click()
        find(By.text("Output"))
        device.pressBack()
        check(device.wait(Until.gone(By.text("Output")), 3000))
        find(By.desc("More")).click()
        find(By.text("Copy address")).click()
        check(waitUntil(3000) {
            instrumentation.galleryNodes().any { it.text?.toString() == "Address copied" }
        }) { "Copy address did not show a toast" }
        reveal(By.text("Restart box"))
        find(By.text("Restart box")).click()
        val restart = By.text("Restart living-room-tv?")
        find(restart)
        find(By.text("Cancel")).click()
        check(device.wait(Until.gone(restart), 3000))
        find(By.desc("Back to boxes")).click()
        find(By.desc("route:boxes"))
        find(By.textContains("3 of 3 running"))

        find(By.desc("Settings")).click()
        find(By.desc("route:settings"))
        find(By.text("Paper")).click()
        check(checked(By.text("Paper")))
        find(By.desc("Blue")).click()
        check(checked(By.desc("Blue")))
        find(By.text("Carbon")).click()
        check(checked(By.text("Carbon")))
        find(By.desc("Neutral")).click()
        check(checked(By.desc("Neutral")))
        val kit = By.textContains("Component kit")
        reveal(kit)
        find(kit).click()
        find(By.desc("route:kit"))
        device.pressBack()
        find(By.desc("route:settings"))
        reveal(By.text("Rounded"))
        find(By.text("Rounded")).click()
        check(checked(By.text("Rounded")))
        val benchmark = By.textContains("Corner benchmark")
        reveal(benchmark)
        find(benchmark).click()
        find(By.desc("route:squircle-ab"))
        awaitCorners("rounded")
        find(By.text("Squircle")).click()
        awaitCorners("squircle")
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
        launch(args.getString("route", "synthetic"))
    }

    @Test
    fun scrollSyntheticList() {
        launch(args.getString("route", "synthetic"))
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
        launch("motion")
        val control = checkNotNull(device.wait(Until.findObject(By.text("Trigger motion")), 5000))
        val pause = if (args.getString("slowmo").toBoolean()) 3500L else 500L
        repeat(2) {
            control.click()
            SystemClock.sleep(pause)
        }
        reportFrames()
    }
}
