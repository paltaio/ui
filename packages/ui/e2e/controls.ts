import { expect, type Locator, type Page } from '@playwright/test';
import { rgba } from './tokens.js';

/** The selection of a text field: its start and end offsets. */
export const selection = (input: Locator) =>
	input.evaluate((el: HTMLInputElement) => [el.selectionStart, el.selectionEnd]);

/** The `data-value` of the option the element points at with `aria-activedescendant`. */
export const highlighted = (el: Locator) =>
	el.evaluate((node) => {
		const id = node.getAttribute('aria-activedescendant');
		if (!id) return null;
		const target = document.getElementById(id);
		return target ? (target.dataset.value ?? `#${id} has no value`) : `#${id} is missing`;
	});

/**
 * Asserts the field focus ring on an element: a 2px solid outline just outside its edge, in the
 * accent color at 45%, or in the danger color at 60% on an invalid control.
 */
export async function expectFieldRing(page: Page, el: Locator, tone: 'accent' | 'danger') {
	const ring = await el.evaluate((node) => {
		const s = getComputedStyle(node);
		return {
			style: s.outlineStyle,
			width: s.outlineWidth,
			offset: s.outlineOffset,
			color: s.outlineColor
		};
	});
	expect(ring.style, 'ring style').toBe('solid');
	expect(ring.width, 'ring width').toBe('2px');
	expect(parseFloat(ring.offset), 'ring offset').toBeGreaterThanOrEqual(0);
	const token = tone === 'accent' ? '--palta-color-accent' : '--palta-color-status-danger';
	const alpha = tone === 'accent' ? 0.45 : 0.6;
	const [r, g, b, a] = await rgba(page, ring.color);
	const [tr, tg, tb] = await rgba(page, `var(${token})`);
	const near = (x: number, y: number) => Math.abs(x - y) <= 4;
	expect(
		near(r, tr) && near(g, tg) && near(b, tb),
		`ring ${ring.color} has the hue of ${token}`
	).toBe(true);
	expect(a / 255, 'ring alpha').toBeCloseTo(alpha, 1);
}

/** Asserts that the element shows no outline. */
export const expectNoRing = async (el: Locator) =>
	expect(await el.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe('none');
