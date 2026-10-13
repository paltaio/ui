import axe from 'axe-core';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { composingKeydown } from '../../keys/composition.test.utils.js';
import { resolve, settle } from '../style.test.utils.js';
import Harness from './EditableTextHarness.test.svelte';

const field = () => page.getByRole('textbox', { name: 'Name' });
const button = (name: 'Edit' | 'Done') => page.getByRole('button', { name, exact: true });
const frame = () => new Promise<number>((done) => requestAnimationFrame(done));
/** Waits past the timers and frames that follow a click. */
const settled = async () => {
	await new Promise((done) => setTimeout(done, 50));
	await frame();
};
const two = 'web-01\nweb-02';
const four = 'web-01\nweb-02\nweb-03\nweb-04';
const long =
	'Rotate the TLS certificates on the public load balancers, then restart the proxies one group at a time.';

function part(slot: string) {
	const node = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
	if (!node) throw new Error(`no ${slot}`);
	return node;
}

const root = () => part('editable-text');
const height = (element: Element) => element.getBoundingClientRect().height;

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

/** The box of the first line of text in an element. */
function textBox(element: Element) {
	const range = document.createRange();
	range.selectNodeContents(element);
	return range.getClientRects()[0];
}

function font(element: Element) {
	const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing } = getComputedStyle(element);
	return { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing };
}

function callbacks() {
	return { onCommit: vi.fn(), onCancel: vi.fn(), onEditingChange: vi.fn() };
}

test('shows the text, and the field while editing, from the editing prop', async () => {
	const { rerender } = await render(Harness, { editing: false });

	await expect.element(field()).not.toBeInTheDocument();
	expect(part('editable-text-view').textContent).toBe('web-01');
	expect(root().dataset.state).toBe('view');

	await rerender({ editing: true });
	await expect.element(field()).toHaveValue('web-01');
	expect(root().dataset.state).toBe('editing');
	expect(document.querySelector('[data-slot="editable-text-view"]')).toBeNull();

	await rerender({ editing: false });
	await expect.element(field()).not.toBeInTheDocument();
	expect(part('editable-text-view').textContent).toBe('web-01');
});

/** Expects one line of text where the field puts its text, in the field's font. */
async function expectOneLineAligned() {
	const { unmount } = await render(Harness);
	const view = part('editable-text-view');
	const text = textBox(view);
	const viewFont = font(view);
	const before = height(root());

	await userEvent.click(button('Edit'));
	await expect.element(field()).toHaveFocus();
	const input = field().element();
	const box = contentBox(input);

	expect(height(root())).toBe(before);
	expect(Math.abs(text.left - box.left)).toBeLessThanOrEqual(1);
	expect(Math.abs(text.top + text.height / 2 - (box.top + box.height / 2))).toBeLessThanOrEqual(1);
	expect(font(input)).toEqual(viewFont);
	await unmount();
}

/** Expects multiline text where the field puts its text, wrapped at the same width. */
async function expectMultilineAligned() {
	const { unmount } = await render(Harness, { multiline: true, value: long });
	const view = part('editable-text-view');
	const text = contentBox(view);
	const first = textBox(view);
	const viewFont = font(view);
	const line = Number.parseFloat(getComputedStyle(view).lineHeight);
	const before = height(root());

	await userEvent.click(button('Edit'));
	await expect.element(field()).toHaveFocus();
	const textarea = field().element();
	const box = contentBox(textarea);

	for (const key of ['left', 'top', 'width'] as const) {
		expect(Math.abs(text[key] - box[key])).toBeLessThanOrEqual(1);
	}
	expect(Math.abs(first.left - box.left)).toBeLessThanOrEqual(1);
	expect(box.height).toBeCloseTo(text.height + line, 0);
	expect(height(root())).toBeCloseTo(before + line, 0);
	expect(font(textarea)).toEqual(viewFont);
	await unmount();
}

test('one line: the text sits where the field puts it', async () => {
	await expectOneLineAligned();
});

test('multiline: the text sits where the field puts it and wraps at the same width', async () => {
	await expectMultilineAligned();
});

test('on a touch screen, the text still sits where the field puts it', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	await commands.emulateTouch(true);
	if (!matchMedia('(pointer: coarse)').matches) context.skip('the pointer is not coarse');
	await expectOneLineAligned();
	await expectMultilineAligned();
});

test('the multiline field opens a line taller than the text, also without field-sizing', async () => {
	await render(Harness, { multiline: true, value: long, width: '240px' });
	const view = part('editable-text-view');
	const line = Number.parseFloat(getComputedStyle(view).lineHeight);
	const lines = Math.round(contentBox(view).height / line);
	expect(lines).toBeGreaterThanOrEqual(3);

	await userEvent.click(button('Edit'));
	const textarea = field().element() as HTMLTextAreaElement;
	await expect.element(field()).toHaveFocus();

	expect(textarea.rows).toBe(lines + 1);
	textarea.style.setProperty('field-sizing', 'fixed');
	expect(textarea.scrollHeight).toBeLessThanOrEqual(textarea.clientHeight);
	expect(contentBox(textarea).height).toBeCloseTo((lines + 1) * line, 0);
});

test('maxRows caps the lines the multiline field opens with', async () => {
	await render(Harness, { multiline: true, value: four, maxRows: 2 });
	await userEvent.click(button('Edit'));
	await expect.element(field()).toHaveFocus();

	expect((field().element() as HTMLTextAreaElement).rows).toBe(2);
});

test('maxRows caps the lines of a multiline field that starts out editing', async () => {
	await render(Harness, { multiline: true, value: four, maxRows: 2, editing: true });

	expect((field().element() as HTMLTextAreaElement).rows).toBe(2);
});

test('editing puts focus in the field with the caret at the end', async () => {
	await render(Harness);
	await userEvent.click(button('Edit'));

	await expect.element(field()).toHaveFocus();
	const input = field().element() as HTMLInputElement;
	expect([input.selectionStart, input.selectionEnd]).toEqual([6, 6]);
});

test('one line: Enter commits, and focus goes back to the button', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a{Enter}');

	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(page.getByTestId('value')).toHaveTextContent('web-01-a');
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(false);
	expect(props.onCancel).not.toHaveBeenCalled();
	await expect.element(button('Edit')).toHaveFocus();
});

test('Escape cancels: the value goes back, and the Escape is prevented', async () => {
	const props = callbacks();
	await render(Harness, props);
	let prevented: boolean | null = null;
	const listen = (event: KeyboardEvent) => {
		if (event.key === 'Escape') prevented = event.defaultPrevented;
	};
	document.addEventListener('keydown', listen);
	onTestFinished(() => document.removeEventListener('keydown', listen));

	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a{Escape}');

	await expect.element(field()).not.toBeInTheDocument();
	expect(prevented).toBe(true);
	expect(page.getByTestId('value').element().textContent).toBe('web-01');
	expect(part('editable-text-view').textContent).toBe('web-01');
	expect(props.onCancel).toHaveBeenCalledOnce();
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(false);
	expect(props.onCommit).not.toHaveBeenCalled();
	await expect.element(button('Edit')).toHaveFocus();
});

test('the Enter and Escape that end an input method composition neither commit nor cancel', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a');

	for (const as of ['safari', 'composing'] as const) {
		for (const key of ['Enter', 'Escape']) {
			const event = composingKeydown(field().element(), key, as);
			expect.soft(event.defaultPrevented, `${as} ${key}`).toBe(false);
		}
	}
	await expect.element(field()).toHaveValue('web-01-a');
	expect(props.onCommit).not.toHaveBeenCalled();
	expect(props.onCancel).not.toHaveBeenCalled();
	expect(props.onEditingChange).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
});

test('multiline: Enter adds a line, Ctrl+Enter commits', async () => {
	const props = callbacks();
	await render(Harness, { ...props, multiline: true });
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('{Enter}web-02');

	await expect.element(field()).toHaveValue('web-01\nweb-02');
	expect(props.onCommit).not.toHaveBeenCalled();

	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01\nweb-02');
	expect(part('editable-text-view').textContent).toBe('web-01\nweb-02');
	await expect.element(button('Edit')).toHaveFocus();
});

test('leaving the field commits', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a');
	await userEvent.click(page.getByTestId('below'));

	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('a click on the toggle button commits once and leaves editing off', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a');
	await userEvent.click(button('Done'));

	await expect.element(field()).not.toBeInTheDocument();
	await settled();
	expect(root().dataset.state).toBe('view');
	await expect.element(button('Edit')).toBeInTheDocument();
	expect(part('editable-text-view').textContent).toBe('web-01-a');
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).not.toHaveBeenCalled();
	expect(props.onCancel).not.toHaveBeenCalled();
});

test('a click on the toggle button commits once when editing started elsewhere', async () => {
	const props = callbacks();
	const { rerender } = await render(Harness, props);
	await rerender({ editing: true });
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('-a');
	await userEvent.click(button('Done'));

	await expect.element(field()).not.toBeInTheDocument();
	await settled();
	expect(root().dataset.state).toBe('view');
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).not.toHaveBeenCalled();
});

test('Tab to the toggle button keeps editing on, and Enter on it commits once', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a');
	await userEvent.tab();

	await expect.element(button('Done')).toHaveFocus();
	await settled();
	await expect.element(field()).toBeInTheDocument();
	expect(props.onCommit).not.toHaveBeenCalled();

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).not.toBeInTheDocument();
	await settled();
	expect(root().dataset.state).toBe('view');
	await expect.element(button('Edit')).toHaveFocus();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).not.toHaveBeenCalled();
	expect(props.onCancel).not.toHaveBeenCalled();
});

test('focus that moves on from the toggle button commits', async () => {
	const props = callbacks();
	await render(Harness, props);
	await userEvent.click(button('Edit'));
	await userEvent.keyboard('-a');
	await userEvent.tab();
	await expect.element(button('Done')).toHaveFocus();
	await userEvent.click(page.getByTestId('below'));

	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('a right press in the field does not hold back the commit of a later Tab', async () => {
	const props = callbacks();
	const { rerender } = await render(Harness, { ...props, button: false });
	const after = document.createElement('button');
	after.textContent = 'After';
	document.body.append(after);
	onTestFinished(() => after.remove());
	await rerender({ editing: true });
	await expect.element(field()).toHaveFocus();

	await userEvent.keyboard('-a');
	// A press whose release never comes, as when the context menu takes it.
	onTestFinished(() => commands.mouse({ button: 'up', right: true }));
	await commands.mouse({
		to: { selector: field().selector, x: 0.5, y: 0.5 },
		button: 'down',
		right: true
	});
	await userEvent.tab();

	await expect.element(page.elementLocator(after)).toHaveFocus();
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
});

test('turning editing off from the app commits, without onEditingChange', async () => {
	const props = callbacks();
	const { rerender } = await render(Harness, props);

	await rerender({ editing: true });
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('-a');
	await rerender({ editing: false });
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');
	expect(props.onEditingChange).not.toHaveBeenCalled();
	expect(props.onCancel).not.toHaveBeenCalled();
});

test('with the element that had focus removed while editing, focus goes to the text', async () => {
	const { rerender } = await render(Harness);
	await userEvent.click(button('Edit'));
	await expect.element(field()).toHaveFocus();
	await rerender({ button: false });
	await expect.element(button('Done')).not.toBeInTheDocument();
	await userEvent.keyboard('{Enter}');

	await expect.element(field()).not.toBeInTheDocument();
	expect(document.activeElement).toBe(part('editable-text-view'));
});

test('with nothing focused when editing started, focus goes to the text', async () => {
	const { rerender } = await render(Harness);
	await userEvent.click(button('Edit'));
	await userEvent.click(page.getByTestId('below'));
	await expect.element(field()).not.toBeInTheDocument();

	await rerender({ editing: true });
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('{Enter}');

	await expect.element(field()).not.toBeInTheDocument();
	expect(document.activeElement).toBe(part('editable-text-view'));
});

test('an empty value shows the placeholder, in the placeholder color', async () => {
	await render(Harness, { value: '', placeholder: 'Add a name' });
	const view = part('editable-text-view');

	expect(view.textContent).toBe('Add a name');
	expect(getComputedStyle(view).color).toBe(resolve('var(--palta-color-content-tertiary)', view));

	await userEvent.click(button('Edit'));
	await expect.element(field()).toHaveAttribute('placeholder', 'Add a name');
	await expect.element(field()).toHaveValue('');
});

test('disabled: the text is dimmed and the field is disabled', async () => {
	const { rerender } = await render(Harness, { disabled: true });
	const view = part('editable-text-view');

	expect(getComputedStyle(view).color).toBe(resolve('var(--palta-color-content-disabled)', view));
	await rerender({ disabled: true, editing: true });
	await expect.element(field()).toBeDisabled();
});

/** Samples the top of the line below each frame until `stop`. */
function track() {
	const node = page.getByTestId('below').element();
	const samples = [{ top: node.getBoundingClientRect().top, time: performance.now() }];
	let sampling = true;
	const sample = () => {
		if (!sampling) return;
		samples.push({ top: node.getBoundingClientRect().top, time: performance.now() });
		requestAnimationFrame(sample);
	};
	requestAnimationFrame(sample);
	return {
		stop() {
			sampling = false;
			return samples;
		}
	};
}

/** The first and last height of the running height animation of the container. */
function heights() {
	const keyframes = root()
		.getAnimations()
		.map((animation) => (animation.effect as KeyframeEffect).getKeyframes())
		.find((frames) => 'height' in frames[0]);
	if (!keyframes) return null;
	return [keyframes[0].height, keyframes[keyframes.length - 1].height].map((value) =>
		Number.parseFloat(String(value))
	);
}

test('the height grows a line on entry and shrinks back on exit, with the text in place', async () => {
	await render(Harness, { multiline: true, value: two, panelDuration: '1000ms' });
	const view = part('editable-text-view');
	const text = contentBox(view);
	const short = height(root());

	const motion = track();
	await userEvent.click(button('Edit'));
	await expect.poll(heights).not.toBeNull();
	const [from, tall] = heights() ?? [];
	expect(from).toBeCloseTo(short, 0);
	expect(tall).toBeGreaterThan(short + 10);
	const fill = getComputedStyle(field().element()).backgroundColor;
	expect(fill).not.toBe(resolve('var(--palta-color-control-fill)', root()));
	await expect.poll(() => height(root())).toBeGreaterThan(short + 2);
	const mid = height(root());
	const box = contentBox(field().element());
	expect(mid).toBeLessThan(tall - 2);
	expect(Math.abs(box.top - text.top)).toBeLessThanOrEqual(1);
	expect(Math.abs(box.left - text.left)).toBeLessThanOrEqual(1);
	await settle(root());
	await frame();
	const samples = motion.stop();
	const moves = samples.slice(1).map((sample, index) => ({
		distance: Math.abs(sample.top - samples[index].top),
		time: sample.time - samples[index].time
	}));
	// A frame longer than 1/60 s counts as the movement over 1/60 s at the same speed, so a browser
	// that draws fewer frames under load does not read as a jump.
	const steps = moves.map(({ distance, time }) => distance * Math.min(1, 1000 / 60 / time));
	expect(Math.max(...steps)).toBeLessThanOrEqual(8);
	expect(moves.reduce((sum, { distance }) => sum + distance, 0)).toBeCloseTo(tall - short, 0);
	expect(height(root())).toBeCloseTo(tall, 0);
	expect(getComputedStyle(field().element()).backgroundColor).toBe(
		resolve('var(--palta-color-control-fill)', root())
	);

	await userEvent.click(button('Done'));
	await expect.poll(heights).not.toBeNull();
	expect(heights()).toEqual([expect.closeTo(tall, 0), expect.closeTo(short, 0)]);
	await expect.poll(() => height(root())).toBeLessThan(tall - 2);
	expect(height(root())).toBeGreaterThan(short + 2);
	expect(Math.abs(contentBox(field().element()).top - text.top)).toBeLessThanOrEqual(1);
	await settle(root());
	await expect.element(field()).not.toBeInTheDocument();
	expect(height(root())).toBeCloseTo(short, 0);
	expect(Math.abs(contentBox(part('editable-text-view')).top - text.top)).toBeLessThanOrEqual(1);
});

test('turning editing back mid-animation reverses from the height it has', async () => {
	await render(Harness, { multiline: true, value: two, panelDuration: '2000ms' });
	const short = height(root());

	await userEvent.click(button('Edit'));
	await expect.poll(heights).not.toBeNull();
	const [, tall] = heights() ?? [];
	await expect.poll(() => height(root())).toBeGreaterThan(short + 4);
	// A click that does not wait for the moving button to come to rest.
	(button('Done').element() as HTMLElement).click();
	await expect.poll(() => heights()?.[1]).toBeCloseTo(short, 0);

	const [from] = heights() ?? [];
	expect(from).toBeGreaterThan(short + 4);
	expect(from).toBeLessThan(tall);
	expect(Math.abs(height(root()) - from)).toBeLessThan(4);
	await settle(root());
	await expect.element(field()).not.toBeInTheDocument();
	expect(height(root())).toBeCloseTo(short, 0);
});

test('reduced motion swaps at once', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	for (const media of [false, true]) {
		await commands.emulateReducedMotion(media);
		const props = { multiline: true, maxRows: 2, value: four, panelDuration: '2000ms' };
		const { unmount } = await render(Harness, { ...props, reducedMotion: !media });

		await userEvent.click(button('Edit'));
		await expect.element(field()).toHaveFocus();
		await frame();
		expect(root().getAnimations({ subtree: true })).toEqual([]);
		expect(root().hasAttribute('data-animating')).toBe(false);
		await userEvent.click(button('Done'));
		await expect.element(field()).not.toBeInTheDocument();
		expect(root().getAnimations({ subtree: true })).toEqual([]);
		await unmount();
	}
});

test('has no axe violations in both themes, as text, as a field, and with editOn', async () => {
	const cases = [
		{ editing: false },
		{ editing: true },
		{ editOn: 'click' as const },
		{ editOn: 'dblclick' as const }
	];
	for (const theme of ['carbon', 'graphite']) {
		for (const props of cases) {
			for (const multiline of [false, true]) {
				const { container, unmount } = await render(Harness, { ...props, theme, multiline });
				const results = await axe.run(container);
				expect(results.violations).toEqual([]);
				expect(results.incomplete.filter((rule) => rule.id === 'color-contrast')).toEqual([]);
				await unmount();
			}
		}
	}
	const { container } = await render(Harness, { value: '', placeholder: 'Add a name' });
	const results = await axe.run(container);
	expect(results.violations).toEqual([]);
});

const view = () => page.elementLocator(part('editable-text-view'));

/** A point a quarter into character `index` of the text, from the top left of the text box. */
function charPoint(index: number) {
	const node = part('editable-text-view');
	const text = document.createTreeWalker(node, NodeFilter.SHOW_TEXT).nextNode();
	if (!text) throw new Error('no text');
	const range = document.createRange();
	range.setStart(text, index);
	range.setEnd(text, index + 1);
	const char = range.getBoundingClientRect();
	const box = node.getBoundingClientRect();
	return { x: char.left + char.width / 4 - box.left, y: char.top + char.height / 2 - box.top };
}

/** Records the text selected when each event of `type` reaches the window. */
function selectionAt(type: string) {
	const seen: string[] = [];
	const listen = () => seen.push(document.getSelection()?.toString() ?? '');
	window.addEventListener(type, listen, true);
	onTestFinished(() => window.removeEventListener(type, listen, true));
	return seen;
}

/** Expects a collapsed caret within one character of `offset`, and no text selected. */
function expectCaret(offset: number) {
	const control = field().element() as HTMLInputElement | HTMLTextAreaElement;
	expect(control.selectionStart).toBe(control.selectionEnd);
	expect(control.selectionStart).toBeGreaterThanOrEqual(offset - 1);
	expect(control.selectionStart).toBeLessThanOrEqual(offset + 1);
	expect(document.getSelection()?.toString()).toBe('');
}

for (const editOn of ['click', 'dblclick'] as const) {
	test(`editOn ${editOn}: a ${editOn} on the text starts editing with the caret where it landed`, async () => {
		const props = callbacks();
		await render(Harness, { ...props, editOn, value: 'Deploy web tier' });
		const selected = selectionAt(editOn);
		const position = charPoint(7);

		if (editOn === 'click') await userEvent.click(view(), { position });
		else await userEvent.dblClick(view(), { position });

		await expect.element(field()).toHaveFocus();
		expectCaret(7);
		expect(selected).toEqual(['']);
		expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(true);
		expect(props.onCommit).not.toHaveBeenCalled();
	});
}

test('editOn dblclick: a double click on a later line of multiline text puts the caret there, and the entry animates', async () => {
	await render(Harness, {
		editOn: 'dblclick',
		multiline: true,
		value: two,
		panelDuration: '400ms'
	});
	const short = height(root());
	const selected = selectionAt('dblclick');

	await userEvent.dblClick(view(), { position: charPoint(10) });
	await expect.poll(heights).not.toBeNull();
	expect(heights()?.[0]).toBeCloseTo(short, 0);
	await expect.element(field()).toHaveFocus();
	expectCaret(10);
	expect(selected).toEqual(['']);
	await settle(root());
	await frame();
	expect(height(root())).toBeGreaterThan(short + 10);
});

test('editOn dblclick: a single click does not start editing, and a drag selects text', async () => {
	await render(Harness, { editOn: 'dblclick', value: 'Deploy web tier' });
	await userEvent.click(view(), { position: charPoint(3) });
	await settled();
	await expect.element(field()).not.toBeInTheDocument();

	const box = part('editable-text-view').getBoundingClientRect();
	const at = (index: number) => {
		const { x, y } = charPoint(index);
		return { selector: '[data-slot="editable-text-view"]', x: x / box.width, y: y / box.height };
	};
	await commands.mouse({ to: at(0), button: 'down' });
	await commands.mouse({ to: at(6), button: 'up' });
	await settled();

	await expect.element(field()).not.toBeInTheDocument();
	expect(document.getSelection()?.toString()).toMatch(/^Deploy/);
});

test('Enter, Space and F2 on the text start editing, and focus comes back to the text after a key', async () => {
	const props = callbacks();
	await render(Harness, { ...props, editOn: 'dblclick' });
	await userEvent.tab();
	await expect.element(view()).toHaveFocus();

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveFocus();
	expectCaret(6);
	await userEvent.keyboard('{Escape}');
	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(view()).toHaveFocus();

	await userEvent.keyboard('{F2}');
	await expect.element(field()).toHaveFocus();
	await userEvent.keyboard('-a{Enter}');
	await expect.element(field()).not.toBeInTheDocument();
	await expect.element(view()).toHaveFocus();
	expect(props.onCommit).toHaveBeenCalledExactlyOnceWith('web-01-a');

	await userEvent.keyboard(' ');
	await expect.element(field()).toHaveFocus();
	expectCaret(8);
	expect(props.onEditingChange.mock.calls).toEqual([[true], [false], [true], [false], [true]]);
});

test('a click without a press count, as a screen reader sends, starts editing with editOn dblclick', async () => {
	const props = callbacks();
	await render(Harness, { ...props, editOn: 'dblclick' });

	(part('editable-text-view') as HTMLElement).click();
	await expect.element(field()).toHaveFocus();
	expectCaret(6);
	expect(props.onEditingChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('with editOn, the text is a focusable button named by its text, described for dblclick', async () => {
	const { rerender } = await render(Harness, { editOn: 'dblclick' });
	const text = page.getByRole('button', { name: 'web-01', exact: true });

	(text.element() as HTMLElement).focus();
	await expect.element(text).toHaveFocus();
	await expect
		.element(text)
		.toHaveAccessibleDescription('Double-click, or press Enter or F2, to edit');
	await rerender({ editOn: 'click' });
	await expect.element(text).not.toHaveAttribute('aria-describedby');
	await rerender({ value: '', placeholder: 'Add a name' });
	await expect.element(page.getByRole('button', { name: 'Add a name', exact: true })).toBeVisible();
});

test('without editOn, the text is not a button and a click or double click does nothing', async () => {
	const props = callbacks();
	await render(Harness, props);
	const node = part('editable-text-view');

	expect(node.getAttribute('role')).toBeNull();
	expect(node.tabIndex).toBe(-1);
	expect(node.hasAttribute('aria-describedby')).toBe(false);
	await userEvent.click(view());
	await userEvent.dblClick(view());
	await settled();
	await expect.element(field()).not.toBeInTheDocument();
	expect(props.onEditingChange).not.toHaveBeenCalled();
});

test('disabled turns editOn off', async () => {
	await render(Harness, { editOn: 'click', disabled: true });
	const node = part('editable-text-view');

	expect(node.getAttribute('role')).toBeNull();
	expect(node.tabIndex).toBe(-1);
	expect(root().hasAttribute('data-edit-on')).toBe(false);
	await userEvent.click(view());
	await userEvent.dblClick(view());
	await settled();
	await expect.element(field()).not.toBeInTheDocument();
});

test('hover fills the text and shows a text cursor only with editOn', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	const cases = [
		{ props: {}, hover: false },
		{ props: { editOn: 'dblclick' as const }, hover: true },
		{ props: { editOn: 'dblclick' as const, disabled: true }, hover: false }
	];
	for (const { props, hover } of cases) {
		const { unmount } = await render(Harness, props);
		const node = part('editable-text-view');
		const { backgroundColor, cursor } = getComputedStyle(node);
		await userEvent.hover(view());
		expect(node.matches(':hover')).toBe(true);
		await settle(node);

		const style = getComputedStyle(node);
		expect(style.backgroundColor !== backgroundColor).toBe(hover);
		expect(style.cursor).toBe(hover ? 'text' : cursor);
		await userEvent.unhover(view());
		await unmount();
	}
});
