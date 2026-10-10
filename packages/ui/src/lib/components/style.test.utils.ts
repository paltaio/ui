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
