import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { selection } from './controls.js';
import { blur, example, open } from './gallery.js';
import { box, center, rect } from './geometry.js';
import { hitAt } from './pointer.js';

/** The box around an `<input>`, which draws the edge and the focus ring. */
const frame = (input: Locator) => input.locator('xpath=ancestor::*[@data-slot="input"][1]');

const filters = (page: Page) =>
	example(page, 'Sizes').getByRole('textbox', { name: 'Filter hosts' });
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search snapshots' });
const password = (page: Page) => example(page, 'Password').getByLabel('Password', { exact: true });
const token = (page: Page) => page.getByRole('textbox', { name: 'Access token' });
const tokenValue = 'tok_7c41e9b2a05f4d83';

test.beforeEach(async ({ page }) => {
	await open(page, '/input');
});

test.describe('focus and states', () => {
	test('hover moves nothing', async ({ page }) => {
		const input = filters(page).nth(1);
		const rest = await box(frame(input));
		await frame(input).hover();
		await waitForAnimations(frame(input));
		expect(await box(frame(input))).toEqual(rest);
	});
});

test.describe('adornments', () => {
	test('a press on a button at the end does not put the caret in the field', async ({ page }) => {
		const input = password(page);
		const show = page.getByRole('button', { name: 'Show password' });
		await input.click();
		await page.keyboard.type('hunter22');
		await blur(page);
		await show.click();
		await expect(input).not.toBeFocused();
		await expect(show).toHaveAttribute('aria-pressed', 'true');
		await expect(input).toHaveAttribute('type', 'text');
		await expect(input).toHaveValue('hunter22');
		await show.click();
		await expect(show).toHaveAttribute('aria-pressed', 'false');
		await expect(input).toHaveAttribute('type', 'password');
	});

	test('the clear button empties the search and puts the caret back; / focuses it', async ({
		page
	}) => {
		const input = search(page);
		const field = frame(input);
		await expect(field.locator('kbd')).toHaveText('/');
		await blur(page);
		await page.keyboard.press('/');
		await expect(input).toBeFocused();
		await expect(input).toHaveValue('');
		await page.keyboard.type('nightly');
		const clear = page.getByRole('button', { name: 'Clear search' });
		await expect(clear).toBeVisible();
		await expect(field.locator('kbd')).toHaveCount(0);
		await blur(page);
		await clear.click();
		await expect(input).toHaveValue('');
		await expect(input).toBeFocused();
		await expect(clear).toHaveCount(0);
		const cancel = await input.evaluate((el) => {
			const s = getComputedStyle(el, '::-webkit-search-cancel-button');
			return { display: s.display, appearance: s.appearance };
		});
		// Only Chromium reports styles for the pseudo-element; the others return empty values.
		if (cancel.display) {
			expect(
				cancel.display === 'none' || cancel.appearance === 'none',
				"the browser's own clear button is hidden"
			).toBe(true);
		}
	});

	test('a click on the copy field selects its value', async ({ page }) => {
		const input = token(page);
		await expect(input).toHaveAccessibleDescription('Sends events from your build server.');
		await input.click();
		await expect.poll(() => selection(input)).toEqual([0, tokenValue.length]);
	});

	test('keyboard focus on the copy field selects its value', async ({ page }) => {
		const input = token(page);
		await password(page).focus();
		await page.keyboard.press('Tab');
		if (!(await input.evaluate((el) => el === document.activeElement))) {
			await page.keyboard.press('Tab');
		}
		await expect(input).toBeFocused();
		await expect.poll(() => selection(input)).toEqual([0, tokenValue.length]);
	});
});

test.describe('web address', () => {
	test('a bare host typed and saved with a mouse press on Save is submitted with https://', async ({
		page
	}) => {
		const form = example(page, 'Web address');
		const input = form.getByRole('textbox', { name: 'Website' });
		await input.click();
		await page.keyboard.type('example.com');
		await form.getByRole('button', { name: 'Save' }).click();
		await expect(form.getByText('Saved https://example.com.')).toBeVisible();
		await expect(input).toHaveValue('https://example.com');
	});
});

test.describe('touch', () => {
	test(
		'on a coarse pointer the text is 16px, and a tap on the icon focuses the field',
		{ tag: '@touch' },
		async ({ page }) => {
			for (const input of [filters(page).nth(0), filters(page).nth(1), search(page)]) {
				expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px');
			}
			const icon = frame(search(page)).locator('svg').first();
			await icon.scrollIntoViewIfNeeded();
			const i = await box(icon);
			await page.touchscreen.tap(i.x + i.width / 2, i.y + i.height / 2);
			await expect(search(page)).toBeFocused();
		}
	);

	test(
		'a tap on the end of the text, just before the copy button, puts focus in the field',
		{ tag: '@touch' },
		async ({ page }) => {
			const copy = example(page, 'Read-only value to copy').getByRole('button', {
				name: 'Copy token',
				exact: true
			});
			await copy.scrollIntoViewIfNeeded();
			const button = await box(copy);
			const text = await box(token(page));
			const p = { x: text.x + text.width - 0.5, y: button.y + button.height / 2 };
			expect(button.x - p.x, 'within the 9px a 44px area would reach').toBeLessThan(9);

			expect(await hitAt(token(page), p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(token(page)).toBeFocused();
		}
	);

	test(
		'a tap 7px above a small field or 5px above a medium one focuses it, and the field takes nothing 9px or 7px above',
		{ tag: '@touch' },
		async ({ page }) => {
			for (const [index, reach, out] of [
				[0, 7, 9],
				[1, 5, 7]
			] as const) {
				const input = filters(page).nth(index);
				await input.scrollIntoViewIfNeeded();
				const b = await rect(frame(input));
				const x = b.x + b.width / 2;

				expect(await hitAt(frame(input), { x, y: b.y - out }), `${out}px above`).toBe(false);
				expect(await hitAt(frame(input), { x, y: b.y - reach }), `${reach}px above`).toBe(true);
				await page.touchscreen.tap(x, b.y - reach);
				await expect(input).toBeFocused();
			}
		}
	);

	test(
		'a tap 4px above the field, over the reveal button, shows the password',
		{ tag: '@touch' },
		async ({ page }) => {
			const show = page.getByRole('button', { name: 'Show password' });
			await show.scrollIntoViewIfNeeded();
			const field = await rect(frame(password(page)));
			const p = { x: center(await rect(show)).x, y: field.y - 4 };

			expect(await hitAt(show, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(password(page)).toHaveAttribute('type', 'text');
		}
	);
});
