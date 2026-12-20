package io.palta.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.selection.toggleable
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.theme.PaltaTheme
import kotlinx.coroutines.launch

@Composable
fun Switch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    contentDescription: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    loadingLabel: String = "Loading",
) {
    val source = remember { MutableInteractionSource() }
    val haptics = rememberPaltaHaptics()
    val motion = PaltaTheme.motion
    val pressed = source.collectIsPressedAsState()
    val interactive = rememberUpdatedState(enabled && !loading)
    val stretch = remember { Animatable(0f) }
    LaunchedEffect(stretch) {
        snapshotFlow { interactive.value && pressed.value }.collect { down ->
            val target = if (down) 1f else 0f
            if (stretch.targetValue != target) {
                launch { stretch.animateTo(target, tween(160, easing = motion.pressReleaseEasing)) }
            }
        }
    }
    SwitchVisual(
        checked, enabled, loading,
        modifier.wrapContentSize()
            .focusRing(source, SquircleShape(PaltaTheme.shapes.switchTrack))
            .toggleable(
                value = checked, interactionSource = source, indication = null,
                enabled = enabled, role = Role.Switch,
                onValueChange = {
                    if (!loading) {
                        haptics.perform(PaltaHaptic.Tick)
                        onCheckedChange(it)
                    }
                },
            )
            .semantics {
                this.contentDescription = contentDescription
                if (loading) stateDescription = loadingLabel
            },
        stretch = { stretch.value },
    )
}
