import { expect, test } from '@playwright/test';
import { example, open } from './gallery.js';
import {
	between,
	click,
	expectFalling,
	expectNoJump,
	expectRising,
	record,
	type Frame
} from './motion.js';
import { closedDetailsButton } from './table.js';
import { tokenDuration } from './tokens.js';

const settleMs = 600;

/** One measure of each frame, and the frames' times. */
function series<T>(frames: Frame<T>[], measure: (value: T) => number) {
	return { values: frames.map((f) => measure(f.value)), times: frames.map((f) => f.t) };
}

test.beforeEach(async ({ page }) => {
	await open(page, '/table');
});

test(
	'a detail grows from no height when it opens and shrinks to none before it leaves, over several frames',
	{ tag: '@motion' },
	async ({ page }) => {
		const ms = await tokenDuration(page, '--palta-duration-panel');
		const table = example(page, 'Expanding rows').getByRole('table');
		const button = await closedDetailsButton(table);
		await button.scrollIntoViewIfNeeded();
		await button
			.locator('xpath=ancestor::tr[1]')
			.evaluate((el) => el.setAttribute('data-e2e-owner', ''));
		const body = button.locator('xpath=ancestor::tbody[1]');
		// The detail row's height, or -1 while the row has none, and how much taller the row is than
		// the panel whose height animates.
		const sample = (el: Element) => {
			const next = el.querySelector('[data-e2e-owner]')?.nextElementSibling;
			if (!next?.matches('[data-slot="table-detail"]')) return { row: -1, around: 0 };
			const panel = next.querySelector('[data-slot="collapsible-content"]');
			const row = next.getBoundingClientRect().height;
			return { row, around: panel ? row - panel.getBoundingClientRect().height : row };
		};
		/** The frames the detail row is in. */
		const present = (frames: Frame<ReturnType<typeof sample>>[]) =>
			frames.filter((f) => f.value.row >= 0);
		/** Fails on a frame where the row is taller than its panel: a box that does not animate. */
		const expectOnlyPanel = (frames: Frame<ReturnType<typeof sample>>[]) => {
			for (const [i, f] of frames.entries())
				expect(f.value.around, `frame ${i}: the row around its panel`).toBeLessThanOrEqual(1);
		};

		const opening = present(
			await record(body, sample, () => click(button), settleMs, { stepped: true })
		);
		await expect(button).toHaveAttribute('aria-expanded', 'true');
		const opened = series(opening, (v) => v.row);
		const full = opened.values.at(-1) ?? 0;
		expect(full, 'the open height').toBeGreaterThan(20);
		// The row is added as the press lands, so its first frame is one frame into the motion.
		expect(opened.values[0], 'the first frame of the detail').toBeLessThan(full / 4);
		expectOnlyPanel(opening);
		expectRising(opened.values);
		expect(between(opened.values, 0, full).length, 'frames growing').toBeGreaterThan(2);
		expectNoJump(opened.values, opened.times, full, ms, 'open');

		const frames = await record(body, sample, () => click(button), settleMs, { stepped: true });
		await expect(button).toHaveAttribute('aria-expanded', 'false');
		const closing = present(frames);
		const closed = series(closing, (v) => v.row);
		expectFalling(closed.values, full);
		expect(between(closed.values, 0, full).length, 'frames shrinking').toBeGreaterThan(2);
		expect(closed.values.at(-1), 'the last frame of the detail').toBeLessThan(full / 4);
		expect(frames.at(-1)?.value.row, 'the detail row leaves').toBe(-1);
		expectOnlyPanel(closing);
		expectNoJump(closed.values, closed.times, full, ms, 'close');
	}
);
