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

/** The indices of the slots that have an attribute. */
const slotsWith = (slots: Locator, name: string) =>
	slots.evaluateAll(
		(els, attr) => els.flatMap((el, i) => (el.hasAttribute(attr) ? [i] : [])),
		name
	);

/** The characters the slots hold, with '' for an empty slot. */
const slotChars = (slots: Locator) =>
	slots.evaluateAll((els) =>
		els.map((el) =>
			el.hasAttribute('data-filled') ? (el.textContent ?? '').replace(/\s/g, '') : ''
		)
	);

/** Whether the active slot alone has its outline and shadow, which draw the focus ring. */
const activeRingIsUnique = (slots: Locator) =>
	slots.evaluateAll((els) => {
		const ring = (el: Element) => {
			const s = getComputedStyle(el);
			return [s.boxShadow, s.outlineStyle, s.outlineWidth, s.outlineColor].join('|');
		};
		const active = els.find((el) => el.hasAttribute('data-active'));
		if (!active) return false;
		return els.every((el) => el === active || ring(el) !== ring(active));
	});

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

	test('clicking an empty slot puts the caret at the end', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		await input.focus();
		await page.keyboard.type('123');

		for (const i of [3, 4, 5]) {
			await page.keyboard.press('Home');
			await expect.poll(() => selection(input)).toEqual([0, 0]);
			await clickSlot(page, slots.nth(i));
			await expect.poll(() => selection(input), `slot ${i + 1}, focused`).toEqual([3, 3]);

			await page.keyboard.press('Home');
			await expect.poll(() => selection(input)).toEqual([0, 0]);
			await blur(page);
			await clickSlot(page, slots.nth(i));
			await expect(input).toBeFocused();
			await expect.poll(() => selection(input), `slot ${i + 1}, unfocused`).toEqual([3, 3]);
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

	test('the slot the next character goes into is marked', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		await input.focus();

		const steps: [key: string | null, slot: number][] = [
			[null, 0],
			['1', 1],
			['2', 2],
			['3', 3],
			['Backspace', 2],
			['Backspace', 1],
			['ArrowLeft', 0],
			['End', 1],
			['4', 2]
		];
		for (const [key, slot] of steps) {
			if (key) await page.keyboard.press(key);
			const label = `after ${key ?? 'focus'}`;
			await expect.poll(() => slotsWith(slots, 'data-active'), label).toEqual([slot]);
			await expect.poll(() => slotsWith(slots, 'data-caret'), label).toEqual([slot]);
			await expect.poll(() => activeRingIsUnique(slots), `${label}: focus ring`).toBe(true);
		}
	});

	test('typing fills slots left to right', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		await input.focus();
		const typed: string[] = [];
		for (const char of '482913') {
			await page.keyboard.type(char);
			typed.push(char);
			await expect
				.poll(() => slotChars(slots))
				.toEqual([...typed, ...Array(6 - typed.length).fill('')]);
		}
		await expect(input).toHaveValue('482 913');
	});

	test('Backspace removes the character before the caret', async ({ page }) => {
		const input = verification(page);
		await input.focus();
		await page.keyboard.type('123');
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('Backspace');
		await expect(input).toHaveValue('13');
		await expect.poll(() => selection(input)).toEqual([1, 1]);
		await page.keyboard.press('End');
		await page.keyboard.press('Backspace');
		await expect(input).toHaveValue('1');
	});

	test('arrow keys, Home, and End move the caret', async ({ page }) => {
		const input = verification(page);
		await input.focus();
		await page.keyboard.type('123');
		const steps: [string, number][] = [
			['ArrowLeft', 2],
			['ArrowLeft', 1],
			['Home', 0],
			['ArrowRight', 1],
			['ArrowRight', 2],
			['End', 3],
			['ArrowRight', 3]
		];
		for (const [key, at] of steps) {
			await page.keyboard.press(key);
			await expect.poll(() => selection(input), key).toEqual([at, at]);
		}
	});

	test('select all then typing replaces the code', async ({ page }) => {
		const input = verification(page);
		await input.focus();
		await page.keyboard.type('123456');
		await page.keyboard.press('ControlOrMeta+a');
		await page.keyboard.type('98');
		await expect(input).toHaveValue('98');
	});

	test('each empty slot shows its placeholder character until typed into', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		const placeholders = (i: number) => slots.nth(i).locator('.palta-code-input-placeholder');
		for (let i = 0; i < 6; i++) {
			await expect(placeholders(i)).toBeVisible();
			await expect(placeholders(i)).toHaveText('0');
		}
		await input.focus();
		for (let typed = 1; typed <= 6; typed++) {
			await page.keyboard.type(String(typed));
			for (let i = 0; i < 6; i++) {
				if (i < typed) await expect(placeholders(i)).toHaveCount(0);
				else await expect(placeholders(i)).toBeVisible();
			}
		}
	});

	test('a key outside the charset changes nothing and leaves the caret', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		await input.focus();
		await page.keyboard.type('123');
		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('ArrowLeft');
		await expect.poll(() => selection(input)).toEqual([1, 1]);
		for (const key of ['a', 'Z', '-']) {
			await page.keyboard.type(key);
			await expect(input, `partial code, ${key}`).toHaveValue('123');
			await expect.poll(() => selection(input), `partial code, ${key}`).toEqual([1, 1]);
			await expect.poll(() => slotsWith(slots, 'data-active'), `partial code, ${key}`).toEqual([1]);
		}

		await page.keyboard.press('End');
		await page.keyboard.type('456');
		await page.keyboard.press('Home');
		for (const key of ['a', 'Z', '-']) {
			await page.keyboard.type(key);
			await expect(input, `full code, ${key}`).toHaveValue('123 456');
			await expect.poll(() => selection(input), `full code, ${key}`).toEqual([0, 0]);
			await expect.poll(() => slotsWith(slots, 'data-active'), `full code, ${key}`).toEqual([0]);
		}
	});

	for (const text of ['1-2-3-4-5-6', '1 2 3 4 5 6']) {
		test(`pasting "${text}" gives 123456`, async ({ page }) => {
			const input = verification(page);
			const slots = slotsOf(page, input);
			await page.evaluate((value) => {
				const source = document.createElement('textarea');
				source.id = 'paste-source';
				source.value = value;
				document.body.append(source);
			}, text);
			const source = page.locator('#paste-source');
			await source.selectText();
			await page.keyboard.press('ControlOrMeta+c');
			await source.evaluate((el) => el.remove());
			await input.focus();
			await page.keyboard.press('ControlOrMeta+v');
			await expect(input).toHaveValue('123 456');
			expect(await slotChars(slots)).toEqual(['1', '2', '3', '4', '5', '6']);
		});
	}
});

test.describe('typing before the end of the code', () => {
	const click = (slot: number) => async (page: Page, slots: Locator) => {
		await blur(page);
		await clickSlot(page, slots.nth(slot));
	};
	const keys =
		(...pressed: string[]) =>
		async (page: Page) => {
			for (const key of pressed) await page.keyboard.press(key);
		};

	const left3 = ['ArrowLeft', 'ArrowLeft', 'ArrowLeft'];

	/**
	 * Where the caret goes in `code`, the slot with the ring before typing 9, the code after it, the
	 * slot with the ring after it, and the caret as a text index where no group space comes before.
	 */
	const cases: [
		name: string,
		code: string,
		move: (page: Page, slots: Locator) => Promise<unknown>,
		ring: number,
		result: string,
		next: number,
		caret?: number
	][] = [
		['a click on slot 2 of a full code', '123456', click(1), 2, '129456', 3],
		['a click on slot 3 of a full code', '123456', click(2), 3, '123956', 4],
		['a click on slot 5 of a full code', '123456', click(4), 5, '123459', 5, 7],
		['Home in a full code', '123456', keys('Home'), 0, '923456', 1],
		['ArrowLeft in a full code', '123456', keys('ArrowLeft'), 5, '123459', 5, 7],
		['ArrowLeft 3 times in a full code', '123456', keys(...left3), 3, '123956', 4],
		['a click on slot 1 of a partial code', '123', click(0), 1, '193', 2, 2],
		['a click on slot 2 of a partial code', '123', click(1), 2, '129', 3, 3],
		['ArrowLeft twice in a partial code', '123', keys('ArrowLeft', 'ArrowLeft'), 1, '193', 2, 2],
		['Home in a partial code', '123', keys('Home'), 0, '923', 1, 1]
	];

	const grouped = (code: string) =>
		code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;

	for (const [name, code, move, ring, result, next, caret] of cases) {
		test(`after ${name}, typing overwrites the slot with the ring`, async ({ page }) => {
			const input = verification(page);
			const slots = slotsOf(page, input);
			await input.focus();
			await page.keyboard.type(code);
			await expect(input).toHaveValue(grouped(code));
			await move(page, slots);
			await expect(input).toBeFocused();
			await expect.poll(() => slotsWith(slots, 'data-active'), 'before typing').toEqual([ring]);

			await page.keyboard.type('9');
			await expect(input).toHaveValue(grouped(result));
			expect(await slotChars(slots)).toEqual([...result, ...Array(6 - result.length).fill('')]);
			await expect.poll(() => slotsWith(slots, 'data-active'), 'after typing').toEqual([next]);
			const [start, end] = await selection(input);
			expect(start, 'the caret is collapsed').toBe(end);
			if (caret !== undefined) expect(start).toBe(caret);
		});
	}

	test('at the end of a full code typing changes nothing', async ({ page }) => {
		const input = verification(page);
		const slots = slotsOf(page, input);
		await input.focus();
		await page.keyboard.type('123456');
		await expect.poll(() => selection(input)).toEqual([7, 7]);
		for (const char of ['9', '1']) {
			await page.keyboard.type(char);
			await expect(input).toHaveValue('123 456');
			await expect.poll(() => selection(input), char).toEqual([7, 7]);
			await expect.poll(() => slotsWith(slots, 'data-active'), char).toEqual([5]);
		}
	});
});

test.describe('pairing code', () => {
	for (const text of ['7k2m-9qab', '7K2M 9QAB', '7K2M9QAB']) {
		test(`pasting "${text}" gives 7K2M9QAB`, async ({ page }) => {
			const dialog = await openPairing(page);
			const address = dialog.getByRole('textbox', { name: 'Server address' });
			const code = dialog.getByRole('textbox', { name: 'Pairing code' });
			await address.fill(text);
			await address.selectText();
			await page.keyboard.press('ControlOrMeta+c');
			await code.focus();
			await page.keyboard.press('ControlOrMeta+v');
			await expect(dialog.locator('input[name="code"]')).toHaveValue('7K2M9QAB');
			await expect(code).toHaveValue('7K2M 9QAB');
		});
	}

	test('I, L, and O read as 1, 1, and 0', async ({ page }) => {
		const dialog = await openPairing(page);
		const code = dialog.getByRole('textbox', { name: 'Pairing code' });
		await code.focus();
		await page.keyboard.type('ILOilo');
		await expect(dialog.locator('input[name="code"]')).toHaveValue('110110');
	});

	test('the server error is associated with the field', async ({ page }) => {
		const dialog = await openPairing(page);
		const code = dialog.getByRole('textbox', { name: 'Pairing code' });
		await code.focus();
		await page.keyboard.type('7K2M9QAB');
		await dialog.getByRole('button', { name: 'Pair', exact: true }).click();
		await expect(code).toHaveAccessibleDescription(/The code was already used or has expired\./);
		await expect(code).toHaveAttribute('aria-invalid', 'true');
	});
});

test.describe('states', () => {
	test('the invalid field is described by its error', async ({ page }) => {
		const input = page.getByRole('textbox', { name: 'Invalid' });
		await expect(input).toHaveAccessibleDescription(/The code was already used or has expired\./);
		await expect(input).toHaveAttribute('aria-invalid', 'true');
	});

	test('the disabled field cannot be focused or typed into', async ({ page }) => {
		const input = page.getByRole('textbox', { name: 'Disabled' });
		const slots = slotsOf(page, input);
		await expect(input).toBeDisabled();
		await clickSlot(page, slots.nth(2));
		await expect(input).not.toBeFocused();
		await page.keyboard.type('1');
		await expect(input).toHaveValue('7K2M 9QAB');

		await verification(page).focus();
		await page.keyboard.press('Tab');
		await expect(page.getByRole('textbox', { name: 'Read-only' })).toBeFocused();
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
