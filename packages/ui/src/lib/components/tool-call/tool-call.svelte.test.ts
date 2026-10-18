import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { slot } from '../shared.test.utils.js';
import { computed, near, rect, resolve } from '../style.test.utils.js';
import ToolCallHarness from './ToolCallHarness.test.svelte';

const statuses = [
	['pending', 'Pending'],
	['running', 'Running'],
	['waiting', 'Waiting for approval'],
	['done', 'Done'],
	['failed', 'Failed'],
	['canceled', 'Canceled']
] as const;

/** `count` numbered lines joined by line breaks, with no break at the end. */
const numbered = (count: number) =>
	Array.from({ length: count }, (_, i) => `line ${i + 1}`).join('\n');

/** A duration under 10 seconds as the trigger shows it. */
const tenths = (seconds: number, locale = 'en') =>
	new Intl.NumberFormat(locale, {
		style: 'unit',
		unit: 'second',
		unitDisplay: 'short',
		maximumFractionDigits: 1
	}).format(seconds);

const root = () => page.getByTestId('root');
const content = () => page.getByTestId('content');
const trigger = () => page.getByRole('button', { name: /^read_file\b/ });
const approve = () => page.getByRole('button', { name: 'Approve', exact: true });
const state = () => page.getByTestId('state');
const group = (name: string) => page.getByRole('group', { name, exact: true });
const named = (name: string) => page.getByRole('button', { name, exact: true });

/** Fails unless the element is in the page and its text contains `text`. */
async function expectText(locator: Locator, text: string) {
	await expect.element(locator).toBeInTheDocument();
	expect(locator.element().textContent).toContain(text);
}

/** The parts of the input or output section. */
function section(name: 'input' | 'output') {
	const node = slot(`tool-call-${name}`);
	const pre = node.querySelector<HTMLElement>('[data-slot="code-block-pre"]');
	const code = pre?.querySelector<HTMLElement>('[data-slot="code-block-code"]');
	if (!pre || !code) throw new Error(`the ${name} has no code block`);
	const part = (slotName: string) =>
		node.querySelector<HTMLElement>(`[data-slot="tool-call-${slotName}"]`);
	return {
		node,
		pre,
		code,
		rest: part('rest'),
		button: part('show-all'),
		more: part('more'),
		header: part('section-header')
	};
}

const buttonText = (name: 'input' | 'output') => section(name).button?.textContent?.trim();

/** The text of the code without the rest span: the lines that show while collapsed. */
function shownText(code: HTMLElement) {
	const copy = code.cloneNode(true) as HTMLElement;
	copy.querySelector('[data-slot="tool-call-rest"]')?.remove();
	return copy.textContent;
}

/** Fails unless the section shows `shown`, hides the rest, and its button says so. */
function expectCollapsed(name: 'input' | 'output', shown: string) {
	const { node, code, rest, button } = section(name);
	if (!rest || !button) throw new Error('the section is not capped');
	expect(shownText(code), 'shown lines').toBe(shown);
	expect(rest.hasAttribute('hidden'), 'rest hidden').toBe(true);
	expect(rect(rest).height, 'rest takes no space').toBe(0);
	expect(node.hasAttribute('data-capped')).toBe(true);
	expect(node.hasAttribute('data-expanded')).toBe(false);
	expect(button.getAttribute('aria-expanded')).toBe('false');
	expect(rest.id).not.toBe('');
	expect(button.getAttribute('aria-controls')).toBe(rest.id);
}

function stubClipboard() {
	const writeText = vi.fn((_text: string) => Promise.resolve());
	Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
	onTestFinished(() => {
		delete (navigator as { clipboard?: unknown }).clipboard;
	});
	return writeText;
}

test('each status sets data-status, an icon of its own and its text; statusLabel replaces the text', async () => {
	const { rerender } = await render(ToolCallHarness, { status: 'pending' });
	const icons = new Set<string>();

	for (const [status, text] of statuses) {
		await rerender({ status });
		await expect.element(root()).toHaveAttribute('data-status', status);
		const icon = slot('tool-call-icon');
		expect(icon.getAttribute('data-status'), status).toBe(status);
		expect(icon.getAttribute('aria-hidden'), status).toBe('true');
		icons.add(icon.innerHTML);
		const label = slot('tool-call-status');
		expect(label.textContent, status).toBe(text);
		expect(rect(label).width, `${status}: the text is visually hidden`).toBeLessThanOrEqual(1);
		const turning = icon
			.getAnimations({ subtree: true })
			.some((animation) => animation.playState === 'running');
		expect(turning, `${status}: the icon turns`).toBe(status === 'running');
	}
	expect(icons.size, 'one icon shape per status').toBe(statuses.length);

	await rerender({ statusLabel: 'Reading' });
	await expect.element(trigger()).toHaveAccessibleName('read_file src/app.ts Reading');
	expect(slot('tool-call-status').textContent).toBe('Reading');
});

test('no status makes a part a live region or busy', async () => {
	const { rerender } = await render(ToolCallHarness, { status: 'pending', outputChildren: true });
	await trigger().click();

	for (const [status] of statuses) {
		await rerender({ status });
		await expect.element(root()).toHaveAttribute('data-status', status);
		const node = root().element();
		const announcing = [node, ...node.querySelectorAll('*')].filter((el) =>
			el.matches('[aria-busy], [aria-live], [role="status"], [role="alert"], [role="log"]')
		);
		expect(announcing, status).toEqual([]);
	}
});

test('the trigger is named by the name, summary, status and duration, in the Config locale', async () => {
	const { rerender } = await render(ToolCallHarness, { duration: 420 });

	await expect
		.element(named(`read_file src/app.ts Done ${tenths(0.4)}`))
		.toHaveAttribute('aria-expanded', 'false');
	expect(trigger().element().tagName).toBe('BUTTON');
	await expect.element(trigger()).toHaveAttribute('type', 'button');
	await expect.element(trigger()).toHaveAttribute('aria-controls', content().element().id);

	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(root()).toHaveAttribute('data-state', 'open');

	await rerender({ status: 'running' });
	await expect
		.element(trigger())
		.toHaveAccessibleName(`read_file src/app.ts Running ${tenths(0.4)}`);

	expect(tenths(0.4, 'de')).not.toBe(tenths(0.4));
	await rerender({ locale: 'de' });
	await expect
		.element(trigger())
		.toHaveAccessibleName(`read_file src/app.ts Running ${tenths(0.4, 'de')}`);
});

test('a closed call opens when it starts waiting, reports it, and a bound open receives it', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(ToolCallHarness, {
		status: 'pending',
		binding: 'state',
		onOpenChange,
		input: '{"path": "src/app.ts"}'
	});
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');

	await rerender({ status: 'waiting' });
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();
	await expect.element(state()).toHaveTextContent('Open');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
});

test('a call the reader opened and closed stays closed when it starts waiting', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(ToolCallHarness, { status: 'running', onOpenChange });
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');

	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');

	await rerender({ status: 'waiting' });
	await expect.element(root()).toHaveAttribute('data-status', 'waiting');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onOpenChange).toHaveBeenCalledTimes(2);
});

test('mounted waiting, it is open without animating, and stays open once it runs', async () => {
	const { rerender } = await render(ToolCallHarness, {
		status: 'waiting',
		input: '{"path": "src/app.ts"}'
	});

	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(content()).toBeVisible();
	expect(content().element().hasAttribute('data-animating')).toBe(false);
	expect(content().element().getAnimations({ subtree: true })).toEqual([]);

	await rerender({ status: 'running' });
	await expect.element(root()).toHaveAttribute('data-status', 'running');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
});

test('a binding that refuses the change keeps a call that starts waiting closed', async () => {
	const { rerender } = await render(ToolCallHarness, { status: 'pending', binding: 'refuse' });

	await rerender({ status: 'waiting' });
	await expect.element(root()).toHaveAttribute('data-status', 'waiting');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(content()).not.toBeVisible();
});

test('an action that removes the actions moves focus to the trigger, from the keyboard and from a click', async () => {
	const onApprove = vi.fn();
	const { rerender } = await render(ToolCallHarness, { status: 'waiting', onApprove });

	(approve().element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');
	await expect.element(approve()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onApprove).toHaveBeenCalledTimes(1);

	await rerender({ status: 'waiting' });
	await approve().click();
	await expect.element(approve()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	expect(onApprove).toHaveBeenCalledTimes(2);
});

test('an action whose handler prevents the default keeps focus', async () => {
	const onApprove = vi.fn();
	await render(ToolCallHarness, { status: 'waiting', onApprove, prevent: true });

	(approve().element() as HTMLElement).focus();
	await userEvent.keyboard('{Enter}');

	expect(onApprove).toHaveBeenCalledTimes(1);
	await expect.element(approve()).toHaveFocus();
});

test('the actions show and take focus while the call is closed, in a group named by the tool', async () => {
	await render(ToolCallHarness, { status: 'waiting', input: '{"path": "src/app.ts"}' });

	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(content()).not.toBeVisible();
	await expect.element(group('read_file').getByRole('button', { name: 'Approve' })).toBeVisible();

	(trigger().element() as HTMLElement).focus();
	await userEvent.tab();
	await expect.element(approve()).toHaveFocus();
});

test('on a coarse pointer, an action takes taps 44 px tall', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(ToolCallHarness, { status: 'waiting' });
	const button = approve().element();
	const box = rect(button);
	const middle = box.top + box.height / 2;

	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	for (const offset of [-21.5, 21.5]) {
		const hit = document.elementFromPoint(box.left + box.width / 2, middle + offset);
		expect(hit?.closest('button'), `${offset} px from the middle`).toBe(button);
	}
});

test('sections are groups named by their label, and an error label takes the danger color', async () => {
	const { rerender } = await render(ToolCallHarness, {
		input: '{"path": "src/app.ts"}',
		output: 'export default {}'
	});
	await trigger().click();
	const node = root().element();
	const label = () => {
		const found = slot('tool-call-output').querySelector('[data-slot="tool-call-label"]');
		if (!found) throw new Error('the output has no label');
		return getComputedStyle(found);
	};

	await expectText(group('Input'), '{"path": "src/app.ts"}');
	await expectText(group('Output'), 'export default {}');
	expect(slot('tool-call-output').querySelector('[data-slot="code-block"]')).not.toBeNull();
	expect(slot('tool-call-output').hasAttribute('data-error')).toBe(false);
	expect(label().color).toBe(resolve('var(--palta-color-content-tertiary)', node));
	expect(label().fontSize).toBe(computed('font-size', 'var(--palta-text-caption)', node));

	await rerender({ status: 'failed', error: true, output: 'ENOENT: no such file' });
	await expectText(group('Error'), 'ENOENT: no such file');
	expect(slot('tool-call-output').hasAttribute('data-error')).toBe(true);
	expect(label().color).toBe(resolve('var(--palta-color-status-danger)', node));

	await rerender({ outputLabel: 'Result' });
	await expectText(group('Result'), 'ENOENT: no such file');
});

test('a section without code renders its children', async () => {
	await render(ToolCallHarness, { outputChildren: true });
	await trigger().click();

	await expectText(group('Output'), 'The screenshot has 2 pages.');
	expect(slot('tool-call-output').querySelector('[data-slot="code-block"]')).toBeNull();
});

test('lines are counted from the string: CRLF is one break, and a break at the end starts no line', async () => {
	const { rerender } = await render(ToolCallHarness, { output: 'a', outputLines: 1 });
	await trigger().click();

	for (const code of ['a\nb', 'a\nb\n', 'a\r\nb']) {
		await rerender({ output: code });
		await expect
			.poll(() => buttonText('output'), { message: JSON.stringify(code) })
			.toBe('Show all 2 lines');
	}
	for (const code of ['', '\n']) {
		await rerender({ output: code });
		await expect.poll(() => section('output').button, { message: JSON.stringify(code) }).toBeNull();
		expect(slot('tool-call-output').hasAttribute('data-capped'), JSON.stringify(code)).toBe(false);
	}
});

test('code past the limit shows its first lines, a show-all button and a note', async () => {
	const { rerender } = await render(ToolCallHarness, { output: numbered(17) });
	await trigger().click();

	expectCollapsed('output', numbered(16));
	await expect.element(named('Show all 17 lines')).toBeVisible();
	expect(section('output').more?.textContent?.trim()).toBe('Showing 16 of 17 lines');

	await rerender({ output: numbered(16) });
	await expect.poll(() => section('output').button).toBeNull();
	const plain = section('output');
	expect(plain.more).toBeNull();
	expect(plain.rest).toBeNull();
	expect(plain.node.hasAttribute('data-capped')).toBe(false);
	expect(plain.pre.textContent).toBe(numbered(16));

	await rerender({ output: numbered(6), outputLines: 4 });
	await expect.poll(() => buttonText('output')).toBe('Show all 6 lines');
	expectCollapsed('output', numbered(4));
	expect(section('output').more?.textContent?.trim()).toBe('Showing 4 of 6 lines');

	const count = new Intl.NumberFormat('en').format(1204);
	await rerender({ output: numbered(1204), outputLines: undefined });
	await expect.poll(() => buttonText('output')).toBe(`Show all ${count} lines`);
	expect(section('output').more?.textContent?.trim()).toBe(`Showing 16 of ${count} lines`);
});

test('while collapsed, the copy button copies the whole code', async () => {
	const writeText = stubClipboard();
	const code = `${numbered(20)}\n`;
	await render(ToolCallHarness, { output: code });
	await trigger().click();

	await group('Output').getByRole('button', { name: 'Copy', exact: true }).click();
	expect(writeText).toHaveBeenCalledExactlyOnceWith(code);
});

test('highlight is given the shown lines and the rest as two plain strings', async () => {
	await render(ToolCallHarness, { output: numbered(18), highlighted: true });
	await trigger().click();
	const { code, rest } = section('output');
	const marks = [...code.querySelectorAll('[data-testid="highlight"]')];

	expect(marks.map((mark) => mark.textContent)).toEqual([numbered(16), 'line 17\nline 18']);
	expect(rest?.contains(marks[1])).toBe(true);
});

test('show all shows every line and turns into show fewer, which restores the first lines; closing the call keeps the choice', async () => {
	await render(ToolCallHarness, { output: `${numbered(20)}\n` });
	await trigger().click();

	await named('Show all 20 lines').click();
	await expect.element(named('Show fewer lines')).toHaveAttribute('aria-expanded', 'true');
	const { node, pre, rest, more } = section('output');
	if (!rest) throw new Error('no rest span');
	expect(rest.hasAttribute('hidden')).toBe(false);
	expect(rect(rest).height).toBeGreaterThan(0);
	expect(pre.innerText.replace(/\n$/, '')).toBe(numbered(20));
	expect(node.hasAttribute('data-expanded')).toBe(true);
	expect(more).toBeNull();

	await trigger().click();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect
		.poll(
			() => {
				const node = content().query();
				return node === null || rect(node).height === 0;
			},
			{ message: 'the content has closed' }
		)
		.toBe(true);
	await trigger().click();
	await expect.element(named('Show fewer lines')).toBeVisible();
	await expect.poll(() => section('output').pre.innerText.replace(/\n$/, '')).toBe(numbered(20));

	await named('Show fewer lines').click();
	await expect.element(named('Show all 20 lines')).toHaveAttribute('aria-expanded', 'false');
	expectCollapsed('output', numbered(16));
	expect(section('output').more?.textContent?.trim()).toBe('Showing 16 of 20 lines');
});

test('growing code caps at the limit, holding the first lines, with the count following and the header one height', async () => {
	const { rerender } = await render(ToolCallHarness, { status: 'running', output: numbered(10) });
	await trigger().click();
	const header = () => {
		const found = section('output').header;
		if (!found) throw new Error('no section header');
		return rect(found).height;
	};
	const uncapped = header();
	expect(section('output').pre.textContent).toBe(numbered(10));
	expect(section('output').button).toBeNull();

	await rerender({ output: numbered(20) });
	await expect.poll(() => buttonText('output')).toBe('Show all 20 lines');
	expect(shownText(section('output').code)).toBe(numbered(16));
	near(header(), uncapped, 'header height');

	await rerender({ output: numbered(30) });
	await expect.poll(() => buttonText('output')).toBe('Show all 30 lines');
	expect(shownText(section('output').code)).toBe(numbered(16));
	expect(section('output').more?.textContent?.trim()).toBe('Showing 16 of 30 lines');

	await named('Show all 30 lines').click();
	await expect.element(named('Show fewer lines')).toBeVisible();
	await rerender({ output: numbered(40) });
	await expect.poll(() => section('output').pre.innerText).toBe(numbered(40));
});

test('beforematch on the hidden rest shows all lines', async () => {
	await render(ToolCallHarness, { output: numbered(20) });
	await trigger().click();
	const { rest } = section('output');
	if (!rest) throw new Error('no rest span');

	rest.dispatchEvent(new Event('beforematch', { bubbles: true }));

	await expect.element(named('Show fewer lines')).toHaveAttribute('aria-expanded', 'true');
	expect(rest.hasAttribute('hidden')).toBe(false);
});
