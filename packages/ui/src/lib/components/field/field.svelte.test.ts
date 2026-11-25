import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { messageNode } from '../shared.test.utils.js';
import { computed, lasting, near, settle } from '../style.test.utils.js';
import DisabledReasonHarness from './DisabledReasonHarness.test.svelte';
import FieldHarness from './FieldHarness.test.svelte';
import FieldMarksHarness from './FieldMarksHarness.test.svelte';
import { leaving, row } from './field.test.utils.js';

const control = () => page.getByTestId('control');
const label = () => page.getByTestId('field').element().querySelector('label')!;
const error = () =>
	page.getByTestId('field').element().querySelector<HTMLElement>('[data-slot="field-error"]')!;
const rect = (element: Element) => element.getBoundingClientRect();

test('the label points at the control, which takes the id', async () => {
	await render(FieldHarness);
	const node = control().element();

	expect(node.id).not.toBe('');
	await expect.element(label()).toHaveAttribute('for', node.id);
	await expect.element(control()).toHaveAccessibleName('Window');
	await userEvent.click(label());
	await expect.element(control()).toHaveFocus();
});

test('aria-describedby lists the description, and the error while there is one', async () => {
	const { rerender } = await render(FieldHarness, { description: 'Hosts restart once.' });

	await expect.element(control()).toHaveAccessibleDescription('Hosts restart once.');
	await rerender({ error: 'Pick a window.' });
	await expect.element(control()).toHaveAccessibleDescription('Hosts restart once. Pick a window.');
	await rerender({ description: undefined });
	await expect.element(control()).toHaveAccessibleDescription('Pick a window.');
	await rerender({ error: undefined });
	await expect.element(control()).not.toHaveAttribute('aria-describedby');
});

test('aria-invalid follows the error', async () => {
	const { rerender } = await render(FieldHarness);

	await expect.element(control()).not.toHaveAttribute('aria-invalid');
	await expect.element(page.getByTestId('field')).not.toHaveAttribute('data-invalid');
	await rerender({ error: 'Pick a window.' });
	await expect.element(control()).toHaveAttribute('aria-invalid', 'true');
	await expect.element(page.getByTestId('field')).toHaveAttribute('data-invalid');
	await rerender({ error: '' });
	await expect.element(control()).not.toHaveAttribute('aria-invalid');
});

test('required marks the label, outside the accessible name, and sets required on the control', async () => {
	const { rerender } = await render(FieldHarness, { required: true });
	const marker = page.getByTestId('field').element().querySelector('label > [aria-hidden="true"]');

	expect(marker?.textContent).toBe('*');
	await expect.element(control()).toBeRequired();
	await expect.element(control()).toHaveAccessibleName('Window');
	await rerender({ required: false });
	await expect.element(control()).not.toBeRequired();
	expect(page.getByTestId('field').element().querySelector('label > [aria-hidden]')).toBeNull();
});

/** The control of a Field in FieldMarksHarness, and the label text shown above or beside it. */
function marked(id: string) {
	const root = page.getByTestId(id).element();
	const control = root.querySelector<HTMLInputElement>('input');
	const label = root.querySelector<HTMLElement>('label');
	if (!control || !label) throw new Error(`${id} has no control or label`);
	return { control, shown: () => label.innerText.trim() };
}

test('fieldMarks="required" marks required Fields with the asterisk and shows no Optional', async () => {
	await render(FieldMarksHarness, { fieldMarks: 'required' });
	const project = marked('project');
	const region = marked('region');

	expect(project.shown()).toBe('Project name*');
	await expect.element(project.control).toBeRequired();
	expect(region.shown()).toBe('Region');
	await expect.element(region.control).toHaveAccessibleName('Region');
});

test('fieldMarks="optional" ends the label of Fields that are not required with Optional, and shows no asterisk', async () => {
	await render(FieldMarksHarness, { fieldMarks: 'optional' });
	const project = marked('project');
	const team = marked('team');
	const owner = marked('owner');

	expect(project.shown()).toBe('Project name');
	await expect.element(project.control).toBeRequired();
	await expect.element(project.control).toHaveAccessibleName('Project name');
	expect(team.shown()).toBe('Team Optional');
	await expect.element(team.control).toHaveAccessibleName('Team Optional');
	expect(owner.shown()).toBe('Owner');
	await expect.element(owner.control).toHaveAccessibleName('Owner');
});

test('fieldMarks="optional" shows no Optional beside a Checkbox or a Switch unless the Field sets optional', async () => {
	await render(FieldMarksHarness, { fieldMarks: 'optional' });

	for (const [id, name] of [
		['notify', 'Notify on failure'],
		['retry', 'Retry failed runs']
	]) {
		const { control, shown } = marked(id);
		expect(shown(), id).toBe(name);
		await expect.element(control).toHaveAccessibleName(name);
	}
	const pause = marked('pause');
	expect(pause.shown()).toBe('Pause on errors Optional');
	await expect.element(pause.control).toHaveAccessibleName('Pause on errors Optional');
});

test('a Config without fieldMarks inside one with fieldMarks keeps the outer setting', async () => {
	await render(FieldMarksHarness, { fieldMarks: 'optional', nested: true });

	await expect.element(marked('team').control).toHaveAccessibleName('Team Optional');
	expect(marked('project').shown()).toBe('Project name');
});

test('without fieldMarks only optional marks a Field Optional', async () => {
	await render(FieldMarksHarness);

	await expect.element(marked('region').control).toHaveAccessibleName('Region Optional');
	expect(marked('region').shown()).toBe('Region Optional');
	await expect.element(marked('owner').control).toHaveAccessibleName('Owner');
	await expect.element(marked('team').control).toHaveAccessibleName('Team');
	expect(marked('team').shown()).toBe('Team');
});

test('the description of a disabled Input, Select and Switch is in tertiary text and describes the control', async () => {
	await render(DisabledReasonHarness);

	for (const id of ['input', 'select', 'switch']) {
		const root = page.getByTestId(id).element();
		const description = root.querySelector<HTMLElement>('[data-slot="field-description"]')!;
		const control = root.querySelector<HTMLElement>(
			id === 'select' ? '[role="combobox"]' : 'input'
		)!;

		await expect.element(control).toBeDisabled();
		expect(getComputedStyle(description).color, id).toBe(
			computed('color', 'var(--palta-color-content-tertiary)', description)
		);
		expect(control.getAttribute('aria-describedby')?.split(' '), id).toContain(description.id);
	}
});

/** The box of the first line of text in an element. */
function firstLine(element: Element) {
	const range = document.createRange();
	range.selectNodeContents(element);
	return range.getClientRects()[0];
}

test('a checkbox sits before its label, lined up with its first line, and a click on the label toggles it', async () => {
	onTestFinished(() => document.documentElement.removeAttribute('dir'));
	for (const dir of ['ltr', 'rtl']) {
		document.documentElement.dir = dir;
		const { unmount } = await render(FieldHarness, {
			control: 'checkbox',
			label:
				'Roll back a host that fails its health checks to the snapshot taken before the update',
			description: 'Hosts restart once.'
		});
		const box = rect(control().element());
		const name = rect(label());
		const line = firstLine(label());
		const description = rect(page.getByText('Hosts restart once.').element());

		expect(name.height).toBeGreaterThan(line.height * 1.5);
		if (dir === 'ltr') expect(box.right).toBeLessThanOrEqual(name.left);
		else expect(box.left).toBeGreaterThanOrEqual(name.right);
		expect(Math.abs(box.top + box.height / 2 - (line.top + line.height / 2))).toBeLessThan(1);
		expect(description.top).toBeGreaterThanOrEqual(name.bottom);
		if (dir === 'ltr') expect(description.left).toBe(name.left);
		else expect(description.right).toBe(name.right);

		await userEvent.click(label());
		await expect.element(control()).toBeChecked();
		await unmount();
	}
});

test('the error is announced from a live region already in the page, and focus stays put', async () => {
	const { rerender } = await render(FieldHarness);
	const region = error();

	expect(region.getAttribute('aria-live')).toBe('polite');
	expect(region.textContent?.trim()).toBe('');
	expect(region.getAttribute('role')).toBeNull();

	await control().click();
	await userEvent.tab();
	const next = page.getByRole('textbox', { name: 'Next' });
	await expect.element(next).toHaveFocus();
	await rerender({ error: 'Pick a window.' });

	expect(error()).toBe(region);
	await expect.element(region).toHaveTextContent('Pick a window.');
	expect(region.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	await expect.element(next).toHaveFocus();
});

test('a missing description or error leaves no space under the control', async () => {
	const { rerender } = await render(FieldHarness);
	const field = page.getByTestId('field').element();
	const bottom = () => rect(field).bottom;
	const input = control().element().closest('[data-slot="input"]')!;

	expect(bottom()).toBe(rect(input).bottom);
	await rerender({ error: 'Pick a window.' });
	await expect.poll(bottom).toBeGreaterThan(rect(input).bottom);
	await rerender({ error: undefined });
	await expect.poll(bottom).toBe(rect(input).bottom);
});

test('a cleared error stays only in a hidden copy, which nothing points at, until a new error replaces it', async () => {
	const { rerender } = await render(FieldHarness, { error: 'Pick a window.' });
	const field = page.getByTestId('field').element();
	const region = error();

	await rerender({ error: undefined });
	const copy = leaving();
	expect(copy?.textContent?.trim()).toBe('Pick a window.');
	expect(copy?.closest('[aria-hidden="true"]')).not.toBeNull();
	expect(error()).toBe(region);
	expect(region.textContent?.trim()).toBe('');
	expect(region.closest('[aria-hidden="true"]')).toBeNull();
	expect([...field.querySelectorAll('[aria-live]')]).toEqual([region]);
	expect([...row().querySelectorAll('[id]')]).toEqual([region]);

	await rerender({ error: 'Use a later window.' });
	expect(leaving()).toBeNull();
	await expect.element(region).toHaveTextContent('Use a later window.');
	expect(row().textContent).not.toContain('Pick a window.');
});

test('the copy of a cleared error goes when the row has closed, also under reduced motion', async () => {
	for (const reducedMotion of [false, true]) {
		const { rerender, unmount } = await render(FieldHarness, {
			error: 'Pick a window.',
			reducedMotion
		});
		await rerender({ error: undefined });
		if (!reducedMotion) expect(leaving(), 'closing').not.toBeNull();
		await settle(row());
		await expect.poll(leaving, { message: `${reducedMotion}: closed` }).toBeNull();
		await unmount();
	}
});

test('a cleared error that has closed stays gone when the error turns from one empty value to another', async () => {
	const { rerender } = await render(FieldHarness, { error: 'Pick a window.' });
	await rerender({ error: '' });
	await settle(row());
	await expect.poll(leaving).toBeNull();

	await rerender({ error: undefined });
	expect(leaving()).toBeNull();
	expect(row().hasAttribute('data-leaving')).toBe(false);
});

test('a Field mounted with an error is open in its first frame', async () => {
	await render(FieldHarness, { error: 'Pick a window.' });
	const node = row();

	expect(lasting(node, { subtree: true })).toEqual([]);
	expect(node.dataset.state).toBe('open');
	near(rect(node).bottom, rect(error()).bottom, 'the row ends under the error line', 0.5);
});

test('the error row starts at the control with the space inside it, a space-2 or a space-1 under a description, and is 0 high closed', async () => {
	const { rerender } = await render(FieldHarness, { error: 'Pick a window.' });
	const field = page.getByTestId('field').element();
	const input = control().element().closest('[data-slot="input"]')!;
	const space = (step: number) =>
		Number.parseFloat(computed('padding-top', `var(--palta-space-${step})`, field));

	near(rect(row()).top, rect(input).bottom, 'the row under the control', 0.5);
	near(rect(error()).top - rect(row()).top, space(2), 'the space in the row', 0.5);
	await rerender({ description: 'Hosts restart once.' });
	const description = page.getByText('Hosts restart once.').element();
	near(rect(row()).top, rect(description).bottom, 'the row under the description', 0.5);
	near(rect(error()).top - rect(row()).top, space(1), 'the space under a description', 0.5);
	await rerender({ error: undefined });
	await settle(row());
	near(rect(row()).height, 0, 'the closed row', 0.5);
	near(rect(field).bottom, rect(description).bottom, 'the Field under a closed row', 0.5);
});

test('in the checkbox and switch layouts the error row sits under the label, in its column', async () => {
	for (const kind of ['checkbox', 'switch'] as const) {
		const { unmount } = await render(FieldHarness, {
			control: kind,
			description: 'Hosts restart once.',
			error: 'Pick a window.'
		});
		const [line, name] = [rect(row()), rect(label())];

		near(line.left, name.left, `${kind}: the start of the label`, 0.5);
		near(line.right, name.right, `${kind}: the end of the label`, 0.5);
		expect(line.top, kind).toBeGreaterThanOrEqual(
			rect(page.getByText('Hosts restart once.').element()).bottom
		);
		await unmount();
	}
});

/** A range over `node`'s text from `start` to `end`. */
function textRange(node: Text, start: number, end: number) {
	const range = document.createRange();
	range.setStart(node, start);
	range.setEnd(node, end);
	return range;
}

/** The words of a text node, grouped by the line box each one lies on. */
function lineWords(node: Text) {
	const half = Number.parseFloat(getComputedStyle(node.parentElement!).lineHeight) / 2;
	const lines: string[][] = [];
	let top = -Infinity;
	for (const word of node.data.matchAll(/\S+/g)) {
		const box = textRange(node, word.index, word.index + word[0].length).getBoundingClientRect();
		if (box.top > top + half) lines.push([]);
		top = Math.max(top, box.top);
		lines.at(-1)!.push(word[0]);
	}
	return lines;
}

// text-wrap pretty is in Chromium and WebKit, balance in all three engines; without either, a
// line breaks where it fills, so the check runs only where the engine has one.
test('an error or a description that wraps to two lines leaves more than one word on the last', async (context) => {
	if (!CSS.supports('text-wrap', 'pretty') && !CSS.supports('text-wrap', 'balance'))
		context.skip('the engine has neither text-wrap pretty nor balance');
	const texts = {
		error: 'Use letters, digits and hyphens only.',
		description: 'The name other hosts on the network use to reach this one.'
	};
	for (const [kind, text] of Object.entries(texts)) {
		const { unmount } = await render(FieldHarness, { [kind]: text });
		const field = page.getByTestId('field').element() as HTMLElement;
		const line = field.querySelector(`[data-slot="field-${kind}"]`)!;
		const node = messageNode(line) as Text;
		const column = field.parentElement!;

		// A width between the text without its last word and the whole text, on one line: filled
		// line by line, the last word goes down alone.
		column.style.inlineSize = '1000px';
		const first = node.data.search(/\S/);
		const last = node.data.trimEnd().lastIndexOf(' ');
		const end = node.data.trimEnd().length;
		const head = textRange(node, first, last).getBoundingClientRect().width;
		const whole = textRange(node, first, end).getBoundingClientRect();
		const indent = whole.left - rect(field).left;
		column.style.inlineSize = `${indent + (head + whole.width) / 2}px`;

		const lines = lineWords(node);
		expect(lines.length, `${kind}: lines`).toBe(2);
		expect(
			lines[1].length,
			`${kind}: words on the last line, of ${JSON.stringify(lines)}`
		).toBeGreaterThan(1);
		await unmount();
	}
});

test('a palta-select is as tall as a medium Input, and its text is 16px on a coarse pointer', async (context) => {
	await render(FieldHarness, { control: 'select' });
	const select = control().element().parentElement!;
	const input = page
		.getByRole('textbox', { name: 'Next' })
		.element()
		.closest('[data-slot="input"]')!;

	expect(rect(select).height).toBe(rect(input).height);
	expect(getComputedStyle(select).fontSize).toBe(getComputedStyle(input).fontSize);

	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(getComputedStyle(select).fontSize).toBe('16px');
	expect(rect(select).height).toBe(rect(input).height);
});

test('a palta-checkbox has the fill and shadow of an Input, and the action color for its fill and edge when checked', async () => {
	await render(FieldHarness, { control: 'checkbox' });
	const node = control().element() as HTMLInputElement;
	const settle = () => Promise.all(node.getAnimations().map((animation) => animation.finished));

	await userEvent.unhover(node);
	await settle();
	expect(getComputedStyle(node).backgroundColor).toBe(
		computed('background-color', 'var(--palta-color-control-fill)', node)
	);
	expect(getComputedStyle(node).boxShadow).toBe(
		computed('box-shadow', 'var(--palta-shadow-field)', node)
	);

	await userEvent.click(node);
	expect(node.checked).toBe(true);
	await settle();
	expect(getComputedStyle(node).backgroundColor).toBe(
		computed('background-color', 'var(--palta-color-action)', node)
	);
	expect(getComputedStyle(node).borderTopColor).toBe(
		computed('border-top-color', 'var(--palta-color-action)', node)
	);
	expect(getComputedStyle(node).boxShadow).toBe(
		computed('box-shadow', 'var(--palta-shadow-field)', node)
	);
});

test('every kind of control in a Field has no axe violations in every theme', async () => {
	const kinds = ['input', 'textarea', 'select', 'checkbox'] as const;
	await expectNoAxe(
		FieldHarness,
		kinds.map((control) => ({
			control,
			description: 'Hosts restart once.',
			error: 'Pick a window.',
			required: true
		}))
	);
});
