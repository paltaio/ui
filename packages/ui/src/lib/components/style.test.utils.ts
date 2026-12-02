import { expect, onTestFinished, type TestContext } from 'vitest';
import { commands, page, server, type Locator } from 'vitest/browser';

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

/** A length token in pixels, as the page computes it. */
export const px = (token: string) => Number.parseFloat(computed('margin-top', `var(${token})`));

export const rect = (element: Element) => element.getBoundingClientRect();

/** Whether two boxes share more than half a pixel along both axes. */
export const overlap = (a: DOMRect, b: DOMRect) =>
	a.left < b.right - 0.5 &&
	b.left < a.right - 0.5 &&
	a.top < b.bottom - 0.5 &&
	b.top < a.bottom - 0.5;

/** The outline of the element, or of its `pseudo` element: style, width, offset and color. */
export const outline = (node: Element, pseudo?: string) => {
	const style = getComputedStyle(node, pseudo);
	return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor];
};

/** The color of the focus ring of `target`, once it has focus from the keyboard. */
export async function ringColor(target: Locator) {
	await expect.element(target).toHaveFocus();
	const node = target.element();
	expect(node.matches(':focus-visible'), 'focus is visible').toBe(true);
	return getComputedStyle(node).outlineColor;
}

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

/** The focus ring of a field: 2px wide, 2px outside its edge, in the given color. */
export const fieldRing = (color: string, node: Element) => [
	'solid',
	'2px',
	'2px',
	resolve(color, node)
];

/** The control with `role` whose accessible name is exactly `name`. */
export const control = (
	role: 'button' | 'link' | 'checkbox' | 'combobox' | 'textbox',
	name: string
) => page.getByRole(role, { name, exact: true }).element() as HTMLElement;

/**
 * The box that draws a field's edge and fill around its control: `node` or the closest ancestor
 * that matches `selector`.
 */
export function fieldBox(node: Element, selector: string) {
	const box = node.closest<HTMLElement>(selector);
	if (!box) throw new Error(`the control has no ${selector} box`);
	return box;
}

/**
 * The text colors of the disabled fields a selected-row harness holds in `scope`, as
 * `[name, color]`: an Input's control, a Textarea and a native Select's control.
 */
export function disabledFieldText(scope: Locator) {
	const fields = [
		['disabled Input', 'textbox', 'Branch'],
		['disabled Textarea', 'textbox', 'Reason'],
		['disabled Select', 'combobox', 'Mode']
	] as const;
	return fields.map(([name, role, label]) => {
		const field = scope.getByRole(role, { name: label, exact: true }).element();
		return [name, getComputedStyle(field).color] as const;
	});
}

export const adjust = (node: Element) =>
	getComputedStyle(node).getPropertyValue('forced-color-adjust');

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

/**
 * Fails unless each named element takes text-wrap pretty, or balance where pretty is missing: its
 * computed `text-wrap-style` is `pretty` where the engine has it, else `balance`, which Chromium,
 * Firefox and WebKit all have.
 */
export function wrapsPretty(nodes: Record<string, Element | null | undefined>) {
	const expected = CSS.supports('text-wrap', 'pretty') ? 'pretty' : 'balance';
	const styles = Object.entries(nodes).map(([name, node]) => {
		if (!node) throw new Error(`no ${name}`);
		return [name, getComputedStyle(node).getPropertyValue('text-wrap-style')];
	});
	expect(Object.fromEntries(styles)).toEqual(
		Object.fromEntries(styles.map(([name]) => [name, expected]))
	);
}

/**
 * Waits for the animations of the element and everything in it to finish, leaving out endless
 * ones such as a spinner's.
 */
export const settle = (element: Element) =>
	Promise.all(
		element
			.getAnimations({ subtree: true })
			.filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
			.map((animation) => animation.finished)
	);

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
 * The relative luminance, from 0 for black to 1 for white, of `layers` (the element's fill unless
 * given) painted in order as they show on the page. An element among the layers paints its fill at
 * its opacity. The layers show at the element's opacity over the fills of its ancestors, up to the
 * first opaque one, and the white of the page below them; an ancestor's opacity applies to its
 * fill and everything in it.
 */
export function luminance(node: Element, ...layers: (string | Element)[]) {
	const fill = (element: Element) => getComputedStyle(element).backgroundColor;
	const canvas = () => {
		const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
		if (!context) throw new Error('no 2d context');
		return context;
	};
	const paint = (context: OffscreenCanvasRenderingContext2D, color: string, globalAlpha = 1) => {
		context.globalAlpha = globalAlpha;
		context.fillStyle = color;
		context.fillRect(0, 0, 1, 1);
	};
	const chain = [node];
	for (let el = node.parentElement; el; el = el.parentElement) {
		chain.push(el);
		if (alpha(fill(el)) === 1 && opacity(el) === 1) break;
	}
	// An element below full opacity paints into a group of its own, laid down at its opacity.
	const draw = (context: OffscreenCanvasRenderingContext2D, index: number) => {
		const element = chain[index];
		const target = opacity(element) < 1 ? canvas() : context;
		if (index > 0) {
			paint(target, fill(element));
			draw(target, index - 1);
		} else {
			for (const layer of layers.length > 0 ? layers : [fill(node)]) {
				if (typeof layer === 'string') paint(target, layer);
				else paint(target, fill(layer), opacity(layer));
			}
		}
		if (target !== context) {
			context.globalAlpha = opacity(element);
			context.drawImage(target.canvas, 0, 0);
		}
	};
	const page = canvas();
	paint(page, 'white');
	draw(page, chain.length - 1);
	const [r, g, b] = [...page.getImageData(0, 0, 1, 1).data].map((byte) => {
		const c = byte / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The alpha of a color, drawn onto a transparent pixel. */
export function alpha(color: string) {
	const context = new OffscreenCanvas(1, 1).getContext('2d');
	if (!context) throw new Error('no 2d context');
	context.fillStyle = color;
	context.fillRect(0, 0, 1, 1);
	return context.getImageData(0, 0, 1, 1).data[3] / 255;
}

/**
 * The colors in computed values such as `box-shadow` and `background-image` that are not fully
 * transparent.
 */
export const shownColors = (...values: string[]) =>
	values
		.flatMap(
			(value) => value.match(/(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/g) ?? []
		)
		.filter((color) => alpha(color) > 0);

/** The contrast ratio of two relative luminances. */
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * Turns on forced colors until the test ends, or skips the test where the engine does not force
 * them. Returns a function that gives the computed value of a system color, read as a background.
 */
export async function forcedColors(context: TestContext) {
	if (server.browser === 'webkit')
		context.skip('WebKit matches the forced-colors query but does not force colors');
	onTestFinished(() => commands.emulateForcedColors(false));
	await commands.emulateForcedColors(true);
	const paint = (css: string) => {
		const probe = document.createElement('span');
		probe.style.cssText = css;
		document.body.append(probe);
		const value = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return value;
	};
	expect(paint('background-color: rgb(1, 2, 3)'), 'colors are forced').not.toBe('rgb(1, 2, 3)');
	return (color: string) => paint(`background-color: ${color}; forced-color-adjust: none`);
}

/** A 1px solid outline in `color` at `offset`, as `outline` reads it. */
export const line = (color: string, offset = '-1px') => ['solid', '1px', offset, color];

/** The outlines of an element and of its `::before` and `::after`, as `outline` reads them. */
export const lines = (node: Element) =>
	[undefined, '::before', '::after'].map((pseudo) => outline(node, pseudo));

/**
 * The RGBA bytes of a screenshot of `element`, row by row, with its size in device pixels and
 * `scale`, the device pixels per CSS pixel.
 */
export async function screenshotPixels(element: HTMLElement) {
	const base64 = await page.screenshot({ element, save: false });
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
	const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
	const context = canvas.getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('no 2d context');
	context.drawImage(bitmap, 0, 0);
	const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
	return { data, width, height, scale: width / element.getBoundingClientRect().width };
}

/**
 * The pixels, as `[r, g, b]`, in a screenshot of `element`, inside its border and `inset` more CSS
 * pixels on each side, that stand apart from the most common color there: a mark drawn over a flat
 * fill.
 */
export async function inkPixels(element: HTMLElement, inset = 2) {
	const { data, width, height, scale } = await screenshotPixels(element);
	const style = getComputedStyle(element);
	const edge = Math.ceil((Number.parseFloat(style.borderTopWidth) + inset) * scale);
	const pixels: number[][] = [];
	for (let y = edge; y < height - edge; y++) {
		for (let x = edge; x < width - edge; x++) {
			const i = (y * width + x) * 4;
			pixels.push([data[i], data[i + 1], data[i + 2]]);
		}
	}
	const counts = Map.groupBy(pixels, (pixel) => pixel.join());
	const fill = [...counts.values()].reduce((a, b) => (b.length > a.length ? b : a))[0];
	return pixels.filter((pixel) => pixel.reduce((sum, c, i) => sum + Math.abs(c - fill[i]), 0) > 60);
}

/** The number of pixels `inkPixels` finds. */
export const ink = async (element: HTMLElement, inset = 2) =>
	(await inkPixels(element, inset)).length;
