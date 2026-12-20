package io.palta.ui.foundation

import android.os.Build
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalView

enum class PaltaHaptic { Confirm, Reject, Tick, SegmentTick, LongPress }

internal fun PaltaHaptic.feedbackConstant(sdkInt: Int = Build.VERSION.SDK_INT): Int = when (this) {
    PaltaHaptic.Confirm -> HapticFeedbackConstants.CONFIRM
    PaltaHaptic.Reject -> HapticFeedbackConstants.REJECT
    PaltaHaptic.Tick -> HapticFeedbackConstants.CLOCK_TICK
    PaltaHaptic.SegmentTick -> if (sdkInt >= 34) {
        HapticFeedbackConstants.SEGMENT_TICK
    } else {
        HapticFeedbackConstants.CLOCK_TICK
    }
    PaltaHaptic.LongPress -> HapticFeedbackConstants.LONG_PRESS
}

@Stable
class PaltaHaptics internal constructor(private val view: View) {
    fun perform(haptic: PaltaHaptic) {
        view.performHapticFeedback(haptic.feedbackConstant())
    }
}

@Composable
fun rememberPaltaHaptics(): PaltaHaptics {
    val view = LocalView.current
    return remember(view) { PaltaHaptics(view) }
}
