import { expect, test, type Page } from '@playwright/test';
import { frames } from './animation.js';
import { blur, example, open } from './gallery.js';
import { center, visibleBox } from './geometry.js';

const labels = (page: Page) => example(page, 'In a field');
const field = (page: Page) => labels(page).getByRole('textbox', { name: 'Labels', exact: true });
const shown = (page: Page) =>
	labels(page).getByRole('status', { name: 'Labels value', exact: true });
const remove = (page: Page, word: string) =>
	labels(page).getByRole('button', { name: `Remove ${word}`, exact: true });
/** The chips that stay, leaving out those that fade out after a removal. */
const words = (page: Page) =>
	labels(page).locator(
		'[data-slot="tag-input-tag"]:not([data-leaving]) [data-slot="tag-input-text"]'
	);
const chip = (page: Page, word: string) =>
	labels(page).locator('[data-slot="tag-input-tag"]:not([data-leaving])', { hasText: word });

test.beforeEach(async ({ page }) => {
	await open(page, '/tag-input');
});

test('a press on a chip focuses the field; a press on its remove button keeps focus and the typed text in the field, and the click removes the chip', async ({
	page
}) => {
	const input = field(page);
	await blur(page);
	await labels(page).locator('[data-slot="tag-input-text"]', { hasText: 'frontend' }).click();
	await expect(input).toBeFocused();
	await page.keyboard.type('Docs');

	const button = remove(page, 'backend');
	const at = center(await visibleBox(button));
	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await expect(input).toBeFocused();
	await expect(shown(page)).toHaveText('["frontend","backend"]');
	await page.mouse.up();

	await expect(words(page)).toHaveText(['frontend']);
	await expect(shown(page)).toHaveText('["frontend"]');
	await expect(input).toHaveValue('Docs');
	await expect(input).toBeFocused();
});

test('under reduced motion, two clicks at one point on a remove button remove one word, and the word after it holds its place until the pointer leaves the box', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const backend = chip(page, 'backend');
	const start = (await visibleBox(chip(page, 'frontend'))).x;
	const before = await visibleBox(backend);
	const at = center(await visibleBox(remove(page, 'frontend')));

	await page.mouse.click(at.x, at.y);
	await page.mouse.click(at.x, at.y);
	await expect(shown(page)).toHaveText('["backend"]');
	await expect(words(page)).toHaveText(['backend']);
	await expect(field(page)).toBeFocused();
	await frames(page, 10);
	expect(await visibleBox(backend), 'backend with the pointer over the box').toEqual(before);

	await blur(page);
	await expect.poll(async () => (await visibleBox(backend)).x).toBeCloseTo(start, 0);
});

test(
	'a tap on a remove button removes its chip and keeps the typed text in the focused field',
	{ tag: '@touch' },
	async ({ page }) => {
		const input = field(page);
		await input.tap();
		await page.keyboard.type('Docs');

		const button = remove(page, 'backend');
		const at = center(await visibleBox(button));
		await page.touchscreen.tap(at.x, at.y);

		await expect(button).toHaveCount(0);
		await expect(shown(page)).toHaveText('["frontend"]');
		await expect(input).toHaveValue('Docs');
		await expect(input).toBeFocused();
	}
);

test('Tab from the field before lands in the field past the chips, and Save clicked after typing saves the typed word', async ({
	page
}) => {
	const form = example(page, 'In a form');
	const reviewers = form.getByRole('textbox', { name: 'Reviewers', exact: true });
	const saved = form.getByRole('status', { name: 'Saved reviewers', exact: true });

	await form.getByRole('textbox', { name: 'Title', exact: true }).click();
	await page.keyboard.press('Tab');
	await expect(reviewers).toBeFocused();
	await page.keyboard.type('Mara Lind');
	await form.getByRole('button', { name: 'Save', exact: true }).click();

	await expect(saved).toHaveText('["Jon Berg","Mara Lind"]');
	await expect(reviewers).toHaveValue('');
});
