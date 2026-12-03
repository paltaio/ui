import { expect, test, type Locator, type Page } from '@playwright/test';
import { stretchDurations, waitForAnimations } from './animation.js';
import { highlighted } from './controls.js';
import { example, open } from './gallery.js';
import { box, rect, within } from './geometry.js';
import { expectTurnaround, press } from './motion.js';
import { hitAt } from './pointer.js';
import { pixels } from './tokens.js';

const field = (page: Page, section: string, name: string) =>
	example(page, section).getByRole('combobox', { name, exact: true });

const country = (page: Page) => field(page, 'Basic', 'Country');
const list = (page: Page, name: string) => page.getByRole('listbox', { name, exact: true });
const content = (page: Page) => page.locator('[data-slot="combobox-content"]');
const option = (listbox: Locator, name: string) =>
	listbox.getByRole('option', { name, exact: true });
/** The box around the text field, with the chevron at its end. */
const frame = (input: Locator) => input.locator('xpath=ancestor::*[@data-slot="combobox"][1]');
/** The gallery's own line under an example, which says what was chosen. */
const said = (page: Page, section: string) => example(page, section).locator('p[role="status"]');
const status = (page: Page, section: string) =>
	example(page, section).locator('[data-slot="combobox-status"]');

async function clear(page: Page) {
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('Backspace');
}

test.beforeEach(async ({ page }) => {
	await open(page, '/combobox');
});

test.describe('opening from the keyboard', () => {
	test('with a value, the arrows open every option with the selected one highlighted', async ({
		page
	}) => {
		const input = field(page, 'Groups', 'Time zone');
		await expect(input).toHaveValue('Zürich');
		await input.focus();
		for (const key of ['ArrowDown', 'ArrowUp']) {
			await page.keyboard.press(key);
			await expect(list(page, 'Time zone').getByRole('option')).toHaveCount(15);
			await expect.poll(() => highlighted(input), key).toBe('Europe/Zurich');
			await page.keyboard.press('Escape');
		}
	});
});

test.describe('pointer', () => {
	test('a press opens with the selected option highlighted', async ({ page }) => {
		const input = field(page, 'Groups', 'Time zone');
		await input.click();
		await expect(list(page, 'Time zone').getByRole('option')).toHaveCount(15);
		await expect.poll(() => highlighted(input)).toBe('Europe/Zurich');
	});
});

test.describe('filtering', () => {
	test('results from a server: a loading row, the results, and the label kept after they change', async ({
		page
	}) => {
		const input = field(page, 'Results from a server', 'Owner');
		const panel = content(page);
		await input.click();
		await expect(panel).toHaveText('Type a name to search.', { useInnerText: true });
		await page.keyboard.type('ma');
		await expect(panel).toContainText('Searching');
		const listbox = list(page, 'Owner');
		await expect(listbox.getByRole('option', { name: /Mateus Ribeiro/ })).toBeVisible();
		await expect(listbox.getByRole('option', { name: /Mateus Ribeiro/ })).toContainText('Support');
		await listbox.getByRole('option', { name: /Mateus Ribeiro/ }).click();
		await expect(input).toHaveValue('Mateus Ribeiro');
		await expect(said(page, 'Results from a server')).toHaveText(
			'Mateus Ribeiro owns the project.'
		);

		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('zzz');
		await expect(panel).toContainText('Searching');
		await expect(panel).toHaveText('No member matches.', { useInnerText: true });
		await expect(status(page, 'Results from a server')).toHaveText('No member matches.', {
			timeout: 5000
		});
		await page.keyboard.press('Escape');
		await page.keyboard.press('Escape');
		await expect(input).toHaveValue('Mateus Ribeiro');
	});
});

test.describe('the list in view', () => {
	test('a long list shorter than 20rem opens scrolled to the selected option, and the page does not scroll', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 360 });
		const input = field(page, 'Long list', 'Host');
		const listbox = list(page, 'Host');
		await input.scrollIntoViewIfNeeded();
		const at = await box(input);
		await input.click();
		await expect(listbox).toBeVisible();
		await waitForAnimations(listbox);
		expect((await box(listbox)).height).toBeLessThan(await pixels(page, '20rem'));
		expect(within(await box(option(listbox, 'db-eu-west-04')), await box(listbox))).toBe(true);
		expect(await box(input), 'open: the page did not scroll').toEqual(at);
		for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(input)).toBe('db-eu-central-09');
		await expect
			.poll(async () => within(await box(option(listbox, 'db-eu-central-09')), await box(listbox)))
			.toBe(true);
		expect(await box(input), 'arrows: the page did not scroll').toEqual(at);
	});

	test('with no room below, the list flips above, stays in the viewport, and is at most 20rem', async ({
		page
	}) => {
		const input = field(page, 'Sizes next to Select and Button', 'Database host');
		await input.evaluate((el) => el.scrollIntoView({ block: 'end' }));
		await input.click();
		const listbox = list(page, 'Database host');
		await waitForAnimations(listbox);
		const f = await box(input);
		const l = await box(listbox);
		const viewport = page.viewportSize()!;
		expect(l.y + l.height, 'above the field').toBeLessThanOrEqual(f.y + 0.5);
		expect(l.y).toBeGreaterThanOrEqual(8 - 0.5);
		expect(l.x + l.width).toBeLessThanOrEqual(viewport.width - 8 + 0.5);
		expect(l.height).toBeLessThanOrEqual((await pixels(page, '20rem')) + 0.5);
	});
});

test.describe('field', () => {
	test('the error is the description of the field until a valid value is chosen', async ({
		page
	}) => {
		const input = field(page, 'Error in a field', 'Replica region');
		await expect(input).toHaveValue('ap-south');
		await expect(input).toHaveAttribute('aria-invalid', 'true');
		await expect(input).toHaveAccessibleDescription(
			'ap-south has no capacity left. Pick another region.'
		);
		await input.focus();
		await clear(page);
		await page.keyboard.type('eu-w');
		await page.keyboard.press('Enter');
		await expect(input).toHaveValue('eu-west');
		await expect(input).not.toHaveAttribute('aria-invalid', 'true');
		await expect(input).toHaveAccessibleDescription('');

		await clear(page);
		await page.keyboard.press('Tab');
		await expect(input).toHaveValue('');
		await expect(input).toHaveAttribute('aria-invalid', 'true');
		await expect(input).toHaveAccessibleDescription('Pick a region for the replica.');
	});
});

test.describe('layout', () => {
	test('the field keeps its size and place while focused, open, and typed into', async ({
		page
	}) => {
		const input = country(page);
		const field = frame(input);
		const below = said(page, 'Basic');
		await input.scrollIntoViewIfNeeded();
		const rest = await box(field);
		const under = await box(below);
		await input.hover();
		expect(await box(field), 'hover').toEqual(rest);
		await input.focus();
		expect(await box(field), 'focus').toEqual(rest);
		await page.keyboard.press('ArrowDown');
		await waitForAnimations(list(page, 'Country'));
		expect(await box(field), 'open').toEqual(rest);
		await page.keyboard.type('zz');
		expect(await box(field), 'no match').toEqual(rest);
		expect((await box(below)).y, 'the text under it').toBe(under.y);
	});
});

test.describe('motion', () => {
	test(
		'opening it again while it closes turns the same list around from where it got',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			const input = country(page);
			await input.click();
			await waitForAnimations(list(page, 'Country'));
			await expectTurnaround(
				content(page),
				() => press(page, 'Escape'),
				() => press(page, 'ArrowDown')
			);
			await expect(input).toHaveAttribute('aria-expanded', 'true');
			await expect.poll(() => highlighted(input)).not.toBe(null);
		}
	);

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('the list opens and closes at once', { tag: '@motion' }, async ({ page }) => {
			await country(page).click();
			const opened = await content(page).evaluate((el) => ({
				opacity: getComputedStyle(el).opacity,
				running: el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length
			}));
			expect(opened).toEqual({ opacity: '1', running: 0 });
			await page.keyboard.press('Escape');
			const gone = await page.evaluate(
				() =>
					new Promise<boolean>((resolve) =>
						requestAnimationFrame(() =>
							requestAnimationFrame(() =>
								resolve(!document.querySelector('[data-slot="combobox-content"]'))
							)
						)
					)
			);
			expect(gone, 'removed within two frames').toBe(true);
		});
	});
});

test.describe('touch', () => {
	test(
		'tapping the field opens the list, and tapping an option chooses it',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = country(page);
			const listbox = list(page, 'Country');
			const fontSize = await input.evaluate((el) => getComputedStyle(el).fontSize);
			expect(fontSize, 'field text on a coarse pointer').toBe('16px');

			await input.tap();
			await expect(listbox).toBeVisible();
			await waitForAnimations(listbox);
			await expect(input).toHaveAttribute('aria-expanded', 'true');

			const rowHeight = await pixels(page, 'var(--palta-row-h)');
			const heights = await listbox
				.getByRole('option')
				.evaluateAll((rows) => rows.slice(0, 5).map((row) => row.getBoundingClientRect().height));
			for (const height of heights) expect(height).toBeCloseTo(rowHeight, 0);

			const viewport = page.viewportSize()!;
			const l = await box(listbox);
			expect(l.x).toBeGreaterThanOrEqual(8 - 0.5);
			expect(l.x + l.width).toBeLessThanOrEqual(viewport.width - 8 + 0.5);

			await option(listbox, 'Brazil').tap();
			await expect(listbox).toBeHidden();
			await expect(input).toHaveValue('Brazil');
			await expect(said(page, 'Basic')).toHaveText('Invoices go to Brazil.');
		}
	);

	test(
		'a tap 5px below the field, at its middle, focuses it and opens the list',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = country(page);
			await input.scrollIntoViewIfNeeded();
			const b = await rect(frame(input));
			const p = { x: b.x + b.width / 2, y: b.y + b.height + 5 };

			expect(await hitAt(frame(input), p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(input).toBeFocused();
			await expect(list(page, 'Country')).toBeVisible();
		}
	);

	test(
		'a tap outside closes the list and puts the label back',
		{ tag: '@touch' },
		async ({ page }) => {
			const input = field(page, 'Groups', 'Time zone');
			await input.tap();
			await expect(list(page, 'Time zone')).toBeVisible();
			await clear(page);
			await page.keyboard.type('bo');
			await page.locator('h1').tap();
			await expect(content(page)).toHaveCount(0);
			await expect(input).toHaveValue('Zürich');
		}
	);
});
