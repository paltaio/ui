import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { forcedColors, line, lines, resolve } from '../style.test.utils.js';
import { button, field, preview, root, trigger, two, view } from './editable-text.test.utils.js';
import EditableTextField from './EditableTextField.svelte';
import Harness from './EditableTextHarness.test.svelte';

function callbacks() {
	return { onCommit: vi.fn(), onCancel: vi.fn(), onEditingChange: vi.fn() };
}

const outside = () => button('Outside');

/** Expects a collapsed caret within one character of `offset`, and no text selected. */
function expectCaret(offset: number) {
	const control = field().element() as HTMLInputElement | HTMLTextAreaElement;
	expect(control.selectionStart).toBe(control.selectionEnd);
	expect(control.selectionStart).toBeGreaterThanOrEqual(offset - 1);
	expect(control.selectionStart).toBeLessThanOrEqual(offset + 1);
	expect(document.getSelection()?.toString()).toBe('');
}

test('shows the field from the editing prop, with the text kept in place and hidden', async () => {
	const { rerender } = await render(Harness, { editing: false });

	await expect.element(field()).not.toBeInTheDocument();
	expect(preview().textContent).toBe('web-01');
	expect(preview().hasAttribute('aria-hidden')).toBe(false);
	expect(root().dataset.state).toBe('view');

	await rerender({ editing: true });
	await expect.element(field()).toHaveValue('web-01');
	expect(root().dataset.state).toBe('editing');
	expect(preview().getAttribute('aria-hidden')).toBe('true');

	await rerender({ editing: false });
	await expect.element(field()).not.toBeInTheDocument();
	expect(preview().hasAttribute('aria-hidden')).toBe(false);
});

test('the trigger and the app put focus in the field with the caret at the end', async () => {
	const { rerender } = await render(Harness);
	await userEvent.click(trigger());
	await expect.element(field()).toHaveFocus();
	expectCaret(6);

	await rerender({ editing: false });
	await expect.element(field()).not.toBeInTheDocument();
	await rerender({ editing: true, multiline: true });
	await expect.element(field()).toHaveFocus();
	expectCaret(6);
});

/** A point a quarter into character `index` of the text, from the top left of the text box. */
function charPoint(index: number) {
	const node = preview();
	const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode();
	if (!text) throw new Error('no text');
	const range = document.createRange();
	range.setStart(text, index);
	range.setEnd(text, index + 1);
	const char = range.getBoundingClientRect();
	const box = node.getBoundingClientRect();
	return { x: char.left + char.width / 4 - box.left, y: char.top + char.height / 2 - box.top };
}

/** Records the text selected when each event of `type` reaches the window. */
function selectionAt(type: string) {
	const seen: string[] = [];
	const listen = () => seen.push(document.getSelection()?.toString() ?? '');
	window.addEventListener(type, listen, true);
	onTestFinished(() => window.removeEventListener(type, listen, true));
	return seen;
}

for (const editOn of ['click', 'dblclick'] as const) {
	test(`editOn ${editOn}: a ${editOn} on the text starts editing with the caret where it landed`, async () => {
		const props = callbacks();
		await render(Harness, { ...props, editOn, value: 'Deploy web tier' });
		const selected = selectionAt(editOn);
		const position = charPoint(7);

		if (editOn === 'click') await userEvent.click(view(), { position });
		else await userEvent.dblClick(view(), { position });

		await expect.element(field()).toHaveFocus();
		expectCaret(7);
		expect(selected).toEqual(['']);
		expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(true);
		expect(props.onCommit).not.toHaveBeenCalled();
	});
}

test('editOn dblclick: a double click on a later line of multiline text puts the caret there', async () => {
	await render(Harness, { editOn: 'dblclick', multiline: true, value: two });
	const selected = selectionAt('dblclick');

	await userEvent.dblClick(view(), { position: charPoint(10) });
	await expect.element(field()).toHaveFocus();
	expectCaret(10);
	expect(selected).toEqual(['']);
});

test('one line: Enter commits, and focus goes back to the trigger', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(trigger());
	await userEvent.keyboard('-a{Enter}');

	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(page.getByTestId('value')).toHaveTextContent('web-01-a');
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onCancel).not.toHaveBeenCalled();
	await expect.element(trigger()).toHaveFocus();
});

test('multiline: Enter adds a line, Ctrl+Enter commits', async () => {
	const props = callbacks();
	await render(Harness, { ...props, multiline: true });
	await userEvent.click(trigger());
	await userEvent.keyboard('{Enter}web-02');

	await expect.element(field()).toHaveValue(two);
	expect(props.onCommit).not.toHaveBeenCalled();

	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith(two);
	expect(preview().textContent).toBe(two);
});

test('Escape cancels: the value goes back, and the Escape is prevented', async () => {
	const props = callbacks();
	await render(Harness, props);
	let prevented: boolean | null = null;
	const listen = (event: KeyboardEvent) => {
		if (event.key === 'Escape') prevented = event.defaultPrevented;
	};
	document.addEventListener('keydown', listen);
	onTestFinished(() => document.removeEventListener('keydown', listen));

	await userEvent.click(trigger());
	await userEvent.keyboard('-a{Escape}');

	await expect.element(field()).not.toBeInTheDocument();
	expect(prevented).toBe(true);
	expect(page.getByTestId('value').element().textContent).toBe('web-01');
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
	expect(props.onCancel).toHaveBeenCalledOnce();
	expect(props.onCommit).not.toHaveBeenCalled();
	await expect.element(trigger()).toHaveFocus();
});

test('the Enter and Escape that end an input method composition neither commit nor cancel', async () => {
	for (const multiline of [false, true]) {
		const props = callbacks();
		const { unmount } = await render(Harness, { ...props, multiline, editing: true });
		await expect.element(field()).toHaveFocus();
		await userEvent.keyboard('-a');

		for (const as of ['safari', 'composing'] as const) {
			for (const key of ['Enter', 'Escape']) {
				const event = composingKeydown(field().element(), key, as);
				expect.soft(event.defaultPrevented, `${as} ${key}`).toBe(false);
			}
		}
		await expect.element(field()).toHaveValue('web-01-a');
		expect(props.onCommit).not.toHaveBeenCalled();
		expect(props.onCancel).not.toHaveBeenCalled();
		expect(props.onEditingChange).not.toHaveBeenCalled();
		await unmount();
	}
});

/** Starts editing from the trigger, types, and commits with another press on it. */
async function commitFromTrigger(press: () => Promise<unknown>) {
	const props = callbacks();
	const { unmount } = await render(Harness, props);

	await press();
	await expect.element(field()).toHaveFocus();
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(true);
	await userEvent.keyboard('-a');
	await press();

	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onCancel).not.toHaveBeenCalled();
	expect(preview().textContent).toBe('web-01-a');
	await expect.element(trigger()).toHaveFocus();
	await unmount();
}

test('the trigger starts editing, and commits on the next click', async () => {
	await commitFromTrigger(() => userEvent.click(trigger()));
});

test('on a touch screen, a tap on the trigger starts editing, and the next one commits', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true))) {
		context.skip('the engine cannot emulate a touch screen');
	}
	await commitFromTrigger(async () => {
		await commands.touch({
			type: 'start',
			to: { selector: '[data-testid="trigger"]', x: 0.5, y: 0.5 }
		});
		await commands.touch({ type: 'end' });
	});
});

test('Cancel puts the value back, and focus goes back to the trigger', async () => {
	const props = callbacks();
	await render(Harness, { ...props, cancel: true });
	await userEvent.click(trigger());
	await userEvent.keyboard('-a');
	await userEvent.click(button('Cancel'));

	await expect.element(field()).not.toBeInTheDocument();
	expect(preview().textContent).toBe('web-01');
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
	expect(props.onCancel).toHaveBeenCalledOnce();
	expect(props.onCommit).not.toHaveBeenCalled();
	await expect.element(trigger()).toHaveFocus();
});

test('Tab to the trigger keeps editing on and Enter on it commits; Tab on from it commits', async () => {
	for (const end of ['Enter', 'Tab'] as const) {
		const props = callbacks();
		const { unmount } = await render(Harness, props);
		await userEvent.click(trigger());
		await userEvent.keyboard('-a');
		await userEvent.tab();

		await expect.element(trigger()).toHaveFocus();
		await expect.element(field()).toBeInTheDocument();
		expect(props.onCommit).not.toHaveBeenCalled();

		if (end === 'Enter') await userEvent.keyboard('{Enter}');
		else await userEvent.tab();
		await expect.element(field()).not.toBeInTheDocument();
		await expect.element(end === 'Enter' ? trigger() : outside()).toHaveFocus();
		expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
		expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
		await unmount();
	}
});

test('a click outside commits', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(trigger());
	await userEvent.keyboard('-a');
	await userEvent.click(outside());

	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
});

test("the trigger of another row commits this row and starts that row's editing", async () => {
	const props = callbacks();
	await render(Harness, { ...props, second: true });
	await userEvent.click(trigger());
	await userEvent.keyboard('-a');
	await userEvent.click(button('Edit second'));

	await expect.element(page.getByRole('textbox', { name: 'Second' })).toHaveFocus();
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false]]);
});

test("editOn click: a click on another row's text commits this row before that row starts", async () => {
	const props = callbacks();
	const onSecondEditingChange = vi.fn();
	await render(Harness, { ...props, second: true, secondEditOn: 'click', onSecondEditingChange });
	await userEvent.click(trigger());
	await userEvent.keyboard('-a');
	await userEvent.click(page.getByRole('button', { name: 'web-02', exact: true }));

	await expect.element(page.getByRole('textbox', { name: 'Second' })).toHaveFocus();
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(onSecondEditingChange).toHaveBeenCalledExactlyOnceWith(true);
	expect(props.onCommit).toHaveBeenCalledBefore(onSecondEditingChange);
});

test('editing turned on and off by the app calls nothing and gives focus back', async () => {
	const props = callbacks();
	const { rerender } = await render(Harness, props);
	(outside().element() as HTMLElement).focus();

	await rerender({ editing: true });
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('-a');
	await rerender({ editing: false });

	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(outside()).toHaveFocus();
	expect(page.getByTestId('value').element().textContent).toBe('web-01-a');
	expect(props.onEditingChange).not.toHaveBeenCalled();
	expect(props.onCommit).not.toHaveBeenCalled();
	expect(props.onCancel).not.toHaveBeenCalled();
});

test('removing the field while editing calls nothing', async () => {
	for (const focus of ['field', 'trigger'] as const) {
		const props = callbacks();
		const writes: boolean[] = [];
		let editing = $state(false);
		const { unmount } = await render(Harness, {
			...props,
			get editing() {
				return editing;
			},
			set editing(next) {
				writes.push(next);
				editing = next;
			}
		});
		await userEvent.click(trigger());
		await userEvent.keyboard('-a');
		if (focus === 'trigger') await userEvent.tab();
		await expect.element(focus === 'trigger' ? trigger() : field()).toHaveFocus();

		await unmount();
		expect.soft(props.onEditingChange.mock.calls, focus).toEqual([[true]]);
		expect.soft(props.onCommit, focus).not.toHaveBeenCalled();
		expect.soft(writes, focus).toEqual([true]);
	}
});

test('with the element editing started from gone, focus goes to the trigger, or else the text', async () => {
	for (const withTrigger of [true, false]) {
		const { rerender, unmount } = await render(Harness, { trigger: withTrigger });
		(outside().element() as HTMLElement).focus();
		await rerender({ editing: true });
		await expect.element(field()).toHaveFocus();
		await rerender({ outside: false });
		await userEvent.keyboard('{Enter}');

		await expect.element(field()).not.toBeInTheDocument();
		if (withTrigger) await expect.element(trigger()).toHaveFocus();
		else await expect.element(view()).toHaveFocus();
		await unmount();
	}
});

test('editOn: Enter, Space and F2 on the text start editing, and focus comes back to the text', async () => {
	const props = callbacks();
	await render(Harness, { ...props, editOn: 'dblclick', trigger: false });
	await userEvent.tab();
	await expect.element(view()).toHaveFocus();

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveFocus();
	expectCaret(6);
	await userEvent.keyboard('{Escape}');
	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(view()).toHaveFocus();

	await userEvent.keyboard('{F2}');
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('-a{Enter}');
	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(view()).toHaveFocus();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');

	await userEvent.keyboard(' ');
	await expect.element(field()).toHaveFocus();
	expectCaret(8);
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false], [true], [false], [true]]);
});

test('editOn dblclick: a click without a press count, as a screen reader sends, starts editing', async () => {
	const props = callbacks();
	await render(Harness, { ...props, editOn: 'dblclick' });

	preview().click();
	await expect.element(field()).toHaveFocus();
	expectCaret(6);
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('editOn dblclick: a single click does not start editing, and a drag selects text', async () => {
	await render(Harness, { editOn: 'dblclick', value: 'Deploy web tier' });
	await userEvent.click(view(), { position: charPoint(3) });
	await expect.element(field()).not.toBeInTheDocument();

	const box = preview().getBoundingClientRect();
	const at = (index: number) => {
		const { x, y } = charPoint(index);
		return { selector: '[data-slot="editable-text-preview"]', x: x / box.width, y: y / box.height };
	};
	await commands.mouse({ to: at(0), button: 'down' });
	await commands.mouse({ to: at(6), button: 'up' });

	await expect.element(field()).not.toBeInTheDocument();
	expect(document.getSelection()?.toString()).toMatch(/^Deploy/);
});

test('with editOn, the text is a focusable button named by its text, described for dblclick', async () => {
	const { rerender } = await render(Harness, { editOn: 'dblclick' });
	const text = page.getByRole('button', { name: 'web-01', exact: true });

	(text.element() as HTMLElement).focus();
	await expect.element(text).toHaveFocus();
	await expect
		.element(text)
		.toHaveAccessibleDescription('Double-click, or press Enter or F2, to edit');
	await rerender({ editOn: 'click' });
	await expect.element(text).not.toHaveAttribute('aria-describedby');
	await rerender({ value: '', placeholder: 'Add a name' });
	await expect.element(page.getByRole('button', { name: 'Add a name', exact: true })).toBeVisible();
});

test('without editOn, the text is not a button and a click or double click does nothing', async () => {
	const props = callbacks();
	await render(Harness, props);

	expect(preview().getAttribute('role')).toBeNull();
	expect(preview().tabIndex).toBe(-1);
	await userEvent.click(view());
	await userEvent.dblClick(view());
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onEditingChange).not.toHaveBeenCalled();
});

test('disabled turns editOn off and disables the trigger, Cancel, and an open field', async () => {
	const { rerender } = await render(Harness, { editOn: 'click', disabled: true, cancel: true });

	expect(preview().getAttribute('role')).toBeNull();
	expect(preview().tabIndex).toBe(-1);
	expect(root().hasAttribute('data-edit-on')).toBe(false);
	expect(getComputedStyle(preview()).color).toBe(
		resolve('var(--palta-color-content-disabled)', preview())
	);
	await expect.element(trigger()).toBeDisabled();
	await userEvent.click(view());
	await expect.element(field()).not.toBeInTheDocument();

	await rerender({ editing: true });
	await expect.element(field()).toBeDisabled();
	await expect.element(button('Cancel')).toBeDisabled();
	expect(root().dataset.state).toBe('editing');
});

test('an empty value shows the placeholder in the text and the field, in the placeholder color', async () => {
	await render(Harness, { value: '', placeholder: 'Add a name' });

	expect(preview().textContent).toBe('Add a name');
	expect(getComputedStyle(preview()).color).toBe(
		resolve('var(--palta-color-content-tertiary)', preview())
	);
	await userEvent.click(trigger());
	await expect.element(field()).toHaveAttribute('placeholder', 'Add a name');
	await expect.element(field()).toHaveValue('');
});

test('reduced motion swaps at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	for (const media of [false, true]) {
		await commands.emulateReducedMotion(media);
		const props = { multiline: true, value: two, panelDuration: '2000ms' };
		const { unmount } = await render(Harness, { ...props, reducedMotion: !media });

		await userEvent.click(trigger());
		await expect.element(field()).toHaveFocus();
		expect(root().getAnimations({ subtree: true })).toEqual([]);
		await userEvent.click(trigger());
		await expect.element(field()).not.toBeInTheDocument();
		expect(root().getAnimations({ subtree: true })).toEqual([]);
		await unmount();
	}
});

test('a part outside EditableText.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(EditableTextField, { label: 'Name' })).rejects.toThrow(
		'EditableText.Field must be inside EditableText.Root'
	);
});

test('has no axe violations in every theme, in view, editing, and with editOn', async () => {
	const cases = [
		{ editing: false },
		{ editing: true },
		{ editOn: 'click' as const },
		{ editOn: 'dblclick' as const },
		{ value: '', placeholder: 'Add a name' }
	];
	await expectNoAxe(
		Harness,
		cases.flatMap((props) =>
			[false, true].map((multiline) => ({ ...props, multiline, cancel: true }))
		),
		{ contrast: true }
	);
});

test('in forced colors, with editOn, a hovered text has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(Harness, { editOn: 'dblclick' });

	await userEvent.hover(view());
	expect(root().matches(':hover')).toBe(true);
	expect(lines(root())).toContainEqual(line(system('Highlight')));
});

test("in forced colors the field's placeholder is GrayText", async (context) => {
	const system = await forcedColors(context);
	await render(Harness, { value: '', placeholder: 'Add a name' });

	await userEvent.click(trigger());
	await expect.element(field()).toHaveAttribute('placeholder', 'Add a name');
	expect(getComputedStyle(field().element(), '::placeholder').color).toBe(system('GrayText'));
});
