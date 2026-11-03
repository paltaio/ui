import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconEdit } from '../../icons/index.js';
import Input from '../input/Input.svelte';
import { computed, resolve, settle, shownColors } from '../style.test.utils.js';
import Button from './Button.svelte';
import ButtonForm from './ButtonForm.test.svelte';
import ButtonVariants from './ButtonVariants.test.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

test('renders a button of type button with default variant and size', async () => {
	await render(Button, { children: text('Save') });
	const button = page.getByRole('button', { name: 'Save', exact: true });

	await expect.element(button).toHaveAttribute('type', 'button');
	await expect.element(button).toHaveAttribute('data-slot', 'button');
	await expect.element(button).toHaveAttribute('data-variant', 'soft');
	await expect.element(button).toHaveAttribute('data-size', 'md');
	await expect.element(button).not.toHaveAttribute('aria-busy');
	await expect.element(button).not.toHaveAttribute('data-loading');
	await expect.element(button).not.toHaveAttribute('aria-describedby');
});

test('sets variant and size attributes', async () => {
	await render(Button, { variant: 'danger', size: 'sm', children: text('Delete') });
	const button = page.getByRole('button', { name: 'Delete', exact: true });

	await expect.element(button).toHaveAttribute('data-variant', 'danger');
	await expect.element(button).toHaveAttribute('data-size', 'sm');
	await expect.element(button).toHaveClass('palta-button');
});

test('renders a link when href is set', async () => {
	await render(Button, { href: '/docs', children: text('Docs') });
	const link = page.getByRole('link', { name: 'Docs', exact: true });

	await expect.element(link).toHaveAttribute('href', '/docs');
	await expect.element(link).not.toHaveAttribute('type');
	await expect.element(link).not.toHaveAttribute('aria-disabled');
	expect(page.getByRole('button').query()).toBeNull();
});

test('a disabled link drops href and leaves the tab order', async () => {
	const onclick = vi.fn();
	await render(Button, { href: '/docs', disabled: true, onclick, children: text('Docs') });
	const link = page.getByRole('link', { name: 'Docs', exact: true });

	await expect.element(link).not.toHaveAttribute('href');
	await expect.element(link).toHaveAttribute('aria-disabled', 'true');
	await expect.element(link).toHaveAttribute('role', 'link');
	await expect.element(link).toHaveAttribute('tabindex', '-1');
	link.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
	expect(onclick).not.toHaveBeenCalled();
});

test('a disabled button ignores clicks', async () => {
	const onclick = vi.fn();
	await render(Button, { disabled: true, onclick, children: text('Save') });
	const button = page.getByRole('button', { name: 'Save', exact: true });

	await expect.element(button).toBeDisabled();
	await expect.element(button).toHaveAttribute('data-disabled');
	button.element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
	expect(onclick).not.toHaveBeenCalled();
});

test('a disabled soft button has the edge of a disabled field, so their edges line up', async () => {
	await render(Button, { disabled: true, children: text('Save') });
	await render(Input, { disabled: true, 'aria-label': 'Name' });
	const button = page.getByRole('button', { name: 'Save' }).element();
	const field = page.getByRole('textbox', { name: 'Name' }).element().parentElement!;

	expect(getComputedStyle(button).boxShadow).toBe(
		computed('box-shadow', `inset 0 0 0 1px ${getComputedStyle(field).borderTopColor}`, button)
	);
	expect(button.getBoundingClientRect().height).toBe(field.getBoundingClientRect().height);
});

test('loading keeps the name, describes the state and blocks activation', async () => {
	const onclick = vi.fn();
	await render(Button, { loading: true, onclick, children: text('Save') });
	const button = page.getByRole('button', { name: 'Save', exact: true });

	await expect.element(button).toHaveAccessibleName('Save');
	await expect.element(button).toHaveAccessibleDescription('Loading');
	await expect.element(button).toHaveAttribute('aria-busy', 'true');
	await expect.element(button).toHaveAttribute('data-loading');
	await expect.element(button).toBeEnabled();
	expect(page.getByRole('status').query()).toBeNull();
	expect(button.element().querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');

	button.element().focus();
	await userEvent.keyboard('{Enter}');
	await button.click();
	expect(onclick).not.toHaveBeenCalled();
});

test('loading description comes from loadingLabel and keeps aria-describedby', async () => {
	const { container } = await render(Button, {
		loading: true,
		loadingLabel: 'Saving',
		'aria-describedby': 'hint',
		children: text('Save')
	});
	const hint = document.createElement('p');
	hint.id = 'hint';
	hint.textContent = 'Saves a draft';
	container.append(hint);

	await expect
		.element(page.getByRole('button', { name: 'Save', exact: true }))
		.toHaveAccessibleDescription('Saving Saves a draft');
});

test('loading keeps the width of a button with no icon', async () => {
	const { rerender } = await render(ButtonForm, { onsubmit: vi.fn() });
	const button = page.getByRole('button', { name: 'Send', exact: true }).element();
	const idle = button.getBoundingClientRect().width;

	await rerender({ loading: true });
	await expect.element(button).toHaveAttribute('aria-busy', 'true');
	expect(button.getBoundingClientRect().width).toBe(idle);
});

test('focus stays on a button that starts loading', async () => {
	const onsubmit = vi.fn();
	const { rerender } = await render(ButtonForm, { onsubmit });
	const button = page.getByRole('button', { name: 'Send', exact: true });

	await page.getByRole('textbox', { name: 'Name' }).click();
	await userEvent.tab();
	await expect.element(button).toHaveFocus();

	await rerender({ loading: true });
	await expect.element(button).toHaveAttribute('aria-busy', 'true');
	await expect.element(button).toHaveFocus();
});

test('a loading submit button blocks click and implicit submission', async () => {
	const onsubmit = vi.fn();
	const { rerender } = await render(ButtonForm, { onsubmit, loading: true });
	const button = page.getByRole('button', { name: 'Send', exact: true });
	const field = page.getByRole('textbox', { name: 'Name' });

	await button.click();
	await field.click();
	await userEvent.keyboard('{Enter}');
	expect(onsubmit).not.toHaveBeenCalled();

	await rerender({ loading: false });
	await field.click();
	await userEvent.keyboard('{Enter}');
	expect(onsubmit).toHaveBeenCalledOnce();
});

test('a loading link drops href and does not navigate on any click', async () => {
	const onclick = vi.fn();
	await render(Button, { href: '#moved', loading: true, onclick, children: text('Docs') });
	const link = page.getByRole('link', { name: 'Docs', exact: true });

	await expect.element(link).not.toHaveAttribute('href');
	await expect.element(link).toHaveAttribute('role', 'link');
	await expect.element(link).toHaveAttribute('aria-disabled', 'true');
	await expect.element(link).toHaveAttribute('aria-busy', 'true');
	await expect.element(link).toHaveAttribute('tabindex', '0');

	const auxclick = vi.fn();
	link.element().addEventListener('auxclick', auxclick);
	await link.click({ force: true });
	await link.click({ button: 'middle', force: true });
	expect(auxclick).toHaveBeenCalledOnce();
	expect(onclick).not.toHaveBeenCalled();
	expect(location.hash).toBe('');
});

test('shows the icon before the children', async () => {
	await render(Button, { icon: iconEdit, children: text('Edit') });
	const button = page.getByRole('button', { name: 'Edit', exact: true }).element();

	expect(button.firstElementChild?.getAttribute('data-slot')).toBe('icon');
	expect(button.hasAttribute('data-icon-only')).toBe(false);
});

test('an icon without children is square at every size', async () => {
	const { container } = await render(ButtonVariants);
	const buttons = container.querySelectorAll('[data-icon-only]');

	expect(buttons.length).toBeGreaterThan(0);
	for (const button of buttons) {
		const { width, height } = button.getBoundingClientRect();
		expect(width).toBe(height);
	}
});

test('the spinner takes the place of the icon while loading', async () => {
	await render(Button, { icon: iconEdit, loading: true, 'aria-label': 'Edit' });
	const icons = page
		.getByRole('button', { name: 'Edit', exact: true })
		.element()
		.querySelectorAll('svg');

	expect(icons).toHaveLength(1);
	expect(icons[0].classList).toContain('palta-spinner-icon');
});

test('warns in development when an icon-only button has no name', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await render(Button, { icon: iconEdit });

	expect(warn).toHaveBeenCalledWith(
		'Button: an icon-only button needs aria-label or aria-labelledby'
	);
	warn.mockRestore();
});

/**
 * axe cannot measure contrast over a gradient, so each button with a sheen gets a solid fill:
 * its background color composited with the sheen color at one end of the gradient.
 */
function flattenSheen(container: HTMLElement, end: 'top' | 'bottom') {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('no 2d canvas context');
	for (const button of container.querySelectorAll<HTMLElement>('[data-slot="button"]')) {
		const style = getComputedStyle(button);
		if (style.backgroundImage === 'none') continue;
		context.clearRect(0, 0, 1, 1);
		context.fillStyle = style.backgroundColor;
		context.fillRect(0, 0, 1, 1);
		context.fillStyle = style.getPropertyValue(`--palta-color-sheen-${end}`);
		context.fillRect(0, 0, 1, 1);
		const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
		button.style.backgroundImage = 'none';
		button.style.backgroundColor = `rgb(${r} ${g} ${b})`;
	}
}

test('in paper a Danger button is the danger fill, flat, with no sheen or shadow', async () => {
	const html = document.documentElement;
	html.dataset.theme = 'paper';
	onTestFinished(() => html.removeAttribute('data-theme'));
	await render(Button, { variant: 'danger', children: text('Delete') });
	const button = page.getByRole('button', { name: 'Delete' }).element();
	// Well below the button, so it shows no hover fill.
	await commands.mouse({ to: { selector: '[data-slot="button"]', x: 0.5, y: 4 } });
	await settle(button);
	const style = getComputedStyle(button);

	expect(style.backgroundColor).toBe(resolve('var(--palta-color-danger-fill)', button));
	expect(shownColors(style.backgroundImage, style.boxShadow)).toEqual([]);
});

test('in paper the focus ring of a Primary button stands apart from its fill', async () => {
	const html = document.documentElement;
	html.dataset.theme = 'paper';
	onTestFinished(() => html.removeAttribute('data-theme'));
	await render(Button, { variant: 'primary', children: text('Save') });
	await userEvent.tab();
	const button = page.getByRole('button', { name: 'Save' }).element();

	expect(button.matches(':focus-visible')).toBe(true);
	expect(Number.parseFloat(getComputedStyle(button).outlineOffset)).toBeGreaterThan(0);
});

test('every variant, size and state has no axe violations', async () => {
	const { container } = await render(ButtonVariants);

	expect(page.getByRole('button').all()).toHaveLength(32);
	const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
	expect(results.violations).toEqual([]);

	for (const end of ['top', 'bottom'] as const) {
		flattenSheen(container, end);
		const contrast = await axe.run(container, { runOnly: ['color-contrast'] });

		expect(contrast.violations).toEqual([]);
		expect(contrast.incomplete).toEqual([]);
		expect(contrast.passes[0]?.nodes.length).toBeGreaterThan(0);
	}
});
