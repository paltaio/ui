import { expect, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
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

/**
 * Holds `key` down as a held key repeats: one keydown, then five keydowns with `repeat` set, two
 * frames apart, then the keyup. `whileHeld` runs before the keyup. With an odd count of repeats, a
 * list that each repeat opens or closes ends in the opposite state from the one the first keydown
 * leaves.
 */
export async function holdKey(page: Page, key: string, whileHeld?: () => Promise<void>) {
	const repeats = 5;
	const keydowns = await page.evaluateHandle(() => {
		const seen: boolean[] = [];
		const record = (event: KeyboardEvent) => seen.push(event.repeat);
		addEventListener('keydown', record, { capture: true });
		return { seen, stop: () => removeEventListener('keydown', record, { capture: true }) };
	});
	await page.keyboard.down(key);
	for (let i = 0; i < repeats; i++) {
		await frames(page, 2);
		await page.keyboard.down(key);
	}
	await frames(page, 2);
	// Precondition: the browser reports the later keydowns as repeats.
	const seen = await keydowns.evaluate(({ seen, stop }) => {
		stop();
		return [...seen];
	});
	expect(seen, `the keydowns of ${key} held`).toEqual([
		false,
		...Array<boolean>(repeats).fill(true)
	]);
	await whileHeld?.();
	await page.keyboard.up(key);
}
