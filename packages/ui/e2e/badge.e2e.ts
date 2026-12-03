import { expect, test, type Locator, type Page } from '@playwright/test';
import { example, open } from './gallery.js';
import { boxesIn, center, line, rect, sameBox, visibleBox } from './geometry.js';
import { hitAt, mouseThrough } from './pointer.js';

const failedReason =
	'The install step exited with status 1: 3 packages could not be resolved against the registry mirror, which answered 503 to every request for 10 minutes before the step timed out.';
const queuedReason =
	'Waiting for a runner with 8 GB of memory. The next one frees up when the current build ends, in about 12 minutes.';
const maintenanceReason = 'Paused by an admin during storage maintenance. Resumes when it ends.';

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

test(
	"touch: a tap 11px above a cut reason, over the state's word, opens its card, and the reason takes nothing 1px under it",
	{ tag: '@touch' },
	async ({ page }) => {
		const trigger = example(page, 'Reasons on a card').getByRole('button', {
			name: failedReason,
			exact: true
		});
		const state = trigger.locator('xpath=preceding-sibling::*[1]');
		await trigger.scrollIntoViewIfNeeded();
		const r = await rect(trigger);
		const s = await rect(state);
		const x = (r.x + s.x + s.width) / 2;
		const p = { x, y: r.y - 11 };

		expect(await hitAt(trigger, { x, y: r.y + r.height + 1 }), '1px under').toBe(false);
		expect(await hitAt(trigger, p), '11px above').toBe(true);
		await page.touchscreen.tap(p.x, p.y);
		await expect(card(page, 'Failed')).toBeVisible();
	}
);

test("Tab goes from a cut reason to the next cut one, passing a reason that fits, opens its card at once, then moves to the row's action, and Shift+Tab goes back", async ({
	page
}) => {
	const trigger = reason(page, failedReason);
	await reason(page, queuedReason).focus();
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
	const viewLog = jobs(page)
		.getByRole('row', { name: /^Log export/ })
		.getByRole('link', { name: 'View log', exact: true });
	const viewport = example(page, 'Reasons in a table').locator(
		'[data-slot="scroll-area-viewport"]'
	);
	await rowOf(page, failedReason).getByRole('button', { name: 'Retry', exact: true }).focus();
	const scrolled = await viewport.evaluate((node) => node.scrollLeft);
	const [start, port] = [await visibleBox(viewLog), await visibleBox(viewport)];
	const half = scrolled + start.x + start.width / 2 - (port.x + port.width);
	await viewport.evaluate((node, left) => (node.scrollLeft = left), half);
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

/** Drags the handle by `dx` pixels along its group with the mouse, a frame between moves. */
async function drag(page: Page, handle: Locator, dx: number) {
	await handle.scrollIntoViewIfNeeded();
	const from = center(await rect(handle));
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await mouseThrough(page, line(from, { x: from.x + dx, y: from.y }, 12));
	await page.mouse.up();
}

test('narrowing a resizable panel until the lines cut a reason makes it a card trigger, and widening it makes the reason plain again, by drag and by keys', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	const panel = example(page, 'Reasons in a resizable panel');
	const handle = panel.getByRole('separator', { name: 'Resize jobs', exact: true });
	const slot = panel.locator('[data-slot="status-badge-reason"]', { hasText: maintenanceReason });
	const trigger = panel.getByRole('button', { name: maintenanceReason, exact: true });
	const tag = () => slot.evaluate((node) => node.tagName);
	await expect.poll(tag, { message: 'at the default size' }).toBe('SPAN');

	await drag(page, handle, -160);
	await expect(trigger, 'narrowed by a drag').toHaveAttribute('data-underline');
	await expect(trigger).toHaveCSS('text-decoration-line', 'underline');
	await trigger.click();
	const shown = card(page, 'Paused');
	await expect(shown).toBeVisible();
	await expect(shown).toHaveText(maintenanceReason);
	await page.keyboard.press('Escape');
	await expect(shown).toHaveCount(0);
	// Off the reason, so a resting pointer opens no card.
	await panel.getByRole('heading', { name: 'Mirror sync', exact: true }).hover();

	await handle.focus();
	for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight');
	await expect.poll(tag, { message: 'widened by the arrow keys' }).toBe('SPAN');

	for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowLeft');
	await expect.poll(tag, { message: 'narrowed by the arrow keys' }).toBe('BUTTON');

	await drag(page, handle, 160);
	await expect.poll(tag, { message: 'widened by a drag' }).toBe('SPAN');
	expect(errors, 'page errors').toEqual([]);
});
