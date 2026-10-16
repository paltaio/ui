import { expect, test, type Locator, type Page } from '@playwright/test';
import { selection } from './controls.js';
import { blur, open } from './gallery.js';

const verification = (page: Page) => page.getByRole('textbox', { name: 'Verification code' });

const slotsOf = (page: Page, input: Locator) =>
	page
		.locator('[data-slot="code-input"]')
		.filter({ has: input })
		.locator('[data-slot="code-input-slot"]');

/** The pointer goes where the slot is drawn, whatever element is on top of it there. */
async function pointAt(slot: Locator, fx = 0.5) {
	await slot.scrollIntoViewIfNeeded();
	const box = await slot.boundingBox();
	if (!box) throw new Error('slot is not visible');
	return { x: box.x + box.width * fx, y: box.y + box.height / 2 };
}

async function clickSlot(page: Page, slot: Locator, fx = 0.5) {
	const { x, y } = await pointAt(slot, fx);
	await page.mouse.click(x, y);
}

async function openPairing(page: Page) {
	await page.getByRole('button', { name: 'Pair a server' }).click();
	const dialog = page.getByRole('dialog', { name: 'Pair a server' });
	await expect(dialog).toBeVisible();
	return dialog;
}

test.beforeEach(async ({ page }) => {
	await open(page, '/code-input');
});

test.describe('verification code', () => {
	test('clicking a filled slot puts the caret after its character', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		await input.focus();
		await page.keyboard.type('123');
		await expect(input).toHaveValue('123');

		for (let i = 0; i < 3; i++) {
			for (const fx of [0.25, 0.5, 0.75]) {
				await blur(page);
				await expect(input).not.toBeFocused();
				await clickSlot(page, slots.nth(i), fx);
				await expect(input).toBeFocused();
				await expect
					.poll(() => selection(input), `slot ${i + 1} at ${fx}, unfocused`)
					.toEqual([i + 1, i + 1]);

				await page.keyboard.press('End');
				await clickSlot(page, slots.nth(i), fx);
				await expect
					.poll(() => selection(input), `slot ${i + 1} at ${fx}, focused`)
					.toEqual([i + 1, i + 1]);
			}
		}
	});

	test('Tab, the label, and focus() put the caret at the end', async ({ page }) => {
		const input = verification(page);
		await input.focus();
		await page.keyboard.type('123');

		await page.keyboard.press('Home');
		await page.keyboard.press('Shift+Tab');
		await expect(page.getByRole('button', { name: 'Pair a server' })).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(input).toBeFocused();
		await expect.poll(() => selection(input), 'Tab').toEqual([3, 3]);

		await page.keyboard.press('Home');
		await blur(page);
		await page.locator('label', { hasText: 'Verification code' }).click();
		await expect(input).toBeFocused();
		await expect.poll(() => selection(input), 'label').toEqual([3, 3]);

		await page.keyboard.press('Home');
		await blur(page);
		await input.focus();
		await expect.poll(() => selection(input), 'focus()').toEqual([3, 3]);
	});
});

test.describe('pairing code', () => {
	test('pasting "7k2m-9qab" gives 7K2M9QAB', async ({ page }) => {
		const dialog = await openPairing(page);
		const address = dialog.getByRole('textbox', { name: 'Server address' });
		const code = dialog.getByRole('textbox', { name: 'Pairing code' });
		await address.fill('7k2m-9qab');
		await address.selectText();
		await page.keyboard.press('ControlOrMeta+c');
		await code.focus();
		await page.keyboard.press('ControlOrMeta+v');
		await expect(dialog.locator('input[name="code"]')).toHaveValue('7K2M9QAB');
		await expect(code).toHaveValue('7K2M 9QAB');
	});
});

test('tapping a slot behaves like clicking it', { tag: '@touch' }, async ({ page }) => {
	const input = verification(page);
	const slots = slotsOf(page, input);
	const heading = page.locator('h1');
	// Each slot tap follows a tap elsewhere, so no two taps in a row make a double tap.
	const tap = async (target: Locator) => {
		const { x, y } = await pointAt(target);
		await page.touchscreen.tap(x, y);
	};

	await input.focus();
	await page.keyboard.type('123');
	await expect(input).toHaveValue('123');

	for (let i = 0; i < 3; i++) {
		await input.focus();
		await page.keyboard.press('End');
		await tap(slots.nth(i));
		await expect.poll(() => selection(input), `tap slot ${i + 1}, focused`).toEqual([i + 1, i + 1]);

		await tap(heading);
		await expect(input).not.toBeFocused();
		await tap(slots.nth(i));
		await expect(input).toBeFocused();
		await expect
			.poll(() => selection(input), `tap slot ${i + 1}, unfocused`)
			.toEqual([i + 1, i + 1]);
		await tap(heading);
	}

	await tap(slots.nth(4));
	await expect(input).toBeFocused();
	await expect.poll(() => selection(input), 'tap an empty slot').toEqual([3, 3]);
});
