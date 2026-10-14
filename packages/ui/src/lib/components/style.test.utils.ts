import { onTestFinished } from 'vitest';

/**
 * Takes the `@property` rules for the custom properties whose names start with `prefix` out of
 * the page's stylesheets until the test ends, so those properties behave as in a browser without
 * registered custom properties: they inherit, start unset, compute to their tokens as written,
 * and do not interpolate.
 */
export function unregister(prefix: string) {
	const removed: { parent: CSSStyleSheet | CSSGroupingRule; index: number; text: string }[] = [];
	const strip = (parent: CSSStyleSheet | CSSGroupingRule) => {
		for (let index = parent.cssRules.length - 1; index >= 0; index--) {
			const rule = parent.cssRules[index];
			if (rule instanceof CSSPropertyRule && rule.name.startsWith(prefix)) {
				removed.push({ parent, index, text: rule.cssText });
				parent.deleteRule(index);
			} else if (rule instanceof CSSGroupingRule) strip(rule);
		}
	};
	for (const sheet of document.styleSheets) strip(sheet);
	if (removed.length === 0) throw new Error(`no @property rule registers ${prefix}*`);
	onTestFinished(() => {
		for (const { parent, index, text } of removed.reverse()) parent.insertRule(text, index);
	});
}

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
	node
		.getAnimations()
		.filter((animation): animation is CSSTransition => animation instanceof CSSTransition);

/** Puts paused animations at a fraction of their duration. */
export function seek(animations: Animation[], fraction: number) {
	for (const animation of animations) {
		animation.currentTime = Number(animation.effect?.getComputedTiming().duration) * fraction;
	}
}

export const finish = (animations: Animation[]) => {
	for (const animation of animations) animation.finish();
};

/** The animations of `node` that take time. The 1ms of an empty end marker does not count. */
export const lasting = (node: Element, options?: GetAnimationsOptions) =>
	node.getAnimations(options).filter((a) => Number(a.effect?.getComputedTiming().duration) > 1);

export const opacity = (element: Element) => Number(getComputedStyle(element).opacity);
