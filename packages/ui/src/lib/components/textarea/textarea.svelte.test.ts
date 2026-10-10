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
	const screen = await render(Button, {});
	const button = screen.getByRole('button').element();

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
	expect(getComputedStyle(node).outlineStyle).toBe('solid');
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

test('rest, focus, disabled, read-only and invalid look as they do on Input', async () => {
	await render(TextareaCases);
	const field = (name: string) => page.getByRole('textbox', { name, exact: true }).element();
	/** A style of the given property, as an element next to the fields computes it. */
	const computed = (property: 'color' | 'backgroundColor' | 'boxShadow', value: string) => {
		const probe = document.createElement('span');
		probe.style[property] = value;
		field('Summary').after(probe);
		const result = getComputedStyle(probe)[property];
		probe.remove();
		return result;
	};
	const raised = (edge: string) =>
		computed('boxShadow', `0 0 0 1px ${edge}, var(--palta-shadow-raised)`);
	const mix = (color: string, amount: number) =>
		computed('color', `color-mix(in oklab, var(${color}) ${amount}%, transparent)`);
	const outline = (name: string) => {
		const style = getComputedStyle(field(name));
		return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor];
	};
	/** The 2px focus ring of a Button, 1px out, in the given color. */
	const ring = (color: string) => ['solid', '2px', '1px', color];
	const release = field('Release notes');

	await userEvent.unhover(release);
	await Promise.all(release.getAnimations().map((animation) => animation.finished));
	const rest = getComputedStyle(release);
	expect(rest.borderTopColor).toBe('rgba(0, 0, 0, 0)');
	expect(rest.backgroundColor).toBe(computed('backgroundColor', 'var(--palta-color-control-fill)'));
	expect(rest.boxShadow).toBe(raised('transparent'));

	const disabled = getComputedStyle(field('Reason'));
	expect(disabled.boxShadow).toBe(
		computed('boxShadow', '0 0 0 1px var(--palta-color-border-subtle)')
	);
	expect(disabled.color).toBe(computed('color', 'var(--palta-color-content-disabled)'));
	expect(disabled.resize).toBe('none');

	const readonly = getComputedStyle(field('Rollback plan'));
	expect(readonly.backgroundColor).toBe('rgba(0, 0, 0, 0)');
	expect(readonly.boxShadow).toBe(
		computed('boxShadow', '0 0 0 1px transparent, 0 0 0 1px var(--palta-color-border-default)')
	);
	expect(readonly.color).toBe(computed('color', 'var(--palta-color-content-secondary)'));
	expect(readonly.resize).toBe('none');
	await userEvent.click(field('Rollback plan'));
	await userEvent.keyboard('x');
	await expect
		.element(field('Rollback plan'))
		.toHaveValue('Restore the snapshot taken before the update.');

	const danger = raised('color-mix(in oklab, var(--palta-color-status-danger) 40%, transparent)');
	expect(getComputedStyle(field('Summary')).boxShadow).toBe(danger);
	await userEvent.click(field('Summary'));
	expect(getComputedStyle(field('Summary')).boxShadow).toBe(danger);
	expect(outline('Summary')).toEqual(ring(mix('--palta-color-status-danger', 60)));
	await userEvent.click(release);
	expect(outline('Release notes')).toEqual(ring(mix('--palta-color-accent', 45)));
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
		await unmount();
	}
});
