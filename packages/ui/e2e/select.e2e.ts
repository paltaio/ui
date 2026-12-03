import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, stretchDurations, waitForAnimations, waitForStillPage } from './animation.js';
import { highlighted, holdKey } from './controls.js';
import { countChanges, focusedElement, textChanges } from './dom.js';
import { openForced, probe } from './forced-colors.js';
import { example, open } from './gallery.js';
import { box, center, rect, within } from './geometry.js';
import { expectTurnaround, press } from './motion.js';
import { expectPressThrough } from './overlay.js';
import { brightnessAlong } from './paint.js';
import { hitAt } from './pointer.js';
import { pixels } from './tokens.js';

const trigger = (page: Page, section: string, name: string) =>
	example(page, section).getByRole('combobox', { name, exact: true });

const region = (page: Page) => trigger(page, 'Basic', 'Region');
const list = (page: Page, name: string) => page.getByRole('listbox', { name, exact: true });
const option = (listbox: Locator, name: string) =>
	listbox.getByRole('option', { name, exact: true });

test.beforeEach(async ({ page }) => {
	await open(page, '/select');
});

test.describe('keyboard', () => {
	test('Alt+ArrowDown opens the list on the selected or first option', async ({ page }) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await select.focus();
		await page.keyboard.press('Alt+ArrowDown');
		await expect(listbox).toBeVisible();
		await expect.poll(() => highlighted(select)).toBe('eu-west');
		await expect(select).toHaveText('Pick a region');

		const effort = trigger(page, 'Form', 'Effort');
		await page.keyboard.press('Escape');
		await effort.focus();
		await page.keyboard.press('Alt+ArrowDown');
		await expect(list(page, 'Effort')).toBeVisible();
		await expect.poll(() => highlighted(effort)).toBe('medium');
	});

	test('Tab and Shift+Tab close the list without changing the value and move focus on', async ({
		page
	}) => {
		const select = region(page);
		const next = trigger(page, 'Sizes next to Input and Button', 'Worker size');
		await select.focus();
		await page.keyboard.press('Enter');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Tab');
		await expect(list(page, 'Region')).toBeHidden();
		await expect(select).toHaveText('Pick a region');
		await expect(next).toBeFocused();

		await page.keyboard.press('Enter');
		await expect(list(page, 'Worker size')).toBeVisible();
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Shift+Tab');
		await expect(list(page, 'Worker size')).toBeHidden();
		await expect(next).toHaveText('Medium');
		await expect(select).toBeFocused();
	});
});

test.describe('held keys', () => {
	const choices = [
		['Basic', 'Region', 'eu-central'],
		['Icons and details', 'Instance type', 'Memory']
	] as const;

	/** Whether the trigger's list is open once nothing on the page animates. */
	async function isOpen(select: Locator) {
		const page = select.page();
		await frames(page, 2);
		await waitForStillPage(page);
		await frames(page, 2);
		const expanded = await select.getAttribute('aria-expanded');
		const lists = await page.getByRole('listbox').count();
		expect(lists, `the lists while aria-expanded is ${expanded}`).toBe(expanded === 'true' ? 1 : 0);
		return expanded === 'true';
	}

	test('after Home and Arrow Down, Space held chooses the second item once and leaves the list closed, however it opened', async ({
		page
	}) => {
		const faults: string[] = [];
		for (const [section, name, second] of choices) {
			for (const how of ['a click', 'Enter', 'Space']) {
				const what = `${name}, opened by ${how}`;
				await open(page, '/select');
				const select = trigger(page, section, name);
				const value = select.locator('[data-slot="select-value"]');
				if (how === 'a click') {
					await select.click();
				} else {
					await select.focus();
					await page.keyboard.press(how === 'Enter' ? 'Enter' : ' ');
				}
				await expect(list(page, name), what).toBeVisible();
				await page.keyboard.press('Home');
				await page.keyboard.press('ArrowDown');
				const values = await textChanges(value);
				const opens = await countChanges(select, 'aria-expanded', 'true');
				await holdKey(page, ' ');
				if (await isOpen(select)) faults.push(`${what}: the list is open after the release`);
				const seen = await values();
				if (seen.join() !== second) faults.push(`${what}: values ${JSON.stringify(seen)}`);
				const opened = await opens();
				if (opened > 0) faults.push(`${what}: ${opened} reopens after the choice`);
			}
		}
		expect(faults).toEqual([]);
	});

	test('on the closed trigger, Space held opens the list once and chooses nothing', async ({
		page
	}) => {
		const faults: string[] = [];
		for (const [section, name] of choices) {
			const select = trigger(page, section, name);
			const values = await textChanges(select.locator('[data-slot="select-value"]'));
			const opens = await countChanges(select, 'aria-expanded', 'true');
			await select.focus();
			await holdKey(page, ' ');
			if (!(await isOpen(select))) faults.push(`${name}: the list is closed after the release`);
			const seen = await values();
			if (seen.length > 0) faults.push(`${name}: values ${JSON.stringify(seen)}`);
			const opened = await opens();
			if (opened !== 1) faults.push(`${name}: the list opened ${opened} times, not once`);
			await page.keyboard.press('Escape');
			await expect(list(page, name), name).toBeHidden();
		}
		expect(faults).toEqual([]);
	});
});

test.describe('Tab after a pointer press', () => {
	/**
	 * A step on the trigger: a click on its text, its padding or its chevron, focus from the keyboard,
	 * or Escape.
	 */
	type Step = 'text' | 'padding' | 'chevron' | 'keys' | 'Escape';

	const sequences: [string, Step[]][] = [
		['a click on the text', ['text']],
		['a click on the padding', ['padding']],
		['a click on the chevron', ['chevron']],
		['a click on the text, then Escape', ['text', 'Escape']],
		['focus from the keyboard, then a click on the text', ['keys', 'text']],
		['a click, Escape and a click', ['text', 'Escape', 'text']],
		['a click, Escape, a click and Escape', ['text', 'Escape', 'text', 'Escape']]
	];

	/** Runs the steps on the trigger, each click opening the list and each Escape closing it. */
	async function runSteps(select: Locator, listbox: Locator, steps: readonly Step[], what: string) {
		const page = select.page();
		for (const step of steps) {
			if (step === 'keys') {
				await select.focus();
				await page.keyboard.press('Shift');
			} else if (step === 'Escape') {
				await page.keyboard.press('Escape');
				await expect(listbox, what).toBeHidden();
			} else {
				const part = { text: '[data-slot="select-value"]', chevron: '.palta-select-chevron' };
				const b = await box(step === 'padding' ? select : select.locator(part[step]));
				const at = step === 'padding' ? { x: b.x + 2, y: center(b).y } : center(b);
				await page.mouse.click(at.x, at.y);
				await expect(listbox, what).toBeVisible();
			}
		}
	}

	test("after clicks on the trigger's text, padding or chevron, also after Escape, focus from the keyboard and a second click, Shift+Tab and Tab move focus as they do from the closed trigger", async ({
		page
	}) => {
		test.setTimeout(240_000);
		const faults: string[] = [];
		for (const viewport of [
			{ width: 390, height: 844 },
			{ width: 1440, height: 900 }
		]) {
			await page.setViewportSize(viewport);
			for (const [section, name] of [
				['Basic', 'Region'],
				['Sizes next to Input and Button', 'Worker size']
			] as const) {
				for (const key of ['Shift+Tab', 'Tab']) {
					await open(page, '/select');
					await trigger(page, section, name).focus();
					await page.keyboard.press(key);
					const expected = await focusedElement(page);
					for (const [how, steps] of sequences) {
						const what = `${name} at ${viewport.width}, ${key} after ${how}`;
						await open(page, '/select');
						const select = trigger(page, section, name);
						const listbox = list(page, name);
						await select.scrollIntoViewIfNeeded();
						await runSteps(select, listbox, steps, what);
						await page.keyboard.press(key);
						await expect(listbox, what).toBeHidden();
						await expect(select, what).toHaveAttribute('aria-expanded', 'false');
						const now = await focusedElement(page);
						if (now !== expected) faults.push(`${what}: focus on ${now}, not ${expected}`);
					}
				}
			}
		}
		expect(faults).toEqual([]);
	});
});

test.describe('hit area', () => {
	test('with the 44px hit area of a coarse pointer, a click 4px above the trigger opens its list, and after two such clicks Shift+Tab moves focus as from the closed trigger', async ({
		page
	}) => {
		const select = trigger(page, 'Form', 'Region');
		const listbox = list(page, 'Region');
		await select.focus();
		await page.keyboard.press('Shift+Tab');
		const expected = await focusedElement(page);

		await open(page, '/select');
		await select.evaluate((el) => el.style.setProperty('--palta-button-hit', '44px'));
		await select.scrollIntoViewIfNeeded();
		const b = await rect(select);
		const p = { x: b.x + b.width / 2, y: b.y - 4 };
		for (let round = 0; round < 2; round++) {
			await page.mouse.click(p.x, p.y);
			await expect(listbox).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(listbox).toBeHidden();
		}
		await page.keyboard.press('Shift+Tab');
		expect(await focusedElement(page)).toBe(expected);
	});
});

test.describe('the list in view', () => {
	test('with no room below, the list flips above and stays 8px inside the viewport', async ({
		page
	}) => {
		const select = trigger(page, 'Long list', 'Keep snapshots for');
		const listbox = list(page, 'Keep snapshots for');
		await select.evaluate((el) => el.scrollIntoView({ block: 'end' }));
		await select.click();
		await waitForAnimations(listbox);
		const t = await box(select);
		const l = await box(listbox);
		const viewport = page.viewportSize()!;
		expect(l.y + l.height, 'above the trigger').toBeLessThanOrEqual(t.y + 0.5);
		expect(l.width).toBeGreaterThanOrEqual(t.width - 0.5);
		expect(l.height, 'at most 20rem tall').toBeLessThanOrEqual((await pixels(page, '20rem')) + 0.5);
		expect(l.y).toBeGreaterThanOrEqual(8 - 0.5);
		expect(l.x).toBeGreaterThanOrEqual(8 - 0.5);
		expect(l.x + l.width).toBeLessThanOrEqual(viewport.width - 8 + 0.5);
		await expect(listbox).toHaveAttribute('data-side', 'top');
		expect(within(await box(option(listbox, '30 days')), l)).toBe(true);
	});
});

test.describe('accessibility', () => {
	test('groups are named by their labels, and disabled options say so', async ({ page }) => {
		await trigger(page, 'Groups', 'Location').click();
		const listbox = list(page, 'Location');
		await expect(listbox.getByRole('group')).toHaveCount(3);
		await expect(listbox.getByRole('group', { name: 'Americas' })).toContainText('São Paulo');
		await expect(option(listbox, 'Frankfurt')).toHaveAttribute('aria-selected', 'true');
		await page.keyboard.press('Escape');

		await trigger(page, 'Disabled', 'Update window').click();
		await expect(option(list(page, 'Update window'), 'Weekdays 12:00 to 14:00')).toHaveAttribute(
			'aria-disabled',
			'true'
		);
	});

	test('the field error is the description of the trigger until the value is valid', async ({
		page
	}) => {
		const select = trigger(page, 'Error in a field', 'Replica region');
		const error = 'ap-south has no capacity left. Pick another region.';
		await expect(select).toHaveAttribute('aria-invalid', 'true');
		await expect(select).toHaveAccessibleDescription(error);
		await select.click();
		await option(list(page, 'Replica region'), 'eu-west').click();
		await expect(select).toHaveText('eu-west');
		await expect(select).not.toHaveAttribute('aria-invalid', 'true');
		await expect(example(page, 'Error in a field').getByText(error)).toHaveCount(0);
	});
});

test.describe('layout', () => {
	test('the trigger keeps its size and place while hovered, focused, open, and chosen', async ({
		page
	}) => {
		const select = region(page);
		const description = example(page, 'Basic').getByRole('status');
		await select.scrollIntoViewIfNeeded();
		const rest = await box(select);
		const below = await box(description);
		await select.hover();
		expect(await box(select), 'hover').toEqual(rest);
		await select.focus();
		expect(await box(select), 'focus').toEqual(rest);
		await page.keyboard.press('Enter');
		await waitForAnimations(list(page, 'Region'));
		expect(await box(select), 'open').toEqual(rest);
		await page.keyboard.press('Enter');
		await expect(select).toHaveText('eu-west');
		expect(await box(select), 'chosen').toEqual(rest);
		expect((await box(description)).y, 'the text under it').toBe(below.y);
	});

	test('rows line up their labels and details whether or not they are checked', async ({
		page
	}) => {
		await trigger(page, 'Icons and details', 'Instance type').click();
		const listbox = list(page, 'Instance type');
		await waitForAnimations(listbox);
		const edges = await listbox.getByRole('option').evaluateAll((rows) =>
			rows.map((row) => {
				const text = row.querySelector('[data-slot="select-item-text"]')!.getBoundingClientRect();
				const detail = row
					.querySelector('[data-slot="select-item-detail"]')!
					.getBoundingClientRect();
				return { text: text.x, detail: detail.right };
			})
		);
		// Text widths are fractional, so edges that line up can differ in the last float digits.
		const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
		expect(edges).toHaveLength(3);
		expect(spread(edges.map((e) => e.text)), 'label starts').toBeLessThanOrEqual(0.1);
		expect(spread(edges.map((e) => e.detail)), 'detail ends').toBeLessThanOrEqual(0.1);
	});
});

test.describe('forced colors', () => {
	const background = (target: Locator) =>
		target.evaluate((el) => getComputedStyle(el).backgroundColor);

	test('the highlighted option fills with Highlight', async ({ page }) => {
		await openForced(page, '/select');
		const select = region(page);
		await select.focus();
		await page.keyboard.press('Enter');
		await expect.poll(() => highlighted(select)).toBe('eu-west');
		const listbox = list(page, 'Region');
		const fill = await background(option(listbox, 'eu-west'));
		expect(fill).toBe((await probe(page, 'background-color: Highlight')).backgroundColor);
		expect(fill, 'the next option').not.toBe(await background(option(listbox, 'eu-central')));
	});

	test('a separator fills with CanvasText', async ({ page }) => {
		await openForced(page, '/select');
		await trigger(page, 'Groups', 'Location').click();
		const separator = list(page, 'Location').locator('[data-slot="select-separator"]').first();
		expect(await background(separator)).toBe(
			(await probe(page, 'forced-color-adjust: none; background-color: CanvasText')).backgroundColor
		);
	});
});

test.describe('edges at 3x', () => {
	test.use({ deviceScaleFactor: 3 });

	type Edges = { top: number; bottom: number };

	/**
	 * How much brighter the 1px edge is than the fill inside it, along the top and the bottom of the
	 * box, on a column through its middle.
	 */
	const edges = async (target: Locator): Promise<Edges> => {
		const page = target.page();
		const b = await rect(target);
		const x = center(b).x;
		const from = { x, y: b.y - 1 };
		const { values, scale } = await brightnessAlong(page, from, { x, y: b.y + b.height + 1 });
		/** The device pixel in the middle of the CSS pixel row that starts at `y`. */
		const row = (y: number) => values[Math.floor((y + 0.5 - Math.floor(from.y)) * scale)];
		const bottom = b.y + b.height - 1;
		return {
			top: Math.round(row(b.y) - row(b.y + 1)),
			bottom: Math.round(row(bottom) - row(bottom - 1))
		};
	};

	test('a soft trigger draws the edge of the Input beside it, and the Button beside them stays lit along its top', async ({
		page
	}) => {
		const row = example(page, 'Sizes next to Input and Button');
		const select = row.getByRole('combobox').first();
		const input = row.locator('[data-slot="input"]').first();
		const button = row.getByRole('button', { name: 'Add', exact: true }).first();
		await select.scrollIntoViewIfNeeded();
		const settled = async (target: Locator) => {
			await waitForAnimations(target);
			return edges(target);
		};

		const expectEdgesOf = (trigger: Edges, field: Edges) => {
			for (const side of ['top', 'bottom'] as const) {
				expect(
					Math.abs(trigger[side] - field[side]),
					`${side} edge: the trigger ${trigger[side]}, the Input ${field[side]}`
				).toBeLessThanOrEqual(3);
			}
		};

		await page.mouse.move(0, 0);
		const field = await settled(input);
		expectEdgesOf(await settled(select), field);
		const lit = await settled(button);
		expect(
			lit.top,
			`the Button's top edge ${lit.top}, brighter than its bottom edge ${lit.bottom}`
		).toBeGreaterThan(lit.bottom + 3);
	});
});

test.describe('motion', () => {
	test(
		'opening it again while it closes turns the same list around from where it got',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const select = region(page);
			await select.click();
			await waitForAnimations(list(page, 'Region'));
			await expectTurnaround(
				page.locator('[data-slot="select-content"]'),
				() => press(page, 'Escape'),
				() => press(page, 'ArrowDown')
			);
			await expect(select).toHaveAttribute('aria-expanded', 'true');
			await expect.poll(() => highlighted(select)).toBe('eu-west');
		}
	);

	test(
		'while it closes, a press on an option chooses nothing and reaches the page under it',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const select = region(page);
			await select.click();
			const listbox = list(page, 'Region');
			await waitForAnimations(listbox);
			const at = center(await box(option(listbox, 'us-east')));
			await expectPressThrough(listbox, at, () => press(page, 'Escape'));
			await expect(select).toHaveText('Pick a region');
		}
	);

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('the list opens and closes at once', { tag: '@motion' }, async ({ page }) => {
			const select = region(page);
			await select.click();
			const listbox = list(page, 'Region');
			const opened = await listbox.evaluate((el) => ({
				opacity: getComputedStyle(el).opacity,
				running: el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length
			}));
			expect(opened).toEqual({ opacity: '1', running: 0 });
			await page.keyboard.press('Escape');
			const gone = await page.evaluate(
				() =>
					new Promise<boolean>((resolve) =>
						requestAnimationFrame(() =>
							requestAnimationFrame(() => resolve(!document.querySelector('[role="listbox"]')))
						)
					)
			);
			expect(gone, 'removed within two frames').toBe(true);
		});
	});
});

test.describe('touch', () => {
	test(
		'tapping the trigger opens the list, and tapping an option chooses it',
		{ tag: '@touch' },
		async ({ page }) => {
			const select = region(page);
			const listbox = list(page, 'Region');
			await select.tap();
			await expect(listbox).toBeVisible();
			await waitForAnimations(listbox);
			await expect(select).toHaveAttribute('aria-expanded', 'true');
			await expect(listbox).toBeVisible();

			const rowHeight = await pixels(page, 'var(--palta-row-h)');
			const heights = await listbox
				.getByRole('option')
				.evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
			for (const height of heights) expect(height).toBeCloseTo(rowHeight, 0);

			const viewport = page.viewportSize()!;
			const l = await box(listbox);
			expect(l.x).toBeGreaterThanOrEqual(8 - 0.5);
			expect(l.x + l.width).toBeLessThanOrEqual(viewport.width - 8 + 0.5);
			expect(l.y + l.height).toBeLessThanOrEqual(viewport.height - 8 + 0.5);

			await option(listbox, 'eu-central').tap();
			await expect(listbox).toBeHidden();
			await expect(select).toHaveText('eu-central');
			await expect(example(page, 'Basic').getByRole('status')).toHaveText(
				'Hosts run in eu-central.'
			);
		}
	);

	test(
		'a tap 5px below a trigger, at its middle, opens its list',
		{ tag: '@touch' },
		async ({ page }) => {
			const select = trigger(page, 'Form', 'Region');
			await select.scrollIntoViewIfNeeded();
			const b = await rect(select);
			const p = { x: b.x + b.width / 2, y: b.y + b.height + 5 };

			expect(await hitAt(select, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(list(page, 'Region')).toBeVisible();
		}
	);

	test('a tap outside closes the list without choosing', { tag: '@touch' }, async ({ page }) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await select.tap();
		await expect(listbox).toBeVisible();
		await page.locator('h1').tap();
		await expect(listbox).toBeHidden();
		await expect(select).toHaveText('Pick a region');
	});
});
