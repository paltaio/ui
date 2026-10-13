import type { ComponentProps } from 'svelte';
import { expect, onTestFinished, test } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { resolve } from '../style.test.utils.js';
import {
	button,
	field,
	height,
	lineHeight,
	preview,
	root,
	trigger,
	two,
	view
} from './editable-text.test.utils.js';
import Harness from './EditableTextHarness.test.svelte';

/** The box inside the border and padding of an element. */
function contentBox(element: Element) {
	const box = element.getBoundingClientRect();
	const style = getComputedStyle(element);
	const px = (value: string) => Number.parseFloat(value);
	const left = box.left + px(style.borderLeftWidth) + px(style.paddingLeft);
	const top = box.top + px(style.borderTopWidth) + px(style.paddingTop);
	const right = box.right - px(style.borderRightWidth) - px(style.paddingRight);
	const bottom = box.bottom - px(style.borderBottomWidth) - px(style.paddingBottom);
	return { left, top, width: right - left, height: bottom - top };
}

function font(element: Element) {
	const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing } = getComputedStyle(element);
	return { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing };
}

type HarnessProps = ComponentProps<typeof Harness>;

const control = () => field().element() as HTMLInputElement | HTMLTextAreaElement;
const near = (a: number, b: number, what: string) =>
	expect(Math.abs(a - b), `${what}: ${a} vs ${b}`).toBeLessThanOrEqual(1);

const long =
	'Rotate the TLS certificates on the public load balancers, then restart the proxies one group at a time.';
const title =
	'var(--palta-weight-strong) var(--palta-text-title) / var(--palta-leading-title) var(--palta-font-display)';

/** The boxes of the lines of text in an element. */
function lines(element: Element) {
	const range = document.createRange();
	range.selectNodeContents(element);
	return [...range.getClientRects()];
}

/** Where the first line of text is: in the field while it shows, in the text otherwise. */
function textTop() {
	const node = root().querySelector('textarea, input');
	if (!node) return contentBox(preview()).top;
	return contentBox(node).top - node.scrollTop;
}

/** Expects the field's text where the text was, in the same font, at rest. */
async function expectAligned(props: HarnessProps) {
	const { unmount } = await render(Harness, props);
	const [text] = lines(preview());
	const content = contentBox(preview());
	const viewFont = font(preview());

	await userEvent.click(trigger());
	await expect.element(field()).toHaveFocus();
	const box = contentBox(control());
	const line = lineHeight(control());

	near(box.left, text.left, 'left');
	near(box.top + line / 2, text.top + text.height / 2, 'line center');
	if (props.multiline) near(box.width, content.width, 'width');
	expect(font(control())).toEqual(viewFont);
	await unmount();
}

const aligned = [
	{ multiline: false },
	{ multiline: true, value: long },
	{ multiline: false, font: title },
	{ multiline: true, value: long, font: title }
];

test('the field puts its text where the text was, in the font around it', async () => {
	for (const props of aligned) await expectAligned(props);
});

test('on a touch screen, the field puts its text where the text was', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true))) {
		context.skip('the engine cannot emulate a touch screen');
	}
	const { unmount } = await render(Harness);
	expect(getComputedStyle(preview()).fontSize).toBe('16px');
	await unmount();
	for (const props of aligned) await expectAligned(props);
});

test('a multiline field opens a line taller than the text, up to maxRows lines', async () => {
	const rows = (count: number) =>
		Array.from({ length: count }, (_, index) => `web-0${index + 1}`).join('\n');
	const cases = [
		{ value: rows(2), maxRows: undefined, shown: 2, opened: 3 },
		{ value: long, maxRows: undefined, shown: 0, opened: 0 },
		{ value: rows(2), maxRows: 3, shown: 2, opened: 3 },
		{ value: rows(3), maxRows: 3, shown: 3, opened: 3 },
		{ value: rows(5), maxRows: 3, shown: 3, opened: 3 }
	];
	for (const { value, maxRows, shown, opened } of cases) {
		const { unmount } = await render(Harness, { multiline: true, value, maxRows, width: '240px' });
		const line = lineHeight(preview());
		// The border and padding of the box.
		const chrome = height(root()) - contentBox(preview()).height;
		const viewed = height(root());
		if (shown) near(viewed, chrome + shown * line, `${shown} lines shown`);

		await userEvent.click(trigger());
		await expect.element(field()).toHaveFocus();
		near(height(root()), opened ? chrome + opened * line : viewed + line, `${opened} lines opened`);
		await unmount();
	}
});

test('the multiline field grows as the user types, and scrolls past maxRows', async () => {
	for (const maxRows of [undefined, 4]) {
		const { unmount } = await render(Harness, { multiline: true, value: two, maxRows });
		const line = lineHeight(preview());
		await userEvent.click(trigger());
		await expect.element(field()).toHaveFocus();
		const opened = height(root());

		await userEvent.keyboard('{Enter}{Enter}{Enter}');
		await expect.element(field()).toHaveValue(`${two}\n\n\n`);
		if (maxRows) {
			near(height(root()), opened + line, 'stops at maxRows');
			expect(control().scrollHeight).toBeGreaterThan(control().clientHeight);
		} else {
			near(height(root()), opened + 3 * line, 'three lines more');
		}
		await unmount();
	}
});

test('the box keeps its width while editing, sized by its text or by the row', async () => {
	const cases = [
		{ multiline: false, fit: true },
		{ multiline: true, value: two, fit: true },
		{ multiline: false, fit: false },
		{ multiline: true, value: two, fit: false }
	];
	for (const props of cases) {
		const { unmount } = await render(Harness, props);
		const width = root().getBoundingClientRect().width;
		// Sized by its text, the box is as wide as the longest line and its padding.
		if (props.fit) {
			const longest = Math.max(...lines(preview()).map((line) => line.width));
			near(contentBox(preview()).width, longest, 'text width');
		}

		await userEvent.click(trigger());
		await expect.element(field()).toHaveFocus();
		near(root().getBoundingClientRect().width, width, 'width');
		await userEvent.keyboard('{Escape}');
		await expect.element(field()).not.toBeInTheDocument();
		near(root().getBoundingClientRect().width, width, 'width after');
		await unmount();
	}
});

/** The vertical center of the first line of text, in the field while it shows. */
function lineCenter() {
	return textTop() + lineHeight(root().querySelector('textarea, input') ?? preview()) / 2;
}

function center(element: Element) {
	const box = element.getBoundingClientRect();
	return box.top + box.height / 2;
}

test('a button beside the field stays centered on its first line', async () => {
	for (const props of [
		{ multiline: false },
		{ multiline: true },
		{ multiline: true, value: two }
	]) {
		const { unmount } = await render(Harness, props);
		const button = trigger().element();
		const top = textTop();
		near(center(button), lineCenter(), 'view');

		await userEvent.click(trigger());
		await expect.element(field()).toHaveFocus();
		near(textTop(), top, 'entry');
		near(center(button), lineCenter(), 'editing');
		await userEvent.keyboard('-a');
		near(center(button), lineCenter(), 'typing');
		if (props.multiline) {
			await userEvent.keyboard('{Enter}b');
			near(textTop(), top, 'new line');
			near(center(button), lineCenter(), 'new line');
		}
		await userEvent.click(trigger());
		await expect.element(field()).not.toBeInTheDocument();
		near(textTop(), top, 'exit');
		near(center(button), lineCenter(), 'exit');
		await unmount();
	}
});

test('beside a Cancel that keeps its place, the box has one width in view, on hover and editing', async () => {
	await render(Harness, { cancel: true, editOn: 'dblclick' });
	const width = () => root().getBoundingClientRect().width;
	const start = width();
	if (matchMedia('(hover: hover)').matches) {
		await userEvent.hover(view());
		near(width(), start, 'hover');
	}

	await userEvent.click(trigger());
	await expect.element(button('Cancel')).toBeVisible();
	near(width(), start, 'editing');
	await userEvent.click(button('Cancel'));
	await expect.element(field()).not.toBeInTheDocument();
	near(width(), start, 'view again');
});

test('an empty value opens at the height of one line, with its placeholder shown', async () => {
	for (const multiline of [false, true]) {
		const { unmount } = await render(Harness, { multiline });
		const viewed = height(root());
		await userEvent.click(trigger());
		await expect.element(field()).toHaveFocus();
		const opened = height(root());
		await unmount();

		for (const placeholder of [undefined, 'Add a name']) {
			const { unmount } = await render(Harness, {
				multiline,
				value: '',
				placeholder,
				editOn: 'click'
			});
			near(height(root()), viewed, 'view');
			expect(preview().textContent).toBe(placeholder ?? '');

			await userEvent.click(view());
			await expect.element(field()).toHaveFocus();
			near(height(root()), opened, 'editing');
			expect(control().matches(':placeholder-shown')).toBe(placeholder !== undefined);
			await unmount();
		}
	}
});

test('with editOn, a hovering pointer fills the box and shows a text cursor', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	const cases = [
		{ props: {}, hover: false },
		{ props: { editOn: 'dblclick' as const }, hover: true },
		{ props: { editOn: 'dblclick' as const, disabled: true }, hover: false }
	];
	for (const { props, hover } of cases) {
		const { unmount } = await render(Harness, props);
		const fill = resolve('var(--palta-color-state-hover)', root());
		const top = textTop();
		await userEvent.hover(view());
		expect(root().matches(':hover')).toBe(true);

		expect(getComputedStyle(root()).backgroundColor === fill).toBe(hover);
		expect(getComputedStyle(preview()).cursor === 'text').toBe(hover);
		near(textTop(), top, 'hover');
		await userEvent.unhover(view());
		await unmount();
	}
});
