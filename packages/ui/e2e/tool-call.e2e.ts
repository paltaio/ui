import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
import { axeViolations } from './axe.js';
import { example, open } from './gallery.js';
import { center, rect, visibleBox } from './geometry.js';
import { expectStill, recordPainted, settle, topIn, topInFrame } from './message-scroller.js';
import { click } from './motion.js';

const titles = [
	'Statuses',
	'Approval',
	'Long output',
	'Streaming output',
	'In a message',
	'Right to left'
];

/** The `done` call of "Statuses", by its full name with the duration as the page formats it. */
async function readFile(page: Page) {
	const duration = await page.evaluate(() =>
		new Intl.NumberFormat('en', {
			style: 'unit',
			unit: 'second',
			unitDisplay: 'short',
			maximumFractionDigits: 1
		}).format(0.4)
	);
	return example(page, 'Statuses').getByRole('button', {
		name: `read_file src/app.ts Done ${duration}`,
		exact: true
	});
}

function approval(page: Page) {
	const region = example(page, 'Approval');
	const call = region.locator('[data-slot="tool-call"]');
	const button = (name: string) => region.getByRole('button', { name, exact: true });
	return {
		call,
		trigger: call.locator('[data-slot="tool-call-trigger"]'),
		approve: button('Approve'),
		request: button('Request approval'),
		reset: button('Reset')
	};
}

/** Brings "Approval" to a call that waits for approval, open, with focus left where it was. */
async function requestApproval(page: Page) {
	const a = approval(page);
	await a.reset.click();
	await expect(a.call).toHaveAttribute('data-status', 'pending');
	await a.request.click();
	await expect(a.trigger).toHaveAttribute('aria-expanded', 'true');
	return a;
}

/** The parts of "Long output" around the 400-line output of its first call. */
function longOutput(page: Page) {
	const region = example(page, 'Long output');
	const viewport = region.getByRole('region', { name: 'Tool transcript', exact: true });
	const calls = viewport.locator('[data-slot="tool-call"]');
	const output = calls.nth(0).locator('[data-slot="tool-call-output"]');
	return {
		region,
		root: region.locator('[data-slot="message-scroller"]'),
		viewport,
		calls,
		output,
		toggle: output.locator('[data-slot="tool-call-show-all"]'),
		showAll: output.getByRole('button', { name: 'Show all 400 lines', exact: true }),
		fewer: output.getByRole('button', { name: 'Show fewer lines', exact: true }),
		note: output.getByText('Showing 16 of 400 lines', { exact: true })
	};
}

type LongOutput = ReturnType<typeof longOutput>;

/**
 * Brings the transcript into the window, scrolls it so the top of `target` sits `share` of the way
 * down its viewport, and expects that to leave the transcript away from its end.
 */
async function placeAt(t: LongOutput, target: Locator, share: number) {
	await t.viewport.scrollIntoViewIfNeeded();
	const top = await topIn(target);
	await t.viewport.evaluate(
		(el, [top, share]) => {
			el.scrollTop += top - el.clientHeight * share;
		},
		[top, share] as const
	);
	await settle(t.viewport);
	await expect(t.root, 'the transcript is away from its end').not.toHaveAttribute('data-at-end');
}

/** Places the 400-line output's header a third of the way down the transcript. */
const headerInView = (t: LongOutput) =>
	placeAt(t, t.output.locator('[data-slot="tool-call-section-header"]'), 0.3);

/**
 * The top and left of the first character of lines 1, 2, 16 and 17 of the output's code, in
 * viewport coordinates. A line starts at the code's first character, after each line break, and
 * at the first character of the rest span.
 */
const lineStarts = (output: Locator) =>
	output.evaluate((el) => {
		const code = el.querySelector('[data-slot="code-block-code"]');
		const rest = el.querySelector('[data-slot="tool-call-rest"]');
		if (!code || !rest) throw new Error('the output is not capped');
		const starts: { top: number; left: number }[] = [];
		const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
		let atStart = true;
		let inRest = false;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node as Text;
			if (!inRest && rest.contains(text)) {
				inRest = true;
				atStart = true;
			}
			for (let i = 0; i < text.data.length; i++) {
				if (text.data[i] === '\n') {
					atStart = true;
					continue;
				}
				if (atStart) {
					const range = document.createRange();
					range.setStart(text, i);
					range.setEnd(text, i + 1);
					const box = range.getBoundingClientRect();
					starts.push({ top: box.top, left: box.left });
				}
				atStart = false;
			}
		}
		return [starts[0], starts[1], starts[15], starts[16]];
	});

/** Fails unless line 17 sits right below line 16, one line apart, at the start of its line. */
async function expectLine17BelowLine16(output: Locator) {
	const [first, second, sixteenth, seventeenth] = await lineStarts(output);
	expect(seventeenth, 'line 17 shows').toBeDefined();
	const pitch = second.top - first.top;
	expect(pitch, 'the line pitch').toBeGreaterThan(0);
	expect(
		Math.abs(seventeenth.top - sixteenth.top - pitch),
		'line 17 one line below line 16'
	).toBeLessThanOrEqual(1);
	expect(Math.abs(seventeenth.left - first.left), 'line 17 starts its line').toBeLessThanOrEqual(1);
}

/** Moves Tab on from `from` until `target` has focus, at most `limit` presses. */
async function tabTo(page: Page, from: Locator, target: Locator, limit = 8) {
	await from.focus();
	for (let i = 0; i < limit; i++) {
		if (await target.evaluate((el) => el === document.activeElement)) break;
		await page.keyboard.press('Tab');
	}
	await expect(target).toBeFocused();
}

test.describe('accessibility', () => {
	for (const theme of ['carbon', 'graphite']) {
		test(`every example has no axe violations in ${theme}, closed, open and with all lines shown`, async ({
			page
		}) => {
			await open(page, '/tool-call');
			await page.evaluate(
				(theme) => document.documentElement.setAttribute('data-theme', theme),
				theme
			);
			const expectNoViolations = async (state: string) => {
				for (const title of titles) {
					expect(await axeViolations(page, example(page, title)), `${title}, ${state}`).toEqual([]);
				}
			};
			await expectNoViolations('as loaded');

			for (const title of ['Statuses', 'Long output', 'Right to left']) {
				const closed = example(page, title).locator(
					'[data-slot="tool-call-trigger"][aria-expanded="false"]'
				);
				for (let left = await closed.count(); left > 0; left = await closed.count()) {
					await closed.first().click();
				}
			}
			await requestApproval(page);
			const shown = example(page, 'Long output').getByRole('button', {
				name: /^Show all \d+ lines$/
			});
			for (let left = await shown.count(); left > 0; left = await shown.count()) {
				await shown.first().click();
			}
			await expect(longOutput(page).fewer).toBeVisible();
			await expectNoViolations('open, with all lines shown');
		});
	}
});

test.describe('pointer', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/tool-call');
	});

	test('a click on the status icon toggles the call', async ({ page }) => {
		const trigger = await readFile(page);
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');

		const at = center(await visibleBox(trigger.locator('[data-slot="tool-call-icon"]')));
		await page.mouse.click(at.x, at.y);
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	});

	test('a click on Approve approves without toggling the call', async ({ page }) => {
		const a = await requestApproval(page);

		await a.approve.click();
		await expect(a.call).toHaveAttribute('data-status', 'running');
		await expect(a.trigger).toHaveAttribute('aria-expanded', 'true');
	});

	test('away from the end, Show all shows line 17 right below line 16', async ({ page }) => {
		const t = longOutput(page);
		await headerInView(t);

		await t.showAll.click();
		await expect(t.fewer).toHaveAttribute('aria-expanded', 'true');
		await expect(t.note).toHaveCount(0);
		await expectLine17BelowLine16(t.output);
	});

	test(
		'away from the end, Show all leaves its button where it was in every frame',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = longOutput(page);
			await headerInView(t);
			const from = await topIn(t.toggle);

			const tops = await recordPainted(
				t.toggle,
				topInFrame,
				async () => {
					await click(t.showAll);
					await expect(t.fewer).toBeVisible();
					await frames(page, 10);
				},
				0
			);
			expect(tops.length, 'frames recorded').toBeGreaterThan(10);
			expectStill(tops, from);
		}
	);

	test(
		'a running call cut by the top of the transcript holds its name while a message above it grows',
		{ tag: '@motion' },
		async ({ page, browserName }) => {
			test.skip(browserName === 'firefox', 'Firefox holds still with or without the rule');
			const t = longOutput(page);
			const call = t.viewport.locator('[data-slot="tool-call"][data-status="running"]');
			const row = call.locator('[data-slot="tool-call-trigger"]');
			const icon = row.locator('[data-slot="tool-call-icon"]');
			const name = row.locator('[data-slot="tool-call-name"]');
			const grow = t.region.getByRole('button', { name: 'Add a paragraph above', exact: true });
			await placeAt(t, row, 0);
			// The icon's top 4 px above the top of the view, so the row is cut through its icon.
			const inset = (await rect(icon)).y - (await rect(row)).y;
			await t.viewport.evaluate((el, px) => (el.scrollTop += px), inset + 4);
			await settle(t.viewport);
			expect(await topIn(icon), 'the icon is cut by the top of the view').toBeLessThan(-1);
			await expect(t.root).not.toHaveAttribute('data-at-end');
			const from = await topIn(name);

			const tops = await recordPainted(
				name,
				topInFrame,
				async () => {
					for (let i = 0; i < 3; i++) {
						await click(grow);
						await frames(page, 10);
					}
				},
				0
			);
			expectStill(tops, from);
		}
	);
});

test.describe('keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/tool-call');
	});

	test('a call that starts waiting leaves focus in place, and Tab goes trigger, copy, Approve', async ({
		page
	}) => {
		const a = approval(page);
		await a.reset.click();
		await expect(a.call).toHaveAttribute('data-status', 'pending');
		await a.request.focus();
		await page.keyboard.press('Enter');
		await expect(a.trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(a.request, 'focus stays on the button that was pressed').toBeFocused();

		await a.trigger.focus();
		await page.keyboard.press('Tab');
		await expect(
			a.call
				.locator('[data-slot="tool-call-input"]')
				.getByRole('button', { name: 'Copy', exact: true })
		).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(a.approve).toBeFocused();
	});

	test('Enter and Space on Show all keep focus on it, and the next Tab reaches the copy button', async ({
		page
	}) => {
		const t = longOutput(page);
		await tabTo(page, t.calls.nth(0).locator('[data-slot="tool-call-trigger"]'), t.showAll);

		await page.keyboard.press('Enter');
		await expect(t.fewer).toBeFocused();

		await page.keyboard.press('Space');
		await expect(t.showAll).toBeFocused();
		await expect(t.note).toBeVisible();
		await page.keyboard.press('Tab');
		await expect(t.output.getByRole('button', { name: 'Copy', exact: true })).toBeFocused();
	});
});

test.describe('on a touch screen', () => {
	test.use({
		hasTouch: true,
		// Firefox has no mobile emulation.
		isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
		viewport: { width: 390, height: 844 }
	});

	const coarse = (page: Page) => page.evaluate(() => matchMedia('(pointer: coarse)').matches);

	test.beforeEach(async ({ page }) => {
		await open(page, '/tool-call');
		const touch = await page.evaluate(
			() => matchMedia('(hover: none)').matches || matchMedia('(any-pointer: coarse)').matches
		);
		test.skip(!touch, 'the engine matches neither (hover: none) nor (any-pointer: coarse) here');
	});

	test('a tap on the row toggles the call', async ({ page }) => {
		const trigger = await readFile(page);
		await trigger.scrollIntoViewIfNeeded();

		await trigger.tap();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await trigger.tap();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	test('the row is at least 44 px tall', async ({ page }) => {
		test.skip(!(await coarse(page)), 'the primary pointer is not coarse here');
		const trigger = await readFile(page);

		expect((await rect(trigger)).height).toBeGreaterThanOrEqual(44);
	});

	test('Show all takes taps in an area at least 44 px tall', async ({ page }) => {
		test.skip(!(await coarse(page)), 'the primary pointer is not coarse here');
		const t = longOutput(page);
		await headerInView(t);
		const box = await visibleBox(t.showAll);
		const x = box.x + box.width / 2;

		// The run of points, half a pixel apart down the button's middle, where a tap lands on it.
		const [top, bottom] = await page.evaluate(
			([x, middle]) => {
				const hits = (y: number) =>
					Boolean(document.elementFromPoint(x, y)?.closest('[data-slot="tool-call-show-all"]'));
				let top = middle;
				while (hits(top - 0.5)) top -= 0.5;
				let bottom = middle;
				while (hits(bottom + 0.5)) bottom += 0.5;
				return [top, bottom];
			},
			[x, box.y + box.height / 2] as const
		);
		expect(
			bottom - top,
			`taps land from ${top - box.y} to ${bottom - box.y} px`
		).toBeGreaterThanOrEqual(43.5);

		const outside = bottom - (box.y + box.height) > box.y - top ? bottom - 1 : top + 1;
		await page.touchscreen.tap(x, outside);
		await expect(t.fewer, 'a tap outside its box').toHaveAttribute('aria-expanded', 'true');
	});
});
