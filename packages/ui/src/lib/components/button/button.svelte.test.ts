import axe from 'axe-core';
import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconClose, iconEdit } from '../../icons/index.js';
import Input from '../input/Input.svelte';
import { allSides, hitsAround, tab } from '../shared.test.utils.js';
import {
	computed,
	forcedColors,
	line,
	lines,
	outline,
	resolve,
	settle
} from '../style.test.utils.js';
import ButtonEdges from './ButtonEdges.test.svelte';
import Button from './Button.svelte';
import ButtonForm from './ButtonForm.test.svelte';
import ButtonVariants from './ButtonVariants.test.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));
const named = (name: string) => page.getByRole('button', { name, exact: true });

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

/** Records `defaultPrevented` of each click that bubbles up to the document until the test ends. */
function documentClicks() {
	const seen: boolean[] = [];
	const listener = (event: MouseEvent) => seen.push(event.defaultPrevented);
	document.addEventListener('click', listener);
	onTestFinished(() => document.removeEventListener('click', listener));
	return seen;
}

test('with focusableWhenDisabled a disabled button keeps focus and its tab stop, and drops a click or Enter', async () => {
	const onclick = vi.fn();
	const onsubmit = vi.fn();
	const { rerender } = await render(ButtonForm, { focusableWhenDisabled: true, onclick, onsubmit });
	const button = page.getByRole('button', { name: 'Send', exact: true });

	await page.getByRole('textbox', { name: 'Name' }).click();
	await userEvent.tab();
	await expect.element(button).toHaveFocus();

	await rerender({ disabled: true });
	await expect.element(button).toHaveAttribute('aria-disabled', 'true');
	await expect.element(button).toHaveAttribute('data-disabled');
	expect(button.element().hasAttribute('disabled'), 'no native disabled').toBe(false);
	await expect.element(button).toHaveFocus();

	// Still a tab stop while disabled.
	await page.getByRole('textbox', { name: 'Name' }).click();
	await userEvent.tab();
	await expect.element(button).toHaveFocus();

	const clicks = documentClicks();
	await userEvent.keyboard('{Enter}');
	await button.click({ force: true });
	expect(onclick).not.toHaveBeenCalled();
	expect(onsubmit).not.toHaveBeenCalled();
	expect(clicks, 'each click bubbles with its default prevented').toEqual([true, true]);
});

test('a disabled link with focusableWhenDisabled drops href and stays in the tab order', async () => {
	const onclick = vi.fn();
	await render(Button, {
		href: '#moved',
		disabled: true,
		focusableWhenDisabled: true,
		onclick,
		children: text('Docs')
	});
	const link = page.getByRole('link', { name: 'Docs', exact: true });

	await expect.element(link).not.toHaveAttribute('href');
	await expect.element(link).toHaveAttribute('aria-disabled', 'true');
	await expect.element(link).toHaveAttribute('tabindex', '0');
	await link.click({ force: true });
	expect(onclick).not.toHaveBeenCalled();
	expect(location.hash).toBe('');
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
	const shown = [...button.children].filter(
		(child) => child.getAttribute('data-slot') !== 'button-hit'
	);

	expect(shown.map((child) => child.getAttribute('data-slot') ?? child.className)).toEqual([
		'icon',
		'palta-button-label'
	]);
	expect(button.hasAttribute('data-icon-only')).toBe(false);
});

test('every button and link, loading, disabled or icon-only, starts with one empty hit area hidden from assistive technology', async () => {
	const { container } = await render(ButtonVariants);
	const buttons = [...container.querySelectorAll('[data-slot="button"]')];

	expect(buttons.map((button) => button.tagName)).toContain('A');
	expect(buttons.map((button) => button.tagName)).toContain('BUTTON');
	for (const button of buttons) {
		const hits = button.querySelectorAll(':scope > [data-slot="button-hit"]');
		expect(hits, button.outerHTML).toHaveLength(1);
		expect(button.firstElementChild).toBe(hits[0]);
		expect(hits[0].getAttribute('aria-hidden')).toBe('true');
		expect(hits[0].textContent).toBe('');
	}
});

test('under a fine pointer a small icon-only button takes the pointer on its box and nowhere past it', async () => {
	await render(Button, {
		size: 'sm',
		variant: 'ghost',
		icon: iconClose,
		'aria-label': 'Close',
		style: 'margin: 16px'
	});
	const button = page.getByRole('button', { name: 'Close', exact: true }).element();

	expect(hitsAround(button, -0.5)).toEqual(allSides(true));
	expect(hitsAround(button, 1)).toEqual(allSides(false));
});

test('with the 44px hit area of a coarse pointer an icon-only button takes the pointer 44px each way around its middle, and a wider text button only on the block axis', async () => {
	const style = 'margin: 16px; --palta-button-hit: 44px';
	await render(Button, { size: 'sm', icon: iconClose, 'aria-label': 'Close small', style });
	await render(Button, { icon: iconClose, 'aria-label': 'Close medium', style });
	await render(Button, { children: text('Download the backup'), style });
	const small = page.getByRole('button', { name: 'Close small' }).element();
	const medium = page.getByRole('button', { name: 'Close medium' }).element();
	const wide = page.getByRole('button', { name: 'Download the backup' }).element();

	expect(hitsAround(small, 7.5), 'sm, 7.5px out').toEqual(allSides(true));
	expect(hitsAround(small, 9), 'sm, 9px out').toEqual(allSides(false));
	expect(hitsAround(medium, 5.5), 'md, 5.5px out').toEqual(allSides(true));
	expect(hitsAround(medium, 7), 'md, 7px out').toEqual(allSides(false));
	expect(wide.getBoundingClientRect().width).toBeGreaterThan(44);
	const blockOnly = { top: true, right: false, bottom: true, left: false };
	expect(hitsAround(wide, 1), 'text, 1px out').toEqual(blockOnly);
	expect(hitsAround(wide, 5.5), 'text, 5.5px out').toEqual(blockOnly);
});

test('danger-soft has the soft fill and shadow, with its text in the muted danger ink', async () => {
	await render(Button, { variant: 'soft', children: text('Download') });
	await render(Button, { variant: 'danger-soft', children: text('Delete') });
	const soft = getComputedStyle(page.getByRole('button', { name: 'Download' }).element());
	const button = page.getByRole('button', { name: 'Delete', exact: true });
	const style = getComputedStyle(button.element());

	await expect.element(button).toHaveAttribute('data-variant', 'danger-soft');
	expect(style.backgroundColor).toBe(soft.backgroundColor);
	expect(style.backgroundImage).toBe('none');
	expect(style.boxShadow).toBe(soft.boxShadow);
	expect(style.color).toBe(resolve('var(--palta-color-tone-danger-ink-muted)', button.element()));
});

test('a disabled danger-soft button has disabled text', async () => {
	await render(Button, { variant: 'danger-soft', disabled: true, children: text('Delete') });
	const button = page.getByRole('button', { name: 'Delete', exact: true }).element();

	expect(getComputedStyle(button).color).toBe(
		resolve('var(--palta-color-content-disabled)', button)
	);
});

test('a hovered danger-soft button takes the soft hover fill and keeps its muted danger ink', async () => {
	await render(Button, { variant: 'danger-soft', children: text('Delete') });
	const button = page.getByRole('button', { name: 'Delete', exact: true });

	await userEvent.hover(button);
	await settle(button.element());
	const style = getComputedStyle(button.element());
	expect(style.backgroundColor).toBe(
		resolve('var(--palta-color-control-fill-hover)', button.element())
	);
	expect(style.color).toBe(resolve('var(--palta-color-tone-danger-ink-muted)', button.element()));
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

test('a snippet icon with no children renders, and the button is icon-only and square', async () => {
	const picture = createRawSnippet(() => ({
		render: () =>
			'<span data-testid="picture" style="display: block; inline-size: 20px; block-size: 20px"></span>'
	}));
	await render(Button, { icon: picture, 'aria-label': 'Account' });
	const button = page.getByRole('button', { name: 'Account', exact: true }).element();
	const { width, height } = button.getBoundingClientRect();

	expect(button.querySelector('[data-testid="picture"]')).not.toBeNull();
	expect(button.hasAttribute('data-icon-only')).toBe(true);
	expect(width).toBe(height);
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

test('in forced colors a primary, soft, danger and danger-soft Button have a 1px CanvasText edge inside the box, a ghost one none, and a focused one only the focus ring', async (context) => {
	const system = await forcedColors(context);
	await render(ButtonEdges);
	const edge = line(system('CanvasText'));

	for (const name of ['Primary', 'Soft', 'Danger', 'Danger soft']) {
		expect(outline(named(name).element()), name).toEqual(edge);
	}
	expect(getComputedStyle(named('Ghost').element()).outlineStyle).toBe('none');

	await tab(named('Primary'));
	const node = named('Primary').element();
	expect(outline(node)).toEqual([
		'solid',
		computed('outline-width', 'var(--palta-focus-width)', node),
		computed('outline-offset', 'var(--palta-focus-offset)', node),
		system('CanvasText')
	]);
});

test('in forced colors a hovered ghost or soft Button has a 1px Highlight line inside the box, and a hovered disabled one does not', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ButtonEdges);
	const highlight = line(system('Highlight'));

	for (const name of ['Ghost', 'Soft']) {
		await userEvent.hover(named(name));
		expect(named(name).element().matches(':hover')).toBe(true);
		expect(lines(named(name).element()), name).toContainEqual(highlight);
	}
	await userEvent.hover(named('Disabled soft'));
	expect(named('Disabled soft').element().matches(':hover')).toBe(true);
	expect(lines(named('Disabled soft').element())).not.toContainEqual(highlight);
});

test('in forced colors a disabled soft Button has a GrayText edge', async (context) => {
	const system = await forcedColors(context);
	await render(ButtonEdges);

	expect(outline(named('Disabled soft').element())).toEqual(line(system('GrayText')));
});
