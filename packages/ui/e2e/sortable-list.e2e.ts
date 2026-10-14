import { expect, test, type Locator, type Page } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { example, open } from './gallery.js';
import { boxesIn, center, line, rect } from './geometry.js';
import {
	between,
	click,
	Drag,
	expectFalling,
	expectRising,
	outerScroll,
	press,
	record
} from './motion.js';
import { Finger, mouseThrough } from './pointer.js';
import { pixels, tokenColor } from './tokens.js';

const INSTRUCTIONS =
	'Press Space or Enter to pick up. Move with the arrow keys, Home, and End. Press Space or Enter to drop, or Escape to cancel.';
const SECTIONS = ['Pinned', 'Inbox', 'Recent', 'Files', 'Activity', 'Archive'];

const settingsOrder = (page: Page) => example(page, 'Settings order');
const sectionsList = (page: Page) => page.getByRole('list', { name: 'Sidebar sections' });
const releaseList = (page: Page) => page.getByRole('list', { name: 'Release steps' });
const handle = (scope: Locator, label: string) =>
	scope.getByRole('button', { name: `Reorder ${label}`, exact: true });
const itemOf = (list: Locator, label: string) =>
	list
		.locator(':scope > li')
		.filter({ has: list.page().getByRole('button', { name: `Reorder ${label}`, exact: true }) });
const statusOf = (scope: Locator) => scope.locator('[data-slot="sortable-list-status"]');
/** The gallery line that reports each `onReorder` call of the settings list. */
const changeLine = (page: Page) => settingsOrder(page).locator('p.change');

/** The handle labels from top to bottom, as the rows are drawn. */
const shownOrder = (list: Locator) =>
	list.locator(':scope > li').evaluateAll((els) =>
		els
			.map((el) => ({
				y: el.getBoundingClientRect().top,
				name: (
					el.querySelector('[data-slot="sortable-list-handle"]')?.getAttribute('aria-label') ?? ''
				).replace(/^Reorder /, '')
			}))
			.sort((a, b) => a.y - b.y)
			.map((e) => e.name)
	);

/** The handle labels in DOM order, which follows `items`. */
const domOrder = (list: Locator) =>
	list
		.locator(':scope > li')
		.evaluateAll((els) =>
			els.map((el) =>
				(
					el.querySelector('[data-slot="sortable-list-handle"]')?.getAttribute('aria-label') ?? ''
				).replace(/^Reorder /, '')
			)
		);

const moved = (order: string[], from: number, to: number) => {
	const next = [...order];
	const [item] = next.splice(from, 1);
	next.splice(to, 0, item);
	return next;
};

/** Puts the list in the middle of the window, away from the edges that scroll the page in a drag. */
const scrollToMiddle = (list: Locator) =>
	list.evaluate((el) => el.scrollIntoView({ block: 'center' }));

/** Waits until no row is lifted, so every row sits in its slot. */
const atRest = (list: Locator) => expect(list.locator('[data-lifted]')).toHaveCount(0);

/** Makes the list's rows take a second to move into place, more than a dropped frame can hide. */
const slow = (list: Locator) =>
	list.evaluate((el) => (el as HTMLElement).style.setProperty('--palta-sortable-list-time', '1s'));

/**
 * The pixels per millisecond a recorded value moves between frames. A frame the engine draws late
 * shows as a longer step, but not as a faster one, as a jump does. A step shorter than a frame
 * counts as one: the first value is measured when the recording starts, not at a frame.
 */
const speeds = (frames: { t: number; value: number }[]) =>
	frames
		.slice(1)
		.map((f, i) => Math.abs(f.value - frames[i].value) / Math.max(f.t - frames[i].t, 16));

/** Makes the rows a drag passes take two seconds to slide out of its way. */
const slowSlides = (list: Locator) =>
	list.evaluate((el) => (el as HTMLElement).style.setProperty('--palta-sortable-list-slide', '2s'));

/**
 * Presses the handle of a row and drags it by `distance` pixels, down when positive, rounded to
 * whole pixels as some engines round the mouse position, then waits for the row to show there.
 * Leaves the mouse button down.
 */
async function dragBy(page: Page, list: Locator, label: string, distance: number) {
	const row = itemOf(list, label);
	const top = (await boxesIn(row, list))[0].y;
	const c = center(await rect(handle(list, label)));
	const x = Math.round(c.x);
	const y = Math.round(c.y);
	const by = Math.round(distance);
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + 10);
	await mouseThrough(page, line({ x, y: y + 10 }, { x, y: y + by }, 12), 2);
	await expect
		.poll(async () => (await boxesIn(row, list))[0].y, 'the row follows the pointer')
		.toBeCloseTo(top + by, 0);
	return row;
}

async function pickUp(page: Page, label: string, key = 'Space') {
	const h = handle(settingsOrder(page), label);
	await h.focus();
	await page.keyboard.press(key);
	await expect(h).toHaveAttribute('data-state', 'dragging');
	return h;
}

test.beforeEach(async ({ page }) => {
	await open(page, '/sortable-list');
});

test.describe('semantics', () => {
	test('a named list of rows, handles named after their item and described', async ({ page }) => {
		const list = sectionsList(page);
		await expect(list.getByRole('listitem')).toHaveCount(6);
		for (const label of SECTIONS) {
			const h = handle(list, label);
			await expect(h).toBeVisible();
			await expect(h).toHaveAccessibleDescription(INSTRUCTIONS);
			await expect(h).toHaveCSS('touch-action', 'none');
		}
		await expect(statusOf(settingsOrder(page))).toHaveAttribute('role', 'status');
		await expect(
			page.getByRole('list', { name: '4 messages queued' }).getByRole('listitem')
		).toHaveCount(4);
	});

	test('rows are at least --palta-row-h tall and --palta-space-1 apart', async ({ page }) => {
		const rowH = await pixels(page, '--palta-row-h');
		const gap = await pixels(page, '--palta-space-1');
		const rows = await boxesIn(sectionsList(page).locator(':scope > li'), sectionsList(page));
		for (let i = 0; i < rows.length; i++) {
			expect(rows[i].height).toBeGreaterThanOrEqual(rowH);
			if (i > 0) expect(rows[i].y - (rows[i - 1].y + rows[i - 1].height)).toBeCloseTo(gap, 0);
		}
	});
});

test.describe('keyboard', () => {
	test('Space picks up, arrows move, Space drops; focus stays on the handle', async ({ page }) => {
		const list = sectionsList(page);
		const status = statusOf(settingsOrder(page));
		const h = await pickUp(page, 'Inbox');
		await expect(status).toHaveText('Inbox picked up at position 2 of 6.');
		await expect(itemOf(list, 'Inbox')).toHaveAttribute('data-lifted', /.*/);

		await page.keyboard.press('ArrowDown');
		await expect(status).toHaveText('Inbox moved to position 3 of 6.');
		await expect.poll(() => shownOrder(list)).toEqual(moved(SECTIONS, 1, 2));
		await expect(h).toBeFocused();
		await expect(changeLine(page), 'onReorder waits for the drop').toHaveText('');

		await page.keyboard.press('Space');
		await expect(status).toHaveText('Inbox dropped at position 3 of 6.');
		await expect(changeLine(page)).toHaveText('Inbox moved from position 2 to 3.');
		await expect(h).toBeFocused();
		await expect(h).not.toHaveAttribute('data-state', 'dragging');
		expect(await domOrder(list)).toEqual(moved(SECTIONS, 1, 2));
		await atRest(list);
		await expect.poll(() => shownOrder(list)).toEqual(moved(SECTIONS, 1, 2));
	});

	test('Enter picks up and drops too', async ({ page }) => {
		const h = await pickUp(page, 'Files', 'Enter');
		await page.keyboard.press('ArrowUp');
		await page.keyboard.press('Enter');
		await expect(changeLine(page)).toHaveText('Files moved from position 4 to 3.');
		await expect(h).toBeFocused();
		expect(await domOrder(sectionsList(page))).toEqual(moved(SECTIONS, 3, 2));
	});

	test('Home and End move to the ends, and arrows stop there', async ({ page }) => {
		const list = sectionsList(page);
		const status = statusOf(settingsOrder(page));
		await pickUp(page, 'Recent');
		await page.keyboard.press('Home');
		await expect(status).toHaveText('Recent moved to position 1 of 6.');
		await page.keyboard.press('ArrowUp');
		await expect.poll(() => shownOrder(list)).toEqual(moved(SECTIONS, 2, 0));
		await page.keyboard.press('End');
		await expect(status).toHaveText('Recent moved to position 6 of 6.');
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => shownOrder(list)).toEqual(moved(SECTIONS, 2, 5));
		await page.keyboard.press('Space');
		await expect(changeLine(page)).toHaveText('Recent moved from position 3 to 6.');
	});

	test('Escape puts the item back and reports nothing', async ({ page }) => {
		const list = sectionsList(page);
		const h = await pickUp(page, 'Activity');
		await page.keyboard.press('ArrowUp');
		await page.keyboard.press('ArrowUp');
		await page.keyboard.press('Escape');
		await expect(statusOf(settingsOrder(page))).toHaveText(
			'Move canceled. Activity is back at position 5 of 6.'
		);
		await expect(h).toBeFocused();
		await expect(h).not.toHaveAttribute('data-state', 'dragging');
		await atRest(list);
		await expect.poll(() => shownOrder(list)).toEqual(SECTIONS);
		await expect(changeLine(page)).toHaveText('');
	});

	test('Tab drops the item and moves focus on', async ({ page }) => {
		await pickUp(page, 'Inbox');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Tab');
		await expect(changeLine(page)).toHaveText('Inbox moved from position 2 to 3.');
		await expect(settingsOrder(page).getByRole('button', { name: 'Move Inbox up' })).toBeFocused();
	});

	test('focus leaving the handle drops the item', async ({ page }) => {
		await pickUp(page, 'Inbox');
		await page.keyboard.press('ArrowDown');
		await page.locator('h1').click();
		await expect(changeLine(page)).toHaveText('Inbox moved from position 2 to 3.');
		expect(await domOrder(sectionsList(page))).toEqual(moved(SECTIONS, 1, 2));
	});

	test('while the keys hold an item the grip turns into arrows', async ({ page }) => {
		const h = handle(settingsOrder(page), 'Inbox');
		const icon = () =>
			h.evaluate((el) =>
				[...el.querySelectorAll('path')].map((p) => p.getAttribute('d')).join(' ')
			);
		const rest = await icon();
		await pickUp(page, 'Inbox');
		expect(await icon()).not.toBe(rest);
		await page.keyboard.press('Escape');
		await expect.poll(icon).toBe(rest);
	});

	test(
		'under reduced motion a key move changes place at once',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const list = sectionsList(page);
			await pickUp(page, 'Inbox');
			const recent = itemOf(list, 'Recent');
			const start = (await rect(recent)).y;
			const frames = await record(
				recent,
				(el) => el.getBoundingClientRect().top,
				() => press(page, 'ArrowDown'),
				300
			);
			const end = frames.at(-1)!.value;
			expect(end).toBeLessThan(start - 10);
			expect(
				frames.filter((f) => Math.abs(f.value - start) > 0.5 && Math.abs(f.value - end) > 0.5)
			).toEqual([]);
		}
	);

	test('a key move slides the rows', { tag: '@motion' }, async ({ page }) => {
		const list = sectionsList(page);
		await slow(list);
		await pickUp(page, 'Inbox');
		const recent = itemOf(list, 'Recent');
		const start = (await rect(recent)).y;
		const frames = await record(
			recent,
			(el) => el.getBoundingClientRect().top,
			() => press(page, 'ArrowDown'),
			1300
		);
		const end = frames.at(-1)!.value;
		expect(end).toBeLessThan(start - 10);
		expect(
			frames.filter((f) => Math.abs(f.value - start) > 0.5 && Math.abs(f.value - end) > 0.5).length
		).toBeGreaterThan(1);
	});
});

test.describe('pointer', () => {
	async function grab(page: Page, label: string) {
		await scrollToMiddle(sectionsList(page));
		const h = handle(settingsOrder(page), label);
		const c = center(await rect(h));
		await page.mouse.move(c.x, c.y);
		await page.mouse.down();
		return c;
	}

	test('a drag lifts the row, which follows the pointer; release drops it', async ({ page }) => {
		const list = sectionsList(page);
		const section = settingsOrder(page);
		const rest = await boxesIn(list.locator(':scope > li'), list);
		const pinned = itemOf(list, 'Pinned');
		const restShadow = await pinned.evaluate((el) => getComputedStyle(el).boxShadow);
		const start = await grab(page, 'Pinned');
		const offset = start.y - center(await rect(pinned)).y;

		await page.mouse.move(start.x, start.y + 2);
		await expect(list, 'under 3px is not a drag').not.toHaveAttribute('data-dragging', /.*/);
		await page.mouse.move(start.x, start.y + 10);
		await expect(list).toHaveAttribute('data-dragging', /.*/);
		await expect(pinned).toHaveAttribute('data-dragging', /.*/);
		await expect(statusOf(section)).toHaveText('Pinned picked up at position 1 of 6.');

		const pitch = rest[1].y - rest[0].y;
		const target = start.y + pitch * 2.2;
		await mouseThrough(
			page,
			line({ x: start.x, y: start.y + 10 }, { x: start.x + 32, y: target }, 12),
			2
		);
		await expect
			.poll(
				async () => Math.abs(center(await rect(pinned)).y - (target - offset)),
				'follows the pointer'
			)
			.toBeLessThanOrEqual(2);
		const lifted = await boxesIn(pinned, list);
		expect(lifted[0].x, 'moves up and down only').toBeCloseTo(rest[0].x, 0);
		expect(lifted[0].width, 'keeps its size').toBeCloseTo(rest[0].width, 0);
		expect(lifted[0].height, 'keeps its size').toBeCloseTo(rest[0].height, 0);
		expect(await pinned.evaluate((el) => getComputedStyle(el).boxShadow), 'raised').not.toBe(
			restShadow
		);
		await expect
			.poll(async () => (await boxesIn(itemOf(list, 'Inbox'), list))[0].y, 'Inbox slides up')
			.toBeCloseTo(rest[0].y, 0);
		await expect(statusOf(section)).toHaveText('Pinned moved to position 3 of 6.');

		await page.mouse.up();
		await expect(changeLine(page)).toHaveText('Pinned moved from position 1 to 3.');
		await expect(statusOf(section)).toHaveText('Pinned dropped at position 3 of 6.');
		expect(await domOrder(list)).toEqual(moved(SECTIONS, 0, 2));
		await atRest(list);
		await expect
			.poll(() => boxesIn(list.locator(':scope > li'), list), 'rows back in their slots')
			.toEqual(rest);
	});

	test('the dragged row stays within the list', async ({ page }) => {
		const list = sectionsList(page);
		const start = await grab(page, 'Archive');
		await page.mouse.move(start.x, start.y + 10);
		await mouseThrough(
			page,
			line({ x: start.x, y: start.y + 10 }, { x: start.x, y: start.y + 200 }, 12),
			2
		);
		await expect(list).toHaveAttribute('data-dragging', /.*/);
		let row = await rect(itemOf(list, 'Archive'));
		let bounds = await rect(list);
		expect(row.y + row.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
		await mouseThrough(
			page,
			line({ x: start.x, y: start.y + 200 }, { x: start.x, y: start.y - 300 }, 24),
			2
		);
		row = await rect(itemOf(list, 'Archive'));
		bounds = await rect(list);
		expect(row.y).toBeGreaterThanOrEqual(bounds.y - 1);
		await page.mouse.up();
		await expect(statusOf(settingsOrder(page))).toHaveText('Archive dropped at position 1 of 6.');
		await expect(changeLine(page)).toHaveText('Archive moved from position 6 to 1.');
	});

	test('Escape during a drag puts the row back', async ({ page }) => {
		const list = sectionsList(page);
		const rest = await boxesIn(list.locator(':scope > li'), list);
		const start = await grab(page, 'Files');
		await page.mouse.move(start.x, start.y - 10);
		await mouseThrough(
			page,
			line(
				{ x: start.x, y: start.y - 10 },
				{ x: start.x, y: start.y - (rest[1].y - rest[0].y) * 2 },
				12
			),
			2
		);
		await expect(statusOf(settingsOrder(page))).toHaveText('Files moved to position 2 of 6.');
		await expect(handle(list, 'Files'), 'the press focuses the handle').toBeFocused();
		await page.keyboard.press('Escape');
		await expect(statusOf(settingsOrder(page))).toHaveText(
			'Move canceled. Files is back at position 4 of 6.'
		);
		await page.mouse.up();
		await atRest(list);
		expect(await domOrder(list)).toEqual(SECTIONS);
		await expect(changeLine(page)).toHaveText('');
		await expect.poll(() => boxesIn(list.locator(':scope > li'), list)).toEqual(rest);
	});

	test('in a dialog, Escape during a drag puts the row back and the dialog stays open', async ({
		page
	}) => {
		await example(page, 'In a dialog').getByRole('button', { name: 'Arrange columns' }).click();
		const dialog = page.getByRole('dialog', { name: 'Table columns' });
		await expect(dialog).toBeVisible();
		await waitForAnimations(dialog);
		const list = dialog.getByRole('list', { name: 'Columns' });
		const order = await domOrder(list);
		const rest = await boxesIn(list.locator(':scope > li'), list);
		await dragBy(page, list, 'Status', (rest[1].y - rest[0].y) * 2);
		await expect(statusOf(dialog)).toHaveText('Status moved to position 4 of 5.');

		await page.keyboard.press('Escape');
		await expect(statusOf(dialog)).toHaveText('Move canceled. Status is back at position 2 of 5.');
		await expect(dialog).toHaveAttribute('data-state', 'open');
		await page.mouse.up();
		await atRest(list);
		expect(await domOrder(list)).toEqual(order);
		await expect.poll(() => boxesIn(list.locator(':scope > li'), list)).toEqual(rest);
		await expect(dialog).toHaveAttribute('data-state', 'open');
		await expect(dialog).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(dialog, 'Escape with no drag closes the dialog').toBeHidden();
	});

	test('a click on the handle without moving changes nothing', async ({ page }) => {
		const list = sectionsList(page);
		const rest = await boxesIn(list.locator(':scope > li'), list);
		await handle(settingsOrder(page), 'Recent').click();
		await atRest(list);
		expect(await domOrder(list)).toEqual(SECTIONS);
		await expect(changeLine(page)).toHaveText('');
		expect(await boxesIn(list.locator(':scope > li'), list)).toEqual(rest);
	});

	test(
		'under reduced motion a dropped row takes its slot at once',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const list = sectionsList(page);
			const rest = await boxesIn(list.locator(':scope > li'), list);
			const pitch = rest[1].y - rest[0].y;
			const start = await grab(page, 'Pinned');
			await page.mouse.move(start.x, start.y + 10);
			await mouseThrough(
				page,
				line({ x: start.x, y: start.y + 10 }, { x: start.x, y: start.y + pitch * 2 + 15 }, 12),
				2
			);
			const pinned = itemOf(list, 'Pinned');
			const frames = await record(
				pinned,
				(el) => el.getBoundingClientRect().top,
				() => page.mouse.up(),
				300
			);
			const before = frames[0].value;
			const end = frames.at(-1)!.value;
			await expect(statusOf(settingsOrder(page))).toHaveText('Pinned dropped at position 3 of 6.');
			await expect(changeLine(page)).toHaveText('Pinned moved from position 1 to 3.');
			expect(
				frames.filter((f) => Math.abs(f.value - before) > 0.5 && Math.abs(f.value - end) > 0.5)
			).toEqual([]);
			await atRest(list);
		}
	);

	for (const [title, label] of [
		['Settings order', 'Pinned'],
		['Spaced rows', 'Run the test suite']
	] as const) {
		test(
			`a dropped row eases from where it was released into its slot (${title})`,
			{ tag: '@motion' },
			async ({ page }) => {
				const scope = example(page, title);
				const list = scope.getByRole('list');
				await scrollToMiddle(list);
				await slow(list);
				const rest = await boxesIn(list.locator(':scope > li'), list);
				const pitch = rest[1].y - rest[0].y;
				// Released 0.4 of a row past the slot two places down, which it drops into.
				const row = await dragBy(page, list, label, pitch * 2.4);
				const released = (await boxesIn(row, list))[0].y;
				const slot = rest[2].y;
				const frames = await record(
					row,
					(el) => el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top,
					() => new Drag(handle(list, label)).up(),
					1300
				);
				await page.mouse.up();
				const tops = frames.map((f) => f.value);
				await expect(statusOf(scope)).toHaveText(
					`${label} dropped at position 3 of ${rest.length}.`
				);
				expect(tops[0], 'starts where it was released').toBeCloseTo(released, 0);
				expect(tops.at(-1), 'ends in its slot').toBeCloseTo(slot, 0);
				expectFalling(tops, released);
				expect(Math.min(...tops), 'stops at its slot').toBeGreaterThanOrEqual(slot - 0.5);
				expect(
					between(tops, slot, released).length,
					`frames on the way: ${tops.map((t) => t.toFixed(1)).join(', ')}`
				).toBeGreaterThan(5);
			}
		);
	}

	test(
		'a row the drag passed slides on to its slot after a drop before it got there',
		{ tag: '@motion' },
		async ({ page }) => {
			const list = sectionsList(page);
			await scrollToMiddle(list);
			await slow(list);
			await slowSlides(list);
			const rest = await boxesIn(list.locator(':scope > li'), list);
			const pitch = rest[1].y - rest[0].y;
			// Inbox starts to slide up once Pinned passes its middle.
			await dragBy(page, list, 'Pinned', pitch * 0.8);
			const frames = await record(
				itemOf(list, 'Inbox'),
				(el) => el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top,
				() => new Drag(handle(list, 'Pinned')).up(),
				2300
			);
			await page.mouse.up();
			await expect(statusOf(settingsOrder(page))).toHaveText('Pinned dropped at position 2 of 6.');
			const tops = frames.map((f) => f.value);
			const trace = frames.map((f) => `${f.t.toFixed(0)}: ${f.value.toFixed(1)}`).join(', ');
			expect(between(tops.slice(0, 1), rest[0].y, rest[1].y), `on its way: ${trace}`).toHaveLength(
				1
			);
			expect(tops.at(-1), 'ends in its slot').toBeCloseTo(rest[0].y, 0);
			expectFalling(tops, rest[1].y);
			expect(Math.max(...speeds(frames)), `no jump: ${trace}`).toBeLessThan(0.3);
		}
	);

	test(
		'the row a drag up by one passed slides on to its slot after a drop before it got there',
		{ tag: '@motion' },
		async ({ page }) => {
			const list = sectionsList(page);
			await scrollToMiddle(list);
			await slow(list);
			await slowSlides(list);
			const rest = await boxesIn(list.locator(':scope > li'), list);
			const pitch = rest[1].y - rest[0].y;
			// Pinned starts to slide down once Inbox passes its middle.
			await dragBy(page, list, 'Inbox', -pitch * 0.8);
			const frames = await record(
				itemOf(list, 'Pinned'),
				(el) => el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top,
				() => new Drag(handle(list, 'Inbox')).up(),
				2300
			);
			await page.mouse.up();
			await expect(statusOf(settingsOrder(page))).toHaveText('Inbox dropped at position 1 of 6.');
			const tops = frames.map((f) => f.value);
			const trace = frames.map((f) => `${f.t.toFixed(0)}: ${f.value.toFixed(1)}`).join(', ');
			expect(between(tops.slice(0, 1), rest[0].y, rest[1].y), `on its way: ${trace}`).toHaveLength(
				1
			);
			expect(tops.at(-1), 'ends in its slot').toBeCloseTo(rest[1].y, 0);
			expectRising(tops, rest[0].y);
			expect(Math.max(...speeds(frames)), `no jump: ${trace}`).toBeLessThan(0.3);
		}
	);

	test(
		'a drag that starts while a row settles back measures the rows in their places',
		{ tag: '@motion' },
		async ({ page }) => {
			const list = sectionsList(page);
			const status = statusOf(settingsOrder(page));
			await scrollToMiddle(list);
			await slow(list);
			const rows = list.locator(':scope > li');
			const rest = await boxesIn(rows, list);
			const pitch = rest[1].y - rest[0].y;
			const grip = center(await rect(handle(list, 'Archive')));
			const x = Math.round(grip.x);
			const y = Math.round(grip.y);
			// Pinned goes back from three rows down, and takes a second to settle there.
			await dragBy(page, list, 'Pinned', pitch * 3);
			await page.keyboard.press('Escape');
			await page.mouse.up();
			await expect(itemOf(list, 'Pinned')).toHaveAttribute('data-lifted', '');

			await page.mouse.move(x, y);
			await page.mouse.down();
			await page.mouse.move(x, y - 10);
			await mouseThrough(
				page,
				line({ x, y: y - 10 }, { x, y: y - Math.round(pitch * 5) - 4 }, 12),
				2
			);
			await expect(status).toHaveText('Archive moved to position 1 of 6.');
			for (const [label, slot] of [
				['Archive', 0],
				['Pinned', 1],
				['Inbox', 2],
				['Activity', 5]
			] as const) {
				await expect
					.poll(async () => (await boxesIn(itemOf(list, label), list))[0].y, label)
					.toBeCloseTo(rest[slot].y, 0);
			}

			await page.mouse.up();
			await expect(status).toHaveText('Archive dropped at position 1 of 6.');
			expect(await domOrder(list)).toEqual(['Archive', ...SECTIONS.slice(0, 5)]);
			await atRest(list);
			await expect.poll(() => boxesIn(rows, list), 'every row in its slot').toEqual(rest);
		}
	);

	test('rows spaced by a gap make room by a row and a gap; the dropped row takes its slot', async ({
		page
	}) => {
		const list = releaseList(page);
		const status = statusOf(example(page, 'Spaced rows'));
		await scrollToMiddle(list);
		const rows = list.locator(':scope > li');
		const rest = await boxesIn(rows, list);
		expect(rest[1].y - rest[0].y - rest[0].height, 'the gap of the example').toBeCloseTo(
			await pixels(page, '--palta-space-4'),
			0
		);
		await dragBy(page, list, 'Run the test suite', (rest[1].y - rest[0].y) * 2.4);
		await expect(status).toHaveText('Run the test suite moved to position 3 of 4.');
		for (const [label, slot] of [
			['Build the images', 0],
			['Tag the release', 1],
			['Publish the notes', 3]
		] as const) {
			await expect
				.poll(async () => (await boxesIn(itemOf(list, label), list))[0].y, label)
				.toBeCloseTo(rest[slot].y, 0);
		}

		await page.mouse.up();
		await expect(status).toHaveText('Run the test suite dropped at position 3 of 4.');
		expect(await domOrder(list)).toEqual([
			'Build the images',
			'Tag the release',
			'Run the test suite',
			'Publish the notes'
		]);
		await atRest(list);
		await expect.poll(() => boxesIn(rows, list), 'every row in its slot').toEqual(rest);
	});

	test('a drag near the edge of the scroll container scrolls it', async ({ page }) => {
		const scroller = page.getByRole('region', { name: 'Migration steps' });
		const list = scroller.getByRole('list', { name: 'Migration steps' });
		await scroller.scrollIntoViewIfNeeded();
		const h = handle(list, 'Freeze writes on the primary');
		const c = center(await rect(h));
		const s = await rect(scroller);
		await page.mouse.move(c.x, c.y);
		await page.mouse.down();
		await page.mouse.move(c.x, c.y + 10);
		await mouseThrough(
			page,
			line({ x: c.x, y: c.y + 10 }, { x: c.x, y: s.y + s.height - 4 }, 12),
			2
		);
		await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(40);
		await page.mouse.up();
		await atRest(list);
		expect((await domOrder(list)).indexOf('Freeze writes on the primary')).toBeGreaterThan(2);
	});

	test('the grip is tertiary, secondary on row hover, primary on handle hover', async ({
		page
	}) => {
		const list = sectionsList(page);
		const h = handle(list, 'Recent');
		const color = () => h.evaluate((el) => getComputedStyle(el).color);
		await page.locator('h1').hover();
		await expect
			.poll(color, 'at rest')
			.toBe(await tokenColor(page, '--palta-color-content-tertiary'));
		const label = itemOf(list, 'Recent').locator('.label');
		await label.hover();
		await expect
			.poll(color, 'row hovered')
			.toBe(await tokenColor(page, '--palta-color-content-secondary'));
		await h.hover();
		await expect
			.poll(color, 'handle hovered')
			.toBe(await tokenColor(page, '--palta-color-content-primary'));
	});
});

test.describe('moving from the app', () => {
	test('Move down calls move: items, onReorder, the announcement, and focus', async ({ page }) => {
		const section = settingsOrder(page);
		const list = sectionsList(page);
		const button = section.getByRole('button', { name: 'Move Inbox down' });
		await button.click();
		await expect(changeLine(page)).toHaveText('Inbox moved from position 2 to 3.');
		await expect(statusOf(section)).toHaveText('Inbox moved to position 3 of 6.');
		expect(await domOrder(list)).toEqual(moved(SECTIONS, 1, 2));
		await expect(button, 'the control keeps focus as its row moves').toBeFocused();
		await atRest(list);
		await expect.poll(() => shownOrder(list)).toEqual(moved(SECTIONS, 1, 2));
	});

	test('Move down slides the rows', { tag: '@motion' }, async ({ page }) => {
		const list = sectionsList(page);
		await scrollToMiddle(list);
		await slow(list);
		const inbox = itemOf(list, 'Inbox');
		const start = (await boxesIn(inbox, list))[0].y;
		const frames = await record(
			inbox,
			(el) => el.getBoundingClientRect().top - el.parentElement!.getBoundingClientRect().top,
			() => click(settingsOrder(page).getByRole('button', { name: 'Move Inbox down' })),
			1300
		);
		const tops = frames.map((f) => f.value);
		const end = tops.at(-1)!;
		expect(end).toBeGreaterThan(start + 10);
		expectRising(tops, start);
		expect(between(tops, start, end).length).toBeGreaterThan(5);
	});

	test('rows keep their DOM nodes across reorders', async ({ page }) => {
		const list = sectionsList(page);
		await list
			.locator(':scope > li')
			.evaluateAll((els) => els.forEach((el, i) => ((el as Element & { tag?: number }).tag = i)));
		await settingsOrder(page).getByRole('button', { name: 'Move Pinned down' }).click();
		await pickUp(page, 'Archive');
		await page.keyboard.press('Home');
		await page.keyboard.press('Space');
		await expect(changeLine(page)).toHaveText('Archive moved from position 6 to 1.');
		const tags = await list
			.locator(':scope > li')
			.evaluateAll((els) => els.map((el) => (el as Element & { tag?: number }).tag));
		expect(tags).toEqual([5, 1, 0, 2, 3, 4]);
	});

	test('the row menu moves a queued message to the bottom and the top', async ({ page }) => {
		const queue = page.getByRole('list', { name: '4 messages queued' });
		const first = 'Check why the nightly backup took...';
		await queue.getByRole('button', { name: `Actions for "${first}"` }).click();
		await expect(page.getByRole('menuitem', { name: 'Move to top' })).toBeDisabled();
		await page.getByRole('menuitem', { name: 'Move to bottom' }).click();
		await expect
			.poll(() => domOrder(queue))
			.toEqual([
				'Then draft a short note for...',
				'List the hosts that still run...',
				'Rename the staging group to preview.',
				first
			]);
		await expect(statusOf(example(page, 'Message queue'))).toHaveText(
			`${first} moved to position 4 of 4.`
		);
		await queue.getByRole('button', { name: `Actions for "${first}"` }).click();
		await page.getByRole('menuitem', { name: 'Move to top' }).click();
		await expect
			.poll(() => domOrder(queue))
			.toEqual([
				first,
				'Then draft a short note for...',
				'List the hosts that still run...',
				'Rename the staging group to preview.'
			]);
	});

	test('a message being edited keeps its text when its row moves', async ({ page }) => {
		const queue = page.getByRole('list', { name: '4 messages queued' });
		await scrollToMiddle(queue);
		const third = 'List the hosts that still run...';
		await queue.getByRole('button', { name: `Edit "${third}"` }).click();
		const field = queue.getByRole('textbox', { name: 'Message text' });
		await expect(field).toBeFocused();
		await page.keyboard.press('End');
		await page.keyboard.type(' Today.');
		const h = handle(queue, 'Check why the nightly backup took...');
		const c = center(await rect(h));
		const pitch =
			(await rect(queue.locator(':scope > li').nth(1))).y -
			(await rect(queue.locator(':scope > li').nth(0))).y;
		await page.mouse.move(c.x, c.y);
		await page.mouse.down();
		await page.mouse.move(c.x, c.y + 10);
		await mouseThrough(
			page,
			line({ x: c.x, y: c.y + 10 }, { x: c.x, y: c.y + pitch * 2.5 }, 12),
			2
		);
		await page.mouse.up();
		await expect(statusOf(example(page, 'Message queue'))).toHaveText(
			/dropped at position 3 of 4\./
		);
		await atRest(queue);
		const order = await domOrder(queue);
		expect(order.indexOf('Check why the nightly backup took...')).toBeGreaterThan(0);
		const row = itemOf(queue, third);
		const text = await row.evaluate(
			(el) => (el.querySelector('textarea')?.value ?? '') + (el.textContent ?? '')
		);
		expect(text).toContain('old kernel. Today.');
	});

	test('removing a row moves focus to the row that takes its place', async ({ page }) => {
		const queue = page.getByRole('list', { name: '4 messages queued' });
		await queue
			.getByRole('button', { name: 'Actions for "Then draft a short note for..."' })
			.click();
		await page.getByRole('menuitem', { name: 'Remove' }).click();
		await expect(page.getByText('3 messages queued', { exact: true })).toBeVisible();
		await expect(
			page
				.getByRole('list', { name: '3 messages queued' })
				.getByRole('button', { name: 'Reorder List the hosts that still run...' })
		).toBeFocused();
	});
});

test.describe('disabled', () => {
	test('handles are disabled and nothing reorders', async ({ page }) => {
		const scope = example(page, 'Disabled');
		const list = scope.getByRole('list');
		await expect(list).toHaveAttribute('data-disabled', /.*/);
		const order = await domOrder(list);
		for (const label of order) await expect(handle(scope, label)).toBeDisabled();

		const h = handle(scope, 'Deny by default');
		await h.scrollIntoViewIfNeeded();
		const c = center(await rect(h));
		await page.mouse.move(c.x, c.y);
		await page.mouse.down();
		await mouseThrough(page, line(c, { x: c.x, y: c.y + 100 }, 12), 2);
		await expect(list).not.toHaveAttribute('data-dragging', /.*/);
		await expect(list.locator('[data-lifted]')).toHaveCount(0);
		await page.mouse.up();
		expect(await domOrder(list)).toEqual(order);
		expect(await shownOrder(list)).toEqual(order);
	});
});

test.describe('touch', () => {
	test(
		'a touch drag on the handle reorders and does not scroll the page',
		{ tag: '@touch' },
		async ({ page }) => {
			const list = sectionsList(page);
			const h = handle(list, 'Pinned');
			// Away from the edges of the page, which scroll it during a drag.
			await h.evaluate((el) => el.scrollIntoView({ block: 'center' }));
			const rows = await boxesIn(list.locator(':scope > li'), list);
			const scroll = await outerScroll(list);
			const from = center(await rect(h));
			const finger = await Finger.on(page);
			await finger.drag(
				from,
				{ x: from.x, y: from.y + (rows[1].y - rows[0].y) * 2.2 },
				{ pace: 0 }
			);
			await expect(changeLine(page)).toHaveText('Pinned moved from position 1 to 3.');
			expect(await outerScroll(list)).toEqual(scroll);
		}
	);

	test(
		'a tap on the handle changes nothing; a tap on Move down moves',
		{ tag: '@touch' },
		async ({ page }) => {
			const list = sectionsList(page);
			const h = handle(list, 'Recent');
			await h.scrollIntoViewIfNeeded();
			let c = center(await rect(h));
			await page.touchscreen.tap(c.x, c.y);
			await atRest(list);
			expect(await domOrder(list)).toEqual(SECTIONS);
			const down = settingsOrder(page).getByRole('button', { name: 'Move Recent down' });
			c = center(await rect(down));
			await page.touchscreen.tap(c.x, c.y);
			await expect(changeLine(page)).toHaveText('Recent moved from position 3 to 4.');
		}
	);

	test(
		'on a coarse pointer the handle is a square as tall as the row',
		{ tag: '@touch' },
		async ({ page }) => {
			const list = sectionsList(page);
			const h = await rect(handle(list, 'Inbox'));
			const row = await rect(itemOf(list, 'Inbox'));
			expect(h.width).toBeCloseTo(h.height, 0);
			expect(h.height).toBeCloseTo(row.height, 0);
		}
	);
});
