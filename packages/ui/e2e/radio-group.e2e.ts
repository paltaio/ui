import { expect, test, type Page } from '@playwright/test';
import { running, waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { example, open } from './gallery.js';
import { box } from './geometry.js';

const group = (page: Page, name: string) => page.getByRole('radiogroup', { name, exact: true });
const radio = (page: Page, section: string, name: string) =>
	example(page, section).getByRole('radio', { name, exact: true });
const checkedValue = (page: Page, name: string) =>
	group(page, name).evaluate(
		(node) => node.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value ?? null
	);

test.beforeEach(async ({ page }) => {
	await open(page, '/radio-group');
});

test.describe('wiring', () => {
	test('a click on the field label of a group checks and focuses nothing', async ({ page }) => {
		await page.locator('[data-slot="field-label"]', { hasText: /^Effort/ }).click();
		expect(await checkedValue(page, 'Effort')).toBe('medium');
		await expect(group(page, 'Effort').getByRole('radio').first()).not.toBeFocused();
		await expect(radio(page, 'With descriptions', 'Medium')).not.toBeFocused();
	});
});

test.describe('keyboard', () => {
	test('Tab goes to the checked radio, and the arrows check the next and previous, going round', async ({
		page
	}) => {
		await radio(page, 'With descriptions', 'High').focus();
		await page.keyboard.press('Tab');
		const fiveMin = radio(page, 'Horizontal', '5 min');
		await expect(fiveMin).toBeFocused();
		const steps: [string, string][] = [
			['ArrowRight', '15m'],
			['ArrowDown', '1h'],
			['ArrowRight', '1m'],
			['ArrowLeft', '1h'],
			['ArrowUp', '15m'],
			['ArrowLeft', '5m']
		];
		for (const [key, value] of steps) {
			await page.keyboard.press(key);
			expect(await checkedValue(page, 'Check every'), key).toBe(value);
			await expect(group(page, 'Check every').locator(`input[value="${value}"]`)).toBeFocused();
		}
	});

	test('focus from the keyboard draws the field ring', async ({ page }) => {
		await radio(page, 'With descriptions', 'High').focus();
		await page.keyboard.press('Tab');
		await expectFieldRing(page, radio(page, 'Horizontal', '5 min'), 'accent');
	});
});

test.describe('layout', () => {
	test('a radio is a round 16px box on the first line of its label, and checking moves nothing', async ({
		page
	}) => {
		const control = radio(page, 'Form', 'Weekly');
		const text = example(page, 'Form').locator('label', { hasText: 'Weekly' });
		await control.scrollIntoViewIfNeeded();
		const [r, l] = [await box(control), await box(text)];
		expect([r.width, r.height]).toEqual([16, 16]);
		expect(await control.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe(
			'0px'
		);
		const line = await text.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
		expect(Math.abs(r.y + r.height / 2 - (l.y + line / 2))).toBeLessThanOrEqual(1);
		await control.click();
		await waitForAnimations(control);
		expect([await box(control), await box(text)]).toEqual([r, l]);
	});
});

test.describe('motion', () => {
	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('the dot shows at once', async ({ page }) => {
			const control = radio(page, 'Horizontal', '1 hour');
			await control.click();
			expect(await running(control)).toBe(0);
		});
	});
});

test.describe('touch', () => {
	test('tapping a radio or its label checks it', { tag: '@touch' }, async ({ page }) => {
		await radio(page, 'Horizontal', '1 min').tap();
		expect(await checkedValue(page, 'Check every')).toBe('1m');
		await example(page, 'Horizontal').getByText('15 min').tap();
		expect(await checkedValue(page, 'Check every')).toBe('15m');
		await example(page, 'With descriptions').locator('label', { hasText: 'Low' }).tap();
		expect(await checkedValue(page, 'Effort')).toBe('low');
	});
});
