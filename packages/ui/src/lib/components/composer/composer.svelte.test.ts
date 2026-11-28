import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ComposerValue, LabelValue } from '../../index.js';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { frames, parkMouse, slot, wait } from '../shared.test.utils.js';
import { forcedColors, settle } from '../style.test.utils.js';
import ComposerHarness, { fileLabels, type PickerItem } from './ComposerHarness.test.svelte';

const editable = () => page.getByRole('textbox', { name: 'Message' });
const box = () => editable().element() as HTMLElement;
const listbox = () => page.getByRole('listbox', { name: 'Suggestions' });
const option = (name: string) => page.getByRole('option', { name, exact: true });
const send = () => page.getByRole('button', { name: 'Send', exact: true });
const status = () => slot('composer-status');

/** The Label of the label with this id, inside the editor. */
const labelOf = (id: string) =>
	document
		.querySelector(`[data-label-id="${id}"]`)
		?.querySelector<HTMLElement>('[data-slot="label"]') ?? null;

const value = (...pieces: ComposerValue['pieces']): ComposerValue => ({ version: 1, pieces });
const mention = (id = 'm1'): LabelValue => ({
	type: 'label',
	id,
	kind: 'mention',
	text: '@ana',
	data: { user: 'u-ana' }
});
const link: LabelValue = {
	type: 'label',
	id: 'k1',
	kind: 'link',
	text: 'the guide',
	href: 'https://example.com/guide'
};
const file = (id: string, text = 'notes.txt'): LabelValue => ({
	type: 'label',
	id,
	kind: 'file',
	text
});
/** A file label with any id, as the composer gives one to a label inserted without an id. */
const anyFile = (text: string) => ({ ...file('', text), id: expect.any(String) });
const anyMention = () => ({ ...mention(), id: expect.any(String) });
const isLabel = (piece: ComposerValue['pieces'][number]): piece is LabelValue =>
	typeof piece !== 'string';

const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const keys = (text: string) => userEvent.keyboard(text);
const undo = () => keys(`{${mod}>}z{/${mod}}`);
const redo = () => keys(`{${mod}>}{Shift>}z{/Shift}{/${mod}}`);
const selectAll = () => keys(`{${mod}>}a{/${mod}}`);
const right = (count: number) => keys('{ArrowRight}'.repeat(count));
const left = (count: number) => keys('{ArrowLeft}'.repeat(count));
/**
 * Waits for the editor to read a caret the keyboard moved: Firefox reports it through a later
 * selectionchange, and a command called before that sees the old selection.
 */
const selectionRead = () => frames(2);
/**
 * Focuses the editable with a click. A programmatic focus lets prosemirror-view put back its own
 * selection for 200 ms, which would undo the caret keys a test presses right after it.
 */
const clickEditable = () => userEvent.click(editable());
/** Puts the caret at the end of the value, which ends in text. */
const toEnd = () => keys(`{${mod}>}{End}{/${mod}}`);

/**
 * Expects the edits since `start` to have run inside prosemirror-history's 500 ms group delay, so
 * history would have merged them unless the composer closed the group between them.
 */
const withinGroupDelay = (start: number) =>
	expect(performance.now() - start, 'the edits ran inside one undo group delay').toBeLessThan(500);

const png = () => new File(['png'], 'screenshot.png', { type: 'image/png' });
const pdf = () => new File(['pdf'], 'invoice.pdf', { type: 'application/pdf' });
const log = () => new File(['log'], 'build.log', { type: 'text/plain' });

function transfer(...items: (File | string)[]) {
	const data = new DataTransfer();
	for (const item of items) {
		if (typeof item === 'string') data.setData('text/plain', item);
		else data.items.add(item);
	}
	return data;
}

/** Dispatches a clipboard event that carries `data` at the target, and returns it. */
function clipboard(type: 'copy' | 'cut' | 'paste', target: Element, data: DataTransfer) {
	const event = new ClipboardEvent(type, { bubbles: true, cancelable: true, clipboardData: data });
	// Firefox leaves the files out of the clipboardData of a constructed ClipboardEvent.
	if (event.clipboardData !== data) Object.defineProperty(event, 'clipboardData', { value: data });
	target.dispatchEvent(event);
	return event;
}

/** Dispatches a drop of `data` at a point of the viewport, and returns the event. */
function drop(target: Element, data: DataTransfer, at: { x: number; y: number }) {
	const event = new DragEvent('drop', {
		bubbles: true,
		cancelable: true,
		dataTransfer: data,
		clientX: at.x,
		clientY: at.y
	});
	target.dispatchEvent(event);
	return event;
}

/** A point just inside the end of the first match of `text` in the editable. */
function pointAfter(text: string) {
	const walker = document.createTreeWalker(box(), NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const index = node.textContent?.indexOf(text) ?? -1;
		if (index < 0) continue;
		const range = document.createRange();
		range.setStart(node, index + text.length - 1);
		range.setEnd(node, index + text.length);
		const rect = range.getBoundingClientRect();
		return { x: rect.right - 1, y: rect.top + rect.height / 2 };
	}
	throw new Error(`"${text}" is not in the editable`);
}

/** The names of the files of each call of a callback. */
const names = (callback: { mock: { calls: File[][][] } }) =>
	callback.mock.calls.map(([files]) => files.map((f) => f.name));

/** Counts, from now on, the changes to the status region that leave `text` in it. */
function countAnnouncements(text: string) {
	let count = 0;
	const observer = new MutationObserver(() => {
		if (status().textContent?.trim() === text) count++;
	});
	observer.observe(status(), { childList: true, characterData: true, subtree: true });
	return () => {
		observer.takeRecords();
		return count;
	};
}

/** Whether the option is the highlighted one: the editable's active descendant. */
async function highlighted(name: string) {
	await expect
		.element(editable())
		.toHaveAttribute('aria-activedescendant', option(name).element().id);
	await expect.element(option(name)).toHaveAttribute('data-highlighted', '');
}

const height = (el: Element) => el.getBoundingClientRect().height;

afterEach(async () => {
	vi.restoreAllMocks();
	await parkMouse();
});

test('the editable is a named multiline textbox for a list popup, with the placeholder while empty', async () => {
	const { component } = await render(ComposerHarness);
	const before = () => getComputedStyle(box().querySelector('p')!, '::before').content;

	expect(box().dataset.slot).toBe('composer-editable');
	expect(box().closest('[data-slot="composer-input"]')).not.toBeNull();
	await expect.element(editable()).toHaveAttribute('aria-multiline', 'true');
	await expect.element(editable()).toHaveAttribute('aria-autocomplete', 'list');
	await expect.element(editable()).toHaveAttribute('aria-haspopup', 'listbox');
	await expect.element(editable()).toHaveAttribute('aria-placeholder', 'Write a message');
	await expect.element(editable()).not.toHaveAttribute('aria-controls');
	expect(slot('composer').hasAttribute('data-empty')).toBe(true);
	expect(before()).toContain('Write a message');

	await userEvent.click(editable());
	await expect.element(editable()).toHaveAttribute('enterkeyhint', 'send');
	await keys('a');
	await expect.poll(() => component.current()).toEqual(value('a'));
	expect(slot('composer').hasAttribute('data-empty')).toBe(false);
	expect(before()).not.toContain('Write a message');
});

test('focus() moves focus into the editable', async () => {
	const { component } = await render(ComposerHarness, { value: value('hi') });
	await userEvent.click(page.getByRole('textbox', { name: 'Start' }));

	component.focus();
	await expect.element(editable()).toHaveFocus();
});

test('the editable takes its direction from Config', async () => {
	await render(ComposerHarness, { dir: 'rtl' });
	expect(getComputedStyle(box()).direction).toBe('rtl');
});

test('a value round-trips through the document in normal form, every label field kept', async () => {
	const { component, rerender } = await render(ComposerHarness);
	const rich = {
		...mention(),
		data: { user: 'u-ana', tags: ['a', { deep: true }], n: 2, x: null }
	};
	await rerender({
		value: value('Hi', ' ', '', rich, ' read\r\n', link, ' and ', file('f1'), ' end')
	});

	await clickEditable();
	await toEnd();
	await keys('!');
	await expect
		.poll(() => component.current())
		.toEqual(value('Hi ', rich, ' read\n', link, ' and ', file('f1'), ' end!'));
});

test('onValueChange reports edits by the user and by commands, never a value the app sets', async () => {
	const onValueChange = vi.fn();
	const { component, rerender } = await render(ComposerHarness, { onValueChange });

	await rerender({ value: value('Hi') });
	expect(onValueChange).not.toHaveBeenCalled();

	await clickEditable();
	await toEnd();
	await keys('!');
	await expect.poll(() => onValueChange.mock.lastCall?.[0]).toEqual(value('Hi!'));
	const typed = onValueChange.mock.calls.length;

	component.insertLabel({ id: 'm1', kind: 'mention', text: '@ana', data: { user: 'u-ana' } });
	await expect.poll(() => onValueChange.mock.calls.length).toBe(typed + 1);
	expect(onValueChange.mock.lastCall?.[0]).toEqual(value('Hi!', mention(), ' '));

	await rerender({ value: value('Reset') });
	await frames(2);
	expect(onValueChange).toHaveBeenCalledTimes(typed + 1);
	expect(component.current()).toEqual(value('Reset'));
});

test('insertLabel gives labels without an id distinct ids outside a secure context', async () => {
	vi.spyOn(crypto, 'randomUUID').mockImplementation(() => {
		throw new Error('randomUUID needs a secure context');
	});
	const { component } = await render(ComposerHarness);

	const ids = component.insertLabel(
		{ kind: 'mention', text: '@ana' },
		{ kind: 'mention', text: '@ben' },
		{ id: 'given', kind: 'file', text: 'notes.txt' }
	);
	expect(ids).toHaveLength(3);
	expect(ids[2]).toBe('given');
	expect(ids[0]).not.toBe(ids[1]);
	await expect
		.poll(() =>
			component
				.current()
				?.pieces.filter(isLabel)
				.map((label) => label.id)
		)
		.toEqual(ids);
});

test('a label insert is its own undo step, apart from the typing before and after it', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();

	const start = performance.now();
	await keys('ab');
	await expect.poll(() => component.current()).toEqual(value('ab'));
	component.insertLabel({ id: 'm1', kind: 'mention', text: '@ana', data: { user: 'u-ana' } });
	await keys('cd');
	await expect.poll(() => component.current()).toEqual(value('ab', mention(), ' cd'));
	withinGroupDelay(start);

	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab', mention(), ' '));
	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab'));
	await undo();
	await expect.poll(() => component.current()).toEqual(value());
});

test('Backspace removes a whole label in one undo step, apart from the deletes and typing around it', async () => {
	const { component, rerender } = await render(ComposerHarness);
	await rerender({ value: value('ab ', mention(), ' cd') });
	await clickEditable();
	await toEnd();

	const start = performance.now();
	await keys('{Backspace}{Backspace}{Backspace}');
	await expect.poll(() => component.current()).toEqual(value('ab ', mention()));
	await keys('{Backspace}');
	await expect.poll(() => component.current()).toEqual(value('ab '));
	await keys('x');
	await expect.poll(() => component.current()).toEqual(value('ab x'));
	withinGroupDelay(start);

	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab '));
	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab ', mention()));
	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab ', mention(), ' cd'));
});

test('removeLabel is its own undo step, apart from the typing around it', async () => {
	const { component, rerender } = await render(ComposerHarness);
	await rerender({ value: value('ab', mention(), ' ') });
	await clickEditable();
	await toEnd();

	const start = performance.now();
	await keys('x');
	await expect.poll(() => component.current()).toEqual(value('ab', mention(), ' x'));
	component.removeLabel('m1');
	await keys('y');
	await expect.poll(() => component.current()).toEqual(value('ab xy'));
	withinGroupDelay(start);

	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab x'));
	await undo();
	await expect.poll(() => component.current()).toEqual(value('ab', mention(), ' x'));
});

test('a value set by the app replaces the document and its undo history; the same value set back changes nothing', async () => {
	const { component, rerender } = await render(ComposerHarness);
	await clickEditable();
	await keys('ab');
	await expect.poll(() => component.current()).toEqual(value('ab'));

	await rerender({ value: structuredClone(component.current()) });
	await undo();
	await expect
		.poll(() => component.current(), { message: 'the typing is still in the history' })
		.toEqual(value());

	await keys('ab');
	await rerender({ value: value('xyz') });
	await undo();
	await frames(2);
	expect(component.current()).toEqual(value('xyz'));
	await keys('!');
	await expect
		.poll(() => component.current(), { message: 'the caret is at the end' })
		.toEqual(value('xyz!'));

	component.clear();
	await expect.poll(() => component.current()).toEqual(value());
	await undo();
	await frames(2);
	expect(component.current()).toEqual(value());
});

test('a value the app sets that fails the label rules fails again when set again', async () => {
	const { rerender } = await render(ComposerHarness, { value: value('Hi') });
	const bad = () => value('Hi ', { ...link, href: 'javascript:alert(1)' });

	await expect(rerender({ value: bad() })).rejects.toThrow(RangeError);
	await expect(rerender({ value: bad() })).rejects.toThrow(RangeError);
	// The bound value holds what the app set; the document is what the editable shows.
	expect(box().textContent).toBe('Hi');
});

test('an inserted label is followed by a space unless whitespace or a line break follows it', async () => {
	const { component, rerender } = await render(ComposerHarness);
	const ana = { id: 'm1', kind: 'mention', text: '@ana', data: { user: 'u-ana' } };
	await clickEditable();

	await rerender({ value: value('hello') });
	await keys('{Home}');
	await right(2);
	await selectionRead();
	component.insertLabel(ana);
	await expect.poll(() => component.current()).toEqual(value('he', mention(), ' llo'));

	await rerender({ value: value('hello world') });
	await keys('{Home}');
	await right(5);
	await selectionRead();
	component.insertLabel(ana);
	await expect.poll(() => component.current()).toEqual(value('hello', mention(), ' world'));

	await rerender({ value: value('ab\ncd') });
	await keys(`{${mod}>}{Home}{/${mod}}`);
	await right(2);
	await selectionRead();
	component.insertLabel(ana);
	await expect.poll(() => component.current()).toEqual(value('ab', mention(), '\ncd'));

	await rerender({ value: value('x') });
	component.insertLabel(ana, { id: 'f1', kind: 'file', text: 'notes.txt' });
	await expect.poll(() => component.current()).toEqual(value('x', mention(), ' ', file('f1'), ' '));
});

test('insertLabel and updateLabel throw a RangeError for a label outside the value rules, and change nothing', async () => {
	const nan = { kind: 'mention', text: '@ana', data: { a: Number.NaN } };
	const { component } = await render(ComposerHarness, { value: value('Hi ', mention()) });
	await expect.poll(() => component.mounts().live).toBe(1);

	expect(() => component.insertLabel(nan)).toThrow(RangeError);
	expect(() => component.updateLabel('m1', { data: { a: Number.NaN } })).toThrow(RangeError);
	await frames(2);
	expect(component.current()).toEqual(value('Hi ', mention()));
});

test('before the editor mounts, insertLabel throws a RangeError for a label outside the value rules', async () => {
	const { component } = await render(ComposerHarness, { noInput: true, value: value('Hi') });

	expect(() =>
		component.insertLabel({ kind: 'mention', text: '@ana', data: { a: Number.NaN } })
	).toThrow(RangeError);
	await frames(2);
	expect(component.current()).toEqual(value('Hi'));
});

test('insertLabel inserts at the end until the editable has had focus, then at its last selection, which it replaces', async () => {
	const { component, rerender } = await render(ComposerHarness, { value: value('hello') });

	component.insertLabel({ id: 'f1', kind: 'file', text: 'notes.txt' });
	await expect.poll(() => component.current()).toEqual(value('hello', file('f1'), ' '));

	await clickEditable();
	await keys('{Home}');
	await userEvent.click(page.getByRole('textbox', { name: 'Start' }));
	component.insertLabel({ id: 'f2', kind: 'file', text: 'plan.txt' });
	await expect
		.poll(() => component.current())
		.toEqual(value(file('f2', 'plan.txt'), ' hello', file('f1'), ' '));

	await rerender({ value: value('hello world') });
	await clickEditable();
	await keys('{End}{Shift>}' + '{ArrowLeft}'.repeat(5) + '{/Shift}');
	await selectionRead();
	component.insertLabel({ id: 'f3', kind: 'file', text: 'final.txt' });
	await expect
		.poll(() => component.current())
		.toEqual(value('hello ', file('f3', 'final.txt'), ' '));
});

test('removeLabel and updateLabel of an id not in the value do nothing and keep no state for it', async () => {
	const onValueChange = vi.fn();
	const { component, rerender } = await render(ComposerHarness, { onValueChange });
	await rerender({ value: value('Hi ', mention()) });

	component.removeLabel('absent');
	component.updateLabel('absent', { text: 'other.txt', status: 'uploading', progress: 0.5 });
	await frames(2);
	expect(onValueChange).not.toHaveBeenCalled();
	expect(component.current()).toEqual(value('Hi ', mention()));

	component.insertLabel({ id: 'absent', kind: 'file', text: 'later.txt' });
	await expect.poll(() => labelOf('absent')?.dataset.status).toBe('ready');
	expect(document.querySelector('[data-label-id="absent"]')?.hasAttribute('data-progress')).toBe(
		false
	);
});

test('upload state reaches the label snippet beside the value, untouched by undo', async () => {
	const onValueChange = vi.fn();
	const { component } = await render(ComposerHarness, { onValueChange });
	await clickEditable();
	const [id] = component.insertLabel({ kind: 'file', text: 'notes.txt' });
	const wrapper = () => document.querySelector<HTMLElement>(`[data-label-id="${id}"]`)!;
	await expect.poll(() => labelOf(id)).not.toBeNull();
	const calls = onValueChange.mock.calls.length;

	component.updateLabel(id, { status: 'uploading', progress: 0.5 });
	await expect.poll(() => labelOf(id)?.dataset.status).toBe('uploading');
	expect(wrapper().dataset.progress).toBe('0.5');
	expect(onValueChange).toHaveBeenCalledTimes(calls);
	expect(component.current()).toEqual(value(anyFile('notes.txt'), ' '));

	await keys('x');
	await undo();
	await expect.poll(() => component.current()).toEqual(value(anyFile('notes.txt'), ' '));
	expect(labelOf(id)?.dataset.status).toBe('uploading');

	component.updateLabel(id, { status: 'error', error: 'Larger than 10 MB' });
	await expect.poll(() => labelOf(id)?.dataset.status).toBe('error');
	expect(wrapper().dataset.error).toBe('Larger than 10 MB');
});

test('label state lasts while undo can bring the label back, and goes with the history', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();
	component.insertLabel({ id: 'f1', kind: 'file', text: 'notes.txt' });
	component.updateLabel('f1', { status: 'uploading' });
	await expect.poll(() => labelOf('f1')?.dataset.status).toBe('uploading');

	await keys('{Backspace}{Backspace}');
	await expect.poll(() => component.current()).toEqual(value());
	await undo();
	await expect.poll(() => labelOf('f1')?.dataset.status).toBe('uploading');

	component.clear();
	component.insertLabel({ id: 'f1', kind: 'file', text: 'notes.txt' });
	await expect.poll(() => labelOf('f1')?.dataset.status).toBe('ready');
});

test('text and data from updateLabel are not undo steps, and a redo of the insert keeps them', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();
	const [id] = component.insertLabel({ kind: 'file', text: 'notes.txt' });
	const updated = { ...file(id, 'final.txt'), data: { upload: 'u1' } };

	component.updateLabel(id, { text: 'final.txt', data: { upload: 'u1' } });
	await expect.poll(() => component.current()).toEqual(value(updated, ' '));

	await undo();
	await expect.poll(() => component.current()).toEqual(value());
	await redo();
	await expect.poll(() => component.current()).toEqual(value(updated, ' '));
});

test('a key that ends an input method composition neither sends, nor commits, nor is prevented', async () => {
	const onSubmit = vi.fn();
	const { component } = await render(ComposerHarness, { onSubmit });
	await clickEditable();
	await keys('hello');
	await expect.poll(() => component.current()).toEqual(value('hello'));

	for (const as of ['composing', 'safari'] as const) {
		expect(composingKeydown(box(), 'Enter', as).defaultPrevented, as).toBe(false);
	}
	expect(onSubmit).not.toHaveBeenCalled();

	await keys(' @an');
	await expect.element(listbox()).toBeVisible();
	for (const as of ['composing', 'safari'] as const) {
		expect(composingKeydown(box(), 'Enter', as).defaultPrevented, as).toBe(false);
	}
	await frames(2);
	await expect.element(listbox()).toBeVisible();
	expect(component.current()).toEqual(value('hello @an'));

	// The same keydown outside a composition commits, so the handler sees constructed events.
	const plain = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
	box().dispatchEvent(plain);
	expect(plain.defaultPrevented).toBe(true);
	await expect.poll(() => component.current()).toEqual(value('hello ', anyMention(), ' '));
});

test('Enter sends once and keeps the value; with only whitespace it sends nothing and adds no line break', async () => {
	const onSubmit = vi.fn();
	const { component } = await render(ComposerHarness, { onSubmit });
	await clickEditable();

	await keys('   ');
	await expect.element(send()).toBeDisabled();
	await keys('{Enter}');
	await frames(2);
	expect(onSubmit).not.toHaveBeenCalled();
	expect(component.current()).toEqual(value('   '));

	await keys('hi');
	await expect.element(send()).toBeEnabled();
	await keys('{Enter}');
	await expect.poll(() => onSubmit.mock.calls).toEqual([[value('   hi')]]);
	expect(component.current()).toEqual(value('   hi'));

	await userEvent.click(send());
	component.submit();
	await expect.poll(() => onSubmit.mock.calls.length).toBe(3);

	component.clear();
	await expect.element(send()).toBeDisabled();
	component.insertLabel({ kind: 'file', text: 'notes.txt' });
	await expect.element(send(), { message: 'a label alone can be sent' }).toBeEnabled();
});

test('canSubmit decides for Enter, Send and submit()', async () => {
	const onSubmit = vi.fn();
	const canSubmit = vi.fn(() => false);
	const { component } = await render(ComposerHarness, { onSubmit, canSubmit, value: value('hi') });

	await expect.element(send()).toBeDisabled();
	await clickEditable();
	await keys('{Enter}');
	component.submit();
	await frames(2);
	expect(onSubmit).not.toHaveBeenCalled();
	expect(canSubmit).toHaveBeenCalledWith(value('hi'));
});

test('disabled makes the editable read-only and stops sending', async () => {
	const onSubmit = vi.fn();
	const { component } = await render(ComposerHarness, {
		onSubmit,
		disabled: true,
		value: value('hi')
	});

	await expect.element(editable()).toHaveAttribute('aria-disabled', 'true');
	expect(slot('composer').hasAttribute('data-disabled')).toBe(true);
	await expect.element(send()).toBeDisabled();
	box().focus();
	await keys('x{Enter}');
	component.submit();
	await frames(2);
	expect(component.current()).toEqual(value('hi'));
	expect(onSubmit).not.toHaveBeenCalled();
});

test('a trigger opens a query at the start, after a space or after a line break, and not inside a word', async () => {
	const onQueryChange = vi.fn();
	const { component } = await render(ComposerHarness, { onQueryChange });
	const typed = async (text: string) => {
		component.clear();
		await clickEditable();
		await keys(text);
		await frames(1);
		return component.currentQuery();
	};
	const ana = { char: '@', text: 'an' };

	expect(await typed('@an')).toEqual(ana);
	expect(onQueryChange).toHaveBeenLastCalledWith(ana);
	expect(await typed('hi @an')).toEqual(ana);
	expect(await typed('hi{Shift>}{Enter}{/Shift}@an')).toEqual(ana);
	expect(await typed('foo@an')).toBeNull();
	expect(onQueryChange).toHaveBeenLastCalledWith(null);
});

test('a trigger right after a label opens a query', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();
	component.insertLabel({ id: 'm1', kind: 'mention', text: '@ana', data: { user: 'u-ana' } });
	await keys('{Backspace}');
	await expect.poll(() => component.current()).toEqual(value(mention()));

	await keys('@an');
	await expect.poll(() => component.currentQuery()).toEqual({ char: '@', text: 'an' });
	await expect.element(listbox()).toBeVisible();
});

test('a trigger that starts the input opens only as the first character of the value', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();
	await keys('/su');
	await expect.poll(() => component.currentQuery()).toEqual({ char: '/', text: 'su' });

	component.clear();
	await clickEditable();
	await keys('x /su');
	await frames(1);
	expect(component.currentQuery()).toBeNull();
});

test('the query ends at whitespace, past 64 characters, and when the selection is not collapsed', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();

	await keys('@an');
	await expect.poll(() => component.currentQuery()).not.toBeNull();
	await keys(' ');
	await expect.poll(() => component.currentQuery()).toBeNull();

	component.clear();
	await clickEditable();
	await keys('@' + 'a'.repeat(64));
	await expect.poll(() => component.currentQuery()?.text.length).toBe(64);
	await keys('a');
	await expect.poll(() => component.currentQuery()).toBeNull();

	component.clear();
	await clickEditable();
	await keys('@an');
	await expect.poll(() => component.currentQuery()).not.toBeNull();
	await keys('{Shift>}{ArrowLeft}{/Shift}');
	await expect.poll(() => component.currentQuery()).toBeNull();
});

test('the highlight starts on the first enabled item, skips disabled ones, wraps, follows hover and returns to the first when the items change', async () => {
	const label = { kind: 'mention', text: '@someone' };
	const items: PickerItem[] = [
		{ value: 'ann', name: 'Ann Lee', label, disabled: true },
		{ value: 'anna', name: 'Anna Berg', label },
		{ value: 'dan', name: 'Dan Ames', label }
	];
	const { rerender } = await render(ComposerHarness, { items });
	await clickEditable();

	await keys('@an');
	await expect.element(listbox()).toBeVisible();
	await expect.element(editable()).toHaveAttribute('aria-controls', listbox().element().id);
	await highlighted('Anna Berg');
	await keys('{ArrowDown}');
	await highlighted('Dan Ames');
	await keys('{ArrowDown}');
	await highlighted('Anna Berg');
	await keys('{ArrowUp}');
	await highlighted('Dan Ames');
	await userEvent.hover(option('Anna Berg'));
	await highlighted('Anna Berg');
	await keys('{ArrowDown}');
	await highlighted('Dan Ames');
	await keys('n');
	await highlighted('Anna Berg');

	await keys('{Backspace}{ArrowDown}');
	await highlighted('Dan Ames');
	await rerender({ items: [{ value: 'andy', name: 'Andy Cole', label }, ...items] });
	await highlighted('Andy Cole');
});

test('a commit replaces the trigger and query with the label and a space, in one undo step', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();
	await keys('hi @an');
	await expect.element(listbox()).toBeVisible();

	await keys('{Enter}');
	await expect.poll(() => component.current()).toEqual(value('hi ', anyMention(), ' '));
	expect(component.currentQuery()).toBeNull();
	expect(listbox().query()).toBeNull();
	await expect.element(editable()).not.toHaveAttribute('aria-controls');
	await expect.element(editable()).not.toHaveAttribute('aria-activedescendant');

	await undo();
	await expect.poll(() => component.current()).toEqual(value('hi @an'));
	await expect.poll(() => component.currentQuery()).toEqual({ char: '@', text: 'an' });
});

test('an item with text inserts it and a space; one with neither label nor text only removes the query and calls onSelect', async () => {
	const onCommand = vi.fn();
	const { component } = await render(ComposerHarness, { onCommand });
	await clickEditable();

	await keys('/si');
	await expect.element(option('/sign')).toBeVisible();
	await keys('{Enter}');
	await expect.poll(() => component.current()).toEqual(value('Best, Ana '));

	component.clear();
	await clickEditable();
	await keys('/cl');
	await expect.element(option('/clear')).toBeVisible();
	await keys('{Enter}');
	await expect.poll(() => onCommand.mock.calls.length).toBe(1);
	expect(onCommand.mock.calls[0][0]).toBeInstanceOf(Event);
	expect(component.current()).toEqual(value());
});

test('a disabled item does not commit, and Enter with no highlighted item acts as if the picker were closed', async () => {
	const onSubmit = vi.fn();
	const items: PickerItem[] = [
		{ value: 'ann', name: 'Ann Lee', label: { kind: 'mention', text: '@ann' }, disabled: true }
	];
	const { component } = await render(ComposerHarness, { items, onSubmit });
	await clickEditable();
	await keys('@an');
	await expect.element(option('Ann Lee')).toBeVisible();

	await userEvent.click(option('Ann Lee'), { force: true });
	await frames(2);
	expect(component.current()).toEqual(value('@an'));
	await expect.element(listbox()).toBeVisible();

	await keys('{Enter}');
	await expect.poll(() => onSubmit.mock.calls).toEqual([[value('@an')]]);
});

test('"No matches" goes to the status region once when the items run out, and leaves when they return', async () => {
	await render(ComposerHarness);
	await clickEditable();
	const announced = countAnnouncements('No matches');

	await keys('@q');
	await expect.poll(() => status().textContent?.trim()).toBe('No matches');
	await keys('q');
	await frames(2);
	await keys('{Backspace}{Backspace}');
	await expect.element(option('Ana Ruiz')).toBeVisible();
	await expect.poll(() => status().textContent?.trim()).toBe('');
	expect(announced()).toBe(1);
});

test('a file paste puts the labels from onFiles at the caret in one undo step, and the DropZone around it leaves it', async () => {
	const onZoneFiles = vi.fn();
	const { component } = await render(ComposerHarness, { onZoneFiles, value: value('hello world') });
	await clickEditable();
	await keys('{Home}');
	await right(5);
	await selectionRead();

	expect(clipboard('paste', box(), transfer(png(), pdf())).defaultPrevented).toBe(true);
	await expect
		.poll(() => component.current())
		.toEqual(value('hello', anyFile('screenshot.png'), ' ', anyFile('invoice.pdf'), ' world'));
	expect(onZoneFiles).not.toHaveBeenCalled();

	await undo();
	await expect.poll(() => component.current()).toEqual(value('hello world'));
});

test('a file drop puts the labels where the files land, and the DropZone around it leaves it', async () => {
	const onZoneFiles = vi.fn();
	const { component } = await render(ComposerHarness, { onZoneFiles, value: value('hello world') });
	await clickEditable();

	expect(drop(box(), transfer(pdf()), pointAfter('hello')).defaultPrevented).toBe(true);
	await expect
		.poll(() => component.current())
		.toEqual(value('hello', anyFile('invoice.pdf'), ' world'));
	expect(onZoneFiles).not.toHaveBeenCalled();
});

test('accept and multiple pick the files that reach onFiles, and onReject gets the rejected ones', async () => {
	const onFiles = vi.fn(fileLabels);
	const onReject = vi.fn();
	const shot = new File(['png'], 'second.png', { type: 'image/png' });
	await render(ComposerHarness, { onFiles, onReject, accept: 'image/*', multiple: false });
	await clickEditable();

	clipboard('paste', box(), transfer(png(), shot, log()));
	expect(names(onFiles)).toEqual([['screenshot.png']]);
	expect(names(onReject)).toEqual([['build.log']]);
});

test('without onFiles a file paste is left to the elements around the editor', async () => {
	const onZoneFiles = vi.fn();
	const { component } = await render(ComposerHarness, {
		noFiles: true,
		onZoneFiles,
		value: value('hello')
	});
	await clickEditable();
	// Read between the editable and the DropZone, which prevents the paste it takes.
	let preventedInside: boolean | undefined;
	slot('composer-input').addEventListener('paste', (event) => {
		preventedInside = event.defaultPrevented;
	});

	// prosemirror-view reads a paste no handler takes back through a hidden element, which takes
	// focus from the editable for 50 ms.
	let blurred = false;
	box().addEventListener('blur', () => (blurred = true));

	clipboard('paste', box(), transfer(png()));
	expect(preventedInside).toBe(false);
	await wait(100);
	expect(blurred).toBe(false);
	expect(names(onZoneFiles)).toEqual([['screenshot.png']]);
	expect(component.current()).toEqual(value('hello'));
	expect(component.mounts().total).toBe(0);
});

test('a pasted image without a name gets one from the messages and its type', async () => {
	const onFiles = vi.fn(fileLabels);
	await render(ComposerHarness, { onFiles });
	await clickEditable();

	clipboard('paste', box(), transfer(new File(['png'], '', { type: 'image/png' })));
	expect(names(onFiles)).toEqual([['Pasted image.png']]);
});

test('a paste with text and files pastes the text and leaves the files', async () => {
	const onFiles = vi.fn(fileLabels);
	const onZoneFiles = vi.fn();
	const { component } = await render(ComposerHarness, { onFiles, onZoneFiles });
	await clickEditable();

	clipboard('paste', box(), transfer('a quote', png()));
	await expect.poll(() => component.current()).toEqual(value('a quote'));
	expect(onFiles).not.toHaveBeenCalled();
	expect(onZoneFiles).not.toHaveBeenCalled();
});

test('copy writes the plain text, and HTML in which each label carries its fields', async () => {
	await render(ComposerHarness, { value: value('ab ', mention(), ' cd\nef ', link) });
	await clickEditable();
	await selectAll();

	const data = new DataTransfer();
	expect(clipboard('copy', box(), data).defaultPrevented).toBe(true);
	expect(data.getData('text/plain')).toBe('ab @ana cd\nef the guide');

	const html = new DOMParser().parseFromString(data.getData('text/html'), 'text/html');
	const carried = [...html.querySelectorAll('[data-palta-label]')].map((node) => ({
		tag: node.tagName,
		text: node.textContent,
		href: node.getAttribute('href'),
		label: JSON.parse(node.getAttribute('data-palta-label') ?? 'null')
	}));
	expect(carried).toEqual([
		{
			tag: 'SPAN',
			text: '@ana',
			href: null,
			label: { id: 'm1', kind: 'mention', text: '@ana', data: { user: 'u-ana' } }
		},
		{
			tag: 'A',
			text: 'the guide',
			href: 'https://example.com/guide',
			label: { id: 'k1', kind: 'link', text: 'the guide', href: 'https://example.com/guide' }
		}
	]);
});

test('a cut and paste keeps the label id; a copy and paste gives the copy a new one', async () => {
	const { component } = await render(ComposerHarness, { value: value('ab ', mention(), ' cd') });
	await clickEditable();
	await selectAll();

	const cut = new DataTransfer();
	clipboard('cut', box(), cut);
	await expect.poll(() => component.current()).toEqual(value());
	clipboard('paste', box(), cut);
	await expect.poll(() => component.current()).toEqual(value('ab ', mention(), ' cd'));

	await selectAll();
	const copy = new DataTransfer();
	clipboard('copy', box(), copy);
	await keys('{End}');
	clipboard('paste', box(), copy);
	await expect
		.poll(() => component.current())
		.toEqual(value('ab ', mention(), ' cdab ', anyMention(), ' cd'));
	const ids = component
		.current()!
		.pieces.filter(isLabel)
		.map((label) => label.id);
	expect(ids[0]).toBe('m1');
	expect(ids[1]).not.toBe('m1');
});

test('pasted label HTML with an invalid label or a javascript: href becomes text', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();

	const data = new DataTransfer();
	const missing = JSON.stringify({ id: 'x', kind: 'mention' });
	const script = JSON.stringify({
		id: 'y',
		kind: 'link',
		text: 'click',
		href: 'javascript:alert(1)'
	});
	data.setData(
		'text/html',
		`<span data-palta-label='${missing}'>@bob</span> and ` +
			`<a href="javascript:alert(1)" data-palta-label='${script}'>click</a>`
	);
	data.setData('text/plain', '@bob and click');
	clipboard('paste', box(), data);
	await expect.poll(() => component.current()).toEqual(value('@bob and click'));
});

test('a pasted label with a line break in its text keeps it on one line', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();

	const data = new DataTransfer();
	const label = JSON.stringify({ id: 'x1', kind: 'mention', text: 'x\ny' });
	data.setData('text/html', `<span data-palta-label='${label}'>x y</span>`);
	data.setData('text/plain', 'x y');
	clipboard('paste', box(), data);
	await expect
		.poll(() => component.current()?.pieces.filter(isLabel))
		.toEqual([{ type: 'label', id: 'x1', kind: 'mention', text: 'x y' }]);
});

test('other HTML is ignored, and the plain text is pasted with its line breaks', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();

	const data = new DataTransfer();
	data.setData('text/html', '<p><b>Bold</b> words</p><p>second</p>');
	data.setData('text/plain', 'plain one\r\nplain two');
	clipboard('paste', box(), data);
	await expect.poll(() => component.current()).toEqual(value('plain one\nplain two'));
});

test('Shift+F10 on a selected label opens its menu, and Shift+F10 or a contextmenu event on the open menu leaves it as it is', async () => {
	await render(ComposerHarness, { value: value('ab ', mention(), ' cd') });
	await clickEditable();
	await toEnd();
	await left(4);
	await expect.poll(() => labelOf('m1')?.hasAttribute('data-selected')).toBe(true);

	const shiftF10 = () =>
		new KeyboardEvent('keydown', {
			key: 'F10',
			code: 'F10',
			shiftKey: true,
			bubbles: true,
			cancelable: true
		});
	const key = shiftF10();
	box().dispatchEvent(key);
	expect(key.defaultPrevented).toBe(true);
	await expect.element(page.getByRole('menuitem', { name: 'Remove' })).toHaveFocus();
	await keys('{ArrowDown}');
	const second = page.getByRole('menuitem', { name: 'Copy text' });
	await expect.element(second).toHaveFocus();

	box().dispatchEvent(shiftF10());
	await frames(2);
	await expect.element(second, { message: 'after Shift+F10' }).toHaveFocus();
	box().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
	await frames(2);
	await expect.element(second, { message: 'after contextmenu' }).toHaveFocus();
	expect(page.getByRole('menu').elements()).toHaveLength(1);
});

test('a contextmenu event with the caret in text keeps the browser menu', async () => {
	await render(ComposerHarness, { value: value('ab ', mention(), ' cd') });
	await clickEditable();

	const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
	box().dispatchEvent(event);
	expect(event.defaultPrevented).toBe(false);
	await frames(2);
	expect(page.getByRole('menu').query()).toBeNull();
});

test('a label that replaces another in the same place gets a snippet of its own', async () => {
	const { component } = await render(ComposerHarness, { value: value('ab ', mention(), ' cd') });
	await expect.poll(() => component.mounts()).toEqual({ live: 1, total: 1 });
	await clickEditable();
	await toEnd();
	await left(4);
	await expect.poll(() => labelOf('m1')?.hasAttribute('data-selected')).toBe(true);

	component.insertLabel({ id: 'f1', kind: 'file', text: 'notes.txt' });
	await expect.poll(() => component.current()).toEqual(value('ab ', file('f1'), ' cd'));
	await expect.poll(() => component.mounts()).toEqual({ live: 1, total: 2 });
});

test('removing labels unmounts their snippets, and an update patches a label without mounting it again', async () => {
	const { component } = await render(ComposerHarness);
	await clickEditable();

	const ids = component.insertLabel(
		...Array.from({ length: 3 }, (_, i) => ({ kind: 'file', text: `file-${i}.txt` }))
	);
	await expect.poll(() => component.mounts().live).toBe(3);

	component.updateLabel(ids[0], { text: 'renamed.txt' });
	await expect.element(page.getByRole('img', { name: 'File renamed.txt' })).toBeInTheDocument();
	expect(component.mounts().total).toBe(3);

	await selectAll();
	await keys('{Backspace}');
	await expect.poll(() => component.current()).toEqual(value());
	await expect.poll(() => component.mounts().live).toBe(0);
});

test('label snippets read the contexts around the composer', async () => {
	await render(ComposerHarness, {
		value: value('Hi ', mention()),
		messages: { labelActions: 'Acciones de {label}' }
	});
	await expect
		.element(page.getByRole('button', { name: 'Acciones de @ana', exact: true }))
		.toBeInTheDocument();
});

test('inside the editor a label is an image named by its description, text and upload state', async () => {
	const { component } = await render(ComposerHarness, {
		value: value('Hi ', mention(), ' ', file('f1'), ' ', {
			type: 'label',
			id: 't1',
			kind: 'tag',
			text: '#infra'
		})
	});
	const img = (name: string) => page.getByRole('img', { name, exact: true });

	await expect.element(img('Person @ana')).toBeInTheDocument();
	await expect.element(img('#infra')).toBeInTheDocument();
	component.updateLabel('f1', { status: 'uploading' });
	await expect.element(img('File notes.txt, uploading')).toBeInTheDocument();
	component.updateLabel('f1', { status: 'error' });
	await expect.element(img('File notes.txt, upload failed')).toBeInTheDocument();

	const named = img('Person @ana').element();
	const more = page.getByRole('button', { name: 'Actions for @ana', exact: true }).element();
	expect(named.contains(more)).toBe(false);
	expect(more.closest('[data-slot="composer-label"]')).toBe(
		named.closest('[data-slot="composer-label"]')
	);
});

test("Tab leaves the editable for the next control, past the labels' buttons", async () => {
	await render(ComposerHarness, { value: value('Hi ', mention(), ' ') });
	await clickEditable();
	await userEvent.tab();
	await expect.element(send()).toHaveFocus();
});

test('a label selected with the arrow keys is announced with its menu key, again each time', async () => {
	await render(ComposerHarness, { value: value('ab ', mention(), ' cd') });
	await clickEditable();
	await toEnd();
	const text = 'Person @ana selected. Shift+F10 for actions';
	const announced = countAnnouncements(text);

	await left(4);
	await expect.poll(() => status().textContent?.trim()).toBe(text);
	await left(1);
	await right(1);
	await expect.poll(() => labelOf('m1')?.hasAttribute('data-selected')).toBe(true);
	await expect.poll(announced).toBe(2);
});

test('without actions the announcement leaves out the menu key; a click selection announces nothing', async () => {
	await render(ComposerHarness, { withActions: false, value: value('ab ', mention(), ' cd') });
	await clickEditable();
	await toEnd();
	await left(4);
	await expect.poll(() => status().textContent?.trim()).toBe('Person @ana selected');
	await keys('{End}');
	const announced = countAnnouncements('Person @ana selected');
	await userEvent.click(page.getByRole('img', { name: 'Person @ana' }));
	await expect.poll(() => labelOf('m1')?.hasAttribute('data-selected')).toBe(true);
	await frames(2);
	expect(announced()).toBe(0);
});

test('a line with a label is as tall as a line of text', async () => {
	const { rerender } = await render(ComposerHarness, { value: value('ab') });
	const plain = height(slot('composer-input'));
	await rerender({ value: value('ab ', mention(), ' cd') });
	await frames(1);
	expect(height(slot('composer-input'))).toBeCloseTo(plain, 0);
});

test('the box grows a line at a time from rows to maxRows, then scrolls', async () => {
	const { rerender } = await render(ComposerHarness, { rows: 2, maxRows: 4, value: value('a') });
	const input = () => slot('composer-input');
	const two = height(input());
	await rerender({ value: value('a\nb\nc') });
	await frames(1);
	const line = height(input()) - two;
	expect(line).toBeGreaterThan(0);

	await rerender({ value: value('1\n2\n3\n4\n5\n6\n7') });
	await frames(1);
	expect(height(input())).toBeCloseTo(two + 2 * line, 0);
	expect(input().scrollHeight).toBeGreaterThan(input().clientHeight);
});

test("in forced colors a disabled composer's text is GrayText", async (context) => {
	const system = await forcedColors(context);
	await render(ComposerHarness, { disabled: true, value: value('hi') });

	expect(getComputedStyle(box()).color).toBe(system('GrayText'));
});

test('in forced colors a hovered composer field has a Highlight edge', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ComposerHarness);
	const field = box().closest<HTMLElement>('.palta-composer-input')!;

	await userEvent.hover(field);
	expect(field.matches(':hover')).toBe(true);
	await settle(field);
	expect(getComputedStyle(field).borderTopColor).toBe(system('Highlight'));
});

test('in forced colors a label in a disabled composer has GrayText text and edge', async (context) => {
	const system = await forcedColors(context);
	await render(ComposerHarness, { disabled: true, value: value('hi ', mention()) });
	await expect.poll(() => labelOf('m1')).not.toBeNull();
	const label = labelOf('m1')!;

	expect.soft(getComputedStyle(label).color, 'text').toBe(system('GrayText'));
	expect.soft(getComputedStyle(label).outlineColor, 'edge').toBe(system('GrayText'));
});

test('in forced colors the placeholder is GrayText', async (context) => {
	const system = await forcedColors(context);
	await render(ComposerHarness);
	const placeholder = getComputedStyle(box().querySelector('p')!, '::before');

	expect(placeholder.content).toContain('Write a message');
	expect(placeholder.color).toBe(system('GrayText'));
});
