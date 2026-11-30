import type { ComponentProps } from 'svelte';
import { afterEach, expect, onTestFinished, test } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { slot } from '../shared.test.utils.js';
import { computed, near, px, rect, resolve, wrapsPretty } from '../style.test.utils.js';
import DialogPartsHarness from './DialogPartsHarness.test.svelte';
import type { DialogPart } from './dialog.svelte.js';
import { dialog, handleSelector } from './dialog.test.utils.js';

const initial = { width: innerWidth, height: innerHeight };
afterEach(() => page.viewport(initial.width, initial.height));

const heading = () => page.getByRole('heading', { level: 2 }).element();
const description = () => slot('dialog-description');
const named = (name: string) => page.getByRole('button', { name, exact: true }).element();
const part = (name: 'header' | 'body' | 'footer') => slot(`dialog-${name}`);
/** An element of the body's scroll area: its scroller, or the content box inside it. */
function inBody(name: 'viewport' | 'content') {
	const node = part('body').querySelector<HTMLElement>(`[data-slot="scroll-area-${name}"]`);
	if (!node) throw new Error(`the body has no ${name}`);
	return node;
}
const style = (element: Element) => getComputedStyle(element);
/** Top, right, bottom and left padding in pixels. */
const padding = (element: Element) => {
	const s = style(element);
	return [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(Number.parseFloat);
};

const lineColor = () => resolve('var(--palta-color-border-default)', dialog());

test('body region, close button slot and the size, height and parts marks', async () => {
	const screen = await render(DialogPartsHarness, {
		label: 'Group settings',
		size: 'lg',
		height: 'fixed',
		closeButton: true
	});
	const marks = () => [
		dialog().getAttribute('data-size'),
		dialog().getAttribute('data-height'),
		dialog().hasAttribute('data-parts')
	];
	await expect.element(page.getByRole('region', { name: 'Group settings' })).toBeInTheDocument();
	expect(named('Close').getAttribute('data-slot')).toBe('dialog-close-button');
	expect(marks()).toEqual(['lg', 'fixed', true]);
	await screen.unmount();

	await render(DialogPartsHarness, { parts: false });
	expect(marks()).toEqual(['md', 'fit', false]);
});

test('a header alone or a footer alone sits as plain children do', async () => {
	const sets = [['header'], ['footer']] as const;
	const layout = (set: readonly string[]) => {
		const box = rect(dialog());
		const start = (el: Element) => [rect(el).left - box.left, rect(el).top - box.top];
		const end = (el: Element) => [box.right - rect(el).right, rect(el).top - box.top];
		const out: Record<string, number> = { width: box.width, height: box.height };
		const add = (what: string, [x, y]: number[]) =>
			Object.assign(out, { [`${what} x`]: x, [`${what} y`]: y });
		if (set.includes('header')) {
			add('title', start(heading()));
			add('description', start(description()));
		}
		if (set.includes('footer')) {
			add('Cancel end', end(named('Cancel')));
			add('Save end', end(named('Save')));
		}
		return out;
	};
	const marks: [string | null, string][] = [];
	for (const set of sets) {
		let screen = await render(DialogPartsHarness, { parts: false, set: [...set] });
		const plain = layout(set);
		await screen.unmount();

		screen = await render(DialogPartsHarness, { set: [...set] });
		const name = set.join(' ');
		const parted = layout(set);
		for (const [what, value] of Object.entries(parted))
			near(value, plain[what], `${name}: ${what}`, 0.5);
		marks.push([dialog().getAttribute('data-parts'), name]);
		await screen.unmount();
	}
	for (const [mark, name] of marks) expect(mark, 'data-parts').toBe(name);
});

test('header and footer lines with a body, none without', async () => {
	await page.viewport(1440, 900);
	const withBody: [DialogPart[], number][] = [
		[['header', 'body', 'footer'], 3],
		[['header', 'body', 'footer'], 60],
		[['header', 'body'], 3],
		[['body', 'footer'], 3]
	];
	for (const [set, rows] of withBody) {
		const screen = await render(DialogPartsHarness, { set, rows });
		const where = `${set.join(' ')}, ${rows} rows`;
		const view = inBody('viewport');
		expect(view.scrollHeight > view.clientHeight, `${where}: overflows`).toBe(rows > 3);
		const line = ['1px', 'solid', lineColor()];
		if (set.includes('header')) {
			const { borderBottomWidth, borderBottomStyle, borderBottomColor } = style(part('header'));
			expect([borderBottomWidth, borderBottomStyle, borderBottomColor], `${where}: header`).toEqual(
				line
			);
		}
		if (set.includes('footer')) {
			const { borderTopWidth, borderTopStyle, borderTopColor } = style(part('footer'));
			expect([borderTopWidth, borderTopStyle, borderTopColor], `${where}: footer`).toEqual(line);
		}
		await screen.unmount();
	}

	const withoutBody: [DialogPart[], string][] = [
		[['header', 'footer'], '1px'],
		[['header'], '0px'],
		[['footer'], '0px']
	];
	for (const [set, footerLine] of withoutBody) {
		const screen = await render(DialogPartsHarness, { set });
		if (set.includes('header')) {
			expect(style(part('header')).borderBottomWidth, `${set.join(' ')}: header`).toBe('0px');
		}
		if (set.includes('footer')) {
			expect(style(part('footer')).borderTopWidth, `${set.join(' ')}: footer`).toBe(footerLine);
		}
		await screen.unmount();
	}
});

test('a footer after a header alone draws its line 16px under the description and 16px over its buttons', async () => {
	await page.viewport(1440, 900);
	await render(DialogPartsHarness, { set: ['header', 'footer'] });
	const s4 = px('--palta-space-4');
	const footer = part('footer');
	const { borderTopWidth, borderTopStyle, borderTopColor } = style(footer);
	expect([borderTopWidth, borderTopStyle, borderTopColor], 'the line').toEqual([
		'1px',
		'solid',
		lineColor()
	]);
	const line = rect(footer).top;
	near(line - rect(description()).bottom, s4, 'the line under the description');
	for (const name of ['Cancel', 'Save'])
		near(rect(named(name)).top - (line + 1), s4, `${name} under the line`);
	near(
		rect(dialog()).bottom - rect(named('Save')).bottom,
		px('--palta-space-5'),
		'Save over the end'
	);
});

test('header and footer lines in forced colors', async (context) => {
	if (server.browser !== 'chromium') context.skip('the engine cannot emulate forced colors');
	const session = cdp();
	onTestFinished(async () => {
		await session.send('Emulation.setEmulatedMedia', { features: [] });
	});
	await session.send('Emulation.setEmulatedMedia', {
		features: [{ name: 'forced-colors', value: 'active' }]
	});
	expect(matchMedia('(forced-colors: active)').matches).toBe(true);
	const cases: [DialogPart[], string, string][] = [
		[['header', 'body', 'footer'], '1px', '1px'],
		[['header', 'footer'], '0px', '1px']
	];
	for (const [set, header, footer] of cases) {
		const screen = await render(DialogPartsHarness, { set });
		const lines = [style(part('header')).borderBottomWidth, style(part('footer')).borderTopWidth];
		expect(lines, set.join(' ')).toEqual([header, footer]);
		await screen.unmount();
	}
});

test('the description takes text-wrap pretty, or balance where pretty is missing, in a header and as a plain child', async () => {
	for (const parts of [true, false]) {
		const screen = await render(DialogPartsHarness, { parts, long: true });
		wrapsPretty({ [parts ? 'in a header' : 'plain']: description() });
		await screen.unmount();
	}
});

test('no shade on the body', async () => {
	await render(DialogPartsHarness, { rows: 60 });
	expect(style(inBody('viewport')).backgroundImage).toBe('none');
});

test('part padding with a body', async () => {
	await page.viewport(1440, 900);
	const [s4, s5] = [px('--palta-space-4'), px('--palta-space-5')];
	const cases: ComponentProps<typeof DialogPartsHarness>[] = [
		{ set: ['header', 'body', 'footer'], rows: 60 },
		{ set: ['header', 'body', 'footer'], rows: 60, side: 'bottom', handle: true },
		{ set: ['body', 'footer'] },
		{ set: ['header', 'body'] }
	];
	for (const props of cases) {
		const set = props.set ?? [];
		const screen = await render(DialogPartsHarness, props);
		const where = `${set.join(' ')}${props.side ? `, ${props.side} sheet` : ''}`;
		const box = rect(dialog());
		const rows = page.getByTestId('rows').element();
		const content = padding(inBody('content'));
		expect([content[1], content[3]], `${where}: body inline padding`).toEqual([s5, s5]);
		if (set.includes('header')) {
			expect(padding(part('header')), `${where}: header padding`).toEqual([s5, s5, s4, s5]);
			near(rect(rows).top - rect(part('header')).bottom, s4, `${where}: content under the line`);
		} else {
			near(rect(rows).top - box.top, s5, `${where}: content under the top edge`);
		}
		const view = inBody('viewport');
		view.scrollTop = view.scrollHeight;
		if (set.includes('footer')) {
			expect(padding(part('footer')), `${where}: footer padding`).toEqual([s4, s5, s5, s5]);
			near(
				rect(part('footer')).top - rect(rows).bottom,
				s4,
				`${where}: last content over the line, scrolled to the end`
			);
		} else {
			near(box.bottom - rect(rows).bottom, s5, `${where}: last content over the bottom edge`);
		}
		await screen.unmount();
	}
});

test('a tab list at the end of the header', async () => {
	await page.viewport(1440, 900);
	await render(DialogPartsHarness, { wrap: true });
	const header = part('header');
	const { paddingBottom, borderBottomWidth } = style(header);
	expect([paddingBottom, borderBottomWidth]).toEqual(['0px', '1px']);
	const line = rect(header).bottom - 1;
	near(rect(page.getByRole('tablist').element()).bottom, line, 'the tab list', 0.5);
	const indicator = header.querySelector('[data-slot="tabs-indicator"]');
	if (!indicator) throw new Error('no tab indicator');
	await expect.poll(() => indicator.checkVisibility()).toBe(true);
	near(rect(indicator).bottom, line, 'the line of the selected tab', 0.5);
});

test('a tab list at the end of the header without a body', async () => {
	await page.viewport(1440, 900);
	/** The header's bottom padding with these props. */
	const end = async (props: ComponentProps<typeof DialogPartsHarness>) => {
		const screen = await render(DialogPartsHarness, props);
		const value = style(part('header')).paddingBottom;
		await screen.unmount();
		return value;
	};
	const bodiless: DialogPart[][] = [['header'], ['header', 'footer']];
	for (const set of bodiless) {
		const plain = await end({ set });
		expect(await end({ set, headerTabs: true }), set.join(' ')).toBe(plain);
	}
	expect(Number.parseFloat(await end({ set: ['header'] })), 'a header alone').toBeGreaterThan(0);
	expect(await end({ set: ['header', 'body'], headerTabs: true }), 'with a body').toBe('0px');
});

test('footer start snippet', async () => {
	await page.viewport(1440, 900);
	const s5 = px('--palta-space-5');
	const middle = (box: DOMRect) => box.top + box.height / 2;
	for (const dir of ['ltr', 'rtl'] as const) {
		const screen = await render(DialogPartsHarness, { footerStart: true, dir });
		const footer = part('footer');
		const start = footer.querySelector('[data-slot="dialog-footer-start"]');
		if (!start) throw new Error(`${dir}: no start slot`);
		expect(footer.firstElementChild, `${dir}: first`).toBe(start);
		expect(start.contains(named('Reset')), `${dir}: the snippet in the slot`).toBe(true);
		const [box, first, cancel, save] = [
			rect(dialog()),
			rect(start),
			rect(named('Cancel')),
			rect(named('Save'))
		];
		const ltr = dir === 'ltr';
		near(ltr ? first.left - box.left : box.right - first.right, s5, `${dir}: start slot`);
		near(ltr ? box.right - save.right : save.left - box.left, s5, `${dir}: Save from the end`);
		near(
			ltr ? save.left - cancel.right : cancel.left - save.right,
			px('--palta-space-2'),
			`${dir}: Cancel beside Save`
		);
		near(middle(first), middle(save), `${dir}: start slot on the row`);
		near(middle(cancel), middle(save), `${dir}: Cancel on the row`);
		await screen.unmount();
	}
});

test('footer buttons that do not fit one row at 390px', async () => {
	const s5 = px('--palta-space-5');
	await page.viewport(390, 844);
	await render(DialogPartsHarness, { actions: 'long' });
	const box = rect(dialog());
	const intrinsic = (button: HTMLElement) => {
		const before = button.style.cssText;
		button.style.flex = 'none';
		button.style.inlineSize = 'max-content';
		const width = rect(button).width;
		button.style.cssText = before;
		return width;
	};
	const [keep, save] = [
		named('Keep the current settings'),
		named('Save the settings for every host')
	] as HTMLElement[];
	near(rect(save).top - rect(keep).bottom, px('--palta-space-2'), 'Save on a row under Keep');
	for (const button of [keep, save]) {
		const name = button.textContent;
		near(box.right - rect(button).right, s5, `${name}: at the end of its row`);
		near(rect(button).height, px('--palta-control-md'), `${name}: one line`);
		near(rect(button).width, intrinsic(button), `${name}: as wide as its label`);
	}
});

test('bottom safe area', async () => {
	const s5 = px('--palta-space-5');
	const safe = 30;
	const footerEnd = () => padding(part('footer'))[2];
	const cases: [string, number, ComponentProps<typeof DialogPartsHarness>, () => number, number][] =
		[
			['bottom sheet, footer', 1440, { side: 'bottom' }, footerEnd, s5 + safe],
			['end sheet, footer', 1440, { side: 'end' }, footerEnd, s5 + safe],
			['sheetBelow sheet, footer', 390, { sheetBelow: '40rem' }, footerEnd, s5 + safe],
			[
				'bottom sheet, body last',
				1440,
				{ side: 'bottom', set: ['header', 'body'] },
				() => padding(inBody('content'))[2],
				s5 + safe
			],
			[
				'bottom sheet, no parts',
				1440,
				{ side: 'bottom', parts: false },
				() => padding(dialog())[2],
				s5 + safe
			],
			['centered, footer', 1440, {}, footerEnd, s5],
			['top sheet, footer', 1440, { side: 'top' }, footerEnd, s5]
		];
	for (const [where, width, props, end, expected] of cases) {
		await page.viewport(width, 844);
		const screen = await render(DialogPartsHarness, { ...props, safeBottom: true });
		expect(end(), where).toBe(expected);
		await screen.unmount();
	}
});

test('plain children with closeButton, size and height', async () => {
	await page.viewport(1440, 900);
	await render(DialogPartsHarness, {
		parts: false,
		closeButton: true,
		size: 'lg',
		height: 'fixed'
	});
	const box = rect(dialog());
	const [title, text, rows, save] = [
		rect(heading()),
		rect(description()),
		rect(page.getByTestId('rows').element()),
		rect(named('Save'))
	];
	const inset = px('--palta-space-5');
	const gap = px('--palta-space-4');
	near(box.height, px('--palta-measure-dialog-block'), 'height');
	near(title.top - box.top, inset, 'title from the top');
	near(title.left - box.left, inset, 'title from the start');
	near(text.top - title.bottom, px('--palta-space-2'), 'description under the title');
	near(rows.top - text.bottom, gap, 'content under the description');
	near(save.top - rows.bottom, gap, 'buttons under the content');
	near(box.right - save.right, inset, 'buttons from the end');
});

test('md and lg widths', async () => {
	for (const width of [1440, 390]) {
		await page.viewport(width, 844);
		for (const size of [undefined, 'lg'] as const) {
			const screen = await render(DialogPartsHarness, { size });
			const expected =
				width === 390
					? 390 - 2 * px('--palta-space-4')
					: px(size === 'lg' ? '--palta-measure-dialog-wide' : '--palta-measure-dialog');
			near(rect(dialog()).width, expected, `${size ?? 'default'} at ${width}px`);
			await screen.unmount();
		}
	}
});

test('fixed height', async () => {
	await page.viewport(390, 844);
	const sheet = await render(DialogPartsHarness, { side: 'bottom', height: 'fixed' });
	near(rect(dialog()).height, px('--palta-measure-dialog-block'), 'bottom, at 390x844');
	await sheet.unmount();

	await page.viewport(390, 600);
	for (const side of ['top', 'bottom', 'right'] as const) {
		const screen = await render(DialogPartsHarness, { side, height: 'fixed' });
		const expected = side === 'right' ? 600 : 600 - px('--palta-space-12');
		near(rect(dialog()).height, expected, side);
		await screen.unmount();
	}

	await page.viewport(1440, 600);
	await render(DialogPartsHarness, { height: 'fixed' });
	near(rect(dialog()).height, 600 - 2 * px('--palta-space-8'), 'centered');
});

test('a form and tabs around the parts', async () => {
	await page.viewport(1440, 600);
	await render(DialogPartsHarness, { wrap: true, rows: 60 });
	const node = dialog();
	const box = rect(node);
	const view = inBody('viewport');
	near(
		box.height,
		600 - 2 * px('--palta-space-8'),
		'the dialog fits the viewport less its margins'
	);
	expect(node.scrollHeight, 'the dialog does not scroll').toBeLessThanOrEqual(node.clientHeight);
	expect(view.scrollHeight, 'the body scrolls').toBeGreaterThan(view.clientHeight + 100);
	near(rect(part('header')).top, box.top, 'the header at the top');
	near(rect(part('footer')).bottom, box.bottom, 'the footer at the bottom');
	near(
		rect(page.getByRole('tablist').element()).top - rect(description()).bottom,
		px('--palta-space-4'),
		'the tab list under the title block'
	);
});

test('close button and title clearance', async () => {
	await page.viewport(1440, 900);
	const inset = px('--palta-space-4');
	for (const [parts, dir] of [
		[true, 'ltr'],
		[true, 'rtl'],
		[false, 'ltr'],
		[false, 'rtl']
	] as const) {
		const screen = await render(DialogPartsHarness, { closeButton: true, long: true, parts, dir });
		const where = `${parts ? 'header' : 'plain'}, ${dir}`;
		const [box, close, title] = [rect(dialog()), rect(named('Close')), rect(heading())];
		near(close.top - box.top, inset, `${where}: from the top`);
		near(close.height, px('--palta-control-sm'), `${where}: height`);
		if (dir === 'ltr') {
			near(box.right - close.right, inset, `${where}: from the end`);
			expect(title.right, `${where}: title`).toBeLessThanOrEqual(close.left);
		} else {
			near(close.left - box.left, inset, `${where}: from the end`);
			expect(title.left, `${where}: title`).toBeGreaterThanOrEqual(close.right);
		}
		const clearance = computed('margin-inline-end', 'var(--palta-dialog-title-end)', heading());
		expect(Number.parseFloat(clearance), `${where}: the clearance`).toBeGreaterThan(0);
		expect(style(heading()).marginInlineEnd, `${where}: title margin`).toBe(clearance);
		expect(style(description()).marginInlineEnd, `${where}: description margin`).toBe('0px');
		await screen.unmount();
	}

	await render(DialogPartsHarness, { closeButton: true, messages: { close: 'Cerrar' } });
	await expect
		.element(page.getByRole('button', { name: 'Cerrar', exact: true }))
		.toBeInTheDocument();
});

test('sheetBelow', async () => {
	const side = () => dialog().getAttribute('data-side');
	const handle = () => dialog().querySelector(handleSelector)?.checkVisibility() ?? false;
	await page.viewport(600, 800);
	let screen = await render(DialogPartsHarness, { sheetBelow: '40rem' });
	expect([side(), handle()]).toEqual(['bottom', true]);
	await page.viewport(700, 800);
	await expect.poll(side).toBeNull();
	expect(handle()).toBe(false);
	await screen.unmount();

	screen = await render(DialogPartsHarness, { sheetBelow: 'sidebar' });
	expect(side()).toBe('bottom');
	await screen.unmount();

	screen = await render(DialogPartsHarness, { sheetBelow: 'sidebar', side: 'right' });
	expect(side()).toBe('right');
	await screen.unmount();

	await page.viewport(600, 800);
	await render(DialogPartsHarness, { sheetBelow: 'compact' });
	const save = named('Save') as HTMLElement;
	save.focus();
	for (const [width, expected] of [
		[599, 'bottom'],
		[600, null]
	] as const) {
		await page.viewport(width, 800);
		await expect.poll(side, { message: `${width}px` }).toBe(expected);
		expect(document.activeElement, `${width}px: focus kept`).toBe(save);
	}
});

test('body tab stop', async () => {
	await page.viewport(1440, 900);
	const stop = () => inBody('viewport').getAttribute('tabindex');
	const overflows = () => inBody('viewport').scrollHeight > inBody('viewport').clientHeight;
	let screen = await render(DialogPartsHarness, { rows: 80, fields: true });
	expect(overflows(), 'the fields overflow').toBe(true);
	await expect.poll(stop, { message: 'fields' }).toBe('-1');
	await screen.unmount();

	screen = await render(DialogPartsHarness, { rows: 80 });
	await expect.poll(stop, { message: 'text' }).toBe('0');
	await screen.rerender({ rows: 80, button: true });
	await expect.poll(stop, { message: 'text and a button' }).toBe('-1');
	await screen.unmount();

	screen = await render(DialogPartsHarness, { rows: 80, fields: true, focusable: true });
	await expect.poll(stop, { message: 'fields, focusable' }).toBe('0');
	await screen.unmount();

	await render(DialogPartsHarness, { rows: 80, focusable: false });
	await expect.poll(stop, { message: 'text, not focusable' }).toBe('-1');
});

test('autofocus on a field that cannot take focus', async () => {
	for (const autofocus of ['hidden', 'disabled'] as const) {
		const screen = await render(DialogPartsHarness, { autofocus });
		await expect
			.element(page.getByRole('tab', { name: 'Hosts', exact: true }), { message: autofocus })
			.toHaveFocus();
		await screen.unmount();
	}
});

test('grab bar over a body', async () => {
	await render(DialogPartsHarness, {
		side: 'bottom',
		handle: true,
		set: ['body', 'footer'],
		rows: 20
	});
	const bar = dialog().querySelector(handleSelector);
	if (!bar) throw new Error('no grab bar');
	const { left, top, width, height } = rect(bar);
	expect(document.elementFromPoint(left + width / 2, top + height / 2)).toBe(bar);
});

test('autofocus on the dialog', async () => {
	await render(DialogPartsHarness, { focusDialog: true, fields: true });
	await expect.poll(() => document.activeElement).toBe(dialog());
});

test('a dialog that has focus itself draws no ring on its body', async () => {
	await userEvent.keyboard('{Shift}');
	await render(DialogPartsHarness, { focusDialog: true });
	await expect.poll(() => document.activeElement).toBe(dialog());
	expect(dialog().matches(':focus-visible'), 'the dialog matches :focus-visible').toBe(true);
	expect(style(inBody('viewport')).outlineStyle).toBe('none');
});

test('the body scroller meets the header and footer lines', async () => {
	await render(DialogPartsHarness, { rows: 60 });
	const view = inBody('viewport');
	await expect.poll(() => view.tabIndex, { message: 'the body is a tab stop' }).toBe(0);
	(named('Cancel') as HTMLElement).focus();
	await userEvent.tab({ shift: true });
	expect(document.activeElement, 'the body has focus').toBe(view);
	expect(rect(view).top, 'under the header line').toBe(rect(part('header')).bottom);
	expect(rect(view).bottom, 'over the footer line').toBe(rect(part('footer')).top);
});

test('a nested dialog with parts makes no wrapper', async () => {
	const look = () => {
		const { display, flexDirection, flexGrow, flexShrink, minBlockSize } = style(
			page.getByTestId('holder').element()
		);
		return [display, flexDirection, flexGrow, flexShrink, minBlockSize];
	};
	const screen = await render(DialogPartsHarness, { height: 'fixed', holder: 'empty' });
	const empty = look();
	await screen.unmount();

	await render(DialogPartsHarness, { height: 'fixed', holder: 'nested' });
	expect(look()).toEqual(empty);
});
