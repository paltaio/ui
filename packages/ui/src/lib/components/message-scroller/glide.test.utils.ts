/** The smooth jump's duration, in milliseconds. */
export const glideMs = 400;

/** `cubic-bezier(0.2, 0, 0, 1)`, the standard easing, at progress `x` from 0 to 1. */
export function ease(x: number) {
	if (x <= 0) return 0;
	if (x >= 1) return 1;
	const [x1, y1, x2, y2] = [0.2, 0, 0, 1];
	const at = (t: number, a: number, b: number) =>
		3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
	let low = 0;
	let high = 1;
	for (let i = 0; i < 40; i++) {
		const mid = (low + high) / 2;
		if (at(mid, x1, x2) < x) low = mid;
		else high = mid;
	}
	return at((low + high) / 2, y1, y2);
}

/** The view in one frame: the frame's number and time, the offset, the sizes and the glide flag. */
export interface GlideSample {
	frame: number;
	time: number;
	top: number;
	height: number;
	client: number;
	fromEnd: number;
	gliding: boolean;
}

/**
 * The view when the jump was pressed, the press's `timeStamp`, and the number of the last frame
 * counted before the press. Samples of later frames are the ones after the press: Firefox gives
 * event time stamps in whole milliseconds, so a frame from before the press can carry a later time.
 */
export interface Activation {
	frame: number;
	time: number;
	top: number;
	height: number;
	client: number;
}

/** The time, in ms after the press, from which the curve is within 1px of the end of `distance`. */
export function nearEnd(distance: number) {
	let low = 0;
	let high = glideMs;
	for (let i = 0; i < 40; i++) {
		const mid = (low + high) / 2;
		if (distance * (1 - ease(mid / glideMs)) > 1) low = mid;
		else high = mid;
	}
	return high;
}

/**
 * Checks a smooth jump against its timing and motion, from the samples of the frames after the
 * press, each with the timestamp of the frame it was laid out in. The glide covers at most
 * `min(3 x viewport height, 1800px)`: from farther, the view first snaps to that distance from the
 * end. It lands, at the end within half a pixel, no earlier than when the 400ms curve is within
 * 1px of the end (any time for a glide under 100px), and no later than the first frame at or after
 * 400ms. Half a pixel, because Firefox places a scroll write up to half a pixel from its target. No
 * step goes back by more than 0.5px, each moves at least 0.5px until landing, and the progress at
 * each frame lies between the curve at the previous frame's time and the curve at this frame's
 * time, give or take 0.02. Returns what is wrong, and the landing sample.
 */
export function checkGlide(samples: GlideSample[], activation: Activation) {
	const problems: string[] = [];
	const endAt = activation.height - activation.client;
	const distance = endAt - activation.top;
	const glide = Math.min(3 * activation.client, 1800);
	const start = distance > glide ? endAt - glide : activation.top;
	const covered = endAt - start;
	const after = samples.filter((s) => s.frame > activation.frame);
	const landingIndex = after.findIndex((s) => Math.abs(s.fromEnd) <= 0.5);
	if (landingIndex < 0) return { problems: ['it never landed'], landing: undefined };
	const landing = after[landingIndex];
	const landedAt = landing.time - activation.time;
	const earliest = covered >= 100 ? nearEnd(covered) : 0;
	if (landedAt < earliest - 0.5) {
		problems.push(
			`landed ${Math.round(landedAt)}ms after the press, before ${Math.round(earliest)}ms`
		);
	}
	const due = after.findIndex((s) => s.time - activation.time >= glideMs);
	if (due >= 0 && landingIndex > due) {
		problems.push(
			`landed ${Math.round(landedAt)}ms after the press, after the frame at ${Math.round(after[due].time - activation.time)}ms`
		);
	}
	const first = after[0];
	const left = first.height - first.client - first.top;
	if (left > glide + Math.max(0, first.height - activation.height) + 1) {
		problems.push(`first frame ${Math.round(left)}px from the end, more than the ${glide}px glide`);
	}
	let previous = { top: start, time: activation.time };
	after.slice(0, landingIndex + 1).forEach((s, i) => {
		const step = s.top - previous.top;
		const t = s.time - activation.time;
		if (step < -0.5) problems.push(`frame ${i} at ${Math.round(t)}ms: a step back of ${step}px`);
		if (i < landingIndex) {
			if (step < 0.5) problems.push(`frame ${i} at ${Math.round(t)}ms: a step of ${step}px`);
			if (!s.gliding) problems.push(`frame ${i} at ${Math.round(t)}ms: data-gliding off`);
			const end = s.height - s.client;
			const progress = end > start ? (s.top - start) / (end - start) : 1;
			const low = ease((previous.time - activation.time) / glideMs) - 0.02;
			const high = Math.min(1, ease(t / glideMs) + 0.02);
			if (progress < low || progress > high) {
				problems.push(
					`frame ${i} at ${Math.round(t)}ms: progress ${progress.toFixed(3)}, not ${low.toFixed(3)} to ${high.toFixed(3)}`
				);
			}
		}
		previous = { top: s.top, time: s.time };
	});
	return { problems, landing };
}
