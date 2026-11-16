import { expect, test, type Locator, type Page } from '@playwright/test';
import { pass, waitForAnimations } from './animation.js';
import { openForced, probe } from './forced-colors.js';
import { example, open } from './gallery.js';
import { between, click, expectRising, record } from './motion.js';

const button = (scope: Locator, name: string) => scope.getByRole('button', { name, exact: true });

/** The "Pages" example, its Pager and buttons, its visible status and its Hosts radio "4". */
function hosts(page: Page) {
	const root = example(page, 'Pages');
	const group = root.getByRole('group', { name: 'Pages of hosts', exact: true });
	return {
		root,
		group,
		next: button(group, 'Next page'),
		first: button(group, 'First page'),
		status: page.locator('#pager-pages-status'),
		four: root.getByRole('radio', { name: '4', exact: true })
	};
}

/** The "Show more" example, its Pager and button, its visible status and its rows. */
function events(page: Page) {
	const root = example(page, 'Show more');
	const group = root.getByRole('group', { name: 'Pages of events', exact: true });
	return {
		root,
		more: button(group, 'Show more'),
		status: page.locator('#pager-more-status'),
		rows: root.locator('[data-slot="table-body"] > [data-slot="table-row"]')
	};
}

/**
 * The boxes of the Pager and of its two buttons, relative to the example, once their transitions
 * end, rounded to a tenth of a pixel.
 */
async function place({ root, group, next, first }: ReturnType<typeof hosts>) {
	await waitForAnimations(group);
	return root.evaluate(
		(el, parts) => {
			const origin = el.getBoundingClientRect();
			const round = (v: number) => Math.round(v * 10) / 10;
			return parts.map((part) => {
				const r = part.getBoundingClientRect();
				return [r.x - origin.x, r.y - origin.y, r.width, r.height].map(round);
			});
		},
		[await group.elementHandle(), await next.elementHandle(), await first.elementHandle()]
	);
}

test.describe('pointer and keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/pager');
	});

	test('the pressed button keeps focus on every page, also when the press disables it', async ({
		page
	}) => {
		const { next, first, status } = hosts(page);

		await next.click();
		await expect(status).toHaveText('Rows 6 to 10');
		await expect(next).toBeFocused();

		await next.click();
		await expect(status).toHaveText('Rows 11 to 12');
		await expect(next).toHaveAttribute('aria-disabled', 'true');
		await expect(next).toBeFocused();

		// Enter on the disabled Next loads nothing.
		await page.keyboard.press('Enter');
		await pass(page, 600);
		await expect(status).toHaveText('Rows 11 to 12');
		await expect(next).toBeFocused();

		await page.keyboard.press('Tab');
		await expect(first).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(status).toHaveText('Rows 1 to 5');
		await expect(first).toHaveAttribute('aria-disabled', 'true');
		await expect(first).toBeFocused();
	});

	test('Next to the last page, First back and an empty page leave the pager and its buttons in place', async ({
		page
	}) => {
		const parts = hosts(page);
		const { next, first, status, four } = parts;
		const start = await place(parts);

		await next.click();
		await expect(status).toHaveText('Rows 6 to 10');
		await next.click();
		await expect(status).toHaveText('Rows 11 to 12');
		expect(await place(parts), 'on the last page').toEqual(start);

		await first.click();
		await expect(status).toHaveText('Rows 1 to 5');
		expect(await place(parts), 'back on the first page').toEqual(start);

		await next.click();
		await expect(status).toHaveText('Rows 6 to 10');
		await four.click();
		await expect(status).toHaveText('No rows');
		await expect(parts.root.getByText('No hosts', { exact: true })).toBeVisible();
		await expect(first).not.toHaveAttribute('aria-disabled');
		expect(await place(parts), 'on the empty page').toEqual(start);
	});

	test('Show more keeps the rows shown and focus on itself, leaves the pager as it was after a failed load, and stays disabled after the last load', async ({
		page
	}) => {
		const { root, more, status, rows } = events(page);
		const details = (index: number) => rows.nth(index).getByRole('button', { name: 'Details' });
		const fail = root.getByRole('switch', { name: 'Fail the next load', exact: true });

		await expect(rows).toHaveCount(5);
		const kept = await details(0).elementHandle();

		await more.focus();
		await page.keyboard.press('Enter');
		await expect(status).toHaveText('5 more loaded');
		await expect(rows).toHaveCount(10);
		await expect(more).toBeFocused();

		await fail.click();
		await more.focus();
		await page.keyboard.press('Enter');
		await expect(root.getByRole('alert')).toContainText('Could not load more events.');
		await expect(status).toHaveText('');
		await expect(rows).toHaveCount(10);
		await expect(more).not.toHaveAttribute('aria-disabled');
		await expect(more).toBeFocused();

		await page.keyboard.press('Enter');
		await expect(status).toHaveText('2 more loaded');
		await expect(rows).toHaveCount(12);
		await expect(more).toHaveAttribute('aria-disabled', 'true');
		await expect(more).toBeFocused();
		expect(await details(0).evaluate((el, kept) => el === kept, kept)).toBe(true);
	});
});

test(
	'a tap on Next or First moves neither button, on the last page and back on the first',
	{ tag: '@touch' },
	async ({ page }) => {
		await open(page, '/pager');
		const parts = hosts(page);
		const { next, first, status } = parts;
		const start = await place(parts);

		await next.tap();
		await expect(status).toHaveText('Rows 6 to 10');
		await next.tap();
		await expect(status).toHaveText('Rows 11 to 12');
		await expect(next).toHaveAttribute('aria-disabled', 'true');
		expect(await place(parts), 'on the last page').toEqual(start);

		await first.tap();
		await expect(status).toHaveText('Rows 1 to 5');
		await expect(first).toHaveAttribute('aria-disabled', 'true');
		expect(await place(parts), 'back on the first page').toEqual(start);
	}
);

test('in forced colors the text of a disabled pager button is GrayText', async ({ page }) => {
	await openForced(page, '/pager');
	const next = button(
		example(page, 'States').getByRole('group', { name: 'One page', exact: true }),
		'Next page'
	);
	await expect(next).toHaveAttribute('aria-disabled', 'true');
	const { color } = await probe(page, 'forced-color-adjust: none; color: GrayText');
	expect(await next.evaluate((el) => getComputedStyle(el).color)).toBe(color);
});

interface MoreFrame {
	/** The top of the Pager, from the top of the example. */
	top: number;
	/** The opacity the first cell of each body row shows at, in percent. */
	shown: number[];
}

/** For `record` on the "Show more" example. */
const moreFrame = (el: Element): MoreFrame => {
	const group = el.querySelector('[data-slot="pager"]');
	const opacity = (node: Element | null) => (node ? Number(getComputedStyle(node).opacity) : 1);
	return {
		top: (group?.getBoundingClientRect().top ?? NaN) - el.getBoundingClientRect().top,
		shown: [...el.querySelectorAll('[data-slot="table-body"] > [data-slot="table-row"]')].map(
			(row) => {
				const cell = (row as HTMLTableRowElement).cells[0];
				return opacity(row) * opacity(cell) * opacity(cell.firstElementChild) * 100;
			}
		)
	};
};

/** Clicks Show more and records the example on every frame until the five rows it loads are in. */
async function loadMore(page: Page) {
	const { root, more, rows } = events(page);
	await root.scrollIntoViewIfNeeded();
	await expect(rows).toHaveCount(5);
	const frames = await record(root, moreFrame, () => click(more), 1500);
	await expect(rows).toHaveCount(10);
	return frames;
}

/** The opacity of row `index` from the first frame it is in. */
const rowShown = (frames: { value: MoreFrame }[], index: number) =>
	frames.flatMap(({ value }) => (index < value.shown.length ? [value.shown[index]] : []));

test(
	'the rows Show more loads grow in and fade in, and the pager moves down with them a step at a time',
	{ tag: '@motion' },
	async ({ page, browserName }) => {
		test.skip(
			browserName === 'webkit',
			'headless WebKit draws its frames 50 to 250ms apart while the rows grow'
		);
		await open(page, '/pager');
		const frames = await loadMore(page);
		const tops = frames.map((frame) => frame.value.top);
		const from = tops[0];
		const to = tops.at(-1) ?? NaN;
		const distance = to - from;
		expect(distance, 'the pager ends five rows lower').toBeGreaterThan(100);
		expectRising(tops);

		// Between two frames no more than 20ms apart, the pager moves at most 35% of the way.
		const moves = frames.flatMap((frame, i) => {
			const step = i > 0 ? tops[i] - tops[i - 1] : 0;
			return Math.abs(step) < 0.5 ? [] : [{ step, gap: frame.t - frames[i - 1].t, at: frame.t }];
		});
		const checked = moves.filter((move) => move.gap <= 20);
		for (const { step, at } of checked) {
			expect(step, `step at ${Math.round(at)}ms`).toBeLessThanOrEqual(distance * 0.35);
		}
		const gaps = `frame gaps ${moves.map((move) => Math.round(move.gap)).join(', ')}ms`;
		expect(checked.length, `frames that move the pager, ${gaps}`).toBeGreaterThanOrEqual(6);

		for (let index = 5; index < 10; index++) {
			const shown = rowShown(frames, index);
			expect(shown[0], `row ${index + 1} in its first frame`).toBeLessThan(10);
			expectRising(shown);
			expect(between(shown, 0, 100).length, `row ${index + 1} fading in`).toBeGreaterThanOrEqual(2);
			expect(shown.at(-1), `row ${index + 1} at the end`).toBeGreaterThan(99);
		}
	}
);
