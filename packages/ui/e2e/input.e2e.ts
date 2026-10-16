import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectFieldRing, expectNoRing, selection } from './controls.js';
import { blur, example, open } from './gallery.js';
import { box } from './geometry.js';
import { rgba } from './tokens.js';

/** The box around an `<input>`, which draws the edge and the focus ring. */
const frame = (input: Locator) => input.locator('xpath=ancestor::*[@data-slot="input"][1]');

const filters = (page: Page) =>
	example(page, 'Sizes').getByRole('textbox', { name: 'Filter hosts' });
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search snapshots' });
const password = (page: Page) => example(page, 'Password').getByLabel('Password', { exact: true });
const token = (page: Page) => page.getByRole('textbox', { name: 'Access token' });
const tokenValue = 'tok_7c41e9b2a05f4d83';

/** The color laid over the edge, as RGBA bytes. */
const edge = async (page: Page, input: Locator) =>
	rgba(
		page,
		await frame(input).evaluate((el) => getComputedStyle(el).getPropertyValue('--palta-input-edge'))
	);

const sameColor = async (page: Page, actual: string, expected: string) => {
	const [a, b] = [await rgba(page, actual), await rgba(page, expected)];
	return a.every((v, i) => Math.abs(v - b[i]) <= 3);
};

const fontSize = (page: Page, value: string) =>
	page.evaluate((size) => {
		const probe = document.createElement('div');
		probe.style.fontSize = size;
		document.body.append(probe);
		const px = getComputedStyle(probe).fontSize;
		probe.remove();
		return px;
	}, value);

test.beforeEach(async ({ page }) => {
	await open(page, '/input');
});

test.describe('focus and states', () => {
	test('a click draws the field ring outside the edge, and nothing moves', async ({ page }) => {
		const input = filters(page).nth(1);
		const field = frame(input);
		const rest = await box(field);
		await expectNoRing(field);
		await input.click();
		await expect(input).toBeFocused();
		await expectFieldRing(page, field, 'accent');
		expect(await box(field)).toEqual(rest);
		await blur(page);
		await expectNoRing(field);
	});

	test('focus from the keyboard draws the same ring', async ({ page }) => {
		const [small, medium] = [filters(page).nth(0), filters(page).nth(1)];
		await small.click();
		await page.keyboard.press('Tab');
		await expect(
			example(page, 'Sizes').getByRole('button', { name: 'Filter' }).first()
		).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(medium).toBeFocused();
		await expectFieldRing(page, frame(medium), 'accent');
	});

	test('hover lays a color over the edge, and nothing moves', async ({ page }) => {
		const input = filters(page).nth(1);
		const rest = await box(frame(input));
		await blur(page);
		expect((await edge(page, input))[3], 'transparent at rest').toBe(0);
		await frame(input).hover();
		expect((await edge(page, input))[3], 'set on hover').toBeGreaterThan(0);
		expect(await box(frame(input))).toEqual(rest);
	});

	test('an invalid field has a danger edge, a danger ring, and its error as description', async ({
		page
	}) => {
		const input = page.getByRole('textbox', { name: 'Hostname' });
		await expect(input).toHaveAttribute('aria-invalid', 'true');
		await expect(input).toHaveAccessibleDescription('Use letters, digits and hyphens only.');
		const [r, g, b, a] = await edge(page, input);
		const [dr, dg, db] = await rgba(page, 'var(--palta-color-status-danger)');
		expect(a, 'an edge at rest').toBeGreaterThan(0);
		expect(
			[r, g, b].every((v, i) => Math.abs(v - [dr, dg, db][i]) <= 4),
			'in danger'
		).toBe(true);
		await input.scrollIntoViewIfNeeded();
		const rest = await box(frame(input));
		await input.click();
		await expectFieldRing(page, frame(input), 'danger');
		expect(await box(frame(input))).toEqual(rest);
	});

	test('a disabled field takes no focus or text, in the disabled color', async ({ page }) => {
		const input = page.getByRole('textbox', { name: 'Group' });
		await expect(input).toBeDisabled();
		await input.click({ force: true });
		await expect(input).not.toBeFocused();
		await page.keyboard.type('x');
		await expect(input).toHaveValue('storefront');
		const color = await input.evaluate((el) => getComputedStyle(el).color);
		expect(await sameColor(page, color, 'var(--palta-color-content-disabled)')).toBe(true);
	});

	test('a read-only field takes focus but no text, in the secondary color', async ({ page }) => {
		const input = page.getByRole('textbox', { name: 'Host ID' });
		await input.click();
		await expect(input).toBeFocused();
		await page.keyboard.type('x');
		await expect(input).toHaveValue('h-7f3a91c2');
		await expect(input).toHaveAccessibleDescription('Assigned when the host was added.');
		const color = await input.evaluate((el) => getComputedStyle(el).color);
		expect(await sameColor(page, color, 'var(--palta-color-content-secondary)')).toBe(true);
	});
});

test.describe('adornments', () => {
	test('a press on the box or the icon puts the caret in the field', async ({ page }) => {
		const input = search(page);
		const field = frame(input);
		const icon = field.locator('svg').first();
		await field.scrollIntoViewIfNeeded();
		await expect(icon).toBeVisible();
		const i = await box(icon);
		expect(i.x + i.width, 'the icon sits before the text').toBeLessThanOrEqual(
			(await box(input)).x
		);
		await page.mouse.click(i.x + i.width / 2, i.y + i.height / 2);
		await expect(input).toBeFocused();

		await input.evaluate((el) => el.blur());
		await expect(input).not.toBeFocused();
		const f = await box(field);
		await page.mouse.click(f.x + 2, f.y + f.height / 2);
		await expect(input).toBeFocused();
	});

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

	test('the text never runs under the icon or the end content', async ({ page }) => {
		const input = search(page);
		const field = frame(input);
		const end = field.locator('[data-slot="input-end"]');
		const icon = field.locator('svg').first();
		for (const text of ['', 'snapshots taken before the kernel update on every build host']) {
			await input.fill(text);
			const [t, i, e] = [await box(input), await box(icon), await box(end)];
			expect(t.x, `"${text}": after the icon`).toBeGreaterThanOrEqual(i.x + i.width - 0.5);
			expect(t.x + t.width, `"${text}": before the end`).toBeLessThanOrEqual(e.x + 0.5);
		}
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

	test('the copy field shows its value in the mono font', async ({ page }) => {
		const [font, mono] = await token(page).evaluate((el) => {
			const probe = document.createElement('div');
			probe.style.fontFamily = 'var(--palta-font-mono)';
			document.body.append(probe);
			const family = getComputedStyle(probe).fontFamily;
			probe.remove();
			return [getComputedStyle(el).fontFamily, family];
		});
		expect(font).toBe(mono);
	});

	test('a CopyButton at the end sits like an icon button: square, concentric, 26px at md', async ({
		page
	}) => {
		const gaps = async (input: Locator, button: Locator) => {
			const [f, b] = [await box(frame(input)), await box(button)];
			return {
				size: [b.width, b.height],
				top: Math.round((b.y - f.y) * 10) / 10,
				bottom: Math.round((f.y + f.height - b.y - b.height) * 10) / 10,
				end: Math.round((f.x + f.width - b.x - b.width) * 10) / 10
			};
		};
		const copy = await gaps(token(page), page.getByRole('button', { name: 'Copy token' }));
		const show = await gaps(password(page), page.getByRole('button', { name: 'Show password' }));
		expect(copy.size, 'square, 26px').toEqual([26, 26]);
		expect(copy.top, 'concentric').toBe(copy.bottom);
		expect(copy.end, 'as far from the end as from the top').toBe(copy.top);
		expect(copy, 'placed like the icon button in the password field').toEqual(show);
	});
});

test.describe('sizes', () => {
	test('an Input is as tall as a Button of its size and lines up with it', async ({ page }) => {
		const buttons = example(page, 'Sizes').getByRole('button', { name: 'Filter' });
		for (const [index, height] of [
			[0, 28],
			[1, 32]
		]) {
			const [f, b] = [await box(frame(filters(page).nth(index))), await box(buttons.nth(index))];
			expect(f.height, `row ${index}`).toBe(height);
			expect(b.height, `row ${index}`).toBe(height);
			expect(f.y, `row ${index}`).toBe(b.y);
		}
	});

	test('on a fine pointer the text follows the type scale', async ({ page }) => {
		const size = (input: Locator) => input.evaluate((el) => getComputedStyle(el).fontSize);
		expect(await size(filters(page).nth(0))).toBe(await fontSize(page, 'var(--palta-text-small)'));
		expect(await size(filters(page).nth(1))).toBe(await fontSize(page, 'var(--palta-text-body)'));
	});

	test('a number field steps with the arrow keys, stops at its min, and uses tabular digits', async ({
		page
	}) => {
		// The Input page has no number field; the Select page has one beside each trigger.
		await open(page, '/select');
		const input = page.getByRole('spinbutton', { name: 'Worker count' });
		await expect(input).toHaveValue('3');
		await input.focus();
		await page.keyboard.press('ArrowUp');
		await expect(input).toHaveValue('4');
		for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
		await expect(input).toHaveValue('1');
		expect(await input.evaluate((el) => getComputedStyle(el).fontVariantNumeric)).toContain(
			'tabular-nums'
		);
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
});
