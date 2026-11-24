import { expect, test, type Page } from '@playwright/test';
import { example, open } from './gallery.js';
import { boxesIn, sameBox, visibleBox } from './geometry.js';

const failedReason =
	'The install step exited with status 1: 3 packages could not be resolved against the registry mirror, which answered 503 to every request for 10 minutes before the step timed out.';
const pausedReason = 'Paused by an admin for storage maintenance.';

const jobs = (page: Page) =>
	example(page, 'Reasons in a table').getByRole('table', { name: 'Jobs', exact: true });
const reason = (page: Page, text: string) =>
	jobs(page).getByRole('button', { name: text, exact: true });
const card = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const rowOf = (page: Page, text: string) =>
	jobs(page)
		.getByRole('row')
		.filter({ has: page.getByRole('button', { name: text, exact: true }) });

test.beforeEach(async ({ page }) => {
	await open(page, '/badge');
});

test(
	"touch: a tap on a reason opens its card with the whole text, a second tap closes it, and the row's box stays the same",
	{ tag: '@touch' },
	async ({ page }) => {
		const trigger = reason(page, failedReason);
		const row = rowOf(page, failedReason);
		await trigger.scrollIntoViewIfNeeded();
		const [before] = await boxesIn(row, jobs(page));

		await trigger.tap();
		const shown = card(page, 'Failed');
		await expect(shown).toBeVisible();
		await expect(shown).toHaveText(failedReason);
		const [during] = await boxesIn(row, jobs(page));
		expect(sameBox(during, before, 0.5), 'the row while the card is open').toBe(true);

		await trigger.tap();
		await expect(shown).toHaveCount(0);
		const [after] = await boxesIn(row, jobs(page));
		expect(sameBox(after, before, 0.5), 'the row after the card closes').toBe(true);
	}
);

test("Tab reaches a reason after the one before it and opens its card at once, then moves to the row's action, and Shift+Tab goes back", async ({
	page
}) => {
	const trigger = reason(page, failedReason);
	await reason(page, pausedReason).focus();
	await page.keyboard.press('Tab');
	await expect(trigger).toBeFocused();
	const shown = card(page, 'Failed');
	await expect(shown).toBeVisible();
	await expect(shown).toHaveText(failedReason);

	await page.keyboard.press('Tab');
	const retry = rowOf(page, failedReason).getByRole('button', { name: 'Retry', exact: true });
	await expect(retry).toBeFocused();
	await expect(shown).toHaveCount(0);

	await page.keyboard.press('Shift+Tab');
	await expect(trigger).toBeFocused();
});

test("at 390px, Tab to a row's action that the table shows in part leaves the action and its ring inside the table's viewport", async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const cancelled = 'Cancelled by its owner.';
	const viewLog = rowOf(page, cancelled).getByRole('link', { name: 'View log', exact: true });
	const viewport = example(page, 'Reasons in a table').locator(
		'[data-slot="scroll-area-viewport"]'
	);
	const [start, port] = [await visibleBox(viewLog), await visibleBox(viewport)];
	const half = start.x + start.width / 2 - (port.x + port.width);
	await viewport.evaluate((node, left) => (node.scrollLeft = left), half);
	await reason(page, cancelled).focus();
	const before = await visibleBox(viewLog);
	expect(before.x, 'the action starts in view').toBeLessThan(port.x + port.width);
	expect(before.x + before.width, 'the action ends past the viewport').toBeGreaterThan(
		port.x + port.width
	);

	await page.keyboard.press('Tab');
	await expect(viewLog).toBeFocused();
	const ring = await viewLog.evaluate((node) => {
		const style = getComputedStyle(node);
		return Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset);
	});
	await expect
		.poll(
			async () => {
				const [action, shown] = [await visibleBox(viewLog), await visibleBox(viewport)];
				return action.x + action.width + ring - (shown.x + shown.width);
			},
			{ message: "the ring's end past the viewport's" }
		)
		.toBeLessThanOrEqual(0.5);
	const [action, shown] = [await visibleBox(viewLog), await visibleBox(viewport)];
	expect(action.x - ring, 'start').toBeGreaterThanOrEqual(shown.x - 0.5);
	expect(action.y - ring, 'top').toBeGreaterThanOrEqual(shown.y - 0.5);
	expect(action.y + action.height + ring, 'bottom').toBeLessThanOrEqual(
		shown.y + shown.height + 0.5
	);
});
