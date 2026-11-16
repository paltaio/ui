import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { highlighted } from './controls.js';
import { example, open } from './gallery.js';
import { center, visibleBox, type Point } from './geometry.js';

const stops = (page: Page) =>
	example(page, 'Multiple values').getByRole('combobox', { name: 'Stops', exact: true });
const list = (page: Page) => page.getByRole('listbox', { name: 'Stops', exact: true });
const option = (listbox: Locator, code: string) =>
	listbox.locator(`[role="option"][data-value="${code}"]`);
/** The gallery's line under "Multiple values", which lists the codes picked. */
const stopsLine = (page: Page) => example(page, 'Multiple values').locator('p[role="status"]');
/** The `data-value` of the option at a point of the page, if any. */
const optionAt = (page: Page, at: Point) =>
	page.evaluate(
		({ x, y }) =>
			document.elementFromPoint(x, y)?.closest<HTMLElement>('[role="option"]')?.dataset.value,
		at
	);

test.beforeEach(async ({ page }) => {
	await open(page, '/combobox');
});

/**
 * Scrolls "Multiple values" near the top of the window, so its list opens under the box, and
 * opens the list from the keyboard.
 */
async function openStops(page: Page) {
	const input = stops(page);
	const listbox = list(page);
	const box = input.locator('xpath=ancestor::*[@data-slot="combobox"][1]');
	await box.evaluate((el) => el.scrollIntoView({ block: 'start' }));
	await input.focus();
	await page.keyboard.press('ArrowDown');
	await expect(listbox).toBeVisible();
	await waitForAnimations(listbox);
	return { listbox, box };
}

test('a click at the point of a pick that wraps the chips, on the option the list moved there, picks nothing', async ({
	page
}) => {
	const { listbox, box } = await openStops(page);
	for (const code of ['akl', 'cun']) {
		await page.keyboard.type(code);
		await page.keyboard.press('Enter');
	}
	await expect(stopsLine(page)).toHaveText('AKL, CUN');
	await waitForAnimations(box);
	await waitForAnimations(listbox);
	const top = (await visibleBox(listbox)).y;
	const at = center(await visibleBox(option(listbox, 'DUS')));

	await page.mouse.click(at.x, at.y);
	await expect(stopsLine(page)).toHaveText('AKL, CUN, DUS');
	await waitForAnimations(box);
	await waitForAnimations(listbox);
	expect(
		(await visibleBox(listbox)).y - top,
		'the pick moved the list down a line'
	).toBeGreaterThan(20);
	const under = await optionAt(page, at);
	expect(under, 'another option under the pointer').not.toBe('DUS');
	expect(under, 'an option under the pointer').toBeTruthy();

	await page.mouse.click(at.x, at.y);
	await expect(listbox).toBeVisible();
	await expect(stopsLine(page)).toHaveText('AKL, CUN, DUS');
});

test('after a pick by click, a wheel scroll of the open list under the still pointer lets a click at the same point pick the option now under it', async ({
	page
}) => {
	const { listbox, box } = await openStops(page);
	const at = center(await visibleBox(option(listbox, 'BOG')));

	await page.mouse.click(at.x, at.y);
	await expect(stopsLine(page)).toHaveText('BOG');
	await waitForAnimations(box);
	await waitForAnimations(listbox);
	await page.mouse.wheel(0, 120);
	// A wheel scroll can glide: the option under the pointer counts once it holds still.
	const resting = () =>
		page.evaluate(async ({ x, y }) => {
			const under = () => document.elementFromPoint(x, y)?.closest<HTMLElement>('[role="option"]');
			const before = under()?.getBoundingClientRect().top;
			for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
			const node = under();
			return node && node.getBoundingClientRect().top === before ? node.dataset.value : null;
		}, at);
	await expect.poll(resting, 'another option at rest under the pointer').toMatch(/^(?!BOG$)\w+$/);
	const under = await optionAt(page, at);

	await page.mouse.click(at.x, at.y);
	await expect(stopsLine(page)).toHaveText(`BOG, ${under}`);
	await expect(listbox).toBeVisible();
});

test('a double click on an option whose pick does not wrap the chips, the pointer moved a pixel between its clicks, picks it once', async ({
	page
}) => {
	const { listbox } = await openStops(page);
	const at = center(await visibleBox(option(listbox, 'LIS')));

	await page.mouse.move(at.x, at.y);
	await page.mouse.down();
	await page.mouse.up();
	await page.mouse.move(at.x + 1, at.y);
	await page.mouse.down({ clickCount: 2 });
	await page.mouse.up({ clickCount: 2 });
	await expect(listbox).toBeVisible();
	await expect(stopsLine(page)).toHaveText('LIS');
});

test.describe('touch', () => {
	test(
		'a tapped option is picked with the list left open and stays highlighted',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = stops(page);
			const listbox = list(page);
			await input.tap();
			await expect(listbox).toBeVisible();
			await waitForAnimations(listbox);

			await option(listbox, 'LIS').tap();
			await expect(stopsLine(page)).toHaveText('LIS');
			await expect(listbox).toBeVisible();
			await expect(input).toBeFocused();
			await expect.poll(() => highlighted(input)).toBe('LIS');
			await option(listbox, 'AKL').tap();
			await expect(stopsLine(page)).toHaveText('LIS, AKL');
			await expect.poll(() => highlighted(input)).toBe('AKL');
		}
	);
});
