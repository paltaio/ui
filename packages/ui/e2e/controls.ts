import { expect, type Locator, type Page } from '@playwright/test';
import { pixels, tokenColor } from './tokens.js';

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
 * Asserts the field focus ring on an element: a 2px solid outline `--palta-focus-offset` off its
 * edge, in the focus color, or in the danger focus color on an invalid control.
 */
export async function expectFieldRing(page: Page, el: Locator, tone: 'focus' | 'danger') {
	const ring = await el.evaluate((node) => {
		const s = getComputedStyle(node);
		return {
			style: s.outlineStyle,
			width: s.outlineWidth,
			offset: s.outlineOffset,
			color: s.outlineColor
		};
	});
	const token = tone === 'focus' ? '--palta-color-focus' : '--palta-color-focus-danger';
	expect(ring).toEqual({
		style: 'solid',
		width: '2px',
		offset: `${await pixels(page, '--palta-focus-offset')}px`,
		color: await tokenColor(page, token)
	});
}
