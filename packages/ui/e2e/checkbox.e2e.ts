import { expect, test, type Locator, type Page } from '@playwright/test';
import { running, waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { example, open } from './gallery.js';
import { box } from './geometry.js';
import { rgba } from './tokens.js';

const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const label = (page: Page, text: string) =>
	page.locator('[data-slot="field-label"]', { hasText: new RegExp(`^${text}`) });
const mixed = (el: Locator) => el.evaluate((node: HTMLInputElement) => node.indeterminate);
const fill = (el: Locator) => el.evaluate((node) => getComputedStyle(node).backgroundColor);

const alerts = [
	'Deploy failed',
	'Backup failed',
	'Disk over 90% full',
	'Sign-in from a new device'
];

test.beforeEach(async ({ page }) => {
	await open(page, '/checkbox');
});

test.describe('toggling', () => {
	test('a click on the box or its label toggles it', async ({ page }) => {
		const box = checkbox(page, 'Medium');
		await expect(box).toBeChecked();
		await box.click();
		await expect(box).not.toBeChecked();
		await label(page, 'Medium').click();
		await expect(box).toBeChecked();
	});

	test('Space toggles the focused box', async ({ page }) => {
		const box = checkbox(page, 'Small');
		await box.focus();
		await page.keyboard.press('Space');
		await expect(box).not.toBeChecked();
		await page.keyboard.press('Space');
		await expect(box).toBeChecked();
	});

	test('the boxes are 16px and 14px, and checked ones are filled with the action color', async ({
		page
	}) => {
		const medium = checkbox(page, 'Medium');
		const small = checkbox(page, 'Small');
		expect(await box(medium)).toMatchObject({ width: 16, height: 16 });
		expect(await box(small)).toMatchObject({ width: 14, height: 14 });
		const action = await rgba(page, 'var(--palta-color-action)');
		const near = (a: number[]) => a.every((v, i) => Math.abs(v - action[i]) <= 3);
		await waitForAnimations(medium);
		expect(near(await rgba(page, await fill(medium))), 'checked').toBe(true);
		await medium.click();
		await waitForAnimations(medium);
		expect(near(await rgba(page, await fill(medium))), 'unchecked').toBe(false);
	});

	test('toggling moves neither the box nor its label', async ({ page }) => {
		const control = checkbox(page, 'Medium');
		const rest = [await box(control), await box(label(page, 'Medium'))];
		await control.click();
		await waitForAnimations(control);
		expect([await box(control), await box(label(page, 'Medium'))]).toEqual(rest);
	});
});

test.describe('select all', () => {
	test('it shows mixed while some are checked, and sets them all', async ({ page }) => {
		const all = checkbox(page, 'Any of these happens');
		const items = alerts.map((name) => checkbox(page, name));
		expect(await mixed(all), 'two of four').toBe(true);
		await expect(all).not.toBeChecked();

		await all.click();
		await expect.poll(() => mixed(all), 'the toggle clears mixed').toBe(false);
		await expect(all).toBeChecked();
		for (const item of items) await expect(item).toBeChecked();

		await all.click();
		await expect(all).not.toBeChecked();
		for (const item of items) await expect(item).not.toBeChecked();

		await items[2].click();
		await expect.poll(() => mixed(all)).toBe(true);
		for (const item of [items[0], items[1], items[3]]) await item.click();
		await expect.poll(() => mixed(all)).toBe(false);
		await expect(all).toBeChecked();
	});

	test('Space on a mixed box checks it and clears mixed', async ({ page }) => {
		const all = checkbox(page, 'Any of these happens');
		await all.focus();
		await page.keyboard.press('Space');
		await expect.poll(() => mixed(all)).toBe(false);
		await expect(all).toBeChecked();
	});
});

test.describe('states', () => {
	test('the field error describes the box and makes it invalid until it is checked', async ({
		page
	}) => {
		const box = checkbox(page, 'Take a final snapshot');
		await expect(box).toHaveAttribute('aria-invalid', 'true');
		await expect(box).toHaveAccessibleDescription(
			'The volume is deleted after the snapshot finishes. Volumes with data need a final snapshot.'
		);
		await label(page, 'Take a final snapshot').click();
		await expect(box).toBeChecked();
		await expect(box).not.toHaveAttribute('aria-invalid', 'true');
		await expect(box).toHaveAccessibleDescription(
			'The volume is deleted after the snapshot finishes.'
		);
	});

	test('disabled boxes keep their state on a click or a label click, and take no focus', async ({
		page
	}) => {
		const cases = [
			['Encrypt at rest', true],
			['Public read access', false],
			['All regions', false]
		] as const;
		for (const [name, checked] of cases) {
			const box = checkbox(page, name);
			await expect(box).toBeDisabled();
			await box.click({ force: true });
			await label(page, name).click({ force: true });
			expect(await box.isChecked(), name).toBe(checked);
			await box.focus();
			await expect(box, name).not.toBeFocused();
		}
		expect(await mixed(checkbox(page, 'All regions'))).toBe(true);
	});

	test('focus from the keyboard draws the field ring, in danger on an invalid box', async ({
		page
	}) => {
		await checkbox(page, 'Medium').click();
		await page.keyboard.press('Tab');
		await expect(checkbox(page, 'Small')).toBeFocused();
		await expectFieldRing(page, checkbox(page, 'Small'), 'accent');

		await checkbox(page, alerts[3]).click();
		await page.keyboard.press('Tab');
		await expect(checkbox(page, 'Take a final snapshot')).toBeFocused();
		await expectFieldRing(page, checkbox(page, 'Take a final snapshot'), 'danger');
	});
});

test.describe('form', () => {
	test('checked boxes submit their values, required blocks the submit, and reset restores', async ({
		page
	}) => {
		const form = example(page, 'Form');
		const save = form.getByRole('button', { name: 'Save' });
		const status = form.getByRole('status');
		const terms = checkbox(page, 'I agree to the data retention terms');

		await save.click();
		await expect(terms).toBeFocused();
		await expect(status).toHaveText('');

		await page.keyboard.press('Space');
		await expect(terms).toBeChecked();
		await save.click();
		await expect(status).toHaveText('Submitted report=usage&report=failures&terms=agreed');

		await checkbox(page, 'Usage by project').click();
		await label(page, 'Cost estimate').click();
		await save.click();
		await expect(status).toHaveText('Submitted report=failures&report=cost&terms=agreed');

		await form.getByRole('button', { name: 'Reset' }).click();
		await expect(checkbox(page, 'Usage by project')).toBeChecked();
		await expect(checkbox(page, 'Failed runs')).toBeChecked();
		await expect(checkbox(page, 'Cost estimate')).not.toBeChecked();
		await expect(terms).not.toBeChecked();
		await expect(status).toHaveText('');
	});
});

test.describe('motion', () => {
	test('checking draws the mark in', { tag: '@motion' }, async ({ page }) => {
		const box = checkbox(page, 'Cost estimate');
		await box.click();
		expect(await running(box)).toBeGreaterThan(0);
	});

	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('the mark shows and goes at once', async ({ page }) => {
			const box = checkbox(page, 'Cost estimate');
			await box.click();
			expect(await running(box), 'checking').toBe(0);
			await box.click();
			expect(await running(box), 'unchecking').toBe(0);
		});
	});
});

test.describe('touch', () => {
	test('tapping the box or its label toggles it', { tag: '@touch' }, async ({ page }) => {
		const box = checkbox(page, 'Cost estimate');
		await box.tap();
		await expect(box).toBeChecked();
		await label(page, 'Cost estimate').tap();
		await expect(box).not.toBeChecked();
	});
});
