import { modifiers } from '@paltaio/ui-tokens/appearance';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { allSides, hitsAround, middle } from '../shared.test.utils.js';
import { iconSearch } from '../../icons/index.js';
import {
	computed,
	fieldRing,
	forcedColors,
	line,
	outline,
	resolve,
	settle,
	transitions
} from '../style.test.utils.js';
import CopyEndHarness from './CopyEndHarness.test.svelte';
import EdgesHarness from './EdgesHarness.test.svelte';
import Input from './Input.svelte';
import InputHarness from './InputHarness.test.svelte';
import KbdEndHarness from './KbdEndHarness.test.svelte';
import SurfacesHarness from './SurfacesHarness.test.svelte';
import UrlHarness from './UrlHarness.test.svelte';

const field = (name: string) => page.getByRole('textbox', { name, exact: true });
const box = (control: Element) => {
	const node = control.closest<HTMLElement>('[data-slot="input"]');
	if (!node) throw new Error('the control is not in an input box');
	return node;
};
const rect = (element: Element) => element.getBoundingClientRect();

/** The edge of a field: the color of its 1px border, and the shadow under it. */
const edge = (node: Element) => {
	const style = getComputedStyle(node);
	return [style.borderTopColor, style.boxShadow];
};

/** The edge of a field at rest, in the color of its state. */
const fieldEdge = (color: string, node: Element) => [
	resolve(color, node),
	computed('box-shadow', 'var(--palta-shadow-field)', node)
];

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

test('focus draws the 2px focus ring on the edge, in the focus color, and keeps the edge', async () => {
	await render(InputHarness);
	const control = field('Small field');
	const node = box(control.element());
	const rest = edge(node);

	expect(getComputedStyle(node).outlineStyle).toBe('none');
	(control.element() as HTMLElement).focus();
	await expect.element(control).toHaveFocus();
	await settle(node);
	expect(outline(node)).toEqual(fieldRing('var(--palta-color-focus)', node));
	expect(edge(node)).toEqual(rest);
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
	expect(edge(node)).toEqual([resolve('var(--palta-color-border-subtle)', node), 'none']);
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
	expect(edge(node)).toEqual([resolve('var(--palta-color-border-default)', node), 'none']);
	expect(style.color).toBe(resolve('var(--palta-color-content-secondary)', node));
	await control.click();
	await expect.element(control).toHaveFocus();
	await userEvent.keyboard('x');
	await expect.element(control).toHaveValue('h-7f3a91c2');
	expect(outline(node)).toEqual(fieldRing('var(--palta-color-focus)', node));
});

test('aria-invalid turns the focus ring to danger', async () => {
	await render(InputHarness);
	const invalid = field('Hostname');
	const node = box(invalid.element());

	await expect.element(invalid).toHaveAttribute('aria-invalid', 'true');
	await invalid.click();
	await expect.element(invalid).toHaveFocus();
	await settle(node);
	expect(outline(node)).toEqual(fieldRing('var(--palta-color-focus-danger)', node));
});

test('hover turns the edge to the hover edge color and keeps the fill; an invalid field keeps its danger edge', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(InputHarness);
	const valid = box(field('Medium field').element());
	const invalid = box(field('Hostname').element());
	const fill = getComputedStyle(valid).backgroundColor;
	const danger = edge(invalid);

	await userEvent.hover(valid);
	expect(valid.matches(':hover')).toBe(true);
	await settle(valid);
	expect(edge(valid)).toEqual(fieldEdge('var(--palta-color-control-edge-hover)', valid));
	expect(getComputedStyle(valid).backgroundColor).toBe(fill);

	await userEvent.hover(invalid);
	await settle(invalid);
	expect(edge(invalid)).toEqual(danger);
});

/** The element of each field box in EdgesHarness that draws its edge. */
const edgeOf = {
	input: '[data-slot="input"]',
	textarea: 'textarea',
	select: '.palta-select',
	combobox: '.palta-input',
	'tag-input': '.palta-input',
	'time-field': '[data-slot="time-field"]',
	'select-trigger': '.palta-select-trigger',
	'date-picker': '.palta-select-trigger',
	'code-input': '[data-slot="code-input-slot"]',
	checkbox: 'input[type="checkbox"]',
	radio: 'input[type="radio"]',
	switch: '.palta-switch-input',
	'editable-text': '[data-slot="editable-text"]',
	composer: '[data-slot="composer-input"]'
} as const;

function edgeNode(kind: keyof typeof edgeOf) {
	const node = page.getByTestId(kind).element().querySelector<HTMLElement>(edgeOf[kind]);
	if (!node) throw new Error(`no ${edgeOf[kind]} in ${kind}`);
	return node;
}

/**
 * Waits for the transitions of the box itself. A CodeInput slot can hold a blinking caret, which
 * never finishes.
 */
const settleEdge = (node: Element) => Promise.all(transitions(node).map((a) => a.finished));

/** Where the pointer goes to hover a box: a CodeInput slot is hovered through the whole field. */
const hoverTarget = (kind: keyof typeof edgeOf) =>
	kind === 'code-input' ? edgeNode(kind).parentElement! : edgeNode(kind);

test('at rest an Input, a Textarea and a native select have the control fill and a 1px border, an unchecked Checkbox and radio have the choice edge, and every other field box has the control edge', async () => {
	await render(EdgesHarness);

	for (const kind of Object.keys(edgeOf) as (keyof typeof edgeOf)[]) {
		const node = edgeNode(kind);
		await userEvent.unhover(node);
		await settleEdge(node);
		const token = kind === 'checkbox' || kind === 'radio' ? 'choice-edge' : 'control-edge';
		const color = resolve(`var(--palta-color-${token})`, node);
		// The triggers draw their edge as an inset shadow.
		if (kind === 'select-trigger' || kind === 'date-picker') {
			expect(getComputedStyle(node).boxShadow, kind).toContain(color);
		} else expect(getComputedStyle(node).borderTopColor, kind).toBe(color);
	}
	for (const kind of ['input', 'textarea', 'select'] as const) {
		const node = edgeNode(kind);
		const style = getComputedStyle(node);
		expect(style.borderTopWidth, kind).toBe('1px');
		expect(style.backgroundColor, kind).toBe(resolve('var(--palta-color-control-fill)', node));
		expect(style.boxShadow, kind).toBe(computed('box-shadow', 'var(--palta-shadow-field)', node));
	}
});

test('hover turns the edge of an unchecked Checkbox and radio to the choice hover edge', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(EdgesHarness);

	for (const kind of ['checkbox', 'radio'] as const) {
		const node = edgeNode(kind);
		await userEvent.hover(node);
		expect(node.matches(':hover'), kind).toBe(true);
		await settleEdge(node);
		expect(getComputedStyle(node).borderTopColor, kind).toBe(
			resolve('var(--palta-color-choice-edge-hover)', node)
		);
	}
});

test('an invalid Textarea, native select, soft Select trigger, CodeInput and TimeField have the full danger edge, which holds on hover', async (context) => {
	await render(EdgesHarness, { error: 'Check this field.' });
	const kinds = ['textarea', 'select', 'select-trigger', 'code-input', 'time-field'] as const;
	// The trigger lays its danger edge over its own edge, as a shadow in ::before.
	const expectDanger = (kind: (typeof kinds)[number], when: string) => {
		const node = edgeNode(kind);
		const color = resolve('var(--palta-color-status-danger)', node);
		if (kind === 'select-trigger') {
			expect(getComputedStyle(node, '::before').boxShadow, `${kind} ${when}`).toContain(color);
		} else expect(getComputedStyle(node).borderTopColor, `${kind} ${when}`).toBe(color);
	};

	for (const kind of kinds) {
		await userEvent.unhover(edgeNode(kind));
		await settleEdge(edgeNode(kind));
		expectDanger(kind, 'at rest');
	}
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	for (const kind of kinds) {
		await userEvent.hover(hoverTarget(kind));
		await settleEdge(edgeNode(kind));
		expectDanger(kind, 'on hover');
	}
});

test('a read-only Input, Textarea and CodeInput turn to danger when invalid, and keep the default edge on hover', async (context) => {
	const { rerender } = await render(EdgesHarness, { readonly: true, error: 'Check this field.' });
	const kinds = ['input', 'textarea', 'code-input'] as const;

	for (const kind of kinds) {
		const node = edgeNode(kind);
		await userEvent.unhover(hoverTarget(kind));
		await settleEdge(node);
		expect(getComputedStyle(node).borderTopColor, `${kind} invalid`).toBe(
			resolve('var(--palta-color-status-danger)', node)
		);
	}

	await rerender({ readonly: true, error: undefined });
	for (const kind of kinds) {
		const node = edgeNode(kind);
		await userEvent.unhover(hoverTarget(kind));
		await settleEdge(node);
		expect(getComputedStyle(node).borderTopColor, `${kind} at rest`).toBe(
			resolve('var(--palta-color-border-default)', node)
		);
	}

	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	for (const kind of kinds) {
		const node = edgeNode(kind);
		const quiet = resolve('var(--palta-color-border-default)', node);
		await userEvent.hover(hoverTarget(kind));
		expect(hoverTarget(kind).matches(':hover'), kind).toBe(true);
		await settleEdge(node);
		expect(getComputedStyle(node).borderTopColor, `${kind} on hover`).toBe(quiet);
	}
});

test('the focus ring of a field and of a soft Select trigger reaches 3:1 against the base, canvas, card and dialog surfaces in every theme', async () => {
	for (const theme of modifiers.theme.contexts) {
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
				const color = getComputedStyle(node).outlineColor;
				expect(color).toBe(resolve('var(--palta-color-focus)', node));
				expect(contrast(paint(backdrop), paint(backdrop, color))).toBeGreaterThanOrEqual(3);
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

test('with the 44px hit area of a coarse pointer a button at the end takes the pointer on its own box only', async () => {
	await render(CopyEndHarness);
	const copy = box(field('Access token').element()).querySelector<HTMLElement>(
		'[data-slot="copy-button"]'
	)!;
	copy.style.setProperty('--palta-button-hit', '44px');

	expect(rect(copy).height).toBe(26);
	expect(hitsAround(copy, -0.5)).toEqual(allSides(true));
	expect(hitsAround(copy, 1)).toEqual(allSides(false));
});

test('on a coarse pointer, with --palta-input-hit-block: 0px the field and its end button take nothing above the box', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(InputHarness);
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const show = page.getByRole('button', { name: 'Show password' }).element();
	const field = box(page.getByLabelText('Password', { exact: true }).element());
	field.scrollIntoView({ block: 'center' });
	field.style.setProperty('--palta-input-hit-block', '0px');
	const b = rect(field);
	const y = b.top - 2;

	expect(
		field.contains(document.elementFromPoint(b.left + b.width / 2, y)),
		"at the field's middle"
	).toBe(false);
	expect(field.contains(document.elementFromPoint(middle(show).x, y)), 'over the button').toBe(
		false
	);
});

test('a CopyButton in end has no axe violations, contrast included, in every theme', async () => {
	await expectNoAxe(CopyEndHarness, [{}], { contrast: true });
});

test('a Kbd at the end sits as far from the end as from the top', async () => {
	await render(InputHarness);
	const outer = box(page.getByRole('searchbox', { name: 'Search snapshots' }).element());
	const kbd = outer.querySelector('[data-slot="kbd"]')!;

	expect(rect(outer).right - rect(kbd).right).toBe(rect(kbd).top - rect(outer).top);
});

test('a Kbd showing a shortcut at the end pads the field as a plain Kbd does, at both sizes', async () => {
	await render(KbdEndHarness);
	const end = (name: string) => getComputedStyle(box(field(name).element())).paddingInlineEnd;

	for (const size of ['sm', 'md']) {
		const plain = box(field(`Plain ${size}`).element());
		expect
			.soft(end(`Plain ${size}`), `${size}, the Kbd rule applies`)
			.not.toBe(getComputedStyle(plain).paddingInlineStart);
		expect.soft(end(`Hotkey ${size}`), size).toBe(end(`Plain ${size}`));
	}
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

const website = () => field('Website');

/** Types into the Website field, as a person would, so the browser fires change when it is left. */
async function typeWebsite(text: string) {
	await website().click();
	await userEvent.keyboard(text);
}

test('a url field completes a typed bare host on leaving it, for the bound value and both change listeners', async () => {
	const onchange = vi.fn();
	const onformchange = vi.fn();
	await render(UrlHarness, { onchange, onformchange });

	await typeWebsite('example.com');
	await userEvent.tab();
	await expect.element(website()).toHaveValue('https://example.com');
	await expect.element(page.getByTestId('value')).toHaveTextContent('https://example.com');
	await expect.poll(() => onformchange.mock.calls).toEqual([['https://example.com']]);
	expect(onchange.mock.calls).toEqual([['https://example.com']]);
});

test('Enter in a validating form submits the completed value, with no invalid event', async () => {
	const onsubmit = vi.fn();
	const oninvalid = vi.fn();
	await render(UrlHarness, { onsubmit, oninvalid });

	await typeWebsite('example.com');
	await userEvent.keyboard('{Enter}');
	await expect.poll(() => onsubmit.mock.calls).toEqual([['https://example.com']]);
	expect(oninvalid).not.toHaveBeenCalled();
});

test('a text field keeps a typed host as typed', async () => {
	await render(UrlHarness, { type: 'text' });

	await typeWebsite('example.com');
	await userEvent.tab();
	await expect.element(website()).toHaveValue('example.com');
	expect(page.getByTestId('value').element().textContent).toBe('example.com');
});

test('a url field keeps a bare host its consumer set when it is focused and left without typing', async () => {
	await render(UrlHarness, { value: 'example.com' });

	(website().element() as HTMLElement).focus();
	await expect.element(website()).toHaveFocus();
	await userEvent.tab();
	await expect.element(website()).not.toHaveFocus();
	await expect.element(website()).toHaveValue('example.com');
	expect(page.getByTestId('value').element().textContent).toBe('example.com');
});

test('the sizes, states, adornments and number field have no axe violations, contrast included, in every theme', async () => {
	await expectNoAxe(InputHarness, [{ search: 'nightly' }], { contrast: true });
});

test('in forced colors an invalid Input, Textarea, native select, Checkbox, Radio and Switch draw a second 1px CanvasText line inside the edge, and a focused Input shows only the focus ring', async (context) => {
	const system = await forcedColors(context);
	await render(EdgesHarness, { error: 'Check this field.' });
	const invalid = line(system('CanvasText'), '-2px');

	for (const kind of ['input', 'textarea', 'select', 'checkbox', 'radio', 'switch'] as const) {
		expect(outline(edgeNode(kind)), kind).toEqual(invalid);
	}

	const node = edgeNode('input');
	await page.getByRole('textbox', { name: 'Name', exact: true }).click();
	await settle(node);
	expect(outline(node)).toEqual([
		'solid',
		computed('outline-width', 'var(--palta-focus-width)', node),
		computed('outline-offset', 'var(--palta-focus-offset)', node),
		system('CanvasText')
	]);
});

test('in forced colors a disabled Input has a GrayText edge and an enabled one does not', async (context) => {
	const system = await forcedColors(context);
	await render(InputHarness);
	const disabled = box(field('Group').element());
	const enabled = box(field('Medium field').element());
	await settle(disabled);

	expect(getComputedStyle(disabled).borderTopColor).toBe(system('GrayText'));
	expect(getComputedStyle(enabled).borderTopColor).not.toBe(system('GrayText'));
});

test('in forced colors a hovered Input has a Highlight edge', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(InputHarness);
	const node = box(field('Medium field').element());

	await userEvent.hover(node);
	expect(node.matches(':hover')).toBe(true);
	await settle(node);
	expect(getComputedStyle(node).borderTopColor).toBe(system('Highlight'));
});

test('in forced colors the chevron of a native select is CanvasText, and GrayText when disabled', async (context) => {
	const system = await forcedColors(context);
	await render(EdgesHarness);
	const node = edgeNode('select');

	expect(getComputedStyle(node, '::after').backgroundColor).toBe(system('CanvasText'));
	node.querySelector('select')!.disabled = true;
	expect(getComputedStyle(node, '::after').backgroundColor).toBe(system('GrayText'));
});

test('in forced colors a disabled Input and a disabled native select have GrayText text', async (context) => {
	const system = await forcedColors(context);
	await render(EdgesHarness);
	const input = field('Name').element() as HTMLInputElement;
	const select = edgeNode('select').querySelector('select')!;
	input.disabled = true;
	select.disabled = true;

	expect.soft(getComputedStyle(input).color, 'Input').toBe(system('GrayText'));
	expect.soft(getComputedStyle(select).color, 'select').toBe(system('GrayText'));
});

test('in forced colors the placeholder is GrayText, also when disabled', async (context) => {
	const system = await forcedColors(context);
	const { rerender } = await render(Input, { 'aria-label': 'Host', placeholder: 'web-01' });
	const placeholder = () => getComputedStyle(field('Host').element(), '::placeholder').color;

	expect(placeholder(), 'enabled').toBe(system('GrayText'));
	await rerender({ disabled: true });
	expect(placeholder(), 'disabled').toBe(system('GrayText'));
});
