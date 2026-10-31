import { expect, test, type Page } from '@playwright/test';
import { openForced } from './forced-colors.js';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';
import { colorAt } from './paint.js';

/**
 * The Dismissible example, in this order: a neutral callout "Get notified when a session needs
 * you" with Turn on notifications, followed by a "Next field" input; a callout whose
 * focusAfterDismiss names a "Search" input above it; a callout followed by a `display: none`
 * button and then a "Last field" input. The first `<output>` in the example shows how many times
 * the first callout's onDismiss ran, as the only number in its text.
 */
const dismissible = (page: Page) => example(page, 'Dismissible');
const callouts = (page: Page) => dismissible(page).locator('[data-slot="callout"]');
const notify = (page: Page) =>
	callouts(page).filter({ hasText: 'Get notified when a session needs you' });
const dismissOf = (page: Page, index: number) =>
	callouts(page).nth(index).getByRole('button', { name: 'Dismiss', exact: true });
const calls = (page: Page) => dismissible(page).locator('output').first();

test.beforeEach(async ({ page }) => {
	await open(page, '/callout');
});

test('Tab goes from the action to Dismiss, and Enter on it removes the callout and focuses the next field', async ({
	page
}) => {
	const callout = notify(page);
	const dismiss = callout.getByRole('button', { name: 'Dismiss', exact: true });
	await callout.getByRole('button', { name: 'Turn on notifications', exact: true }).focus();

	await page.keyboard.press('Tab');
	await expect(dismiss).toBeFocused();
	await page.keyboard.press('Enter');

	await expect(callout).toHaveCount(0);
	await expect(dismissible(page).getByLabel('Next field', { exact: true })).toBeFocused();
	await expect(calls(page)).toHaveText(/^\D*1\D*$/);
});

test('Dismiss focuses the field focusAfterDismiss names, and passes over a display: none button', async ({
	page
}) => {
	await expect(callouts(page)).toHaveCount(3);

	await dismissOf(page, 2).focus();
	await page.keyboard.press('Enter');
	await expect(dismissible(page).getByLabel('Last field', { exact: true })).toBeFocused();

	await dismissOf(page, 1).focus();
	await page.keyboard.press('Enter');
	await expect(dismissible(page).getByLabel('Search', { exact: true })).toBeFocused();
});

test(
	'a tap 5px below the dismiss button, inside its hit area, dismisses',
	{ tag: '@touch' },
	async ({ page }) => {
		const callout = notify(page);
		const dismiss = callout.getByRole('button', { name: 'Dismiss', exact: true });
		await dismiss.scrollIntoViewIfNeeded();
		const box = await rect(dismiss);
		const point = { x: box.x + box.width / 2, y: box.y + box.height + 5 };
		const hit = await dismiss.evaluate(
			(node, { x, y }) => node.contains(document.elementFromPoint(x, y)),
			point
		);

		expect(hit).toBe(true);
		await page.touchscreen.tap(point.x, point.y);
		await expect(callout).toHaveCount(0);
	}
);

test('in forced colors the edge of a callout shows', async ({ page }) => {
	await openForced(page, '/callout');
	const callout = example(page, 'Tones').locator('[data-slot="callout"]').first();
	await callout.scrollIntoViewIfNeeded();
	await page.mouse.move(0, 0);
	const box = await rect(callout);
	const x = Math.round(box.x);
	const y = box.y + box.height / 2;

	expect(await colorAt(page, { x, y })).not.toEqual(await colorAt(page, { x: x + 2, y }));
});

test('in forced colors a callout the app focuses shows the focus ring outside its edge', async ({
	page
}) => {
	await openForced(page, '/callout');
	const callout = example(page, 'Tones').locator('[data-slot="callout"]').first();
	await callout.scrollIntoViewIfNeeded();
	await page.mouse.move(0, 0);
	await page.keyboard.press('Shift');
	const visible = await callout.evaluate((node: HTMLElement) => {
		node.tabIndex = -1;
		node.focus();
		return node.matches(':focus-visible');
	});
	const box = await rect(callout);
	const x = Math.floor(box.x);
	const y = box.y + box.height / 2;

	expect(visible).toBe(true);
	expect(await colorAt(page, { x: x - 1, y })).not.toEqual(await colorAt(page, { x: x - 6, y }));
});
