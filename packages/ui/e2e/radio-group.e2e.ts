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

/** The name and value of the focused radio. */
const focused = (page: Page) =>
	page.evaluate(() => {
		const el = document.activeElement;
		return el instanceof HTMLInputElement ? `${el.name}=${el.value}` : (el?.tagName ?? null);
	});

test.beforeEach(async ({ page }) => {
	await open(page, '/radio-group');
});

test.describe('wiring', () => {
	test('the field label names the group, and each radio is named and described', async ({
		page
	}) => {
		const effort = group(page, 'Effort');
		await expect(effort).toBeVisible();
		await expect(effort.getByRole('radio')).toHaveCount(3);
		await expect(radio(page, 'With descriptions', 'High')).toHaveAccessibleDescription(
			'Checks its own work before answering. Runs take several minutes.'
		);
		await expect(group(page, 'Machine type')).toHaveAccessibleDescription(
			'Your plan has no GPU quota.'
		);
		const names = await effort
			.getByRole('radio')
			.evaluateAll((radios) => [...new Set(radios.map((r) => (r as HTMLInputElement).name))]);
		expect(names).toEqual(['effort']);
	});

	test('a click on the field label of a group checks and focuses nothing', async ({ page }) => {
		await page.locator('[data-slot="field-label"]', { hasText: /^Effort/ }).click();
		expect(await checkedValue(page, 'Effort')).toBe('medium');
		await expect(group(page, 'Effort').getByRole('radio').first()).not.toBeFocused();
		await expect(radio(page, 'With descriptions', 'Medium')).not.toBeFocused();
	});
});

test.describe('pointer', () => {
	test('a click on a radio or its label checks it', async ({ page }) => {
		const low = radio(page, 'With descriptions', 'Low');
		await expect(radio(page, 'With descriptions', 'Medium')).toBeChecked();
		await low.click();
		await expect(low).toBeChecked();
		await expect(radio(page, 'With descriptions', 'Medium')).not.toBeChecked();
		await example(page, 'With descriptions').locator('label', { hasText: 'High' }).click();
		await expect(radio(page, 'With descriptions', 'High')).toBeChecked();
		await example(page, 'Horizontal').getByText('1 hour').click();
		await expect(radio(page, 'Horizontal', '1 hour')).toBeChecked();
	});

	test('a disabled item and every item of a disabled group stay unchecked', async ({ page }) => {
		const gpu = radio(page, 'Disabled', 'GPU, 8 vCPU and 1 GPU');
		await expect(gpu).toBeDisabled();
		await gpu.click({ force: true });
		await example(page, 'Disabled').getByText('GPU, 8 vCPU and 1 GPU').click({ force: true });
		expect(await checkedValue(page, 'Machine type')).toBe('general');

		const us = radio(page, 'Disabled', 'United States');
		await expect(radio(page, 'Disabled', 'Europe')).toBeDisabled();
		await expect(us).toBeDisabled();
		await us.click({ force: true });
		await example(page, 'Disabled').getByText('United States').click({ force: true });
		expect(await checkedValue(page, 'Region')).toBe('eu');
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

	test('the arrows skip a disabled radio', async ({ page }) => {
		await radio(page, 'Disabled', 'General, 2 vCPU and 8 GB').focus();
		await page.keyboard.press('ArrowDown');
		expect(await checkedValue(page, 'Machine type')).toBe('memory');
		await page.keyboard.press('ArrowDown');
		expect(await checkedValue(page, 'Machine type'), 'round past the disabled one').toBe('general');
		await page.keyboard.press('ArrowUp');
		expect(await checkedValue(page, 'Machine type')).toBe('memory');
	});

	test('with none checked, Tab goes to the first radio and Space checks it', async ({ page }) => {
		const daily = radio(page, 'Form', 'Daily');
		await radio(page, 'Disabled', 'General, 2 vCPU and 8 GB').focus();
		await page.keyboard.press('Tab');
		expect(await focused(page)).toBe('backups=daily');
		await expect(daily).not.toBeChecked();
		await page.keyboard.press('Space');
		await expect(daily).toBeChecked();
	});

	test('with none checked, Shift+Tab goes to the last radio', async ({ page }) => {
		await radio(page, 'Form', '7 days').focus();
		await page.keyboard.press('Shift+Tab');
		expect(await focused(page)).toBe('backups=off');
		expect(await checkedValue(page, 'Backups')).toBe(null);
	});

	test('focus from the keyboard draws the field ring', async ({ page }) => {
		await radio(page, 'With descriptions', 'High').focus();
		await page.keyboard.press('Tab');
		await expectFieldRing(page, radio(page, 'Horizontal', '5 min'), 'accent');
	});
});

test.describe('layout', () => {
	test('a horizontal group is a row, and a vertical one a column', async ({ page }) => {
		const row = await group(page, 'Check every')
			.getByRole('radio')
			.evaluateAll((radios) => radios.map((r) => Math.round(r.getBoundingClientRect().y)));
		expect(new Set(row).size, 'one line').toBe(1);
		const column = await group(page, 'Backups')
			.getByRole('radio')
			.evaluateAll((radios) => radios.map((r) => Math.round(r.getBoundingClientRect().x)));
		expect(new Set(column).size, 'one column').toBe(1);
	});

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

test.describe('form', () => {
	test('required blocks the submit, the checked value submits, and reset restores', async ({
		page
	}) => {
		const form = example(page, 'Form');
		const save = form.getByRole('button', { name: 'Save' });
		const status = form.getByRole('status');
		await expect(group(page, 'Backups')).toHaveAttribute('aria-required', 'true');

		await save.click();
		await expect(radio(page, 'Form', 'Daily')).toBeFocused();
		await expect(status).toHaveText('');

		await page.keyboard.press('ArrowDown');
		expect(await checkedValue(page, 'Backups')).toBe('weekly');
		await save.click();
		await expect(status).toHaveText('Submitted backups=weekly&retention=30d');

		await radio(page, 'Form', '1 year').click();
		await save.click();
		await expect(status).toHaveText('Submitted backups=weekly&retention=1y');

		await form.getByRole('button', { name: 'Reset' }).click();
		expect(await checkedValue(page, 'Backups')).toBe(null);
		expect(await checkedValue(page, 'Keep backups for')).toBe('30d');
		await expect(status).toHaveText('');
	});
});

test.describe('motion', () => {
	test('checking grows the dot', { tag: '@motion' }, async ({ page }) => {
		const control = radio(page, 'Horizontal', '1 hour');
		await control.click();
		expect(await running(control)).toBeGreaterThan(0);
	});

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
