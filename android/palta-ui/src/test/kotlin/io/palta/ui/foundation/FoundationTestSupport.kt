package io.palta.ui.foundation

import android.graphics.Picture
import android.os.Build
import android.os.SystemClock
import android.view.View
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.ComposeTestRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.IntRect
import androidx.test.platform.app.InstrumentationRegistry
import java.lang.reflect.Method
import java.util.concurrent.TimeUnit
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.junit.Assert.assertTrue

/** Path of the golden named [name], from the module directory. */
internal fun goldenPath(name: String): String = "src/test/screenshots/$name.png"

/** Captured ARGB pixels of one node. */
internal class Pixels(val width: Int, val height: Int, private val argb: IntArray) {
    operator fun get(x: Int, y: Int): Int = argb[y * width + x]

    /** 0 for white, 765 for black: the summed RGB distance below white. */
    fun darkness(x: Int, y: Int): Int {
        val c = get(x, y)
        return 765 - ((c shr 16) and 0xFF) - ((c shr 8) and 0xFF) - (c and 0xFF)
    }
}

internal fun SemanticsNodeInteraction.pixels(): Pixels {
    if (Build.VERSION.SDK_INT >= 37) drawWindowNow((fetchSemanticsNode().root as ViewRootForTest).view)
    val bitmap = captureToImage().asAndroidBitmap()
    val argb = IntArray(bitmap.width * bitmap.height)
    bitmap.getPixels(argb, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
    return Pixels(bitmap.width, bitmap.height, argb)
}

/**
 * Draws the window holding [view] into its surface and waits until the frame is queued there.
 * From SDK 37 Robolectric runs real draw traversals, and a window capture copies the last frame
 * queued on the window surface instead of drawing the view. That frame can predate the content:
 * the renderer skips a frame whose vsync repeats the previous one, and draws on its own thread.
 * Only the root display list is recorded again, so a view or node draws only if it is already
 * invalid, and no clock moves.
 */
private fun drawWindowNow(view: View) {
    val root = checkNotNull(View::class.java.getMethod("getViewRootImpl").invoke(view)) {
        "the Compose host view is not attached to a ViewRootImpl"
    }
    val renderer = checkNotNull(View::class.java.getMethod("getThreadedRenderer").invoke(view)) {
        "the window holding the Compose host view has no hardware renderer"
    }
    // Marks the whole window dirty and schedules a traversal for the next vsync.
    root.javaClass.declaredMethod("invalidate").invoke(root)
    // Records the root again, so the frame carries damage even when no view is invalid.
    renderer.javaClass.declaredMethod("invalidateRoot").invoke(renderer)
    renderer.javaClass.getMethod("forceDrawNextFrame").invoke(renderer)
    // Runs the scheduled traversal now; the vsync callback later finds nothing scheduled.
    root.javaClass.declaredMethod("doTraversal", Long::class.javaPrimitiveType!!)
        .invoke(root, TimeUnit.MILLISECONDS.toNanos(SystemClock.uptimeMillis()))
    // Blocks until the render thread has drawn the frame and queued it on the window surface.
    renderer.javaClass.getMethod("fence").invoke(renderer)
}

private fun Class<*>.declaredMethod(name: String, vararg parameterTypes: Class<*>): Method =
    getDeclaredMethod(name, *parameterTypes).apply { isAccessible = true }

/** Largest RGB channel difference between a pixel and an opaque expected color. */
internal fun channelDistance(actual: Int, expected: Color): Int {
    val target = expected.toArgb()
    var worst = 0
    for (shift in intArrayOf(0, 8, 16)) {
        worst = max(worst, abs(((actual shr shift) and 0xFF) - ((target shr shift) and 0xFF)))
    }
    return worst
}

internal fun hex(argb: Int): String = "#%08X".format(argb)

internal fun assertPixel(label: String, pixels: Pixels, x: Int, y: Int, expected: Color, tolerance: Int = 2) {
    val actual = pixels[x, y]
    assertTrue(
        "$label at ($x, $y): expected ${hex(expected.toArgb())}, got ${hex(actual)}",
        channelDistance(actual, expected) <= tolerance,
    )
}

/** Bounds of [node] in the pixel space of the capture of [host]; right and bottom are exclusive. */
internal fun ComposeTestRule.rectIn(host: String, node: SemanticsNodeInteraction): IntRect {
    val origin = onNodeWithTag(host).fetchSemanticsNode().boundsInRoot
    val box = node.fetchSemanticsNode().boundsInRoot
    return IntRect(
        (box.left - origin.left).roundToInt(),
        (box.top - origin.top).roundToInt(),
        (box.right - origin.left).roundToInt(),
        (box.bottom - origin.top).roundToInt(),
    )
}

/** Bounds of the node tagged [tag] in the pixel space of the capture of [host]; right and bottom are exclusive. */
internal fun ComposeTestRule.boundsIn(host: String, tag: String): IntRect = rectIn(host, onNodeWithTag(tag))

/**
 * Puts the window holding [composeView] back in touch mode. Robolectric's
 * `Instrumentation.setInTouchMode` only updates the window session, so the root is told directly.
 */
internal fun returnToTouchMode(composeView: View) {
    InstrumentationRegistry.getInstrumentation().setInTouchMode(true)
    val root = checkNotNull(View::class.java.getMethod("getViewRootImpl").invoke(composeView)) {
        "the Compose host view is not attached to a ViewRootImpl"
    }
    val ensure = root.javaClass.getDeclaredMethod("ensureTouchMode", Boolean::class.javaPrimitiveType)
    ensure.isAccessible = true
    ensure.invoke(root, true)
}

/**
 * Runs a draw pass over [view] into a throwaway recording. Robolectric draws the window after a
 * frame only on some SDKs, so tests that count work done while drawing call this once per frame.
 */
internal fun ComposeTestRule.drawFrame(view: View) = runOnIdle {
    val picture = Picture()
    view.draw(picture.beginRecording(view.width, view.height))
    picture.endRecording()
}
