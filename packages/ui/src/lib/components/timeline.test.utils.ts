/**
 * Makes a stepper that runs animations on a timeline of exact 60 Hz frames, so frames sampled on
 * it read the same however fast the browser draws. Each call to the stepper is one frame: every
 * finite animation of `scope` and its subtree that runs on the document timeline is paused and put
 * at the time since the call that first saw it, or finished once past its end. An animation on a
 * scroll or view timeline moves only with scrolling, so it is left alone. A call returns the
 * timeline's time in ms, 0 on the first. With `advance` false a call takes no frame and only pauses
 * the animations started since the last call where the timeline stands: called from a mutation
 * observer, it holds a transition at its start before a slow frame could let it run to its end
 * unseen. The source has no imports, so an e2e test can send it to the page as a string.
 */
export function stepper() {
	const frame = 1000 / 60;
	const seen = new Map<Animation, number>();
	let now: number | null = null;
	return (scope: Element, advance = true) => {
		if (advance) now = now === null ? 0 : now + frame;
		const at = now ?? 0;
		for (const animation of scope.getAnimations({ subtree: true })) {
			if (animation.timeline !== document.timeline) continue;
			const end = Number(animation.effect?.getComputedTiming().endTime);
			if (!Number.isFinite(end)) continue;
			let from = seen.get(animation);
			if (from === undefined) {
				// Firefox keeps the frame time of a pause() on the animation, and a transition that
				// replaces it starts from where the wall clock since then puts it. Clearing the start
				// time pauses it without one.
				animation.startTime = null;
				from = at;
				seen.set(animation, from);
			}
			if (at - from >= end) animation.finish();
			else animation.currentTime = at - from;
		}
		return at;
	};
}
