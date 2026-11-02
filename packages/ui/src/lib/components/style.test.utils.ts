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

/** The focus ring: its style, width, offset, and color. */
export const outline = (node: Element) => {
	const style = getComputedStyle(node);
	return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor];
};

/** The box the focus ring covers: the border box grown by the outline offset and width. */
export function ringBox(node: Element) {
	const box = node.getBoundingClientRect();
	const style = getComputedStyle(node);
	const out = Number.parseFloat(style.outlineOffset) + Number.parseFloat(style.outlineWidth);
	return {
		left: box.left - out,
		top: box.top - out,
		right: box.right + out,
		bottom: box.bottom + out
	};
}

/** The focus ring of a list row, `outline: 1px solid var(--palta-focus-line)` at -1px. */
export const rowRing = (node: Element) => [
	'solid',
	'1px',
	'-1px',
	resolve('var(--palta-focus-line)', node)
];

/** The focus ring of a field: 2px on its edge, in the given color. */
export const fieldRing = (color: string, node: Element) => [
	'solid',
	'2px',
	'0px',
	resolve(color, node)
];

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

/** Fails unless `a` is within `tolerance` pixels of `b`. */
export const near = (a: number, b: number, what: string, tolerance = 1) =>
	expect(Math.abs(a - b), `${what}: ${a} vs ${b}`).toBeLessThanOrEqual(tolerance);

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

/**
 * The relative luminance, from 0 for black to 1 for white, of `color` (the element's fill unless
 * given) as it shows over the element's ancestors, up to the first one with an opaque fill, and
 * the white of the page below them.
 */
export function luminance(node: Element, color = getComputedStyle(node).backgroundColor) {
	const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('no 2d context');
	const layers = [color];
	for (let el = node.parentElement; el; el = el.parentElement) {
		const fill = getComputedStyle(el).backgroundColor;
		layers.push(fill);
		context.clearRect(0, 0, 1, 1);
		context.fillStyle = fill;
		context.fillRect(0, 0, 1, 1);
		if (context.getImageData(0, 0, 1, 1).data[3] === 255) break;
	}
	layers.push('white');
	for (const layer of layers.reverse()) {
		context.fillStyle = layer;
		context.fillRect(0, 0, 1, 1);
	}
	const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((byte) => {
		const c = byte / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The contrast ratio of two relative luminances. */
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
