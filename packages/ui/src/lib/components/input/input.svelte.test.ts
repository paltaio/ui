import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconSearch } from '../../icons/index.js';
import { resolve, settle } from '../style.test.utils.js';
import CopyEndHarness from './CopyEndHarness.test.svelte';
import Input from './Input.svelte';
import InputHarness from './InputHarness.test.svelte';
import SurfacesHarness from './SurfacesHarness.test.svelte';

const field = (name: string) => page.getByRole('textbox', { name, exact: true });
const box = (control: Element) => {
	const node = control.closest<HTMLElement>('[data-slot="input"]');
	if (!node) throw new Error('the control is not in an input box');
	return node;
};
const rect = (element: Element) => element.getBoundingClientRect();

/** A box shadow as the element computes it, so it compares equal to computed shadows. */
function shadow(value: string, within: Element) {
	const probe = document.createElement('span');
	probe.style.boxShadow = value;
	within.after(probe);
	const computed = getComputedStyle(probe).boxShadow;
	probe.remove();
	return computed;
}

const mix = (color: string, amount: number, node: Element) =>
	resolve(`color-mix(in oklab, var(${color}) ${amount}%, transparent)`, node);

/** The raised edge of a soft Button, with the edge of a state laid over it. */
const raised = (edge: string, node: Element) =>
	shadow(`0 0 0 1px ${edge}, var(--palta-shadow-raised)`, node);

/** The focus ring: its style, width, offset, and color. */
const outline = (node: Element) => {
	const style = getComputedStyle(node);
	return [style.outlineStyle, style.outlineWidth, style.outlineOffset, style.outlineColor];
};

/** Paints the colors over each other, as the browser composites them, and reads back the pixel. */
function paint(...colors: string[]) {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('no 2d canvas context');
	for (const color of colors) {
		context.fillStyle = color;
		context.fillRect(0, 0, 1, 1);
	}
	return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

function contrast(a: number[], b: number[]) {
	const luminance = (rgb: number[]) => {
		const [r, g, bl] = rgb.map((value) => {
			const channel = value / 255;
			return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
	};
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
}

test('each size is as tall as the Button of that size', async () => {
	await render(InputHarness);

	for (const size of ['Small', 'Medium']) {
		const input = box(field(`${size} field`).element());
		const button = page.getByRole('button', { name: `${size} button` }).element();
		expect(rect(input).height).toBe(rect(button).height);
	}
	expect(box(field('Small field').element()).dataset.size).toBe('sm');
	expect(box(field('Medium field').element()).dataset.size).toBe('md');
});

test('focus draws the 2px ring of a Button, 1px out, in the accent at 45%, and keeps the edge', async () => {
	await render(InputHarness);
	const control = field('Small field');
	const node = box(control.element());
	const edge = getComputedStyle(node).boxShadow;

	expect(getComputedStyle(node).outlineStyle).toBe('none');
	(control.element() as HTMLElement).focus();
	await expect.element(control).toHaveFocus();
	await settle(node);
	expect(outline(node)).toEqual(['solid', '2px', '1px', mix('--palta-color-accent', 45, node)]);
	expect(getComputedStyle(node).boxShadow).toBe(edge);
	expect(getComputedStyle(control.element()).outlineStyle).toBe('none');
});

test('focus moves nothing: the box and the text keep their size and place', async () => {
	await render(InputHarness, { search: 'nightly' });
	const control = page.getByRole('searchbox', { name: 'Search snapshots' });
	const parts = () =>
		[box(control.element()), control.element(), box(control.element()).querySelector('svg')!].map(
			(part) => rect(part).toJSON()
		);
	const before = parts();

	await control.click();
	await expect.element(control).toHaveFocus();
	expect(getComputedStyle(box(control.element())).outlineStyle).toBe('solid');
	expect(parts()).toEqual(before);
});

test('a disabled field takes no focus or text, and has a flat subtle edge, the fill, and disabled text', async () => {
	await render(InputHarness);
	const control = field('Group');
	const node = box(control.element());
	const style = getComputedStyle(node);

	await expect.element(control).toBeDisabled();
	expect(style.backgroundColor).toBe(resolve('var(--palta-color-control-fill)', node));
	expect(style.boxShadow).toBe(shadow('0 0 0 1px var(--palta-color-border-subtle)', node));
	expect(style.color).toBe(resolve('var(--palta-color-content-disabled)', node));
	expect(style.cursor).toBe('not-allowed');
	await userEvent.tab();
	await expect.element(field('Small field')).toHaveFocus();
});

test('a disabled field dims a Kbd or a ghost Button in end to disabled text', async () => {
	const { rerender } = await render(InputHarness, { disabled: true });
	const node = box(page.getByRole('searchbox', { name: 'Search snapshots' }).element());
	const disabled = resolve('var(--palta-color-content-disabled)', node);

	expect(getComputedStyle(node.querySelector('[data-slot="kbd"]')!).color).toBe(disabled);
	await rerender({ search: 'nightly' });
	const clear = page.getByRole('button', { name: 'Clear search' }).element();
	await settle(clear);
	expect(getComputedStyle(clear).color).toBe(disabled);
});

test('a read-only field takes focus but no text, and has a flat edge, no fill, and secondary text', async () => {
	await render(InputHarness);
	const control = field('Host ID');
	const node = box(control.element());
	const style = getComputedStyle(node);

	expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
	expect(style.boxShadow).toBe(
		shadow('0 0 0 1px transparent, 0 0 0 1px var(--palta-color-border-default)', node)
	);
	expect(style.color).toBe(resolve('var(--palta-color-content-secondary)', node));
	await control.click();
	await expect.element(control).toHaveFocus();
	await userEvent.keyboard('x');
	await expect.element(control).toHaveValue('h-7f3a91c2');
	expect(outline(node)).toEqual(['solid', '2px', '1px', mix('--palta-color-accent', 45, node)]);
});

test('aria-invalid lays a danger edge over the raised edge, and turns the focus ring to danger', async () => {
	await render(InputHarness);
	const invalid = field('Hostname');
	const valid = field('Medium field');
	const node = box(invalid.element());
	const danger = 'color-mix(in oklab, var(--palta-color-status-danger) 40%, transparent)';

	await expect.element(invalid).toHaveAttribute('aria-invalid', 'true');
	expect(getComputedStyle(node).boxShadow).toBe(raised(danger, node));
	expect(getComputedStyle(box(valid.element())).boxShadow).toBe(raised('transparent', node));

	await invalid.click();
	await expect.element(invalid).toHaveFocus();
	await settle(node);
	expect(outline(node)).toEqual([
		'solid',
		'2px',
		'1px',
		mix('--palta-color-status-danger', 60, node)
	]);
});

test('hover lays the hover overlay over the edge and keeps the fill; an invalid field keeps its danger edge', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(InputHarness);
	const valid = box(field('Medium field').element());
	const invalid = box(field('Hostname').element());
	const fill = getComputedStyle(valid).backgroundColor;
	const danger = getComputedStyle(invalid).boxShadow;

	await userEvent.hover(valid);
	expect(valid.matches(':hover')).toBe(true);
	await settle(valid);
	expect(getComputedStyle(valid).boxShadow).toBe(raised('var(--palta-color-state-hover)', valid));
	expect(getComputedStyle(valid).backgroundColor).toBe(fill);

	await userEvent.hover(invalid);
	await settle(invalid);
	expect(getComputedStyle(invalid).boxShadow).toBe(danger);
});

test('fields have the fill and raised edge of a soft Button, outside a transparent 1px border', async () => {
	await render(SurfacesHarness, { theme: 'carbon', surface: 'card' });
	const nodes = [
		box(field('Name').element()),
		field('Notes').element(),
		page.getByRole('combobox', { name: 'Window' }).element().parentElement!
	];

	for (const node of nodes) {
		await userEvent.unhover(node);
		await settle(node);
		const style = getComputedStyle(node);
		expect(style.borderTopWidth).toBe('1px');
		expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
		expect(style.backgroundColor).toBe(resolve('var(--palta-color-control-fill)', node));
		expect(style.boxShadow).toBe(raised('transparent', node));
	}
});

test('the focus ring of a field and of a soft Select trigger reaches 3:1 against the base, canvas, card and dialog surfaces in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const surface of ['base', 'canvas', 'card', 'dialog'] as const) {
			const { unmount } = await render(SurfacesHarness, { theme, surface });
			const backdrop = getComputedStyle(page.getByTestId('surface').element()).backgroundColor;

			const controls = [
				field('Name').element(),
				field('Notes').element(),
				page.getByRole('combobox', { name: 'Region' }).element()
			];
			for (const control of controls) {
				(control as HTMLElement).focus({ focusVisible: true });
				const node = control.closest('[data-slot="input"]') ?? control;
				const ring = getComputedStyle(node).outlineColor;
				expect(ring).toBe(mix('--palta-color-accent', 45, node));
				expect(contrast(paint(backdrop), paint(backdrop, ring))).toBeGreaterThanOrEqual(3);
			}
			await unmount();
		}
	}
});

test('on a coarse pointer the text is 16px, on a fine pointer it follows the type scale', async (context) => {
	const { container } = await render(InputHarness);
	const size = (name: string) => getComputedStyle(field(name).element()).fontSize;
	const token = (name: string) =>
		getComputedStyle(container).getPropertyValue(`--palta-text-${name}`).trim();

	expect(size('Small field')).toBe(token('small'));
	expect(size('Medium field')).toBe(token('body'));

	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	expect(size('Small field')).toBe('16px');
	expect(size('Medium field')).toBe('16px');
});

test('the text never runs under the icon or the end content, left to right and right to left', async () => {
	for (const dir of ['ltr', 'rtl'] as const) {
		const { unmount } = await render(InputHarness, {
			dir,
			search: 'nightly-0612 weekly-14 nightly-0611 nightly-0610 weekly-13'
		});
		const control = page
			.getByRole('searchbox', { name: 'Search snapshots' })
			.element() as HTMLInputElement;
		const outer = rect(box(control));
		const icon = rect(box(control).querySelector('[data-slot="icon"]')!);
		const end = rect(page.getByRole('button', { name: 'Clear search' }).element());
		const text = rect(control);

		expect(control.scrollWidth).toBeGreaterThan(control.clientWidth);
		const [start, finish] = dir === 'ltr' ? [icon, end] : [end, icon];
		expect(start.right).toBeLessThanOrEqual(text.left);
		expect(text.right).toBeLessThanOrEqual(finish.left);
		for (const part of [icon, end, text]) {
			expect(part.left).toBeGreaterThanOrEqual(outer.left);
			expect(part.right).toBeLessThanOrEqual(outer.right);
		}
		await unmount();
	}
});

test('an icon button in end is square, 26px at md and 24px at sm, with corners concentric to the box', async () => {
	await render(InputHarness, { search: 'nightly' });
	const edge = 1;

	for (const [name, inset, size] of [
		['Search snapshots', 2, 26],
		['Search small', 1, 24]
	] as const) {
		const outer = box(page.getByRole('searchbox', { name }).element());
		const clear = outer.querySelector('[data-slot="button"]')!;

		expect(rect(clear).height).toBe(size);
		expect(rect(clear).height).toBe(rect(outer).height - 2 * edge - 2 * inset);
		expect(rect(clear).width).toBe(rect(clear).height);
		expect(rect(outer).right - rect(clear).right).toBe(edge + inset);
		expect(Number.parseFloat(getComputedStyle(clear).borderTopLeftRadius)).toBe(
			Number.parseFloat(getComputedStyle(outer).borderTopLeftRadius) - edge - inset
		);
	}
});

test('a CopyButton in end sits as an icon button does: inset, square, and concentric', async () => {
	await render(CopyEndHarness);
	const edge = 1;

	for (const [name, inset, size] of [
		['Access token', 2, 26],
		['Small token', 1, 24]
	] as const) {
		const outer = box(field(name).element());
		const copy = outer.querySelector('[data-slot="copy-button"]')!;

		expect(getComputedStyle(outer).paddingInlineEnd).toBe(`${inset}px`);
		expect(rect(copy).height).toBe(size);
		expect(rect(copy).width).toBe(rect(copy).height);
		expect(rect(outer).right - rect(copy).right).toBe(edge + inset);
		expect(Number.parseFloat(getComputedStyle(copy).borderTopLeftRadius)).toBe(
			Number.parseFloat(getComputedStyle(outer).borderTopLeftRadius) - edge - inset
		);
	}
});

test('a CopyButton in end has no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(CopyEndHarness, { theme });
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
		await unmount();
	}
});

test('a Kbd at the end sits as far from the end as from the top', async () => {
	await render(InputHarness);
	const outer = box(page.getByRole('searchbox', { name: 'Search snapshots' }).element());
	const kbd = outer.querySelector('[data-slot="kbd"]')!;

	expect(rect(outer).right - rect(kbd).right).toBe(rect(kbd).top - rect(outer).top);
});

test('a press on the box or the icon puts focus in the field; a press on an end button does not', async () => {
	const { rerender } = await render(InputHarness);
	const control = page.getByRole('searchbox', { name: 'Search snapshots' });
	const icon = box(control.element()).querySelector('[data-slot="icon"]')!;

	await userEvent.click(icon);
	await expect.element(control).toHaveFocus();
	await userEvent.click(field('Small field'));
	await userEvent.click(box(control.element()), { position: { x: 4, y: 4 } });
	await expect.element(control).toHaveFocus();

	await rerender({ search: 'nightly' });
	const clear = page.getByRole('button', { name: 'Clear search' });
	await clear.click();
	await expect.element(control).toHaveValue('');
	await expect.element(control).toHaveFocus();
});

test('binds its value both ways', async () => {
	const { rerender } = await render(InputHarness, { value: 'web-01' });
	const control = field('Medium field');

	await expect.element(control).toHaveValue('web-01');
	await control.fill('web-02');
	await expect.element(page.getByTestId('value')).toHaveTextContent('web-02');
	await rerender({ value: 'db-01' });
	await expect.element(control).toHaveValue('db-01');
});

test('number fields use tabular digits, and the placeholder is lighter than the value', async () => {
	await render(InputHarness);
	const number = page.getByRole('spinbutton', { name: 'Days to keep' }).element();
	const text = field('Medium field').element();

	expect(getComputedStyle(number).fontVariantNumeric).toBe('tabular-nums');
	expect(getComputedStyle(text).fontVariantNumeric).toBe('normal');
	const placeholder = getComputedStyle(text, '::placeholder').color;
	expect(placeholder).toBe(resolve('var(--palta-color-content-tertiary)', text));
	expect(placeholder).not.toBe(getComputedStyle(text).color);
});

test('an icon given as a prop is hidden from assistive technology', async () => {
	await render(Input, { icon: iconSearch, 'aria-label': 'Search' });
	const icon = box(field('Search').element()).querySelector('svg');

	expect(icon?.getAttribute('aria-hidden')).toBe('true');
	await expect.element(field('Search')).toHaveAccessibleName('Search');
});

test('the sizes, states, adornments and number field have no axe violations, contrast included, in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		const { container, unmount } = await render(InputHarness, { theme, search: 'nightly' });
		const results = await axe.run(container);

		expect(results.violations).toEqual([]);
		expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
		await unmount();
	}
});
