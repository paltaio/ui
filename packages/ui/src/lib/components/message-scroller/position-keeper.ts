import { durations, easings } from '@paltaio/ui-tokens/motion';
import { on } from 'svelte/events';

/**
 * Scrolls `viewport` to its end at once, whatever its `scroll-behavior`. The browser clamps the
 * offset, so nothing is read.
 */
export function scrollToEnd(viewport: HTMLElement) {
	viewport.scrollTo({ top: 1e9, behavior: 'instant' });
}

export interface KeepOptions {
	/** Follow and hold by script at every offset from the start. */
	scripted: boolean;
	/** Called when a smooth jump starts gliding and when it lands or stops. */
	setGliding(gliding: boolean): void;
}

/**
 * How near the end counts as at the end: 1px, where some of the 2px end sentinel is still in
 * view, so scroll anchoring holds it and the view follows.
 */
const band = 1;

/** The farthest a smooth jump glides; from farther it first snaps to this distance from the end. */
const maxGlide = 1800;

/** `cubic-bezier(x1, y1, x2, y2)` as a function of progress from 0 to 1. */
function cubicBezier([x1, y1, x2, y2]: readonly [number, number, number, number]) {
	const at = (t: number, a: number, b: number) =>
		3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
	return (x: number) => {
		if (x <= 0) return 0;
		if (x >= 1) return 1;
		let low = 0;
		let high = 1;
		for (let i = 0; i < 30; i++) {
			const middle = (low + high) / 2;
			if (at(middle, x1, x2) < x) low = middle;
			else high = middle;
		}
		return at((low + high) / 2, y1, y2);
	};
}

const ease = cubicBezier(easings.standard);

/**
 * The units held still: the `[data-message]` elements inside the messages part, at any depth, or
 * its direct children when there are none.
 */
function unitsOf(messages: HTMLElement) {
	const marked = messages.querySelectorAll('[data-message]');
	return marked.length > 0 ? marked : messages.children;
}

/**
 * Keeps the reading position where CSS scroll anchoring does not, until the returned function
 * runs. At offset 0, where anchoring never acts, and at every offset when `scripted`, content that
 * grows while the view was at the end scrolls it to the end again, and otherwise the topmost unit
 * in view keeps its place. A resize of the viewport while at the end scrolls to the end in every
 * case. One passive `scroll` listener, one animation-frame callback per frame with a scroll, and
 * one `ResizeObserver` do all of it.
 *
 * The listener only queues the frame callback, which does every read and write that follows a
 * scroll. Positioning an element inside scroll events, a style write that a layout read then lays
 * out, stops scroll anchoring for good in WebKit.
 *
 * The returned `glide` starts a smooth jump. The frame callback takes its steps: each step is an
 * instant write, whose `scroll` event queues the next one, so it runs a step a frame.
 */
export function keepPosition(
	viewport: HTMLElement,
	column: HTMLElement,
	messages: HTMLElement,
	options: KeepOptions
) {
	const { scripted } = options;
	// Whether the content column is observed for the anchor.
	let watching = false;

	// The anchor: the topmost unit in view, its offset from the top of the viewport, the scroll
	// offset it was recorded at, and the offset of the last hold write, whose scroll keeps the
	// anchor so rounding does not add up.
	let anchor: Element | null = null;
	let offset = 0;
	let at = 0;
	let written: number | undefined;

	// Sizes at the last observer callback; the scroll height only counts while the column is observed.
	let lastHeight: number | undefined;
	let lastClient = viewport.clientHeight;

	// The check after the component's own write to the end: the offset and the scroll height it
	// left, until the content next grows or the view moves.
	let sentTop = 0;
	let sentHeight: number | undefined;

	// The smooth jump: whether it glides, where and when it started, the offset of its last write,
	// and how far from the end that write left the view.
	let gliding = false;
	let start = 0;
	let activation = 0;
	let glidedTo = 0;
	let glideLeft = 0;

	// The frame callback queued by the scroll listener, 0 when none is queued.
	let frame = 0;

	/**
	 * Scrolls to the end, then checks that the view follows the next growth: the column stays
	 * observed until the content grows, or the view moves.
	 */
	function toEnd() {
		scrollToEnd(viewport);
		if (scripted || gliding) return;
		sentTop = viewport.scrollTop;
		sentHeight = viewport.scrollHeight;
		resize.observe(column);
	}

	function stopFollowCheck() {
		if (sentHeight === undefined) return;
		sentHeight = undefined;
		if (!watching) resize.unobserve(column);
	}

	const covered = (top: number) => scripted || top === 0;

	/** Picks the topmost unit in view by a binary search over the units. */
	function pick(top: number) {
		anchor = null;
		const units = unitsOf(messages);
		if (units.length === 0) return;
		const edge = viewport.getBoundingClientRect().top;
		let low = 0;
		let high = units.length - 1;
		// The box of `units[high]`, once it has been read.
		let found: DOMRect | undefined;
		while (low < high) {
			const middle = (low + high) >> 1;
			const box = units[middle].getBoundingClientRect();
			if (box.bottom > edge) {
				high = middle;
				found = box;
			} else {
				low = middle + 1;
			}
		}
		found ??= units[low].getBoundingClientRect();
		if (found.bottom <= edge) return;
		anchor = units[low];
		offset = found.top - edge;
		at = top;
	}

	function watch(active: boolean) {
		if (watching === active) return;
		watching = active;
		lastHeight = active ? viewport.scrollHeight : undefined;
		if (active) {
			resize.observe(column);
		} else {
			if (sentHeight === undefined) resize.unobserve(column);
			anchor = null;
		}
	}

	/** After each frame with a scroll, and once at the start. */
	function update(top = viewport.scrollTop) {
		if (!covered(top)) return watch(false);
		watch(true);
		if (written !== undefined && Math.abs(top - written) < 1) return;
		written = undefined;
		if (top >= viewport.scrollHeight - viewport.clientHeight - band) anchor = null;
		else pick(top);
	}

	function setGliding(active: boolean) {
		gliding = active;
		options.setGliding(active);
	}

	function land() {
		setGliding(false);
		toEnd();
	}

	/**
	 * One step of the glide at frame time `time`, from `top` with the end at `end`: the eased share
	 * of the way from where it started to the end now, at least 1px past the view. At the end of
	 * its duration it lands.
	 */
	function step(top: number, end: number, time: number) {
		const elapsed = time - activation;
		if (elapsed >= durations.jump) return land();
		const target = start + (end - start) * ease(elapsed / durations.jump);
		const next = Math.max(top + 1, Math.min(target, end));
		if (next >= end) return land();
		glidedTo = next;
		glideLeft = end - next;
		viewport.scrollTo({ top: next, behavior: 'instant' });
	}

	/**
	 * Starts a smooth jump at `time`. From farther than three viewport heights, capped at
	 * `maxGlide`, it first snaps to that distance from the end.
	 */
	function glide(time: number) {
		const client = viewport.clientHeight;
		const end = viewport.scrollHeight - client;
		let top = viewport.scrollTop;
		stopFollowCheck();
		if (end - top <= band) return toEnd();
		const distance = Math.min(3 * client, maxGlide);
		if (end - top > distance) {
			top = end - distance;
			viewport.scrollTo({ top, behavior: 'instant' });
		}
		anchor = null;
		setGliding(true);
		start = glidedTo = top;
		glideLeft = end - top;
		activation = time;
		step(top, end, time);
	}

	const resize = new ResizeObserver(() => {
		const top = viewport.scrollTop;
		const height = viewport.scrollHeight;
		const client = viewport.clientHeight;
		const was = lastHeight ?? height;
		const before = was - lastClient;
		const changed = height !== was || client !== lastClient;
		if (watching) lastHeight = height;
		lastClient = client;
		if (sentHeight !== undefined && height !== sentHeight) {
			// The content grew after the component's own write to the end, and the view did not
			// follow, as after a write that interrupts a running smooth scroll. Once more, at once.
			const missed = top === sentTop && top < height - client - band;
			stopFollowCheck();
			if (missed) {
				scrollToEnd(viewport);
				return;
			}
		}
		// The glide makes its own writes; holds and follows wait until it lands or stops.
		if (gliding) return;
		// Only a change of size follows. The observer's first notification reports the starting
		// sizes, and a write to the end there would cancel a smooth scroll that has just left it.
		if (top >= before - band) {
			if (changed && top < height - client - 0.5) scrollToEnd(viewport);
			return;
		}
		if (!watching || !anchor?.isConnected) return;
		const actual = anchor.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
		// A scroll whose frame callback has not run yet, such as a thumb drag, moved the anchor.
		offset += at - top;
		at = top;
		const moved = actual - offset;
		if (Math.abs(moved) < 0.5) return;
		at = written = top + moved;
		viewport.scrollTo({ top: written, behavior: 'instant' });
	});

	/** The work that follows a scroll, once per frame with one. */
	function scrolled(time: number) {
		frame = 0;
		const top = viewport.scrollTop;
		if (sentHeight !== undefined && top !== sentTop) stopFollowCheck();
		if (gliding) {
			const end = viewport.scrollHeight - viewport.clientHeight;
			const moved = top - glidedTo;
			// Back up past the last write and farther from the end than that write left the view, the
			// scroll was the reader's: the glide stops where they are. Content that changed size above
			// the view moved the offset and the end alike, so the glide goes on from there, as it does
			// after a shrink that clamped the offset to the end.
			if (moved < -1 && end - top > glideLeft + 1) {
				setGliding(false);
			} else {
				if (Math.abs(moved) > 1 && Math.abs(end - top - glideLeft) <= 1) start += moved;
				return step(top, end, time);
			}
		}
		update(top);
	}

	resize.observe(viewport);
	const stop = on(
		viewport,
		'scroll',
		() => {
			frame ||= requestAnimationFrame(scrolled);
		},
		{ passive: true }
	);
	update();
	return {
		glide,
		toEnd,
		stop() {
			stop();
			cancelAnimationFrame(frame);
			resize.disconnect();
			if (gliding) setGliding(false);
		}
	};
}
