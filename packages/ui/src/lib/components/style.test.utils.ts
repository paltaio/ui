/** A color as the element computes it, so it compares equal to colors read from computed styles. */
export function resolve(color: string, within: Element) {
	const probe = document.createElement('span');
	probe.style.color = color;
	within.after(probe);
	const value = getComputedStyle(probe).color;
	probe.remove();
	return value;
}

/** Waits for the animations of the element and everything in it to finish. */
export const settle = (element: Element) =>
	Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished));

/** The CSS transitions running on the element, without those of elements inside it. */
export const transitions = (node: Element) =>
	node.getAnimations().filter((animation) => animation instanceof CSSTransition);

/** Puts paused animations at a fraction of their duration. */
export function seek(animations: Animation[], fraction: number) {
	for (const animation of animations) {
		animation.currentTime = Number(animation.effect?.getComputedTiming().duration) * fraction;
	}
}

export const finish = (animations: Animation[]) => {
	for (const animation of animations) animation.finish();
};

export const opacity = (element: Element) => Number(getComputedStyle(element).opacity);
