package io.palta.ui.components

import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.horizontalDrag
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.systemGestureExclusion
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.changedToUp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChange
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import io.palta.ui.foundation.PaltaHaptic
import io.palta.ui.foundation.PaltaHaptics
import io.palta.ui.foundation.SquircleShape
import io.palta.ui.foundation.focusRing
import io.palta.ui.foundation.rememberPaltaHaptics
import io.palta.ui.foundation.squircleInsetRing
import io.palta.ui.foundation.squircleSurface
import io.palta.ui.icons.PaltaIcon
import io.palta.ui.theme.PaltaMotion
import io.palta.ui.theme.PaltaTheme
import java.text.NumberFormat
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.math.sign
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

private const val FadeMillis = 160

private val ThumbSize = 24.dp
private val ThumbShape = SquircleShape(ThumbSize / 2)
private val TrackHeight = 6.dp
private val TrackShape = SquircleShape(TrackHeight / 2)

/**
 * Picks a whole number from [valueRange] in steps of [step]. The caller keeps [value].
 *
 * A null [value] means the level is not known. The track is then hollow, has no thumb and reads [unknownLabel]
 * until the user picks a level. A [value] outside [valueRange] keeps its own text while the thumb stops at the end.
 *
 * [onValueChange] runs on each step while the thumb moves, and [onValueChangeFinished] runs once with the last value
 * when the finger lifts, the drag is taken over, the key is released, or focus is lost while a key is held. It also
 * runs after each change made by a screen reader. It does not run when the slider is disabled or removed midway. A
 * [value] that arrives during a drag shows after it ends.
 *
 * [valueText] formats the value for display and for screen readers. By default it is a number in the current locale.
 *
 * Place it directly in a [Section] without outer padding or offsets, beside [ListRow]s if needed. In a [Sheet] or
 * [AlertDialog] body, it lines up with the body's text.
 *
 * @throws IllegalArgumentException if [step] is not positive, or [valueRange] does not span a whole number of steps
 * and at least one.
 */
@Composable
fun Slider(
    value: Int?,
    onValueChange: (Int) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    onValueChangeFinished: ((Int) -> Unit)? = null,
    valueRange: IntRange = 0..100,
    step: Int = 1,
    valueText: ((Int) -> String)? = null,
    unknownLabel: String = "Unknown",
    leadingIcon: ImageVector? = null,
    enabled: Boolean = true,
) {
    val scale = remember(valueRange, step) { SliderScale(valueRange, step) }
    val text = when {
        value == null -> unknownLabel
        valueText != null -> valueText(value)
        else -> {
            val locale = LocalConfiguration.current.locales[0]
            remember(locale) { NumberFormat.getIntegerInstance(locale) }.format(value)
        }
    }
    val haptics = rememberPaltaHaptics()
    val motion = PaltaTheme.motion
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val scope = rememberCoroutineScope()
    val state = remember(scope) { SliderState(scope, motion, value?.let(scale::fraction)) }
    SideEffect {
        state.update(SliderInput(value, scale, enabled, rtl, haptics, onValueChange, onValueChangeFinished))
    }

    val colors = PaltaTheme.colors
    val type = PaltaTheme.typography
    val source = remember { MutableInteractionSource() }
    val slot = remember { SectionSlot() }
    val rowInset = LocalRowInset.current
    val textStart = if (leadingIcon == null) rowInset else rowInset + 38.dp
    val stacked = LocalDensity.current.fontScale >= 1.3f
    Row(
        modifier.sectionSlot(slot)
            .drawBehind {
                if (slot.resolvedDividerAbove) {
                    val inset = textStart.roundToPx().toFloat()
                    val x = if (layoutDirection == LayoutDirection.Ltr) inset else 0f
                    if (size.width > inset) {
                        drawRect(colors.hairline, Offset(x, 0f), Size(size.width - inset, hairlinePx().toFloat()))
                    }
                }
            }
            .onKeyEvent(state::onKey)
            .onFocusChanged { if (!it.isFocused) state.onFocusLost() }
            // Focus semantics survive only above the node that clears the text's semantics.
            .focusable(enabled, source)
            .clearAndSetSemantics {
                contentDescription = label
                stateDescription = text
                progressBarRangeInfo = scale.rangeInfo(value)
                setProgress(action = state::setProgress)
                if (!enabled) disabled()
            }
            // The whole row fades as one picture, so the track does not show through the thumb.
            .then(if (enabled) Modifier else Modifier.alpha(0.4f))
            .fillMaxWidth()
            .padding(start = rowInset, end = rowInset, top = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        val line = maxOf(with(LocalDensity.current) { type.bodyStrong.lineHeight.toDp() }, 20.dp)
        if (leadingIcon != null) {
            PaltaIcon(
                leadingIcon, null, Modifier.height(line).requiredSize(22.dp),
                tint = { colors.inkDefault },
            )
        }
        Column(Modifier.weight(1f)) {
            if (stacked) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    SliderLabel(label, Modifier.fillMaxWidth(), maxLines = 3)
                    SliderReadout(text, Modifier.fillMaxWidth(), maxLines = 2)
                }
            } else {
                Row(
                    // The font's own line is slightly taller than the line height and would make the row taller.
                    Modifier.height(line).wrapContentHeight(unbounded = true),
                    horizontalArrangement = Arrangement.spacedBy(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SliderLabel(label, Modifier.weight(1f), maxLines = 1)
                    SliderReadout(
                        text,
                        Modifier.layout { measurable, bounds ->
                            val limit =
                                if (bounds.hasBoundedWidth) (bounds.maxWidth * 0.6f).roundToInt() else bounds.maxWidth
                            val child = measurable.measure(bounds.copy(maxWidth = limit))
                            layout(child.width, child.height) { child.place(0, 0) }
                        },
                        maxLines = 1,
                    )
                }
            }
            SliderTrack(state, source, enabled)
        }
    }
}

@Composable
private fun SliderLabel(label: String, modifier: Modifier, maxLines: Int) {
    val colors = PaltaTheme.colors
    BasicText(
        label, modifier, style = PaltaTheme.typography.bodyStrong.contentAligned(), color = { colors.inkStrong },
        maxLines = maxLines, overflow = TextOverflow.Ellipsis,
    )
}

@Composable
private fun SliderReadout(text: String, modifier: Modifier, maxLines: Int) {
    val colors = PaltaTheme.colors
    BasicText(
        text, modifier,
        style = PaltaTheme.typography.body.contentAligned().copy(fontFeatureSettings = "tnum"),
        color = { colors.inkMuted }, maxLines = maxLines, overflow = TextOverflow.Ellipsis,
    )
}

/** The band that takes touches, with the track and the thumb in its middle. */
@Composable
private fun SliderTrack(state: SliderState, source: MutableInteractionSource, enabled: Boolean) {
    val colors = PaltaTheme.colors
    Box(
        Modifier.fillMaxWidth().height(48.dp)
            .then(
                if (enabled) {
                    // At the ends the thumb can lie where a swipe from the screen's edge goes back.
                    Modifier.systemGestureExclusion().pointerInput(state) { state.detectGestures(this) }
                } else {
                    Modifier
                },
            ),
        contentAlignment = Alignment.CenterStart,
    ) {
        Spacer(
            Modifier.fillMaxWidth().height(TrackHeight)
                .drawBehind {
                    val known = state.presence.value
                    if (known > 0f) {
                        val radius = CornerRadius(size.height / 2)
                        drawRoundRect(colors.meterTrack, cornerRadius = radius, alpha = known)
                        val fill = state.thumbCenter(this, size.width)
                        drawRoundRect(
                            colors.switchTrackOn,
                            topLeft = Offset(if (layoutDirection == LayoutDirection.Ltr) 0f else size.width - fill, 0f),
                            size = Size(fill, size.height),
                            cornerRadius = radius,
                            alpha = known,
                        )
                    }
                }
                .graphicsLayer {
                    alpha = 1f - state.presence.value
                    compositingStrategy = CompositingStrategy.ModulateAlpha
                }
                .focusRing(source, TrackShape)
                .squircleInsetRing(TrackShape, 1.dp) { colors.inkMuted },
        )
        Spacer(
            Modifier.layout { measurable, bounds ->
                val width = (ThumbSize + 4.dp * state.stretch.value).roundToPx()
                val thumb = measurable.measure(Constraints.fixed(width, ThumbSize.roundToPx()))
                val track = if (bounds.hasBoundedWidth) bounds.maxWidth else maxOf(bounds.minWidth, width)
                val ltr = layoutDirection == LayoutDirection.Ltr
                layout(track, thumb.height) {
                    thumb.placeWithLayer(0, 0) {
                        val center = state.thumbCenter(this, track.toFloat())
                        translationX = (if (ltr) center else track - center) - width / 2f
                        val shown = state.presence.value
                        alpha = shown
                        scaleX = 0.5f + 0.5f * shown
                        scaleY = scaleX
                        // An offscreen layer would cut off the shadow and the focus ring.
                        compositingStrategy = CompositingStrategy.ModulateAlpha
                    }
                }
            }
                .focusRing(source, ThumbShape)
                .squircleSurface(
                    ThumbShape,
                    color = { if (colors.isDark) colors.switchThumb else colors.switchTrackOn },
                    shadow = { if (enabled) switchThumbShadow else emptyList() },
                )
                // A white thumb needs an edge on Paper's white surfaces. The white goes over a full dark thumb,
                // since a dark ring over a full white one leaves a light line around the ring.
                .drawBehind {
                    if (!colors.isDark) {
                        val edge = 1.5.dp.roundToPx().toFloat()
                        val inner = Size(size.width - 2 * edge, size.height - 2 * edge)
                        drawRoundRect(colors.switchThumb, Offset(edge, edge), inner, CornerRadius(inner.height / 2))
                    }
                },
        )
    }
}

/** The values a slider can take. Uses `Long`, since a range can be wider than an `Int`. */
private class SliderScale(private val range: IntRange, private val step: Int) {
    val first: Int get() = range.first
    val last: Int get() = range.last
    private val span = last.toLong() - first.toLong()

    init {
        require(step > 0) { "Slider step must be positive" }
        require(first < last) { "Slider valueRange needs at least two values" }
        require(span % step == 0L) { "Slider valueRange must span a whole number of steps" }
    }

    private val intervals = span / step

    /** Whether each step is far enough from the next one to feel and to report on its own. */
    val coarse: Boolean get() = intervals <= 20L

    fun clamp(value: Int): Int = value.coerceIn(range)

    fun fraction(value: Int): Float = ((clamp(value).toLong() - first).toDouble() / span).toFloat()

    fun atFraction(fraction: Float): Int = atStep(fraction.toDouble() * intervals)

    fun nearest(value: Float): Int = atStep((value.toDouble() - first) / step)

    private fun atStep(index: Double): Int = (first + index.roundToLong().coerceIn(0L, intervals) * step).toInt()

    /**
     * Moves [value] by [steps]. A value between two steps first goes to the next one in that direction, which is all
     * that a single step does.
     */
    fun move(value: Int, steps: Int): Int {
        val offset = clamp(value).toLong() - first
        val between = offset % step != 0L
        val index = offset / step + if (between && steps > 0) 1 else 0
        val next = if (between && abs(steps) == 1) index else index + steps
        return (first + next.coerceIn(0L, intervals) * step).toInt()
    }

    fun rangeInfo(value: Int?) = ProgressBarRangeInfo(
        current = clamp(value ?: first).toFloat(),
        range = first.toFloat()..last.toFloat(),
        // With no steps reported, a screen reader moves by 5% instead of by one of many small steps.
        steps = if (coarse) (intervals - 1L).toInt() else 0,
    )
}

/** A number that animates in [scope]. A new start takes effect at once, in the same frame as other state. */
private class SliderAnimation(private val scope: CoroutineScope, initial: Float) {
    var value by mutableFloatStateOf(initial)
        private set
    private var target = initial
    private var velocity = 0f
    private var job: Job? = null

    fun snapTo(next: Float) {
        job?.cancel()
        value = next
        target = next
        velocity = 0f
    }

    fun animateTo(next: Float, spec: AnimationSpec<Float>) {
        if (target == next && (value == next || job?.isActive == true)) return
        start(value, next, spec)
    }

    /** Continues from [from] at the current velocity. */
    fun start(from: Float, to: Float, spec: AnimationSpec<Float>) {
        job?.cancel()
        value = from
        target = to
        job = scope.launch {
            animate(from, to, velocity, spec) { next, speed ->
                value = next
                velocity = speed
            }
            velocity = 0f
        }
    }
}

/** What the last composition was given. */
private class SliderInput(
    val value: Int?,
    val scale: SliderScale,
    val enabled: Boolean,
    val rtl: Boolean,
    val haptics: PaltaHaptics,
    val onChange: (Int) -> Unit,
    val onFinished: ((Int) -> Unit)?,
)

/** Turns touches, keys and screen reader requests into values, and moves the thumb. */
private class SliderState(private val scope: CoroutineScope, motion: PaltaMotion, fraction: Float?) {
    private lateinit var input: SliderInput
    private val glide = motion.glide.toSpringSpec(visibilityThreshold = 0.0005f)
    private val fade = tween<Float>(FadeMillis, easing = motion.pressReleaseEasing)

    /** Where the thumb belongs, as a share of its travel. It is drawn [lag] away from there while it glides. */
    private var rest by mutableFloatStateOf(fraction ?: 0f)
    private val lag = SliderAnimation(scope, 0f)

    /** 0 while the value is unknown, 1 with the thumb in place. */
    val presence = SliderAnimation(scope, if (fraction == null) 0f else 1f)

    /** 1 while a finger is down. */
    val stretch = SliderAnimation(scope, 0f)

    private var dragging = false

    /** The last value set by a key that is still down. */
    private var keyed: Int? = null

    fun update(next: SliderInput) {
        input = next
        if (!next.enabled) keyed = null
        settle()
    }

    /** Brings the thumb to the caller's value, unless a finger holds it. */
    private fun settle() {
        if (dragging) return
        val value = input.value
        if (value != null) glideTo(input.scale.fraction(value))
        presence.animateTo(if (value == null) 0f else 1f, fade)
    }

    private fun glideTo(next: Float) {
        if (next == rest) return
        if (presence.value > 0f) lag.start(lag.value + rest - next, 0f, glide) else lag.snapTo(0f)
        rest = next
    }

    private fun Density.travel(track: Float) = (track - ThumbSize.toPx()).coerceAtLeast(1f)

    /** The thumb's middle before it is kept on the track, in px from the start of a [track] px long track. */
    private fun Density.freeCenter(track: Float) = ThumbSize.toPx() / 2 + (rest + lag.value) * travel(track)

    /** The thumb's middle in px from the start of a [track] px long track. */
    fun thumbCenter(density: Density, track: Float): Float = with(density) {
        val half = (ThumbSize + 4.dp * stretch.value).toPx() / 2
        freeCenter(track).coerceAtMost(track - half).coerceAtLeast(half)
    }

    private fun change(from: Int?, to: Int) {
        if (to != from) {
            if (to == input.scale.first || to == input.scale.last) {
                input.haptics.perform(PaltaHaptic.Tick)
            } else if (input.scale.coarse) {
                input.haptics.perform(PaltaHaptic.SegmentTick)
            }
        }
        input.onChange(to)
    }

    private fun finish(value: Int) {
        input.onFinished?.invoke(value)
    }

    /**
     * A slider that is being disabled or removed also loses its touch and its focus, before it has its new input.
     * Waiting for the next dispatch tells those apart: a disabled slider has its input by then, and a removed one has
     * its scope canceled.
     */
    private fun finishIfStillHere(value: () -> Int?) {
        scope.launch { if (input.enabled) value()?.let(::finish) }
    }

    suspend fun detectGestures(pointers: PointerInputScope) = pointers.awaitEachGesture {
        val down = awaitFirstDown()
        val grabbed = input.value != null &&
            abs(fromStart(down.position.x) - freeCenter(size.width.toFloat())) <= 24.dp.toPx()
        stretch.animateTo(1f, fade)
        try {
            val slop = viewConfiguration.touchSlop
            while (true) {
                val touch = awaitPointerEvent().changes.firstOrNull { it.id == down.id } ?: break
                if (touch.isConsumed) break
                val moved = touch.position - down.position
                if (touch.changedToUp()) {
                    if (abs(moved.x) <= slop && abs(moved.y) <= slop) {
                        touch.consume()
                        tap(touch.position.x)
                    }
                    break
                }
                if (abs(moved.x) >= slop && abs(moved.x) > abs(moved.y)) {
                    touch.consume()
                    // Leaves out the distance it took to tell a drag from a tap.
                    val origin = down.position.x + slop * sign(moved.x)
                    drag(touch.id, touch.position.x, if (grabbed) origin else null)
                    break
                }
                if (abs(moved.y) > slop) break
                // A parent that scrolls takes the touch after the slider has seen it.
                awaitPointerEvent(PointerEventPass.Final)
                if (touch.isConsumed) break
            }
        } finally {
            // Also runs when the slider is disabled or removed, which must not finish the drag.
            dragging = false
            stretch.animateTo(0f, fade)
            settle()
        }
    }

    private fun AwaitPointerEventScope.tap(x: Float) {
        val next = input.scale.atFraction(fractionAt(fromStart(x)))
        change(input.value, next)
        finish(next)
    }

    private fun AwaitPointerEventScope.fromStart(x: Float) = if (input.rtl) size.width - x else x

    private fun AwaitPointerEventScope.fractionAt(center: Float) =
        (center - ThumbSize.toPx() / 2) / travel(size.width.toFloat())

    /**
     * Follows the pointer [id] from [x] until it lifts or something else takes it. The thumb keeps its distance
     * from the finger as it was at [grabbedAt], or comes under the finger when that is null.
     */
    private suspend fun AwaitPointerEventScope.drag(
        id: PointerId,
        x: Float,
        grabbedAt: Float?,
    ) {
        var last = input.value
        var finger = x
        val grip = if (grabbedAt == null) 0f else fromStart(grabbedAt) - freeCenter(size.width.toFloat())
        fun follow() {
            val fraction = fractionAt(fromStart(finger) - grip)
            rest = fraction.coerceIn(0f, 1f)
            val next = input.scale.atFraction(fraction)
            if (next != last) {
                change(last, next)
                last = next
            }
        }
        dragging = true
        if (grabbedAt == null) glideTo(fractionAt(fromStart(finger)).coerceIn(0f, 1f)) else lag.snapTo(0f)
        presence.animateTo(1f, fade)
        follow()
        val lifted = horizontalDrag(id) {
            // Adds up moves, since another finger can carry on the drag from a different place.
            finger += it.positionChange().x
            it.consume()
            follow()
        }
        val value = last ?: return
        if (lifted) finish(value) else finishIfStillHere { value }
    }

    fun onKey(event: KeyEvent): Boolean {
        if (!input.enabled) return false
        val scale = input.scale
        val value = input.value
        fun move(steps: Int) = if (value == null && steps <= 1) scale.first else scale.move(value ?: scale.first, steps)
        val next = when (event.key) {
            Key.DirectionRight -> move(if (input.rtl) -1 else 1)
            Key.DirectionLeft -> move(if (input.rtl) 1 else -1)
            Key.PageUp -> move(10)
            Key.PageDown -> move(-10)
            Key.MoveHome -> scale.first
            Key.MoveEnd -> scale.last
            else -> return false
        }
        when (event.type) {
            KeyEventType.KeyDown -> if (next != value) {
                change(value, next)
                keyed = next
            }
            KeyEventType.KeyUp -> finishKeys()
        }
        return true
    }

    private fun finishKeys() {
        val value = keyed ?: return
        keyed = null
        finish(value)
    }

    fun onFocusLost() {
        if (keyed != null) finishIfStillHere { keyed.also { keyed = null } }
    }

    fun setProgress(target: Float): Boolean {
        if (!input.enabled || target.isNaN()) return false
        val scale = input.scale
        val current = input.value?.let(scale::clamp)
        var next = scale.nearest(target)
        if (current != null) {
            if (target == current.toFloat()) return false
            val opposite = (target > current && next < current) || (target < current && next > current)
            // A screen reader's 5% can be less than half a step, and the nearest step can lie the other way.
            if (next == current || opposite) next = scale.move(current, sign(target - current).toInt())
            if (next == current) return false
        }
        change(input.value, next)
        finish(next)
        return true
    }
}
