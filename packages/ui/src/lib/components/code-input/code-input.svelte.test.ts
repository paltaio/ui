import { modifiers } from '@paltaio/ui-tokens/appearance';
import { breakpoints } from '@paltaio/ui-tokens/breakpoints';
import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { pasteText } from '../shared.test.utils.js';
import { forcedColors, ink, line, outline, transitions } from '../style.test.utils.js';
import CodeInput from './CodeInput.svelte';
import CodeInputHarness from './CodeInputHarness.test.svelte';

const field = () => page.getByRole('textbox', { name: 'Pairing code' });
const control = () => field().element() as HTMLInputElement;
const box = () => control().closest<HTMLElement>('[data-slot="code-input"]')!;
const bound = () => page.getByTestId('value');
const slots = () => [...box().querySelectorAll<HTMLElement>('[data-slot="code-input-slot"]')];
const slot = (index: number) => page.elementLocator(slots()[index]);
/** The code characters before the caret. */
const caretCount = () => {
	const input = control();
	return input.value.slice(0, input.selectionStart ?? 0).replaceAll(' ', '').length;
};

async function focusAt(start: number, end = start) {
	await userEvent.click(field());
	control().setSelectionRange(start, end);
}

/** The contrast of the color of `element` on the backgrounds of it and its ancestors, as painted. */
function contrast(element: HTMLElement) {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	const layers: string[] = [];
	for (let node: HTMLElement | null = element; node; node = node.parentElement)
		layers.unshift(getComputedStyle(node).backgroundColor);
	const luminance = (colors: string[]) => {
		for (const color of ['#000', ...colors]) {
			context.fillStyle = color;
			context.fillRect(0, 0, 1, 1);
		}
		const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
			const c = value / 255;
			return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const [back, text] = [luminance(layers), luminance([...layers, getComputedStyle(element).color])];
	return (Math.max(back, text) + 0.05) / (Math.min(back, text) + 0.05);
}

/**
 * Pastes `text` over the selection of the field from the clipboard, as the browser does, and
 * expects the field to have seen the paste as one.
 */
async function paste(text: string) {
	const { selectionStart, selectionEnd } = control();
	const inputTypes: string[] = [];
	const record = (event: InputEvent) => inputTypes.push(event.inputType);
	control().addEventListener('beforeinput', record);
	await pasteText(text, () => focusAt(selectionStart ?? 0, selectionEnd ?? 0));
	control().removeEventListener('beforeinput', record);
	expect(inputTypes).toEqual(['insertFromPaste']);
}

test('typing builds the grouped code with the caret after each character', async () => {
	const onValueChange = vi.fn();
	await render(CodeInputHarness, { onValueChange });
	await userEvent.click(field());

	const steps = [
		['7', '7', 1],
		['k', '7K', 2],
		['2', '7K2', 3],
		['m', '7K2M', 4],
		['9', '7K2M 9', 6],
		['q', '7K2M 9Q', 7],
		['a', '7K2M 9QA', 8],
		['b', '7K2M 9QAB', 9]
	] as const;
	for (const [key, text, caret] of steps) {
		await userEvent.keyboard(key);
		await expect.element(field()).toHaveValue(text);
		expect(control().selectionStart).toBe(caret);
		expect(control().selectionEnd).toBe(caret);
	}
	await expect.element(bound()).toHaveTextContent('7K2M9QAB');
	expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([
		'7',
		'7K',
		'7K2',
		'7K2M',
		'7K2M9',
		'7K2M9Q',
		'7K2M9QA',
		'7K2M9QAB'
	]);
	expect(box().dataset.complete).toBe('');
});

test('a value set by the app shows normalized and grouped, is not written back, and calls nothing', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(CodeInputHarness, { value: '7k2m 9qab', onValueChange });

	await expect.element(field()).toHaveValue('7K2M 9QAB');
	await expect.element(bound()).toHaveTextContent('7k2m 9qab');
	await rerender({ value: '48' });
	await expect.element(field()).toHaveValue('48');
	expect(box().dataset.complete).toBeUndefined();
	expect(onValueChange).not.toHaveBeenCalled();
});

test('a paste in any common format gives the same code', async () => {
	for (const text of ['7k2m 9qab', '7K2M-9QAB\n', '  7K2M9QAB  ', '7k2m-9qab']) {
		const { unmount } = await render(CodeInputHarness);
		await focusAt(0);
		await paste(text);
		await expect.element(field()).toHaveValue('7K2M 9QAB');
		await expect.element(bound()).toHaveTextContent('7K2M9QAB');
		expect(control().selectionStart).toBe(9);
		await unmount();
	}
	await render(CodeInputHarness);
	await focusAt(0);
	await paste('il0o');
	await expect.element(field()).toHaveValue('1100');
});

test('in a full field a typed character replaces the next one, except at the end; a full code pasted replaces it', async () => {
	const onValueChange = vi.fn();
	await render(CodeInputHarness, { value: '7K2M9QAB', onValueChange });

	await focusAt(2);
	await userEvent.keyboard('z');
	await expect.element(field()).toHaveValue('7KZM 9QAB');
	expect([control().selectionStart, control().selectionEnd]).toEqual([3, 3]);
	expect(onValueChange).toHaveBeenLastCalledWith('7KZM9QAB');
	await expect.element(slot(3)).toHaveAttribute('data-active');

	control().setSelectionRange(9, 9);
	await userEvent.keyboard('z');
	await expect.element(field()).toHaveValue('7KZM 9QAB');
	expect([control().selectionStart, control().selectionEnd]).toEqual([9, 9]);
	expect(onValueChange).toHaveBeenCalledOnce();

	await paste('x4pd-77rt');
	await expect.element(field()).toHaveValue('X4PD 77RT');
	expect(onValueChange).toHaveBeenLastCalledWith('X4PD77RT');
});

test('a paste of more characters than the code has into an empty field keeps the first ones', async () => {
	await render(CodeInputHarness);
	await focusAt(0);
	await paste('7K2M9QAB12');
	await expect.element(field()).toHaveValue('7K2M 9QAB');
	expect(bound().element().textContent).toBe('7K2M9QAB');
});

test('a paste at a caret inserts its characters there, where typing replaces the next ones', async () => {
	const onValueChange = vi.fn();
	await render(CodeInputHarness, { value: '7K2M', onValueChange });
	await focusAt(2);
	await paste('9q');

	await expect.element(field()).toHaveValue('7K9Q 2M');
	expect(caretCount()).toBe(4);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith('7K9Q2M');
});

test('a paste at a caret in a full field is refused, and the code and caret stay', async () => {
	const onValueChange = vi.fn();
	await render(CodeInputHarness, { value: '7K2M9QAB', onValueChange });
	await focusAt(2);
	await paste('zz');

	expect(control().value).toBe('7K2M 9QAB');
	expect([control().selectionStart, control().selectionEnd]).toEqual([2, 2]);
	expect(bound().element().textContent).toBe('7K2M9QAB');
	expect(onValueChange).not.toHaveBeenCalled();
});

test('Backspace after the separator removes the character before it; Delete before it, the one after', async () => {
	const { rerender } = await render(CodeInputHarness, { value: '7K2M9QAB' });

	await focusAt(5);
	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveValue('7K29 QAB');
	expect(control().selectionStart).toBe(3);

	await rerender({ value: '7K2M9QAB' });
	await focusAt(4);
	await userEvent.keyboard('{Delete}');
	await expect.element(field()).toHaveValue('7K2M QAB');
	expect(control().selectionStart).toBe(5);
	await expect.element(bound()).toHaveTextContent('7K2MQAB');
});

test('the text of a composition is left alone until it ends, then normalized', async () => {
	await render(CodeInputHarness);
	await focusAt(0);
	const input = control();

	input.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }));
	input.value = '\uFF17\uFF4B';
	input.setSelectionRange(2, 2);
	input.dispatchEvent(
		new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true })
	);
	expect(input.value).toBe('\uFF17\uFF4B');
	expect(bound().element().textContent).toBe('');
	await expect.element(slot(1)).toHaveTextContent('K');
	expect(slots()[0].textContent!.trim()).toBe('7');

	input.dispatchEvent(new CompositionEvent('compositionend', { data: '\uFF17\uFF4B' }));
	expect(input.value).toBe('7K');
	expect(input.selectionStart).toBe(2);
	await expect.element(bound()).toHaveTextContent('7K');

	// WebKit sends one more input after compositionend.
	input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromComposition' }));
	expect(input.value).toBe('7K');
	expect(input.selectionStart).toBe(2);
});

test('a composition before the end of the code replaces the next character', async () => {
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	await focusAt(2);
	const input = control();

	input.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }));
	input.value = '7K\uFF3A2M 9QAB';
	input.setSelectionRange(3, 3);
	input.dispatchEvent(
		new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true })
	);
	await expect.poll(() => slots().map((slot) => slot.textContent!.trim())).toEqual([...'7KZM9QAB']);
	expect(bound().element().textContent).toBe('7K2M9QAB');

	input.dispatchEvent(new CompositionEvent('compositionend', { data: '\uFF3A' }));
	expect(input.value).toBe('7KZM 9QAB');
	expect(input.selectionStart).toBe(3);
	await expect.element(bound()).toHaveTextContent('7KZM9QAB');
});

test('a hidden input carries the name and the code, and the form sends it', async () => {
	const onsubmit = vi.fn();
	await render(CodeInputHarness, { value: '7k2m-9qab', onsubmit });
	const hidden = box().querySelector<HTMLInputElement>('input[type="hidden"]')!;

	expect(hidden.name).toBe('code');
	expect(hidden.value).toBe('7K2M9QAB');
	expect(control().name).toBe('');
	await page.getByRole('button', { name: 'Pair' }).click();
	expect(onsubmit).toHaveBeenCalledOnce();
	expect([...onsubmit.mock.calls[0][0].entries()]).toEqual([['code', '7K2M9QAB']]);
});

test('the field takes attributes that fit the charset', async () => {
	const { rerender } = await render(CodeInputHarness, { charset: 'digits', length: 6 });
	const expected = {
		type: 'text',
		dir: 'ltr',
		spellcheck: 'false',
		autocorrect: 'off',
		autocomplete: 'one-time-code',
		inputmode: 'numeric',
		autocapitalize: 'off'
	};
	for (const [name, value] of Object.entries(expected))
		await expect.element(field()).toHaveAttribute(name, value);
	expect(box().getAttribute('dir')).toBe('ltr');
	expect(box().dataset.charset).toBe('digits');
	for (const name of ['maxlength', 'pattern', 'placeholder'])
		expect(control().hasAttribute(name)).toBe(false);

	await rerender({ charset: 'base32', autocomplete: 'off' });
	await expect.element(field()).toHaveAttribute('inputmode', 'text');
	await expect.element(field()).toHaveAttribute('autocapitalize', 'characters');
	await expect.element(field()).toHaveAttribute('autocomplete', 'off');
	expect(box().dataset.charset).toBe('base32');
});

test('inside a Field the label, description, error and required reach the field', async () => {
	await render(CodeInputHarness, {
		description: '8 characters, from the pair command on the server',
		error: 'The code was already used or has expired.',
		required: true
	});

	await expect.element(field()).toHaveAccessibleName('Pairing code');
	await expect
		.element(field())
		.toHaveAccessibleDescription(
			'8 characters, from the pair command on the server The code was already used or has expired.'
		);
	await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(field()).toBeRequired();
});

test('one slot per character, hidden from screen readers, and a full code never scrolls the field', async () => {
	await render(CodeInputHarness);

	expect(slots()).toHaveLength(8);
	for (const slot of slots()) expect(slot.getAttribute('aria-hidden')).toBe('true');
	expect(page.getByRole('textbox').all()).toHaveLength(1);

	await userEvent.click(field());
	await userEvent.keyboard('7K2M9QAB');
	await expect.element(field()).toHaveValue('7K2M 9QAB');
	expect(slots().map((slot) => slot.textContent!.trim())).toEqual([...'7K2M9QAB']);
	expect(control().scrollLeft).toBe(0);
	expect(control().scrollWidth).toBeLessThanOrEqual(control().clientWidth);

	control().setSelectionRange(0, 9);
	await paste('X4PD-77RT');
	await expect.element(field()).toHaveValue('X4PD 77RT');
	expect(control().scrollLeft).toBe(0);
});

test('at rest the slots are the same size, apart by a gap and further apart between groups, with each character in the middle', async () => {
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	const rects = slots().map((slot) => slot.getBoundingClientRect());
	const gaps = rects.slice(1).map((rect, index) => rect.left - rects[index].right);

	for (const rect of rects) {
		expect(rect.width).toBeCloseTo(rects[0].width, 1);
		expect(rect.height).toBeCloseTo(rects[0].height, 1);
		expect(rect.top).toBeCloseTo(rects[0].top, 1);
	}
	expect(rects[0].height).toBeGreaterThanOrEqual(44);
	for (const index of [0, 1, 2, 4, 5, 6]) expect(gaps[index]).toBeCloseTo(gaps[0], 1);
	expect(gaps[3]).toBeGreaterThan(gaps[0] + 4);

	const middle = (rect: DOMRect) => [rect.left + rect.width / 2, rect.top + rect.height / 2];
	slots().forEach((slot, index) => {
		const char = middle(slot.querySelector('.palta-code-input-char')!.getBoundingClientRect());
		const [x, y] = middle(rects[index]);
		expect(Math.abs(char[0] - x)).toBeLessThan(1);
		expect(Math.abs(char[1] - y)).toBeLessThan(1);
	});

	const style = getComputedStyle(slots()[0]);
	expect(style.fontFamily).toBe(getComputedStyle(document.body).fontFamily);
	expect(style.fontVariantNumeric).toBe('tabular-nums');
	expect(Number.parseFloat(style.fontSize)).toBeGreaterThan(16);
	expect(box().getBoundingClientRect().width).toBeCloseTo(rects[7].right - rects[0].left, 1);
});

test('on a 390px screen an 8-character code fits a dialog', async () => {
	const { width, height } = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(390, 844);
	await render(CodeInputHarness, { value: '7K2M9QAB' });

	// The content of a dialog on a 390px screen: its 16px margins and 20px padding taken off.
	expect(box().getBoundingClientRect().width).toBeLessThanOrEqual(390 - 2 * 16 - 2 * 20);
	expect(slots()[0].getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
});

test('the slots are narrower below the compact breakpoint than at it', async () => {
	const { width, height } = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(width, height));
	const px = Number.parseFloat(breakpoints.compact);
	const slotWidth = () => slots()[0].getBoundingClientRect().width;

	await page.viewport(px - 1, 844);
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	const narrow = slotWidth();
	await page.viewport(px, 844);
	await expect.poll(slotWidth).toBeGreaterThan(narrow);
});

/** Clicks slot `index` of the field at `at`, a fraction of its width. */
function clickSlot(index: number, at = 0.5) {
	const slot = slots()[index].getBoundingClientRect();
	const rect = control().getBoundingClientRect();
	return userEvent.click(field(), {
		position: { x: slot.left - rect.left + slot.width * at, y: slot.height / 2 }
	});
}

test('a click on a filled slot puts the caret after its character, with focus or to give it', async () => {
	await render(CodeInputHarness, { charset: 'digits', length: 6, group: 3, value: '123' });

	for (const focused of [false, true]) {
		for (const at of [0.1, 0.5, 0.9]) {
			for (const index of [0, 1, 2]) {
				if (!focused) control().blur();
				await clickSlot(index, at);
				expect([control().selectionStart, control().selectionEnd]).toEqual([index + 1, index + 1]);
				await expect.element(slot(index + 1)).toHaveAttribute('data-active');
			}
		}
	}
	await clickSlot(1);
	await expect.element(slot(2)).toHaveAttribute('data-caret', 'start');
	await userEvent.keyboard('4');
	await expect.element(field()).toHaveValue('124');
	await expect.element(slot(3)).toHaveAttribute('data-active');
});

test('a click on a filled slot of a grouped code puts the caret after its character, across groups too', async () => {
	await render(CodeInputHarness, { value: '7K2M9QAB' });

	for (const at of [0.1, 0.5, 0.9]) {
		for (const index of [0, 3, 4, 6, 7]) {
			control().blur();
			await clickSlot(index, at);
			expect(caretCount()).toBe(index + 1);
			await expect
				.element(slot(Math.min(index + 1, 7)))
				.toHaveAttribute('data-caret', index === 7 ? 'end' : 'start');
		}
	}
});

test('a click on an empty slot puts the caret after the last character', async () => {
	await render(CodeInputHarness, { charset: 'digits', length: 6, group: 3, value: '123' });

	for (const focused of [false, true]) {
		for (const index of [3, 4, 5]) {
			if (!focused) control().blur();
			await clickSlot(index);
			expect([control().selectionStart, control().selectionEnd]).toEqual([3, 3]);
			await expect.element(slot(3)).toHaveAttribute('data-caret', 'center');
		}
	}
});

test('focus from Tab, the label, or focus() puts the caret after the last character', async () => {
	const { rerender } = await render(CodeInputHarness, { value: '7K2' });
	const ways: [string, () => Promise<unknown> | void][] = [
		[
			'Shift+Tab',
			async () => {
				page.getByRole('button', { name: 'Pair' }).element().focus();
				await userEvent.tab({ shift: true });
			}
		],
		['the label', () => userEvent.click(page.getByText('Pairing code'))],
		['focus()', () => control().focus()]
	];

	for (const [value, index, caret] of [
		['7K2', 3, 'center'],
		['7K2M9QAB', 7, 'end']
	] as const) {
		await rerender({ value });
		for (const [way, focus] of ways) {
			control().blur();
			await focus();
			await expect.element(field()).toHaveFocus();
			await expect.element(slot(index)).toHaveAttribute('data-caret', caret);
			const tail = control().value.length;
			expect([control().selectionStart, control().selectionEnd], way).toEqual([tail, tail]);
			expect(slots().filter((slot) => slot.hasAttribute('data-active'))).toEqual([slots()[index]]);
			expect(getComputedStyle(slots()[index]).outlineStyle, way).toBe('solid');
		}
	}
});

test('a placeholder draws one character per empty slot, as a hint the value leaves out', async () => {
	const { rerender } = await render(CodeInputHarness, {
		charset: 'digits',
		length: 6,
		group: 3,
		placeholder: '000 000'
	});
	const placeholders = () =>
		slots().map((slot) => slot.querySelector('.palta-code-input-placeholder')?.textContent ?? '');

	expect(placeholders()).toEqual(['0', '0', '0', '0', '0', '0']);
	await expect.element(field()).toHaveAttribute('placeholder', '000 000');
	await expect.element(field()).toHaveValue('');

	await userEvent.click(field());
	await expect.element(slot(0)).toHaveAttribute('data-caret', 'start');
	const caret = getComputedStyle(
		slots()[0].querySelector('.palta-code-input-placeholder')!,
		'::before'
	);
	expect(caret.content).toBe('""');
	expect(getComputedStyle(slots()[0]).outlineStyle).toBe('solid');
	await userEvent.keyboard('48');
	expect(placeholders()).toEqual(['', '', '0', '0', '0', '0']);
	expect(slots().map((slot) => slot.textContent!.trim())).toEqual(['4', '8', '0', '0', '0', '0']);
	await expect.element(field()).toHaveValue('48');
	await expect.element(bound()).toHaveTextContent('48');
	await userEvent.keyboard('2913');
	expect(placeholders()).toEqual(['', '', '', '', '', '']);

	await rerender({ value: '', placeholder: '1-2a3' });
	expect(placeholders()).toEqual(['1', '2', '3', '', '', '']);
	await rerender({ placeholder: undefined });
	expect(placeholders()).toEqual(['', '', '', '', '', '']);
	expect(control().hasAttribute('placeholder')).toBe(false);
});

test('the arrow keys move the caret one slot at a time, across groups too, and Shift selects slots', async () => {
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	await focusAt(2);
	await expect.element(slot(2)).toHaveAttribute('data-active');

	for (const index of [3, 4, 5]) {
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(slot(index)).toHaveAttribute('data-active');
	}
	for (const index of [4, 3]) {
		await userEvent.keyboard('{ArrowLeft}');
		await expect.element(slot(index)).toHaveAttribute('data-active');
	}

	await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
	await expect.element(slot(3)).toHaveAttribute('data-selected');
	await expect.element(slot(4)).toHaveAttribute('data-selected');
	expect(slots().filter((slot) => slot.hasAttribute('data-selected'))).toHaveLength(2);
	expect(slots().filter((slot) => slot.hasAttribute('data-active'))).toHaveLength(0);

	await userEvent.keyboard('{End}');
	await expect.element(slot(7)).toHaveAttribute('data-caret', 'end');
	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveValue('7K2M 9QA');
	await expect.element(slot(7)).toHaveAttribute('data-caret', 'center');
});

test('select all marks every slot, and a paste over it replaces the code', async () => {
	const onValueChange = vi.fn();
	await render(CodeInputHarness, { value: '7K2M9QAB', onValueChange });
	await userEvent.click(field());
	await userEvent.keyboard('{Control>}a{/Control}');

	await expect.element(slot(7)).toHaveAttribute('data-selected');
	expect(slots().every((slot) => slot.hasAttribute('data-selected'))).toBe(true);
	await paste('x4pd-77rt');
	await expect.element(field()).toHaveValue('X4PD 77RT');
	expect(onValueChange).toHaveBeenLastCalledWith('X4PD77RT');
	await expect.element(slot(7)).toHaveAttribute('data-caret', 'end');
});

test('with focus the slot the next character goes into has the focus ring and a caret; without, neither', async () => {
	await render(CodeInputHarness, { value: '7K' });
	const caret = () => getComputedStyle(slot(2).element(), '::after');

	expect(caret().content).toBe('none');
	expect(getComputedStyle(slot(2).element()).outlineStyle).toBe('none');

	await userEvent.click(field());
	await expect.element(slot(2)).toHaveAttribute('data-caret', 'center');
	expect(caret().content).toBe('""');
	expect(caret().animationName).not.toBe('none');
	expect(getComputedStyle(slot(2).element()).outlineStyle).toBe('solid');
	for (const index of [0, 1, 3]) expect(getComputedStyle(slots()[index]).outlineStyle).toBe('none');

	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	expect(caret().animationName).toBe('none');

	control().blur();
	expect(caret().content).toBe('none');
	expect(getComputedStyle(slot(2).element()).outlineStyle).toBe('none');
});

test('a disabled field takes no focus, and its hidden input is left out of the form', async () => {
	await render(CodeInputHarness, { value: '7K2M9QAB', disabled: true });
	await expect.element(field()).toBeDisabled();
	expect(box().querySelector<HTMLInputElement>('input[type="hidden"]')!.disabled).toBe(true);
});

test('class goes to the box and ref to the field', async () => {
	let ref: HTMLInputElement | null = null;
	await render(CodeInput, {
		length: 6,
		class: 'extra',
		'aria-label': 'Code',
		get ref() {
			return ref;
		},
		set ref(node) {
			ref = node;
		}
	});
	const input = page.getByRole('textbox', { name: 'Code' }).element();

	expect(ref).toBe(input);
	expect(input.closest('[data-slot="code-input"]')!.classList).toContain('extra');
	expect(input.dataset.slot).toBe('code-input-control');
});

test('empty, filled, invalid and disabled fields have no axe violations, contrast included, in every theme', async () => {
	const cases = [
		{},
		{ value: '7K2M9QAB' },
		{ value: '7K2M', error: 'The code was already used or has expired.' },
		{ value: '7K2M9QAB', disabled: true }
	];
	for (const theme of modifiers.theme.contexts) {
		for (const props of cases) {
			const { container, unmount } = await render(CodeInputHarness, { theme, ...props });
			const results = await axe.run(container);

			expect(results.violations).toEqual([]);
			// axe cannot measure one character, or the transparent text of the field over the slots,
			// so each character is measured on its slot here.
			const unmeasured = results.incomplete
				.filter((rule) => rule.id === 'color-contrast')
				.flatMap((rule) => rule.nodes)
				.filter((node) => !/palta-code-input-(char|control)/.test(node.html));
			expect(unmeasured).toEqual([]);
			if (!props.disabled)
				for (const char of box().querySelectorAll<HTMLElement>('.palta-code-input-char'))
					expect(contrast(char)).toBeGreaterThanOrEqual(4.5);
			await unmount();
		}
	}
});

test('in forced colors each slot of an invalid field draws a second 1px CanvasText line inside its edge', async (context) => {
	const system = await forcedColors(context);
	await render(CodeInputHarness, { error: 'Enter all 6 digits.' });

	for (const [index, node] of slots().entries()) {
		expect(outline(node), `slot ${index}`).toEqual(line(system('CanvasText'), '-2px'));
	}
});

test('in forced colors the slots of a disabled field have GrayText edges and characters', async (context) => {
	const system = await forcedColors(context);
	await render(CodeInputHarness, { value: '482913', disabled: true });

	for (const [index, node] of slots().entries()) {
		const style = getComputedStyle(node);
		expect.soft(style.borderTopColor, `slot ${index} edge`).toBe(system('GrayText'));
		expect.soft(style.color, `slot ${index} character`).toBe(system('GrayText'));
	}
});

test('in forced colors a hovered field turns the edge of its slots Highlight', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(CodeInputHarness);

	await userEvent.hover(page.elementLocator(box()));
	expect(box().matches(':hover')).toBe(true);
	for (const [index, node] of slots().entries()) {
		await Promise.all(transitions(node).map((transition) => transition.finished));
		expect(getComputedStyle(node).borderTopColor, `slot ${index}`).toBe(system('Highlight'));
	}
});

test('in forced colors the caret of a focused field is CanvasText in an empty slot, before a character or placeholder character, and after the last character', async (context) => {
	const system = await forcedColors(context);
	const { rerender } = await render(CodeInputHarness, { charset: 'digits', length: 6, group: 3 });
	const positions = [
		['an empty slot', { value: '12' }, 2, 'center', null, '::after'],
		['before a character', { value: '123' }, 1, 'start', '.palta-code-input-char', '::before'],
		[
			'before a placeholder character',
			{ value: '', placeholder: '000000' },
			0,
			'start',
			'.palta-code-input-placeholder',
			'::before'
		],
		['after the last character', { value: '123456' }, 5, 'end', '.palta-code-input-char', '::after']
	] as const;

	for (const [where, props, index, caret, part, pseudo] of positions) {
		await rerender({ placeholder: undefined, ...props });
		control().blur();
		if (caret === 'start' && part === '.palta-code-input-char') await focusAt(index);
		else control().focus();
		await expect.element(slot(index)).toHaveAttribute('data-caret', caret);
		const node = part ? slots()[index].querySelector(part) : slots()[index];
		if (!node) throw new Error(`slot ${index} has no ${part}`);
		const style = getComputedStyle(node, pseudo);
		expect(style.content, where).toBe('""');
		expect.soft(style.backgroundColor, where).toBe(system('CanvasText'));
	}
});

test('in forced colors a selected slot of a focused field is Highlight with HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	await userEvent.click(field());
	await userEvent.keyboard('{Control>}a{/Control}');
	await expect.element(slot(7)).toHaveAttribute('data-selected');

	for (const [index, node] of slots().entries()) {
		await Promise.all(transitions(node).map((transition) => transition.finished));
		const char = node.querySelector('.palta-code-input-char');
		if (!char) throw new Error(`slot ${index} has no character`);
		expect.soft(getComputedStyle(node).backgroundColor, `slot ${index}`).toBe(system('Highlight'));
		expect
			.soft(getComputedStyle(char).color, `slot ${index} character`)
			.toBe(system('HighlightText'));
	}
});

test('in forced colors the placeholder characters are GrayText', async (context) => {
	const system = await forcedColors(context);
	await render(CodeInputHarness, { charset: 'digits', length: 6, group: 3, placeholder: '000000' });

	for (const [index, node] of slots().entries()) {
		const placeholder = node.querySelector('.palta-code-input-placeholder');
		if (!placeholder) throw new Error(`slot ${index} has no placeholder character`);
		expect.soft(getComputedStyle(placeholder).color, `slot ${index}`).toBe(system('GrayText'));
	}
});

test('in forced colors every selected slot of an invalid field draws its inner line in HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(CodeInputHarness, { value: '7K2M9QAB', error: 'Enter a valid code.' });
	await userEvent.click(field());
	await userEvent.keyboard('{Control>}a{/Control}');
	await expect.element(slot(7)).toHaveAttribute('data-selected');

	for (const [index, node] of slots().entries()) {
		expect.soft(outline(node), `slot ${index}`).toEqual(line(system('HighlightText'), '-2px'));
	}
});

test('in forced colors the character of a selected slot shows on its Highlight fill', async (context) => {
	await forcedColors(context);
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	await userEvent.click(field());
	await userEvent.keyboard('{Control>}a{/Control}');
	await expect.element(slot(7)).toHaveAttribute('data-selected');

	// Chromium paints a Canvas backplate behind forced text, and its Canvas and HighlightText are
	// one color in both of its palettes, so a forced character shows no shape in its own box.
	for (const [index, node] of slots().entries()) {
		const char = node.querySelector<HTMLElement>('.palta-code-input-char');
		if (!char) throw new Error(`slot ${index} has no character`);
		expect.soft(await ink(char, 0), `slot ${index}`).toBeGreaterThan(0);
	}
});

test('in forced colors selecting slots and collapsing the selection change their fill, edge and character at once', async (context) => {
	await forcedColors(context);
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(false);
	expect(matchMedia('(prefers-reduced-motion: no-preference)').matches).toBe(true);
	await render(CodeInputHarness, { value: '7K2M9QAB' });
	// A long hover duration keeps any transition the selection starts running while the test reads.
	box().style.setProperty('--palta-duration-hover', '10s');

	await userEvent.click(field());
	await userEvent.keyboard('{Control>}a{/Control}');
	await expect.element(slot(7)).toHaveAttribute('data-selected');
	for (const [index, node] of slots().entries()) {
		expect.soft(transitions(node), `selected slot ${index}`).toEqual([]);
	}

	await userEvent.keyboard('{End}');
	await expect.element(slot(7)).not.toHaveAttribute('data-selected');
	for (const [index, node] of slots().entries()) {
		expect.soft(transitions(node), `slot ${index} after the selection collapses`).toEqual([]);
	}
});
