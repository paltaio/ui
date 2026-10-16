import { expect, test, type Locator, type Page } from '@playwright/test';
import { running, stretchDurations, waitForAnimations } from './animation.js';
import { highlighted, selection } from './controls.js';
import { example, open } from './gallery.js';
import { box, center, within } from './geometry.js';
import { expectFadeOut, expectTurnaround, press, record, shown } from './motion.js';
import { expectPressThrough, spin } from './overlay.js';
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
const toggle = (input: Locator) => frame(input).locator('[data-slot="combobox-toggle"]');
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

test.describe('typing', () => {
	test('typing opens the list, filters it ignoring case and diacritics, and highlights the first match', async ({
		page
	}) => {
		const input = country(page);
		const listbox = list(page, 'Country');
		await expect(input).toHaveAttribute('aria-autocomplete', 'list');
		await expect(input).toHaveAttribute('aria-expanded', 'false');
		await input.focus();
		await page.keyboard.type('ur');
		await expect(listbox).toBeVisible();
		await expect(input).toHaveAttribute('aria-expanded', 'true');
		await expect(input).toHaveAttribute('aria-controls', (await listbox.getAttribute('id'))!);
		await expect(listbox.getByRole('option')).toHaveText(['Curaçao', 'Türkiye', 'Uruguay']);
		await expect.poll(() => highlighted(input)).toBe('cw');

		await clear(page);
		await page.keyboard.type('SAO');
		await expect(listbox.getByRole('option')).toHaveText(['São Tomé and Príncipe']);
		await expect.poll(() => highlighted(input)).toBe('st');

		await page.keyboard.press('Backspace');
		await page.keyboard.press('Backspace');
		await expect(input).toHaveValue('S');
		await expect.poll(() => highlighted(input), 'Backspace filters again').toBe('ax');
	});

	test('the arrows move the highlight over the shown options and stop at the ends', async ({
		page
	}) => {
		const input = country(page);
		await input.focus();
		await page.keyboard.type('ur');
		await expect.poll(() => highlighted(input)).toBe('cw');
		const steps: [string, string][] = [
			['ArrowDown', 'tr'],
			['ArrowDown', 'uy'],
			['ArrowDown', 'uy'],
			['ArrowUp', 'tr'],
			['ArrowUp', 'cw'],
			['ArrowUp', 'cw']
		];
		for (const [key, value] of steps) {
			await page.keyboard.press(key);
			await expect.poll(() => highlighted(input), key).toBe(value);
		}
	});

	test('Enter chooses the highlighted option, closes the list, and puts its label in the field', async ({
		page
	}) => {
		const input = country(page);
		const listbox = list(page, 'Country');
		await input.focus();
		await page.keyboard.type('ur');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(listbox).toBeHidden();
		await expect(input).toHaveValue('Türkiye');
		await expect(input).toBeFocused();
		await expect(said(page, 'Basic')).toHaveText('Invoices go to Türkiye.');
	});

	test('Enter with nothing highlighted keeps the list open', async ({ page }) => {
		const input = country(page);
		await input.focus();
		await page.keyboard.press('Alt+ArrowDown');
		await expect(list(page, 'Country')).toBeVisible();
		expect(await highlighted(input)).toBe(null);
		await page.keyboard.press('Enter');
		await expect(list(page, 'Country')).toBeVisible();
		await expect(input).toHaveValue('');
	});

	test('Home and End move the caret, not the highlight', async ({ page }) => {
		const input = country(page);
		await input.focus();
		await page.keyboard.type('ur');
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(input)).toBe('tr');
		await page.keyboard.press('Home');
		await expect.poll(() => selection(input)).toEqual([0, 0]);
		expect(await highlighted(input)).toBe('tr');
		await page.keyboard.press('End');
		await expect.poll(() => selection(input)).toEqual([2, 2]);
		expect(await highlighted(input)).toBe('tr');
		await expect(list(page, 'Country')).toBeVisible();
	});
});

test.describe('opening from the keyboard', () => {
	test('Arrow Down opens on the first option, Arrow Up on the last, Alt+Arrow Down on none', async ({
		page
	}) => {
		const input = country(page);
		const listbox = list(page, 'Country');
		await input.focus();
		for (const [key, value] of [
			['ArrowDown', 'ax'],
			['ArrowUp', 'uy'],
			['Alt+ArrowDown', null]
		] as const) {
			await page.keyboard.press(key);
			await expect(listbox, key).toBeVisible();
			await expect.poll(() => highlighted(input), key).toBe(value);
			await expect(listbox.getByRole('option'), key).toHaveCount(24);
			await page.keyboard.press('Escape');
			await expect(listbox).toBeHidden();
		}
	});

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

test.describe('closing', () => {
	test('Escape closes the list and keeps the text; a second Escape puts the label back', async ({
		page
	}) => {
		const input = field(page, 'Groups', 'Time zone');
		await input.focus();
		await clear(page);
		await page.keyboard.type('bog');
		await expect(list(page, 'Time zone').getByRole('option')).toHaveText(['Bogotá']);
		await page.keyboard.press('Escape');
		await expect(list(page, 'Time zone')).toBeHidden();
		await expect(input).toHaveValue('bog');
		await page.keyboard.press('Escape');
		await expect(input).toHaveValue('Zürich');
		await expect(input).toBeFocused();
	});

	test('Tab closes the list without choosing, puts the label back, and moves focus on', async ({
		page
	}) => {
		const input = field(page, 'Groups', 'Time zone');
		await input.focus();
		await clear(page);
		await page.keyboard.type('lis');
		await expect.poll(() => highlighted(input)).toBe('Europe/Lisbon');
		await page.keyboard.press('Tab');
		await expect(list(page, 'Time zone')).toBeHidden();
		await expect(input).not.toBeFocused();
		await expect(input).toHaveValue('Zürich');
		await input.focus();
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(input), 'the value did not change').toBe('Europe/Zurich');
	});

	test('a press outside puts the label back, and leaving the field empty clears the value', async ({
		page
	}) => {
		const input = country(page);
		const line = said(page, 'Basic');
		await input.focus();
		await page.keyboard.type('chi');
		await page.keyboard.press('Enter');
		await expect(input).toHaveValue('Chile');

		await clear(page);
		await page.keyboard.type('xx');
		await page.locator('h1').click();
		await expect(content(page)).toHaveCount(0);
		await expect(input).toHaveValue('Chile');
		await expect(line).toHaveText('Invoices go to Chile.');

		await input.click();
		await clear(page);
		await page.locator('h1').click();
		await expect(input).toHaveValue('');
		await expect(line).toHaveText('No country yet.');
	});
});

test.describe('pointer', () => {
	test('a press on the field opens the list with nothing highlighted, and a second closes it', async ({
		page
	}) => {
		const input = country(page);
		const listbox = list(page, 'Country');
		await input.click();
		await expect(listbox).toBeVisible();
		expect(await highlighted(input)).toBe(null);
		await input.click();
		await expect(listbox).toBeHidden();
		await expect(input).toBeFocused();
	});

	test('a press on the chevron toggles the list while focus stays in the field', async ({
		page
	}) => {
		const input = country(page);
		const chevron = toggle(input);
		await expect(chevron).toHaveAttribute('tabindex', '-1');
		await chevron.click();
		await expect(list(page, 'Country')).toBeVisible();
		await expect(input).toBeFocused();
		await chevron.click();
		await expect(list(page, 'Country')).toBeHidden();
		await expect(input).toBeFocused();
	});

	test('a press opens with the selected option highlighted', async ({ page }) => {
		const input = field(page, 'Groups', 'Time zone');
		await input.click();
		await expect(list(page, 'Time zone').getByRole('option')).toHaveCount(15);
		await expect.poll(() => highlighted(input)).toBe('Europe/Zurich');
	});

	test('a click on an option chooses it, and the pointer over one highlights it', async ({
		page
	}) => {
		const input = country(page);
		const listbox = list(page, 'Country');
		await input.click();
		await option(listbox, 'Kenya').hover();
		await expect.poll(() => highlighted(input)).toBe('ke');
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(input)).toBe('mx');
		await option(listbox, 'Japan').click();
		await expect(listbox).toBeHidden();
		await expect(input).toHaveValue('Japan');
		await expect(input).toBeFocused();
		await expect(said(page, 'Basic')).toHaveText('Invoices go to Japan.');
	});

	test('a press outside closes the list, and focus goes where the press put it', async ({
		page
	}) => {
		const input = field(page, 'Groups', 'Time zone');
		const listbox = list(page, 'Time zone');
		await input.click();
		await expect(listbox).toBeVisible();
		await page.locator('h1').click();
		await expect(listbox).toBeHidden();
		await expect(input).not.toBeFocused();

		await input.click();
		await expect(listbox).toBeVisible();
		// The field above, clear of the list.
		await country(page).click();
		await expect(listbox).toBeHidden();
		await expect(country(page)).toBeFocused();
	});

	test('a click on the field label focuses the field without opening the list', async ({
		page
	}) => {
		await example(page, 'Basic').locator('[data-slot="field-label"]').click();
		await expect(country(page)).toBeFocused();
		await expect(country(page)).toHaveAttribute('aria-expanded', 'false');
		await expect(content(page)).toHaveCount(0);
	});
});

test.describe('filtering', () => {
	test('a group with no match hides, and so do the separators', async ({ page }) => {
		const input = field(page, 'Groups', 'Time zone');
		const listbox = list(page, 'Time zone');
		const separators = content(page).locator('[data-slot="combobox-separator"]:visible');
		await input.click();
		await expect(listbox.getByRole('group')).toHaveCount(3);
		await expect(separators).toHaveCount(2);

		await clear(page);
		await page.keyboard.type('tok');
		await expect(listbox.getByRole('option')).toHaveText(['Tokyo']);
		await expect(listbox.getByRole('group')).toHaveCount(1);
		await expect(listbox.getByRole('group', { name: 'Asia Pacific' })).toBeVisible();
		await expect(separators).toHaveCount(0);
	});

	test('with no match the list shows the Empty text and is no listbox', async ({ page }) => {
		const input = country(page);
		await input.focus();
		await page.keyboard.type('zz');
		await expect(content(page)).toHaveText('No country matches.', { useInnerText: true });
		await expect(page.getByRole('listbox')).toHaveCount(0);
		await expect(input).toHaveAttribute('aria-expanded', 'true');
		expect(await highlighted(input)).toBe(null);
		await page.keyboard.press('Backspace');
		await page.keyboard.press('Backspace');
		await expect(list(page, 'Country').getByRole('option')).toHaveCount(24);
	});

	test('the status region reads the Empty text once typing stops, and again after more typing', async ({
		page
	}) => {
		const input = country(page);
		const region = status(page, 'Basic');
		await expect(region).toHaveAttribute('role', 'status');
		await input.focus();
		await page.keyboard.type('zz');
		const typed = Date.now();
		expect(await region.textContent(), 'nothing right after typing').toBe('');
		await expect(region).toHaveText('No country matches.', { timeout: 5000 });
		expect(Date.now() - typed, 'after the pause').toBeGreaterThanOrEqual(1300);

		await page.keyboard.type('z');
		await expect(region, 'empties on more typing').toHaveText('', { timeout: 500 });
		await expect(region, 'the same message again').toHaveText('No country matches.', {
			timeout: 5000
		});

		await page.keyboard.press('Escape');
		await expect(region, 'empties when the list closes').toHaveText('', { timeout: 500 });

		await page.keyboard.type('z');
		await expect(region).toHaveText('No country matches.', { timeout: 5000 });
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('ch');
		await expect(region, 'empties when an option shows').toHaveText('', { timeout: 500 });
		await expect(list(page, 'Country').getByRole('option')).toHaveCount(1);
	});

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
	test('a long list opens scrolled to the selected option, and the page does not scroll', async ({
		page
	}) => {
		const input = field(page, 'Long list', 'Host');
		const listbox = list(page, 'Host');
		await input.scrollIntoViewIfNeeded();
		const at = await box(input);
		await input.click();
		await expect(listbox).toBeVisible();
		await waitForAnimations(listbox);
		expect(within(await box(option(listbox, 'db-eu-west-04')), await box(listbox))).toBe(true);
		expect(await box(input), 'open: the page did not scroll').toEqual(at);
		for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(input)).toBe('db-eu-central-09');
		await expect
			.poll(async () => within(await box(option(listbox, 'db-eu-central-09')), await box(listbox)))
			.toBe(true);
		expect(await box(input), 'arrows: the page did not scroll').toEqual(at);
	});

	test('the list opens below the field, at least as wide', async ({ page }) => {
		const input = country(page);
		// At the top of the window, with room below the field for the list.
		await input.evaluate((el) => el.scrollIntoView({ block: 'start' }));
		await input.click();
		const listbox = list(page, 'Country');
		await waitForAnimations(listbox);
		const f = await box(frame(input));
		const l = await box(listbox);
		expect(l.y).toBeGreaterThanOrEqual(f.y + f.height);
		expect(l.width).toBeGreaterThanOrEqual(f.width - 0.5);
		await expect(listbox).toHaveAttribute('data-side', 'bottom');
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

	test('a field description is the description of the field', async ({ page }) => {
		await expect(field(page, 'Long list', 'Host')).toHaveAccessibleDescription(
			'360 hosts in 6 regions.'
		);
	});
});

test.describe('form', () => {
	test('required blocks the submit, typed text is no value, the value submits, and reset restores', async ({
		page
	}) => {
		const form = example(page, 'Form');
		const input = field(page, 'Form', 'Country');
		const zone = field(page, 'Form', 'Time zone');
		const save = form.getByRole('button', { name: 'Save' });
		const line = said(page, 'Form');

		await save.click();
		await expect(input).toBeFocused();
		await expect(line).toHaveText('');

		await page.keyboard.type('chi');
		await save.click();
		await expect(input).toHaveValue('');
		await expect(line).toHaveText('');

		await input.click();
		await page.keyboard.type('chi');
		await page.keyboard.press('Enter');
		await expect(input).toHaveValue('Chile');
		await save.click();
		await expect(line).toHaveText('Submitted billing-country=cl&report-timezone=Europe/Lisbon');

		await form.getByRole('button', { name: 'Reset' }).click();
		await expect(input).toHaveValue('');
		await expect(zone).toHaveValue('Lisbon');
		await expect(line).toHaveText('');
	});

	test('every blocked submit moves focus to the field', async ({ page, browserName }) => {
		test.fail(
			browserName === 'firefox',
			'Firefox does not refocus a hidden form input it already reported as invalid'
		);
		const form = example(page, 'Form');
		const input = field(page, 'Form', 'Country');
		const save = form.getByRole('button', { name: 'Save' });
		for (const attempt of [1, 2]) {
			await save.click();
			await expect(input, `submit ${attempt}`).toBeFocused();
			await expect(said(page, 'Form')).toHaveText('');
		}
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
	test('opening fades the list in', { tag: '@motion' }, async ({ page }) => {
		await country(page).click();
		const listbox = list(page, 'Country');
		await expect(listbox).toBeVisible();
		expect(await running(listbox)).toBeGreaterThan(0);
	});

	test('closing fades the list out over several frames', { tag: '@motion' }, async ({ page }) => {
		await country(page).click();
		const listbox = list(page, 'Country');
		await waitForAnimations(listbox);
		const recorded = await record(listbox, shown, () => press(page, 'Escape'), 400);
		expectFadeOut(recorded.map((frame) => frame.value));
	});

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

	test(
		'while it closes, a press on an option chooses nothing and reaches the page under it',
		{ tag: '@motion' },
		async ({ page }) => {
			await stretchDurations(page, 1500);
			await country(page).click();
			const listbox = list(page, 'Country');
			await waitForAnimations(listbox);
			const at = center(await box(listbox.getByRole('option').nth(2)));
			await expectPressThrough(listbox, at, () => press(page, 'Escape'));
			await expect(country(page)).toHaveValue('');
			await expect(said(page, 'Basic')).toHaveText('No country yet.');
		}
	);

	test('an endless animation inside does not keep the list open', async ({ page }) => {
		await country(page).click();
		const listbox = list(page, 'Country');
		await waitForAnimations(listbox);
		await spin(listbox);
		await page.keyboard.press('Escape');
		await expect(content(page)).toBeHidden();
		await expect(country(page)).toBeFocused();
	});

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
