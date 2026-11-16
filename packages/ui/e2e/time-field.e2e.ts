import { expect, test, type Page } from '@playwright/test';
import type { Part } from '../src/lib/components/time-field/clock.js';
import { example, open, pageFits } from './gallery.js';

const box = (page: Page, title: string) => example(page, title).locator('[data-slot="time-field"]');
const segment = (page: Page, title: string, part: Part) =>
	example(page, title).locator(`[data-slot="time-field-segment"][data-segment="${part}"]`);
const output = (page: Page, title: string) => example(page, title).locator('output');
/** The text of each segment of an example in DOM order, with a count of any elements inside. */
const contents = (page: Page, title: string) =>
	example(page, title)
		.locator('[data-slot="time-field-segment"]')
		.evaluateAll((nodes) =>
			nodes.map(
				(node) =>
					`${node.textContent}${node.children.length ? ` +${node.children.length} elements` : ''}`
			)
		);

test.beforeEach(async ({ page }) => {
	await open(page, '/time-field');
});

test('typing through the browser fills the segments with their own text only', async ({ page }) => {
	await segment(page, 'Meeting time', 'hour').click();
	await page.keyboard.type('930a');
	await expect.poll(() => contents(page, 'Meeting time')).toEqual(['09', '30', 'AM']);
	await expect(output(page, 'Meeting time')).toHaveText('09:30');

	await page.keyboard.press('Backspace');
	await expect(output(page, 'Meeting time')).toHaveText('none');
	await page.keyboard.type('p');
	await expect.poll(() => contents(page, 'Meeting time')).toEqual(['09', '30', 'PM']);
	await expect(output(page, 'Meeting time')).toHaveText('21:30');
});

test('a press on the box beside the segments focuses the first empty segment and keeps it', async ({
	page
}) => {
	const field = await box(page, 'Meeting time').boundingBox();
	const hour = await segment(page, 'Meeting time', 'hour').boundingBox();
	if (!field || !hour) throw new Error('the field is not visible');
	await page.mouse.click((field.x + hour.x) / 2, hour.y + hour.height / 2);

	await expect(segment(page, 'Meeting time', 'hour')).toBeFocused();
	await page.keyboard.type('9');
	await expect(segment(page, 'Meeting time', 'minute')).toBeFocused();
});

test(
	'a tap on a segment focuses it with its keyboard: numeric for the hour, text for the day period',
	{ tag: '@touch' },
	async ({ page }) => {
		const hour = segment(page, 'Meeting time', 'hour');
		const period = segment(page, 'Meeting time', 'dayPeriod');
		await hour.tap();
		await expect(hour).toBeFocused();
		await expect(hour).toHaveAttribute('inputmode', 'numeric');

		await page.locator('h1').tap();
		await period.tap();
		await expect(period).toBeFocused();
		await expect(period).toHaveAttribute('inputmode', 'text');
	}
);

test.describe('at 390px', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('every example fits', async ({ page }) => {
		expect(await pageFits(page)).toBe(true);
	});
});
