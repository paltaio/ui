import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Button from '../button/Button.svelte';
import Textarea from './Textarea.svelte';
import TextareaCases from './TextareaCases.test.svelte';
import TextareaHarness from './TextareaHarness.test.svelte';

const notes = () => page.getByRole('textbox', { name: 'Notes' });
const height = (element: Element) => element.getBoundingClientRect().height;

/** The border-box height of the field with `count` lines of text. */
function lines(element: Element, count: number) {
	const style = getComputedStyle(element);
	const px = (value: string) => Number.parseFloat(value);
	return (
		count * px(style.lineHeight) +
		px(style.paddingTop) +
		px(style.paddingBottom) +
		px(style.borderTopWidth) +
		px(style.borderBottomWidth)
	);
}

test('shows 3 lines by default, or rows lines', async () => {
	const { rerender } = await render(Textarea, { 'aria-label': 'Notes' });
	const node = notes().element();

	expect(height(node)).toBe(lines(node, 3));
	await rerender({ rows: 5 });
	await expect.poll(() => height(node)).toBe(lines(node, 5));
	await rerender({ rows: 1 });
	await expect.poll(() => height(node)).toBe(lines(node, 1));
});

test('one row is as tall as a medium Button, on a fine and a coarse pointer', async (context) => {
	await render(Textarea, { 'aria-label': 'Notes', rows: 1 });
	const { container } = await render(Button, {});
	const button = container.querySelector('button');
	if (!button) throw new Error('no button');

	expect(height(notes().element())).toBe(height(button));

	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(getComputedStyle(notes().element()).fontSize).toBe('16px');
	expect(height(notes().element())).toBe(height(button));
});

test('focus moves nothing: the field and its text keep their size and place', async () => {
	await render(Textarea, { 'aria-label': 'Notes', value: 'web-01' });
	const node = notes().element() as HTMLTextAreaElement;
	const before = [node.getBoundingClientRect().toJSON(), node.clientWidth, node.clientHeight];

	await notes().click();
	await expect.element(notes()).toHaveFocus();
	expect(getComputedStyle(node).getPropertyValue('--palta-input-ring').trim()).not.toBe(
		'transparent'
	);
	expect([node.getBoundingClientRect().toJSON(), node.clientWidth, node.clientHeight]).toEqual(
		before
	);
});

test('grows a line at a time up to maxRows, then scrolls, and shrinks back as text goes', async () => {
	await render(TextareaHarness, { rows: 2, maxRows: 4 });
	const node = notes().element() as HTMLTextAreaElement;

	await notes().click();
	await userEvent.keyboard('a');
	expect(height(node)).toBe(lines(node, 2));
	for (const [key, count] of [
		['b', 2],
		['c', 3],
		['d', 4],
		['e', 4]
	] as const) {
		await userEvent.keyboard(`{Enter}${key}`);
		await expect.poll(() => height(node)).toBe(lines(node, count));
	}
	expect(node.scrollHeight).toBeGreaterThan(node.clientHeight);

	for (const count of [4, 3, 2, 2]) {
		await userEvent.keyboard('{Backspace}{Backspace}');
		await expect.poll(() => height(node)).toBe(lines(node, count));
	}
	expect(node.value).toBe('a');
	expect(node.scrollHeight).toBe(node.clientHeight);
});

test('without field-sizing it keeps rows lines and scrolls', async () => {
	const value = ['web-01', 'web-02', 'web-03', 'db-01', 'db-02', 'cache-01'].join('\n');
	await render(TextareaHarness, { rows: 2, maxRows: 4, value, style: 'field-sizing: fixed' });
	const node = notes().element();

	expect(height(node)).toBe(lines(node, 2));
	expect(node.scrollHeight).toBeGreaterThan(node.clientHeight);
});

test('has no resize handle where it sizes to its text, and resizes vertically elsewhere', async () => {
	await render(Textarea, { 'aria-label': 'Notes' });

	expect(getComputedStyle(notes().element()).resize).toBe(
		CSS.supports('field-sizing', 'content') ? 'none' : 'vertical'
	);
});

test('binds its value both ways', async () => {
	const { rerender } = await render(TextareaHarness, { value: 'web-01' });

	await expect.element(notes()).toHaveValue('web-01');
	await notes().fill('web-01\nweb-02');
	await expect.poll(() => page.getByTestId('value').element().textContent).toBe('web-01\nweb-02');
	await rerender({ value: 'db-01' });
	await expect.element(notes()).toHaveValue('db-01');
});

test('disabled, read-only and invalid look as they do on Input', async () => {
	await render(TextareaCases);
	const field = (name: string) => page.getByRole('textbox', { name, exact: true }).element();
	const resolve = (color: string) => {
		const probe = document.createElement('span');
		probe.style.color = color;
		field('Summary').after(probe);
		const value = getComputedStyle(probe).color;
		probe.remove();
		return value;
	};
	const edge = (name: string) => getComputedStyle(field(name)).borderTopColor;
	const rest = getComputedStyle(field('Release notes'));

	const disabled = getComputedStyle(field('Reason'));
	expect(disabled.opacity).toBe('0.5');
	expect(disabled.resize).toBe('none');

	const readonly = getComputedStyle(field('Rollback plan'));
	expect(readonly.backgroundColor).toBe(rest.backgroundColor);
	expect(edge('Rollback plan')).toBe(rest.borderTopColor);
	expect(readonly.color).toBe(resolve('var(--palta-color-content-secondary)'));
	expect(readonly.resize).toBe('none');
	await userEvent.click(field('Rollback plan'));
	await userEvent.keyboard('x');
	await expect
		.element(field('Rollback plan'))
		.toHaveValue('Restore the snapshot taken before the update.');

	const danger = resolve('color-mix(in oklab, var(--palta-color-status-danger) 50%, transparent)');
	expect(edge('Summary')).toBe(danger);
	await userEvent.click(field('Summary'));
	expect(edge('Summary')).toBe(danger);
	await userEvent.click(field('Release notes'));
	expect(getComputedStyle(field('Release notes')).outlineStyle).toBe('none');
	expect(edge('Release notes')).toBe(resolve('var(--palta-color-ring)'));
});

test('on a coarse pointer the text is 16px, on a fine pointer it follows the type scale', async (context) => {
	const { container } = await render(Textarea, { 'aria-label': 'Notes' });
	const style = () => getComputedStyle(notes().element());
	const token = (name: string) => getComputedStyle(container).getPropertyValue(name).trim();

	expect(style().fontSize).toBe(token('--palta-text-body'));
	expect(style().lineHeight).toBe(token('--palta-leading-body'));

	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(style().fontSize).toBe('16px');
	expect(style().lineHeight).toBe(token('--palta-leading-heading'));
	expect(height(notes().element())).toBe(lines(notes().element(), 3));
});

test('the rows and states cases have no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(TextareaCases, { theme });
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
		unmount();
	}
});
