import { expect, test, type Locator, type Page } from '@playwright/test';
import { running, waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { example, open } from './gallery.js';
import { box, rect } from './geometry.js';
import { hitAt } from './pointer.js';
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
});

test.describe('states', () => {
	test('focus from the keyboard draws the field ring, in danger on an invalid box', async ({
		page
	}) => {
		await checkbox(page, 'Medium').click();
		await page.keyboard.press('Tab');
		await expect(checkbox(page, 'Small')).toBeFocused();
		await expectFieldRing(page, checkbox(page, 'Small'), 'focus');

		await checkbox(page, alerts[3]).click();
		await page.keyboard.press('Tab');
		await expect(checkbox(page, 'Take a final snapshot')).toBeFocused();
		await expectFieldRing(page, checkbox(page, 'Take a final snapshot'), 'danger');
	});
});

test.describe('motion', () => {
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

	test(
		'a tap 13px above a box beside its label toggles it, and 15px above is outside it',
		{ tag: '@touch' },
		async ({ page }) => {
			const medium = example(page, 'Sizes').getByRole('checkbox', { name: 'Medium', exact: true });
			await expect(medium).toBeChecked();
			await medium.scrollIntoViewIfNeeded();
			const b = await rect(medium);
			const x = b.x + b.width / 2;

			expect(await hitAt(medium, { x, y: b.y - 15 }), '15px above').toBe(false);
			expect(await hitAt(medium, { x, y: b.y - 13 }), '13px above').toBe(true);
			await page.touchscreen.tap(x, b.y - 13);
			await expect(medium).not.toBeChecked();
		}
	);

	test(
		"in a column of labeled checkboxes, a tap 1px inside the bottom of a label, above the next box, toggles that label's checkbox only",
		{ tag: '@touch' },
		async ({ page }) => {
			const scope = example(page, 'Filter list');
			const first = scope.getByRole('checkbox', { name: 'Queued', exact: true }).first();
			const second = scope.getByRole('checkbox', { name: 'Running', exact: true }).first();
			const firstLabel = first.locator('xpath=ancestor::label[1]');
			await expect(first).toBeChecked();
			await expect(second).toBeChecked();
			await firstLabel.scrollIntoViewIfNeeded();
			const l = await rect(firstLabel);
			const s = await rect(second);
			const p = { x: s.x + s.width / 2, y: l.y + l.height - 1 };

			expect(await hitAt(firstLabel, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(first).not.toBeChecked();
			await expect(second).toBeChecked();
		}
	);
});
