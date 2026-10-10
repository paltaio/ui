import axe from 'axe-core';
import { expect, onTestFinished, test } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconSearch } from '../../icons/index.js';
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

/** A color as the element computes it, so it compares equal to colors read from computed styles. */
function resolve(color: string, within: Element) {
	const probe = document.createElement('span');
	probe.style.color = color;
	within.after(probe);
	const value = getComputedStyle(probe).color;
	probe.remove();
	return value;
}

/** The edge of a field box and the color of the ring around it, as computed colors. */
const ring = (node: Element) => {
	const style = getComputedStyle(node);
	return {
		edge: style.borderTopColor,
		ring: resolve(style.getPropertyValue('--palta-input-ring'), node)
	};
};
const mix = (color: string, amount: number, node: Element) =>
	resolve(`color-mix(in oklab, var(${color}) ${amount}%, transparent)`, node);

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

test('focus turns the edge to the ring color and adds a 3px ring at half strength, with no outline', async () => {
	await render(InputHarness);
	const control = field('Small field');
	const node = box(control.element());

	const halo = `${mix('--palta-color-ring', 50, node)} 0px 0px 0px 3px`;

	expect(ring(node).ring).toBe('rgba(0, 0, 0, 0)');
	expect(getComputedStyle(node).boxShadow).not.toContain(halo);
	await control.click();
	await expect.element(control).toHaveFocus();
	await Promise.all(node.getAnimations().map((animation) => animation.finished));
	expect(getComputedStyle(node).outlineStyle).toBe('none');
	expect(ring(node)).toEqual({
		edge: resolve('var(--palta-color-ring)', node),
		ring: mix('--palta-color-ring', 50, node)
	});
	expect(getComputedStyle(node).boxShadow).toContain(halo);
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
	expect(ring(box(control.element())).ring).not.toBe('rgba(0, 0, 0, 0)');
	expect(parts()).toEqual(before);
});

test('a disabled field takes no focus or text, and is drawn at half opacity', async () => {
	await render(InputHarness);
	const control = field('Group');
	const node = box(control.element());

	await expect.element(control).toBeDisabled();
	expect(getComputedStyle(node).opacity).toBe('0.5');
	expect(getComputedStyle(node).cursor).toBe('not-allowed');
	await userEvent.tab();
	await expect.element(field('Small field')).toHaveFocus();
});

test('a read-only field takes focus but no text, and has the rest look with secondary text', async () => {
	await render(InputHarness);
	const control = field('Host ID');
	const node = box(control.element());
	const rest = getComputedStyle(box(field('Medium field').element()));

	expect(ring(node).edge).toBe(rest.borderTopColor);
	expect(getComputedStyle(node).backgroundColor).toBe(rest.backgroundColor);
	expect(getComputedStyle(node).color).toBe(resolve('var(--palta-color-content-secondary)', node));
	await control.click();
	await expect.element(control).toHaveFocus();
	await userEvent.keyboard('x');
	await expect.element(control).toHaveValue('h-7f3a91c2');
	expect(ring(node).edge).toBe(resolve('var(--palta-color-ring)', node));
});

test('aria-invalid gives the field a danger edge, and a danger ring while focused', async () => {
	await render(InputHarness);
	const invalid = field('Hostname');
	const valid = field('Medium field');
	const node = box(invalid.element());
	const edge = mix('--palta-color-status-danger', 50, node);

	await expect.element(invalid).toHaveAttribute('aria-invalid', 'true');
	expect(ring(node)).toEqual({ edge, ring: 'rgba(0, 0, 0, 0)' });
	expect(ring(box(valid.element())).edge).not.toBe(edge);

	await invalid.click();
	await expect.element(invalid).toHaveFocus();
	await Promise.all(node.getAnimations().map((animation) => animation.finished));
	expect(ring(node)).toEqual({ edge, ring: mix('--palta-color-status-danger', 40, node) });
});

test('hover leaves the field as it is', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(InputHarness);
	const valid = box(field('Medium field').element());
	const look = () => [getComputedStyle(valid).backgroundColor, ring(valid).edge];
	const rest = look();

	await userEvent.hover(valid);
	expect(valid.matches(':hover')).toBe(true);
	expect(look()).toEqual(rest);
});

test('fields take the input edge and fill', async () => {
	await render(SurfacesHarness, { theme: 'carbon', surface: 'card' });
	const nodes = [
		box(field('Name').element()),
		field('Notes').element(),
		page.getByRole('combobox', { name: 'Window' }).element().parentElement!
	];

	for (const node of nodes) {
		const style = getComputedStyle(node);
		expect(style.borderTopWidth).toBe('1px');
		expect(style.borderTopColor).toBe(resolve('var(--palta-color-border-input)', node));
		expect(style.backgroundColor).toBe(resolve('var(--palta-color-input)', node));
	}
});

test('a focused edge reaches 3:1 against the base, canvas, card and dialog surfaces in both themes', async () => {
	for (const theme of ['carbon', 'graphite']) {
		for (const surface of ['base', 'canvas', 'card', 'dialog'] as const) {
			const { unmount } = await render(SurfacesHarness, { theme, surface });
			const backdrop = getComputedStyle(page.getByTestId('surface').element()).backgroundColor;

			for (const control of [field('Name').element(), field('Notes').element()]) {
				(control as HTMLElement).focus();
				const node = control.closest('[data-slot="input"]') ?? control;
				const edge = getComputedStyle(node).borderTopColor;
				expect(edge).toBe(resolve('var(--palta-color-ring)', node));
				expect(contrast(paint(backdrop), paint(backdrop, edge))).toBeGreaterThanOrEqual(3);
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
