import { expect, test, type Locator, type Page } from '@playwright/test';
import { running, stretchDurations, waitForAnimations, waitForStillPage } from './animation.js';
import { highlighted } from './controls.js';
import { example, open } from './gallery.js';
import { box, center, within } from './geometry.js';
import { expectFadeOut, expectTurnaround, press, record, shown } from './motion.js';
import {
	attachedWhileScrolling,
	bringNear,
	expectAttached,
	expectPressThrough
} from './overlay.js';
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

test.describe('while the page scrolls', () => {
	test(
		'the open list stays on its trigger in every frame',
		{ tag: '@motion' },
		async ({ page }) => {
			const select = region(page);
			const listbox = list(page, 'Region');
			await bringNear(page, select, 'top', 150);
			await select.focus();
			await page.keyboard.press('Enter');
			await expect(listbox).toBeVisible();
			await waitForStillPage(page);
			expectAttached(await attachedWhileScrolling(listbox, select));
			await expect(listbox).toBeVisible();
		}
	);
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

test.describe('motion', () => {
	test('opening fades the list in', { tag: '@motion' }, async ({ page }) => {
		await region(page).click();
		const listbox = list(page, 'Region');
		await expect(listbox).toBeVisible();
		expect(await running(listbox)).toBeGreaterThan(0);
	});

	test('closing fades the list out over several frames', { tag: '@motion' }, async ({ page }) => {
		await region(page).click();
		const listbox = list(page, 'Region');
		await waitForAnimations(listbox);
		const recorded = await record(listbox, shown, () => press(page, 'Escape'), 400);
		expectFadeOut(recorded.map((frame) => frame.value));
	});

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
