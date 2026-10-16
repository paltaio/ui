import { expect, test, type Page } from '@playwright/test';
import { open } from './gallery.js';
import { box } from './geometry.js';
import { rgba } from './tokens.js';

const label = (page: Page, text: string) =>
	page.locator('[data-slot="field-label"]', { hasText: new RegExp(`^${text}`) });
const root = (page: Page, text: string) =>
	page.locator('[data-slot="field"]').filter({
		has: page.locator('[data-slot="field-label"]', { hasText: new RegExp(`^${text}`) })
	});
const email = (page: Page) => page.getByRole('textbox', { name: 'Email' });
const password = (page: Page) => page.getByLabel(/^Password/);
const signIn = (page: Page) => page.getByRole('button', { name: 'Sign in' });

test.beforeEach(async ({ page }) => {
	await open(page, '/field');
});

test.describe('wiring', () => {
	test('the label names the control, and a click on it focuses the control', async ({ page }) => {
		await expect(email(page)).toHaveAccessibleName('Email');
		await expect(password(page)).toHaveAccessibleName('Password');
		await label(page, 'Email').click();
		await expect(email(page)).toBeFocused();
		await label(page, 'Password').click();
		await expect(password(page)).toBeFocused();
		const select = page.getByRole('combobox', { name: 'Update window' });
		await label(page, 'Update window').click();
		await expect(select).toBeFocused();
	});

	test('a click on the label of a checkbox toggles it', async ({ page }) => {
		const box = page.getByRole('checkbox', { name: 'Roll back on failure' });
		await expect(box).toBeChecked();
		await label(page, 'Roll back on failure').click();
		await expect(box).not.toBeChecked();
		await label(page, 'Roll back on failure').click();
		await expect(box).toBeChecked();
	});

	test('required marks the label with an asterisk that is not part of the name', async ({
		page
	}) => {
		const text = await label(page, 'Email').evaluate((el) => (el as HTMLElement).innerText.trim());
		expect(text).toMatch(/^Email\s*\*$/);
		await expect(email(page)).toHaveAccessibleName('Email');
		await expect(email(page)).toHaveAttribute('required');
		await expect(password(page)).toHaveAttribute('required');
		await expect(label(page, 'Stay signed in')).not.toContainText('*');
	});

	test('the description is read with the control', async ({ page }) => {
		await expect(password(page)).toHaveAccessibleDescription('At least 12 characters.');
		await expect(page.getByRole('combobox', { name: 'Update window' })).toHaveAccessibleDescription(
			'Hosts restart once inside the window.'
		);
		await expect(
			page.getByRole('checkbox', { name: 'Roll back on failure' })
		).toHaveAccessibleDescription(
			'A host that fails its health checks returns to its last snapshot.'
		);
		await expect(email(page)).toHaveAccessibleDescription('');
		await expect(email(page)).not.toHaveAttribute('aria-invalid', 'true');
	});
});

test.describe('errors', () => {
	test('the error region is in the page before any error, and polite', async ({ page }) => {
		const live = root(page, 'Email').locator('[aria-live="polite"]');
		await expect(live).toHaveCount(1);
		await expect(live).toHaveText('');
		await signIn(page).click();
		await expect(live).toHaveText('Enter your email address.');
		await expect(root(page, 'Email')).toHaveAttribute('data-invalid');
	});

	test('a submit checks every field, focuses the first invalid one, and wires its error', async ({
		page
	}) => {
		await signIn(page).click();
		await expect(email(page)).toBeFocused();
		await expect(email(page)).toHaveAttribute('aria-invalid', 'true');
		await expect(email(page)).toHaveAccessibleDescription('Enter your email address.');
		await expect(password(page)).toHaveAttribute('aria-invalid', 'true');
		await expect(password(page)).toHaveAccessibleDescription(
			'At least 12 characters. Enter your password.'
		);
		const error = root(page, 'Email').locator('[data-slot="field-error"]');
		await expect(error).toBeVisible();
		await expect(error.locator('svg')).toHaveCount(1);
		const color = await error.evaluate((el) => getComputedStyle(el).color);
		const [a, b] = [await rgba(page, color), await rgba(page, 'var(--palta-color-status-danger)')];
		expect(
			a.every((v, i) => Math.abs(v - b[i]) <= 3),
			'in the danger color'
		).toBe(true);
		await expect(page.locator('p[role="status"]')).toHaveText('');
	});

	test('leaving a field checks it only when it has a value, and typing clears a fixed error', async ({
		page
	}) => {
		const input = email(page);
		await input.click();
		await page.keyboard.press('Tab');
		await expect(password(page)).toBeFocused();
		await expect(input).not.toHaveAttribute('aria-invalid', 'true');

		await input.click();
		await page.keyboard.type('ops');
		await page.keyboard.press('Tab');
		await expect(input).toHaveAccessibleDescription(
			'Enter an email address such as ops@example.com.'
		);
		await expect(password(page), 'focus stays where it went').toBeFocused();

		await input.click();
		await page.keyboard.type('@example.com');
		await expect(input).not.toHaveAttribute('aria-invalid', 'true');
		await expect(input).toHaveAccessibleDescription('');
	});

	test('pressing Sign in right after typing a bad value submits', async ({ page }) => {
		await email(page).click();
		await page.keyboard.type('ops');
		await signIn(page).click();
		await expect(email(page)).toBeFocused();
		await expect(email(page)).toHaveAccessibleDescription(
			'Enter an email address such as ops@example.com.'
		);
		await expect(password(page), 'only a submit checks an empty field').toHaveAttribute(
			'aria-invalid',
			'true'
		);
	});

	test('a valid submit goes through', async ({ page }) => {
		await email(page).fill('ops@example.com');
		await password(page).fill('correct horse battery');
		await signIn(page).click();
		await expect(page.locator('p[role="status"]')).toHaveText('Signed in as ops@example.com.');
		await expect(email(page)).not.toHaveAttribute('aria-invalid', 'true');
	});
});

test.describe('layout', () => {
	test('the label sits above the control, and an error appears under it without moving it', async ({
		page
	}) => {
		const field = page
			.locator('[data-slot="input"]')
			.filter({ has: page.getByRole('textbox', { name: 'Email' }) });
		await signIn(page).scrollIntoViewIfNeeded();
		const [l, c] = [await box(label(page, 'Email')), await box(field)];
		expect(l.y + l.height).toBeLessThanOrEqual(c.y);
		await signIn(page).click();
		await expect(email(page)).toHaveAttribute('aria-invalid', 'true');
		expect(await box(field), 'the control').toEqual(c);
		expect(await box(label(page, 'Email')), 'the label').toEqual(l);
		const error = await box(root(page, 'Email').locator('[data-slot="field-error"]'));
		expect(error.y).toBeGreaterThanOrEqual(c.y + c.height);
	});

	test('a checkbox sits before its label, on its first line, with the description under the label', async ({
		page
	}) => {
		const control = page.getByRole('checkbox', { name: 'Roll back on failure' });
		const [b, l, d] = [
			await box(control),
			await box(label(page, 'Roll back on failure')),
			await box(root(page, 'Roll back on failure').locator('[data-slot="field-description"]'))
		];
		const line = await label(page, 'Roll back on failure').evaluate((el) =>
			parseFloat(getComputedStyle(el).lineHeight)
		);
		expect(b.x + b.width).toBeLessThan(l.x);
		expect(
			Math.abs(b.y + b.height / 2 - (l.y + line / 2)),
			'centered on the first line'
		).toBeLessThanOrEqual(1);
		expect(d.x, 'description under the label').toBeCloseTo(l.x, 0);
		expect(d.y).toBeGreaterThanOrEqual(l.y + l.height - 0.5);
	});

	test('a native select in palta-select is as tall as a medium Input', async ({ page }) => {
		const select = page.getByRole('combobox', { name: 'Update window' });
		const frame = select.locator('xpath=ancestor::*[contains(@class, "palta-select")][1]');
		expect((await box(frame)).height).toBe(32);
		expect((await box(select)).height).toBeLessThanOrEqual(32);
	});
});

test.describe('touch', () => {
	test(
		'tapping a label focuses its field, or toggles its checkbox',
		{ tag: '@touch' },
		async ({ page }) => {
			await label(page, 'Email').tap();
			await expect(email(page)).toBeFocused();
			const remember = page.getByRole('checkbox', { name: 'Stay signed in on this device' });
			await expect(remember).not.toBeChecked();
			await label(page, 'Stay signed in').tap();
			await expect(remember).toBeChecked();
		}
	);

	test('on a coarse pointer a native select has 16px text', { tag: '@touch' }, async ({ page }) => {
		const select = page.getByRole('combobox', { name: 'Update window' });
		expect(await select.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px');
	});
});
