import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { expectNoAxe } from '../axe.test.utils.js';
import {
	allSides,
	focus,
	frames,
	hitsAround,
	messageNode,
	pasteText,
	slot
} from '../shared.test.utils.js';
import { contentBox, forcedColors, rect, transitions } from '../style.test.utils.js';
import TagInputHarness from './TagInputHarness.test.svelte';
import TagInputLayoutHarness from './TagInputLayoutHarness.test.svelte';

const field = (name = 'Labels') => page.getByRole('textbox', { name, exact: true });
const control = (name?: string) => field(name).element() as HTMLInputElement;
const remove = (word: string) => page.getByRole('button', { name: `Remove ${word}`, exact: true });
const box = (name: string) => {
	const node = control(name).closest<HTMLElement>('[data-slot="tag-input"]');
	if (!node) throw new Error('the field is not in a tag input box');
	return node;
};

/** The first element in `parent` that matches `selector`; throws when there is none. */
function part(parent: ParentNode, selector: string) {
	const node = parent.querySelector<HTMLElement>(selector);
	if (!node) throw new Error(`nothing matches ${selector}`);
	return node;
}

/** The words the chips that stay show, in order, leaving out chips that fade out. */
const words = () =>
	[
		...document.querySelectorAll(
			'[data-slot="tag-input-tag"]:not([data-leaving]) [data-slot="tag-input-text"]'
		)
	].map((node) => node.textContent?.trim() ?? '');
/** The value the harness has bound. */
const bound = () => JSON.parse(page.getByTestId('value').element().textContent || 'null');

/** Expects the chips to show these words and the bound value to hold them. */
async function expectWords(expected: string[]) {
	await expect.poll(words).toEqual(expected);
	expect(bound()).toEqual(expected);
}

const status = () => slot('tag-input-status');
const said = () => status().textContent?.trim() ?? '';
const message = () => messageNode(status());

/** Pastes `text` into the field from the clipboard, as the browser does. */
const paste = (text: string) => pasteText(text, () => control().focus());

/**
 * Records, from now until the test ends, whether each keydown of `key` was prevented once it
 * reached the window, after the component's listeners.
 */
function recordPrevented(key: string) {
	const prevented: boolean[] = [];
	const record = (event: KeyboardEvent) => {
		if (event.key === key) prevented.push(event.defaultPrevented);
	};
	window.addEventListener('keydown', record);
	onTestFinished(() => window.removeEventListener('keydown', record));
	return prevented;
}

/** Dispatches a keydown on `target` and returns false when a listener prevented it. */
const keydown = (target: Element, init: KeyboardEventInit) =>
	target.dispatchEvent(
		new KeyboardEvent('keydown', { bubbles: true, cancelable: true, composed: true, ...init })
	);

test('Enter adds the typed text and empties the field without submitting the form; in an empty field it submits', async () => {
	const onsubmit = vi.fn();
	await render(TagInputHarness, { onsubmit });
	await userEvent.click(field());

	await userEvent.keyboard('frontend{Enter}');
	await expectWords(['frontend']);
	await expect.element(field()).toHaveValue('');
	expect(onsubmit).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onsubmit.mock.calls.length).toBe(1);
});

test('a held Enter adds the typed word once, and its repeats in the emptied field are prevented and submit nothing', async () => {
	const onsubmit = vi.fn();
	const onValueChange = vi.fn();
	const prevented = recordPrevented('Enter');
	await render(TagInputHarness, { onsubmit, onValueChange });
	await userEvent.click(field());

	await userEvent.keyboard('frontend{Enter>3/}');
	await expectWords(['frontend']);
	await expect.element(field()).toHaveValue('');
	await frames(2);
	expect(onValueChange).toHaveBeenCalledOnce();
	expect(onsubmit).not.toHaveBeenCalled();
	expect(prevented).toEqual([true, true, true]);
});

test('a blur while the field is still the active element, as when the window loses focus, adds nothing and keeps the text', async () => {
	await render(TagInputHarness);
	await userEvent.click(field());
	await userEvent.keyboard('frontend');

	control().dispatchEvent(new FocusEvent('blur'));
	await expect.element(field()).toHaveValue('frontend');
});

test('a typed comma adds the word before it and empties the field', async () => {
	await render(TagInputHarness);
	await userEvent.click(field());

	await userEvent.keyboard('frontend,');
	await expectWords(['frontend']);
	await expect.element(field()).toHaveValue('');
});

test('normalize maps each part; empty results and duplicates are dropped, and an add of nothing calls and announces nothing', async () => {
	const onValueChange = vi.fn();
	await render(TagInputHarness, {
		normalize: (text: string) => text.trim().toLowerCase(),
		onValueChange
	});
	await userEvent.click(field());

	await paste(' Frontend , ,FRONTEND,Backend,');
	await expectWords(['frontend', 'backend']);
	await expect.element(field()).toHaveValue('');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['frontend', 'backend']);
	await expect.poll(said).toBe('Added frontend and backend');
	const announced = message();

	await userEvent.keyboard('BACKEND{Enter}');
	await expect.element(field()).toHaveValue('');
	await expectWords(['frontend', 'backend']);
	expect(onValueChange).toHaveBeenCalledOnce();
	expect(message()).toBe(announced);
});

test('onValueChange gets a new array once per edit, never for a value set from outside, and [] after the last removal', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(TagInputHarness, { value: ['frontend'], onValueChange });

	await rerender({ value: ['frontend', 'backend'] });
	await expect.poll(words).toEqual(['frontend', 'backend']);
	expect(onValueChange).not.toHaveBeenCalled();

	await userEvent.click(field());
	await userEvent.keyboard('docs{Enter}');
	await expectWords(['frontend', 'backend', 'docs']);
	expect(onValueChange).toHaveBeenCalledOnce();
	const added = onValueChange.mock.calls[0][0];

	await userEvent.keyboard('{Backspace}');
	await expectWords(['frontend', 'backend']);
	expect(onValueChange).toHaveBeenCalledTimes(2);
	expect(added).toEqual(['frontend', 'backend', 'docs']);

	await userEvent.keyboard('{Backspace}{Backspace}');
	await expectWords([]);
	expect(onValueChange).toHaveBeenLastCalledWith([]);
});

test('the arrow keys move from an empty field to the last chip, between chips and past the last back to the field, mirrored right to left', async () => {
	const value = ['frontend', 'backend', 'docs'];
	for (const dir of ['ltr', 'rtl'] as const) {
		const [back, forward] =
			dir === 'ltr' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
		const { unmount } = await render(TagInputHarness, { dir, value });
		await userEvent.click(field());

		await userEvent.keyboard(`{${forward}}`);
		await expect.element(field()).toHaveFocus();
		expect(keydown(control(), { key: back, code: back, altKey: true }), 'Alt').toBe(true);
		await expect.element(field()).toHaveFocus();

		await userEvent.keyboard(`{${back}}`);
		await expect.element(remove('docs')).toHaveFocus();
		expect(keydown(remove('docs').element(), { key: back, code: back, ctrlKey: true })).toBe(true);
		await expect.element(remove('docs')).toHaveFocus();
		await userEvent.keyboard(`{${back}}{${back}}`);
		await expect.element(remove('frontend')).toHaveFocus();

		const prevented = recordPrevented(back);
		await userEvent.keyboard(`{${back}}`);
		await expect.element(remove('frontend')).toHaveFocus();
		expect(prevented, 'the arrow at the first chip').toEqual([true]);

		await userEvent.keyboard(`{${forward}}`);
		await expect.element(remove('backend')).toHaveFocus();
		await userEvent.keyboard(`{${forward}}{${forward}}`);
		await expect.element(field()).toHaveFocus();

		await userEvent.keyboard(`x{${back}}`);
		await expect.element(field()).toHaveFocus();
		await expect.element(field()).toHaveValue('x');
		await expectWords(value);
		await unmount();
	}
});

test('Backspace and Delete on a chip remove it; Backspace focuses the previous chip, else the next, else the field; Delete the next, else the field', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend', 'docs', 'design', 'urgent'] });

	focus(remove('docs'));
	await userEvent.keyboard('{Delete}');
	await expectWords(['frontend', 'backend', 'design', 'urgent']);
	await expect.element(remove('design')).toHaveFocus();

	await userEvent.keyboard('{Backspace}');
	await expectWords(['frontend', 'backend', 'urgent']);
	await expect.element(remove('backend')).toHaveFocus();

	await userEvent.keyboard('{ArrowLeft}{Backspace}');
	await expectWords(['backend', 'urgent']);
	await expect.element(remove('backend')).toHaveFocus();

	await userEvent.keyboard('{ArrowRight}{Delete}');
	await expectWords(['backend']);
	await expect.element(field()).toHaveFocus();

	await userEvent.keyboard('{ArrowLeft}{Backspace}');
	await expectWords([]);
	await expect.element(field()).toHaveFocus();
});

test('a held Backspace or Delete on a chip removes one chip', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend', 'docs', 'design'] });

	focus(remove('docs'));
	await userEvent.keyboard('{Backspace>3/}');
	await expectWords(['frontend', 'backend', 'design']);
	await expect.element(remove('backend')).toHaveFocus();

	await userEvent.keyboard('{Delete>3/}');
	await expectWords(['frontend', 'design']);
	await expect.element(remove('design')).toHaveFocus();
});

test('the fill and color of a remove button transition as the pointer comes over it', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend'] });
	await userEvent.hover(field());

	await userEvent.hover(remove('backend'));
	await expect
		.poll(() => transitions(remove('backend').element()).map((t) => t.transitionProperty))
		.toEqual(expect.arrayContaining(['background-color', 'color']));
});

test('a remove button takes the pointer 4px past each side: 24px each way, without changing its size', async () => {
	await render(TagInputHarness, { value: ['frontend', 'api'] });
	const button = remove('frontend').element();

	expect(rect(button).height).toBe(16);
	expect(hitsAround(button, 3), '3px out').toEqual(allSides(true));
	expect(hitsAround(button, 5), '5px out').toEqual(allSides(false));
});

test('Enter or Space on a remove button removes its chip and focuses the field', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend', 'docs'] });

	focus(remove('backend'));
	await userEvent.keyboard('{Enter}');
	await expectWords(['frontend', 'docs']);
	await expect.element(field()).toHaveFocus();

	focus(remove('docs'));
	await userEvent.keyboard(' ');
	await expectWords(['frontend']);
	await expect.element(field()).toHaveFocus();
});

test('first in a modal dialog, with words, the field takes the focus the dialog gives when it opens, and Shift+Tab from a chip comes back to it', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend'], inDialog: true });
	await expect.element(page.getByRole('dialog', { name: 'Edit labels' })).toBeVisible();
	await expect.element(field()).toHaveFocus();

	focus(remove('backend'));
	await userEvent.tab({ shift: true });
	await expect.element(field()).toHaveFocus();
});

// Chromium fires blur on a focused field that the unmount takes out of the page; Firefox and
// WebKit fire nothing, so only Chromium can fail this.
test('unmounting the field with typed text in it adds nothing', async () => {
	const onValueChange = vi.fn();
	const { unmount } = await render(TagInputHarness, { onValueChange });
	await userEvent.click(field());
	await userEvent.keyboard('frontend');
	await expect.element(field()).toHaveFocus();

	await unmount();
	await frames(2);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('the words there when the field first renders show at once, with no animation that takes time', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend'] });
	const node = box('Labels');

	const timed = node
		.getAnimations({ subtree: true })
		.filter((a) => Number(a.effect?.getComputedTiming().duration) > 1);
	expect(timed).toEqual([]);
	for (const chip of node.querySelectorAll('[data-slot="tag-input-tag"]'))
		expect(getComputedStyle(chip).opacity).toBe('1');
});

test('the chips are a list with an item per word; the field turns off autocomplete, spellcheck, autocapitalize and autocorrect, and shows its placeholder only while empty', async () => {
	const { rerender } = await render(TagInputHarness, { value: ['frontend', 'backend'] });
	const list = page.getByRole('list');

	await expect.element(list).toHaveAttribute('data-slot', 'tag-input-list');
	await expect.element(list).toHaveAttribute('role', 'list');
	expect(list.getByRole('listitem').all()).toHaveLength(2);
	const attributes = {
		autocomplete: 'off',
		spellcheck: 'false',
		autocapitalize: 'off',
		autocorrect: 'off'
	};
	for (const [name, value] of Object.entries(attributes))
		await expect.element(field()).toHaveAttribute(name, value);
	await expect.element(field()).not.toHaveAttribute('placeholder');

	await rerender({ value: [] });
	await expect.element(field()).toHaveAttribute('placeholder', 'Add a label');
	await expect.element(page.getByRole('list')).not.toBeInTheDocument();
});

test('in a Field the field takes aria-invalid, and aria-required in place of required', async () => {
	await render(TagInputHarness, {
		error: 'Use fewer labels.',
		required: true
	});

	await expect.element(field()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(field()).toHaveAttribute('aria-required', 'true');
	expect(control().required).toBe(false);
});

test("while there are chips the field's description starts with the list-formatted words, followed by the Field's description and error", async () => {
	await render(TagInputHarness, {
		value: ['frontend', 'backend'],
		description: 'Lowercase words.',
		error: 'Use fewer labels.'
	});
	const ids = () => control().getAttribute('aria-describedby')?.split(/\s+/) ?? [];
	const text = (id: string) => document.getElementById(id)?.textContent?.trim();
	const [wordsId, ...consumer] = ids();

	expect(document.getElementById(wordsId)?.hidden).toBe(true);
	expect(text(wordsId)).toBe('frontend and backend');
	expect(consumer.map(text)).toEqual([
		expect.stringContaining('Lowercase words.'),
		expect.stringContaining('Use fewer labels.')
	]);

	await userEvent.click(field());
	await userEvent.keyboard('docs{Enter}');
	await expect.poll(() => text(wordsId)).toBe('frontend, backend, and docs');
	expect(ids()).toEqual([wordsId, ...consumer]);

	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}');
	await expectWords([]);
	expect(ids()).toEqual(consumer);
});

test('the status reads the added words list-formatted in the Config locale and the removed word, from the Config messages, in a new text node each time', async () => {
	const { rerender } = await render(TagInputHarness, {
		value: ['frontend'],
		locale: 'es',
		messages: {
			removeTag: 'Quitar {tag}',
			tagsAdded: 'Añadidas {tags}',
			tagRemoved: 'Quitada {tag}'
		}
	});

	expect(status().getAttribute('role')).toBe('status');
	expect(said()).toBe('');
	await expect
		.element(page.getByRole('button', { name: 'Quitar frontend', exact: true }))
		.toBeInTheDocument();

	await userEvent.click(field());
	await paste('backend, docs, design,');
	await expectWords(['frontend', 'backend', 'docs', 'design']);
	await expect.poll(said).toBe('Añadidas backend, docs y design');

	await userEvent.keyboard('{Backspace}');
	await expect.poll(said).toBe('Quitada design');
	const first = message();

	await rerender({ value: ['frontend', 'backend', 'docs', 'design'] });
	await expect.poll(words).toEqual(['frontend', 'backend', 'docs', 'design']);
	expect(message()).toBe(first);

	await userEvent.keyboard('{Backspace}');
	await expectWords(['frontend', 'backend', 'docs']);
	await expect.poll(said).toBe('Quitada design');
	expect(message()).not.toBe(first);
});

test('nothing is split or added while an input method composes; its end runs the comma check, and keys that end it add nothing', async () => {
	const onValueChange = vi.fn();
	await render(TagInputHarness, { onValueChange });
	await userEvent.click(field());
	const input = control();

	input.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }));
	input.value = 'frontend,back';
	input.dispatchEvent(
		new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true })
	);
	expect(input.value).toBe('frontend,back');
	expect(onValueChange).not.toHaveBeenCalled();

	input.dispatchEvent(new CompositionEvent('compositionend', { data: 'back' }));
	await expectWords(['frontend']);
	expect(input.value).toBe('back');

	// WebKit sends one more input after compositionend, and Safari the Enter that ended it.
	input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromComposition' }));
	for (const as of ['safari', 'composing'] as const) {
		expect(composingKeydown(input, 'Enter', as).defaultPrevented, as).toBe(false);
	}
	expect(input.value).toBe('back');
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['frontend']);
});

test('disabled, the field and every remove button are disabled', async () => {
	await render(TagInputHarness, { value: ['frontend', 'backend'], disabled: true });

	await expect.element(field()).toBeDisabled();
	for (const word of ['frontend', 'backend']) await expect.element(remove(word)).toBeDisabled();
});

test('a value with duplicates from outside shows each word once, warns, is not written back, and the next edit hands out the words once', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	onTestFinished(() => warn.mockRestore());
	const onValueChange = vi.fn();
	await render(TagInputHarness, { value: ['frontend', 'backend', 'frontend'], onValueChange });

	expect(words()).toEqual(['frontend', 'backend']);
	expect(warn).toHaveBeenCalledWith(expect.stringMatching(/TagInput/));
	expect(bound()).toEqual(['frontend', 'backend', 'frontend']);

	await userEvent.click(field());
	await userEvent.keyboard('docs{Enter}');
	await expectWords(['frontend', 'backend', 'docs']);
	expect(onValueChange).toHaveBeenCalledExactlyOnceWith(['frontend', 'backend', 'docs']);
});

test("a consumer's onkeydown runs, and its preventDefault on Enter does not stop the add", async () => {
	const keys: string[] = [];
	await render(TagInputHarness, {
		onkeydown: (event: KeyboardEvent) => {
			keys.push(event.key);
			if (event.key === 'Enter') event.preventDefault();
		}
	});
	await userEvent.click(field());

	await userEvent.keyboard('frontend{Enter}');
	await expectWords(['frontend']);
	expect(keys).toContain('Enter');
});

test('Enter with Ctrl or Meta adds the text without preventing the key; with Shift it is a plain Enter', async () => {
	const prevented = recordPrevented('Enter');
	await render(TagInputHarness);
	await userEvent.click(field());

	await userEvent.keyboard('frontend{Control>}{Enter}{/Control}');
	await expectWords(['frontend']);
	await expect.element(field()).toHaveValue('');
	await userEvent.keyboard('backend{Meta>}{Enter}{/Meta}');
	await expectWords(['frontend', 'backend']);
	await userEvent.keyboard('docs{Shift>}{Enter}{/Shift}');
	await expectWords(['frontend', 'backend', 'docs']);
	expect(prevented).toEqual([false, false, true]);
});

test('each size is as tall as the Button of that size, empty and with a line of chips', async () => {
	for (const value of [[], ['frontend', 'backend']]) {
		const { unmount } = await render(TagInputLayoutHarness, { value });
		for (const name of ['Small', 'Medium']) {
			const node = box(`${name} labels`);
			const button = page.getByRole('button', { name: `${name} button` }).element();
			expect(rect(node).height, `${name} with ${value.length} chips`).toBeCloseTo(
				rect(button).height,
				1
			);
		}
		await unmount();
	}
});

test('chips that need more than a line grow the box and put the field on a line of its own, out to the end of the box', async () => {
	await render(TagInputLayoutHarness);
	const node = box('Many labels');
	const chips = [...node.querySelectorAll('[data-slot="tag-input-tag"]')];
	const input = control('Many labels');
	const button = page.getByRole('button', { name: 'Medium button' }).element();

	expect(rect(node).height).toBeGreaterThan(rect(button).height);
	expect(rect(input).top).toBeGreaterThanOrEqual(
		Math.max(...chips.map((chip) => rect(chip).bottom))
	);
	expect(Math.abs(rect(input).right - contentBox(node).right)).toBeLessThan(0.5);
});

test('a long word is cut with an ellipsis inside its chip, and the chip and the box stay inside their column', async () => {
	await render(TagInputLayoutHarness);
	const node = box('Many labels');
	const chip = [...node.querySelectorAll('[data-slot="tag-input-tag"]')].find((item) =>
		item.textContent?.includes('needs-review')
	);
	if (!chip) throw new Error('no chip holds the long word');
	const badge = part(chip, '[data-slot="badge"]');
	const text = part(chip, '[data-slot="tag-input-text"]');
	const button = part(chip, '[data-slot="tag-input-remove"]');
	const inner = contentBox(node);

	expect(rect(badge).left).toBeGreaterThanOrEqual(inner.left - 0.5);
	expect(rect(badge).right).toBeLessThanOrEqual(inner.right + 0.5);
	expect(rect(button).right).toBeLessThanOrEqual(rect(badge).right + 0.5);
	expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
	expect(getComputedStyle(text).textOverflow).toBe('ellipsis');
	expect(rect(node).right).toBeLessThanOrEqual(rect(page.getByTestId('column').element()).right);
});

test('empty, with chips, invalid, disabled and with a chip focused, the field has no axe violations, contrast included, in every theme', async () => {
	const value = ['frontend', 'backend'];
	await expectNoAxe(
		TagInputHarness,
		[{}, { value }, { value, error: 'Use fewer labels.' }, { value, disabled: true }],
		{ contrast: true }
	);
	await expectNoAxe(TagInputHarness, [{ value }], {
		contrast: true,
		prepare: () => focus(remove('backend'))
	});
});

test('in forced colors the chips of a disabled field have GrayText text and edges', async (context) => {
	const system = await forcedColors(context);
	await render(TagInputHarness, { value: ['frontend', 'backend'], disabled: true });
	const chips = [...document.querySelectorAll<HTMLElement>('.palta-chip > .palta-badge')];

	expect(chips.length).toBeGreaterThan(0);
	for (const chip of chips) {
		const text = chip.querySelector('.palta-chip-text')!;
		expect.soft(getComputedStyle(text).color, `${text.textContent} text`).toBe(system('GrayText'));
		expect
			.soft(getComputedStyle(chip).outlineColor, `${text.textContent} edge`)
			.toBe(system('GrayText'));
	}
});

test('in forced colors the placeholder is GrayText, also when disabled, and hidden while a chip is in the box', async (context) => {
	const system = await forcedColors(context);
	const { rerender, unmount } = await render(TagInputHarness);
	const placeholder = () => getComputedStyle(control(), '::placeholder');

	await expect.element(field()).toHaveAttribute('placeholder', 'Add a label');
	expect.soft(placeholder().color, 'enabled').toBe(system('GrayText'));
	await rerender({ disabled: true });
	expect.soft(placeholder().color, 'disabled').toBe(system('GrayText'));
	await unmount();

	// The field has no placeholder while it holds a tag, and Chromium computes no ::placeholder
	// style without one. The placeholder comes back while the last chip leaves, with the chip still
	// in the box; the attribute set here gives that state. A fresh render skips the fade.
	await render(TagInputHarness, { value: ['frontend'] });
	control().setAttribute('placeholder', 'Add a label');
	expect.soft(placeholder().opacity, 'with a tag').toBe('0');
});
