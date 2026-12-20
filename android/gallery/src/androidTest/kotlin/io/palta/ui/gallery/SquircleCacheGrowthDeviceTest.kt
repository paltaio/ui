package io.palta.ui.gallery

import android.app.Instrumentation
import android.content.Intent
import android.os.Bundle
import android.os.Debug
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import kotlin.random.Random
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val Gallery = "io.palta.ui.gallery"
private const val Cycles = 500
private const val BaselineCycles = 10
private const val NativeBudget = 2L * 1024 * 1024

@RunWith(AndroidJUnit4::class)
class SquircleCacheGrowthDeviceTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val device = UiDevice.getInstance(instrumentation)

    private fun launch(rtl: Boolean) {
        val intent = Intent()
            .setClassName(Gallery, "$Gallery.MainActivity")
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            .putExtra("route", "primitives")
            .putExtra("appearance", "paper")
            .putExtra("rtl", rtl)
        instrumentation.targetContext.startActivity(intent)
        check(device.wait(Until.hasObject(By.pkg(Gallery)), 5000))
        device.waitForIdle()
    }

    /** Native heap after the collector and the native allocation cleaners have run. */
    private fun settledNativeHeap(): Long {
        repeat(3) {
            Runtime.getRuntime().gc()
            System.runFinalization()
            SystemClock.sleep(200)
        }
        return Debug.getNativeHeapAllocatedSize()
    }

    private fun javaHeap(): Long = Runtime.getRuntime().let { it.totalMemory() - it.freeMemory() }

    private fun report(text: String) {
        instrumentation.sendStatus(0, Bundle().apply {
            putString(Instrumentation.REPORT_KEY_STREAMRESULT, "\n$text\n")
        })
    }

    @Test
    fun nativeHeapStaysFlatAcrossScrollAndRotationCycles() {
        val random = Random(1505)
        var rtl = false
        var baselineNative = 0L
        var baselineJava = 0L
        try {
            device.setOrientationNatural()
            launch(rtl)
            repeat(Cycles) { cycle ->
                val x = device.displayWidth / 2
                val h = device.displayHeight
                val from = (h * (0.25 + 0.5 * random.nextDouble())).toInt()
                val to = (h * (0.25 + 0.5 * random.nextDouble())).toInt()
                device.swipe(x, from, x, to, 10)
                if (cycle % 2 == 0) device.setOrientationLeft() else device.setOrientationNatural()
                device.waitForIdle()
                if (cycle % 50 == 49) {
                    rtl = !rtl
                    launch(rtl)
                }
                if (cycle == BaselineCycles - 1) {
                    baselineNative = settledNativeHeap()
                    baselineJava = javaHeap()
                }
            }
            check(device.hasObject(By.pkg(Gallery))) { "the gallery left the screen during the run" }
            val endNative = settledNativeHeap()
            val endJava = javaHeap()
            report(
                "native heap: $baselineNative after $BaselineCycles cycles, $endNative after $Cycles\n" +
                    "java heap: $baselineJava after $BaselineCycles cycles, $endJava after $Cycles",
            )
            assertTrue(
                "native heap grew by ${endNative - baselineNative} bytes over $Cycles cycles",
                endNative - baselineNative <= NativeBudget,
            )
        } finally {
            device.setOrientationNatural()
            device.unfreezeRotation()
        }
    }
}
