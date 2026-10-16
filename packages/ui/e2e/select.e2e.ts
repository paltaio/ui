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
	expectPressThrough,
	spin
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

test.describe('pointer', () => {
	test('a click opens the list, and a click on an option chooses it and closes it', async ({
		page
	}) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await expect(select).toHaveAttribute('aria-haspopup', 'listbox');
		await expect(select).toHaveAttribute('aria-expanded', 'false');
		await expect(select).toHaveText('Pick a region');

		await select.click();
		await expect(listbox).toBeVisible();
		await expect(select).toHaveAttribute('aria-expanded', 'true');
		await expect(select).toHaveAttribute('aria-controls', (await listbox.getAttribute('id'))!);
		await expect(listbox.getByRole('option')).toHaveText([
			'eu-west',
			'eu-central',
			'us-east',
			'us-west',
			'ap-south'
		]);
		expect(await highlighted(select), 'a pointer open with no value highlights nothing').toBe(null);

		await option(listbox, 'us-east').click();
		await expect(listbox).toBeHidden();
		await expect(select).toHaveAttribute('aria-expanded', 'false');
		await expect(select).toHaveText('us-east');
		await expect(select).toBeFocused();
		await expect(example(page, 'Basic').getByRole('status')).toHaveText('Hosts run in us-east.');

		await select.click();
		await expect(listbox).toBeVisible();
		await expect.poll(() => highlighted(select)).toBe('us-east');
		await expect(option(listbox, 'us-east')).toHaveAttribute('aria-selected', 'true');
		await expect(option(listbox, 'eu-west')).toHaveAttribute('aria-selected', 'false');
	});

	test('press, drag onto an option, and release chooses it', async ({ page }) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		const start = center(await box(select));
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await expect(listbox).toBeVisible();
		await waitForAnimations(listbox);
		const target = center(await box(option(listbox, 'eu-central')));
		await page.mouse.move(target.x, target.y, { steps: 6 });
		await page.mouse.up();
		await expect(listbox).toBeHidden();
		await expect(select).toHaveText('eu-central');
	});

	test('press and release away from the options chooses nothing', async ({ page }) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		const start = center(await box(select));
		await page.mouse.move(start.x, start.y);
		await page.mouse.down();
		await expect(listbox).toBeVisible();
		await waitForAnimations(listbox);
		const away = center(await box(page.locator('h1')));
		await page.mouse.move(away.x, away.y, { steps: 6 });
		await page.mouse.up();
		await expect(select).toHaveText('Pick a region');
		await expect(example(page, 'Basic').getByRole('status')).toHaveText('No region yet.');
	});

	test('the pointer over an option highlights it, and the keys go on from there', async ({
		page
	}) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await select.click();
		await option(listbox, 'us-east').hover();
		await expect.poll(() => highlighted(select)).toBe('us-east');
		await expect(option(listbox, 'us-east')).toHaveAttribute('data-highlighted');
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(select)).toBe('us-west');

		const window = trigger(page, 'Disabled', 'Update window');
		await page.keyboard.press('Escape');
		await window.click();
		const windows = list(page, 'Update window');
		await expect(windows).toBeVisible();
		await waitForAnimations(windows);
		const over = center(await box(option(windows, 'Weekdays 12:00 to 14:00')));
		await page.mouse.move(over.x, over.y);
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(window)).toBe('any-night');
	});

	test('a press outside closes the list without choosing, and focus goes where it went', async ({
		page
	}) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await select.click();
		await expect(listbox).toBeVisible();
		const count = example(page, 'Sizes next to Input and Button').getByRole('spinbutton', {
			name: 'Worker count'
		});
		await count.click();
		await expect(listbox).toBeHidden();
		await expect(count).toBeFocused();
		await expect(select).toHaveText('Pick a region');
	});

	test('a click right after choosing reaches the control under the closing list', async ({
		page
	}) => {
		const select = trigger(page, 'Form', 'Region');
		const effort = trigger(page, 'Form', 'Effort');
		await select.click();
		const listbox = list(page, 'Region');
		await waitForAnimations(listbox);
		await option(listbox, 'us-west').click();
		await effort.click();
		await expect(list(page, 'Effort')).toBeVisible();
		await expect(select).toHaveText('us-west');
	});

	test('a click on a disabled option chooses nothing', async ({ page }) => {
		const select = trigger(page, 'Disabled', 'Update window');
		const listbox = list(page, 'Update window');
		await select.click();
		await expect(listbox).toBeVisible();
		const disabled = option(listbox, 'Weekdays 12:00 to 14:00');
		await expect(disabled).toHaveAttribute('aria-disabled', 'true');
		await waitForAnimations(listbox);
		const at = center(await box(disabled));
		await page.mouse.click(at.x, at.y);
		await expect(select).toHaveText('Sunday 02:00 to 04:00');
		await expect(option(listbox, 'Sunday 02:00 to 04:00')).toHaveAttribute('aria-selected', 'true');
	});

	test('a click on the field label focuses the trigger without opening the list', async ({
		page
	}) => {
		await example(page, 'Basic').locator('[data-slot="field-label"]').click();
		const select = region(page);
		await expect(select).toBeFocused();
		await expect(select).toHaveAttribute('aria-expanded', 'false');
		await expect(page.getByRole('listbox')).toHaveCount(0);
	});

	test('a disabled select never opens', async ({ page }) => {
		const select = trigger(page, 'Disabled', 'Home region');
		await expect(select).toBeDisabled();
		await expect(select).toHaveText('eu-west');
		await select.click({ force: true });
		await example(page, 'Disabled')
			.locator('[data-slot="field-label"]', { hasText: 'Home region' })
			.click({ force: true });
		await expect(select).not.toBeFocused();
		await expect(select).toHaveAttribute('aria-expanded', 'false');
		await expect(page.getByRole('listbox')).toHaveCount(0);

		await trigger(page, 'Disabled', 'Update window').focus();
		await page.keyboard.press('Tab');
		await expect(select).not.toBeFocused();
	});
});

test.describe('keyboard', () => {
	test('Enter and Space open the list and choose the highlighted option', async ({ page }) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await select.focus();
		await page.keyboard.press('Enter');
		await expect(listbox).toBeVisible();
		await expect.poll(() => highlighted(select), 'first enabled').toBe('eu-west');
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(select)).toBe('eu-central');
		await page.keyboard.press('Enter');
		await expect(listbox).toBeHidden();
		await expect(select).toHaveText('eu-central');
		await expect(select).toBeFocused();

		await page.keyboard.press('Space');
		await expect(listbox).toBeVisible();
		await expect.poll(() => highlighted(select), 'the selected option').toBe('eu-central');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Space');
		await expect(listbox).toBeHidden();
		await expect(select).toHaveText('us-east');
		await expect(select).toBeFocused();
	});

	for (const key of ['ArrowDown', 'Alt+ArrowDown', 'ArrowUp']) {
		test(`${key} opens the list on the selected or first option`, async ({ page }) => {
			const select = region(page);
			const listbox = list(page, 'Region');
			await select.focus();
			await page.keyboard.press(key);
			await expect(listbox).toBeVisible();
			await expect.poll(() => highlighted(select)).toBe('eu-west');
			await expect(select).toHaveText('Pick a region');

			const effort = trigger(page, 'Form', 'Effort');
			await page.keyboard.press('Escape');
			await effort.focus();
			await page.keyboard.press(key);
			await expect(list(page, 'Effort')).toBeVisible();
			await expect.poll(() => highlighted(effort)).toBe('medium');
		});
	}

	test('the arrows stop at the ends, and Home and End go to the first and last', async ({
		page
	}) => {
		const select = region(page);
		await select.focus();
		await page.keyboard.press('Enter');
		await expect.poll(() => highlighted(select)).toBe('eu-west');
		const steps: [string, string][] = [
			['ArrowUp', 'eu-west'],
			['End', 'ap-south'],
			['ArrowDown', 'ap-south'],
			['ArrowUp', 'us-west'],
			['Home', 'eu-west']
		];
		for (const [key, value] of steps) {
			await page.keyboard.press(key);
			await expect.poll(() => highlighted(select), key).toBe(value);
		}
		await expect(list(page, 'Region')).toBeVisible();
	});

	test('Page Down and Page Up move ten options and stop at the ends', async ({ page }) => {
		const select = trigger(page, 'Long list', 'Keep snapshots for');
		await expect(select).toHaveText('30 days');
		await select.focus();
		await page.keyboard.press('Enter');
		await expect.poll(() => highlighted(select)).toBe('30');
		const steps: [string, string][] = [
			['PageDown', '40'],
			['PageUp', '30'],
			['PageUp', '20'],
			['PageUp', '10'],
			['PageUp', '1'],
			['PageUp', '1'],
			['End', '90'],
			['PageDown', '90'],
			['PageUp', '80'],
			['Home', '1'],
			['PageDown', '11']
		];
		for (const [key, value] of steps) {
			await page.keyboard.press(key);
			await expect.poll(() => highlighted(select), key).toBe(value);
		}
	});

	test('Escape closes the list without changing the value', async ({ page }) => {
		const select = trigger(page, 'Form', 'Effort');
		const listbox = list(page, 'Effort');
		await select.focus();
		await page.keyboard.press('Enter');
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => highlighted(select)).toBe('high');
		await page.keyboard.press('Escape');
		await expect(listbox).toBeHidden();
		await expect(select).toHaveText('Medium');
		await expect(select).toBeFocused();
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

	test('the keys skip disabled options', async ({ page }) => {
		const select = trigger(page, 'Disabled', 'Update window');
		await select.focus();
		await page.keyboard.press('Enter');
		await expect.poll(() => highlighted(select)).toBe('sun-night');
		const steps: [string, string][] = [
			['ArrowDown', 'sat-night'],
			['ArrowDown', 'any-night'],
			['ArrowUp', 'sat-night'],
			['End', 'any-night']
		];
		for (const [key, value] of steps) {
			await page.keyboard.press(key);
			await expect.poll(() => highlighted(select), key).toBe(value);
		}
		await page.keyboard.type('w');
		await expect.poll(() => highlighted(select), 'typeahead skips it too').not.toBe('weekday-noon');
	});
});

test.describe('typeahead', () => {
	test('typing on the closed trigger opens the list on the next match', async ({ page }) => {
		const select = region(page);
		await select.focus();
		await page.keyboard.press('u');
		await expect(list(page, 'Region')).toBeVisible();
		await expect.poll(() => highlighted(select)).toBe('us-east');
		await expect(select).toHaveText('Pick a region');
	});

	test('the same letter again goes on to the next option that starts with it', async ({ page }) => {
		const select = region(page);
		await select.focus();
		await page.keyboard.type('uu');
		await expect.poll(() => highlighted(select)).toBe('us-west');
	});

	test('typed letters add up while the list is open', async ({ page }) => {
		const select = region(page);
		await select.focus();
		await page.keyboard.press('Enter');
		await expect.poll(() => highlighted(select)).toBe('eu-west');
		await page.keyboard.type('us-w');
		await expect.poll(() => highlighted(select)).toBe('us-west');
		await page.keyboard.press('Enter');
		await expect(select).toHaveText('us-west');
	});

	test('a space among typed letters is part of the search', async ({ page }) => {
		const select = trigger(page, 'Groups', 'Location');
		await expect(select).toHaveText('Frankfurt');
		await select.focus();
		await page.keyboard.type('new y');
		await expect(list(page, 'Location')).toBeVisible();
		await expect.poll(() => highlighted(select)).toBe('New York');
		await expect(select).toHaveText('Frankfurt');
		await page.keyboard.press('Enter');
		await expect(select).toHaveText('New York');
	});

	test('typeahead ignores case and diacritics', async ({ page }) => {
		const select = trigger(page, 'Groups', 'Location');
		await select.focus();
		await page.keyboard.press('Enter');
		await page.keyboard.type('SAO');
		await expect.poll(() => highlighted(select)).toBe('São Paulo');
	});
});

test.describe('the list in view', () => {
	test('the list scrolls to the highlighted option, and the page does not scroll', async ({
		page
	}) => {
		const select = trigger(page, 'Long list', 'Keep snapshots for');
		const listbox = list(page, 'Keep snapshots for');
		await select.scrollIntoViewIfNeeded();
		const at = await box(select);
		await select.focus();
		await page.keyboard.press('Enter');
		await expect(listbox).toBeVisible();
		await waitForAnimations(listbox);
		for (const [key, name] of [
			[null, '30 days'],
			['End', '90 days'],
			['Home', '1 day'],
			['PageDown', '11 days']
		] as const) {
			if (key) await page.keyboard.press(key);
			await expect
				.poll(async () => within(await box(option(listbox, name)), await box(listbox)), name)
				.toBe(true);
			expect(await box(select), `${key ?? 'open'}: the page did not scroll`).toEqual(at);
		}
	});

	test('a pointer open shows the selected option', async ({ page }) => {
		const select = trigger(page, 'Long list', 'Keep snapshots for');
		const listbox = list(page, 'Keep snapshots for');
		await select.scrollIntoViewIfNeeded();
		const at = await box(select);
		await select.click();
		await waitForAnimations(listbox);
		expect(within(await box(option(listbox, '30 days')), await box(listbox))).toBe(true);
		expect(await box(select)).toEqual(at);
	});

	test('with room below, the list opens below the trigger and at least as wide', async ({
		page
	}) => {
		const select = region(page);
		const listbox = list(page, 'Region');
		await select.click();
		await waitForAnimations(listbox);
		const t = await box(select);
		const l = await box(listbox);
		expect(l.y).toBeGreaterThanOrEqual(t.y + t.height);
		expect(l.width).toBeGreaterThanOrEqual(t.width - 0.5);
		await expect(listbox).toHaveAttribute('data-side', 'bottom');
	});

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

	test('an option with a detail is named with it, and the trigger shows only the label', async ({
		page
	}) => {
		const select = trigger(page, 'Icons and details', 'Instance type');
		await expect(select).toHaveText('General');
		await select.click();
		const listbox = list(page, 'Instance type');
		await listbox.getByRole('option', { name: /GPU.*8 vCPU, 1 GPU/ }).click();
		await expect(select).toHaveText('GPU');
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

	test('a field description is the description of the trigger', async ({ page }) => {
		await expect(trigger(page, 'Disabled', 'Update window')).toHaveAccessibleDescription(
			'Weekday windows need a maintenance plan.'
		);
	});
});

test.describe('form', () => {
	test('required blocks the submit, the value submits, and reset puts the first values back', async ({
		page
	}) => {
		const form = example(page, 'Form');
		const select = trigger(page, 'Form', 'Region');
		const effort = trigger(page, 'Form', 'Effort');
		const save = form.getByRole('button', { name: 'Save' });
		const status = form.getByRole('status');

		await save.click();
		await expect(select).toBeFocused();
		await expect(status).toHaveText('');

		// Keys, not clicks: Firefox keeps its required bubble over the field below until focus moves.
		await page.keyboard.press('Enter');
		await page.keyboard.type('us-w');
		await page.keyboard.press('Enter');
		await expect(select).toHaveText('us-west');
		await page.keyboard.press('Tab');
		await expect(effort).toBeFocused();
		await page.keyboard.press('Enter');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(effort).toHaveText('High');
		await save.click();
		await expect(status).toHaveText('Submitted region=us-west&effort=high');

		await form.getByRole('button', { name: 'Reset' }).click();
		await expect(select).toHaveText('Pick a region');
		await expect(effort).toHaveText('Medium');
		await expect(status).toHaveText('');
	});

	test('every blocked submit moves focus to the trigger', async ({ page, browserName }) => {
		test.fail(
			browserName === 'firefox',
			'Firefox does not refocus a hidden form input it already reported as invalid'
		);
		const form = example(page, 'Form');
		const select = trigger(page, 'Form', 'Region');
		const save = form.getByRole('button', { name: 'Save' });
		for (const attempt of [1, 2]) {
			await save.click();
			await expect(select, `submit ${attempt}`).toBeFocused();
			await expect(form.getByRole('status')).toHaveText('');
		}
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

	test('while closing, the list takes no presses', async ({ page }) => {
		const select = region(page);
		await select.click();
		const listbox = list(page, 'Region');
		await waitForAnimations(listbox);
		const at = center(await box(option(listbox, 'us-east')));
		await page.keyboard.press('Escape');
		await page.mouse.click(at.x, at.y);
		await expect(listbox).toBeHidden();
		await expect(select).toHaveText('Pick a region');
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

	test('an endless animation inside does not keep the list open', async ({ page }) => {
		await region(page).click();
		const listbox = list(page, 'Region');
		await waitForAnimations(listbox);
		await spin(listbox);
		await page.keyboard.press('Escape');
		await expect(page.locator('[data-slot="select-content"]')).toBeHidden();
		await expect(region(page)).toBeFocused();
	});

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
