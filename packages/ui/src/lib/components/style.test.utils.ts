import { expect, onTestFinished } from 'vitest';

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

/**
 * A CSS value as the browser computes it for `property` (written as in CSS, such as
 * `transition-duration`), so it compares equal to values read from computed styles. The probe
 * sits after `within`, inheriting what it inherits, or at the end of the body.
 */
export function computed(property: string, value: string, within?: Element) {
	const probe = document.createElement('div');
	probe.style.setProperty(property, value);
	if (within) within.after(probe);
	else document.body.append(probe);
	const result = getComputedStyle(probe).getPropertyValue(property);
	probe.remove();
	return result;
}

/** A color as the element computes it, so it compares equal to colors read from computed styles. */
export const resolve = (color: string, within: Element) => computed('color', color, within);

export const rect = (element: Element) => element.getBoundingClientRect();

/** The box inside the border and padding of an element, in viewport coordinates. */
export function contentBox(element: Element) {
	const box = element.getBoundingClientRect();
	const style = getComputedStyle(element);
	const px = (value: string) => Number.parseFloat(value);
	const left = box.left + px(style.borderLeftWidth) + px(style.paddingLeft);
	const top = box.top + px(style.borderTopWidth) + px(style.paddingTop);
	const right = box.right - px(style.borderRightWidth) - px(style.paddingRight);
	const bottom = box.bottom - px(style.borderBottomWidth) - px(style.paddingBottom);
	return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/** Fails unless `a` is within a pixel of `b`. */
export const near = (a: number, b: number, what: string) =>
	expect(Math.abs(a - b), `${what}: ${a} vs ${b}`).toBeLessThanOrEqual(1);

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
