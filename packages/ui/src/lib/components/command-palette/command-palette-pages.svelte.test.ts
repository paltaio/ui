import { flushSync } from 'svelte';
import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { focus, frame, frames, parkMouse, slot, start } from '../shared.test.utils.js';
import { opacity } from '../style.test.utils.js';
import CommandPaletteHarness from './CommandPaletteHarness.test.svelte';
import {
	cmd,
	content,
	deferredLoad,
	field,
	group,
	highlighted,
	input,
	keydown,
	labels,
	modK,
	pageItem,
	renderOpen,
	row,
	rootPage,
	sessionPage,
	sessionRoot,
	settingsPage,
	state,
	status,
	subPage,
	themePage,
	themeRoot,
	trigger
} from './command-palette.test.utils.js';
import type { CommandGroup, CommandItem, CommandRunContext } from './index.js';

afterEach(async () => {
	vi.useRealTimers();
	await parkMouse();
});

/** Fakes the timers behind the announcement delay, so a test steps through it. */
const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

const crumbs = () => page.elementLocator(slot('command-palette-crumbs'));

/** Highlights "Theme" on the root of `themeRoot` and opens it with Enter. */
async function openTheme() {
	await userEvent.keyboard('the');
	await highlighted('Theme');
	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveAccessibleName('Theme');
}

test('a push clears the query, Backspace with text deletes a character, and Backspace in the empty field pops and puts the query back with the caret at its end', async () => {
	await renderOpen({ root: themeRoot });

	await openTheme();
	await expect.element(field()).toHaveValue('');
	await userEvent.keyboard('li');
	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveValue('l');
	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveValue('');
	await expect.element(field()).toHaveAccessibleName('Theme');

	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveAccessibleName('Search');
	await expect.element(field()).toHaveValue('the');
	expect([input().selectionStart, input().selectionEnd]).toEqual([3, 3]);
});

test('the root crumb pops two pages', async () => {
	await renderOpen({ root: sessionRoot, pages: [sessionPage, settingsPage] });
	await expect.element(field()).toHaveAccessibleName('Settings');

	await crumbs().getByRole('button', { name: 'Search', exact: true }).click();
	await expect.element(field()).toHaveAccessibleName('Search');
	expect(document.querySelector('[data-slot="command-palette-crumbs"]')).toBeNull();
	await highlighted('Change status');
});

test('a root with another id empties a typed query without calling onQueryChange', async () => {
	const onQueryChange = vi.fn();
	const { rerender } = await renderOpen({ root: themeRoot, onQueryChange });
	await userEvent.keyboard('ab');
	await expect.element(field()).toHaveValue('ab');
	onQueryChange.mockClear();

	await rerender({ root: subPage('Projects', [group('Projects', [cmd('Payments API')])]) });
	await expect.element(field()).toHaveAccessibleName('Projects');
	await expect.element(field()).toHaveValue('');
	expect(onQueryChange).not.toHaveBeenCalled();
});

test('a held Backspace in the empty field of a page pops nothing, and a held Escape on the root with no query is prevented and leaves the palette open', async () => {
	await renderOpen({ root: themeRoot, pages: [themePage] });
	await expect.element(field()).toHaveAccessibleName('Theme');

	expect(keydown(input(), 'Backspace', { repeat: true }).defaultPrevented).toBe(true);
	await frames(2);
	await expect.element(field()).toHaveAccessibleName('Theme');

	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveAccessibleName('Search');
	expect(keydown(input(), 'Escape', { repeat: true }).defaultPrevented).toBe(true);
	await frames(2);
	await expect.element(content()).toHaveAttribute('data-state', 'open');
	await expect.element(state()).toHaveTextContent('Open');
});

test('an Enter that opens a page, then a held Enter, runs nothing on the new page and leaves its first row highlighted', async () => {
	const light = vi.fn<(context: CommandRunContext) => void>();
	const theme = subPage('Theme', [group('Modes', [cmd('Light', { run: light }), cmd('Dark')])]);
	await renderOpen({ root: rootPage([group('Commands', [pageItem('Theme', theme)])]) });
	await highlighted('Theme');

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveAccessibleName('Theme');
	await highlighted('Light');
	expect(keydown(input(), 'Enter', { repeat: true }).defaultPrevented).toBe(true);
	await frames(2);
	expect(light).not.toHaveBeenCalled();
	await expect.element(state()).toHaveTextContent('Open');
	await highlighted('Light');
});

test('Mod+K opens the palette from the body, a text field and an editor, and closes it again', async () => {
	await render(CommandPaletteHarness, { root: themeRoot });
	const places = [
		() => (document.activeElement as HTMLElement | null)?.blur(),
		() => focus(start()),
		() => focus(page.getByRole('textbox', { name: 'Editor' }))
	];

	for (const place of places) {
		place();
		await modK();
		await expect.element(field()).toHaveFocus();
		await modK();
		await expect.element(content()).not.toBeInTheDocument();
	}
});

test('inside another open Dialog Mod+K does nothing', async () => {
	const { rerender } = await render(CommandPaletteHarness, { root: themeRoot });
	await rerender({ dialogOpen: true });
	await expect.element(page.getByRole('textbox', { name: 'Server name' })).toHaveFocus();

	await modK();
	await frames(2);
	expect(content().query()).toBeNull();
	await expect.element(state()).toHaveTextContent('Closed');
});

test("an item's shortcut runs it from the field, once for an item in two groups, with no warning", async () => {
	const warn = vi.spyOn(console, 'warn');
	onTestFinished(() => {
		warn.mockRestore();
	});
	const pin = vi.fn<(context: CommandRunContext) => void>();
	const item = cmd('Pin session', {
		shortcut: { id: 'pin-session', keys: 'mod+shift+p' },
		run: pin
	});
	await renderOpen({
		root: rootPage([group('Pinned', [item]), group('Recent', [item, cmd('Open settings')])])
	});
	await expect.poll(labels).toEqual(['Pin session', 'Pin session', 'Open settings']);

	await userEvent.keyboard('{Control>}{Shift>}p{/Shift}{/Control}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(pin).toHaveBeenCalledOnce();
	expect(warn.mock.calls.filter(([message]) => String(message).startsWith('hotkey:'))).toEqual([]);
});

test('Enter runs the highlighted row: open turns false first, then run gets the query, the page and the event, then onRun gets the item', async () => {
	const order: string[] = [];
	const change = vi.fn((context: CommandRunContext) => {
		order.push(`run ${context.query} ${context.page.id}`);
	});
	const onRun = vi.fn<(item: CommandItem, context: CommandRunContext) => void>(() => {
		order.push('onRun');
	});
	await renderOpen({
		root: rootPage([
			group('Commands', [cmd('Change status', { run: change }), cmd('Check health')])
		]),
		onOpenChange: (open) => order.push(`open ${open}`),
		onRun
	});

	await userEvent.keyboard('cha');
	await highlighted('Change status');
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	expect(order).toEqual(['open false', 'run cha root', 'onRun']);
	expect(change.mock.calls[0]?.[0].event).toBeInstanceOf(KeyboardEvent);
	expect(onRun.mock.calls[0]?.[0].id).toBe('change-status');
	expect(onRun.mock.calls[0]?.[1].query).toBe('cha');
});

test('a keepOpen row runs, calls onRun, and leaves the palette open with its query and highlight', async () => {
	const toggle = vi.fn<(context: CommandRunContext) => void>();
	const onRun = vi.fn<(item: CommandItem, context: CommandRunContext) => void>();
	await renderOpen({
		root: rootPage([
			group('Commands', [
				cmd('Toggle sidebar'),
				cmd('Toggle compact density', { run: toggle, keepOpen: true })
			])
		]),
		onRun
	});

	await userEvent.keyboard('tog');
	await highlighted('Toggle sidebar');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Toggle compact density');
	await userEvent.keyboard('{Enter}');
	expect(toggle).toHaveBeenCalledOnce();
	expect(onRun).toHaveBeenCalledOnce();
	await frames(2);
	await expect.element(state()).toHaveTextContent('Open');
	await expect.element(field()).toHaveValue('tog');
	await highlighted('Toggle compact density');
});

test('after a run from an element that is gone, null leaves focus on the body, and nothing gives it to the trigger', async () => {
	await render(CommandPaletteHarness);
	const run = async (text: string, item: string) => {
		await userEvent.keyboard(text);
		await highlighted(item);
		await userEvent.keyboard('{Enter}');
		await expect.element(content()).not.toBeInTheDocument();
	};
	/** Opens the palette from a button outside it, then removes that button. */
	const openFromGone = async () => {
		const opener = document.createElement('button');
		opener.textContent = 'Opener';
		document.body.append(opener);
		opener.focus();
		await modK();
		await expect.element(field()).toHaveFocus();
		opener.remove();
	};

	await openFromGone();
	await run('keep', 'Keep focus');
	expect(document.activeElement).toBe(document.body);

	await openFromGone();
	await run('return', 'Return focus');
	await expect.element(trigger()).toHaveFocus();
});

test('a dismiss keeps the query and a reopen selects it, so typing replaces it; after a run a reopen shows the root with an empty field', async () => {
	await render(CommandPaletteHarness, { root: themeRoot });
	focus(start());
	await modK();
	await expect.element(field()).toHaveFocus();

	await userEvent.keyboard('abc');
	await modK();
	await expect.element(content()).not.toBeInTheDocument();
	await modK();
	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveValue('abc');
	expect([input().selectionStart, input().selectionEnd]).toEqual([0, 3]);
	await userEvent.keyboard('x');
	await expect.element(field()).toHaveValue('x');

	await userEvent.keyboard('{Backspace}');
	await openTheme();
	await highlighted('Light');
	await userEvent.keyboard('{Enter}');
	await expect.element(content()).not.toBeInTheDocument();
	await modK();
	await expect.element(field()).toHaveFocus();
	await expect.element(field()).toHaveAccessibleName('Search');
	await expect.element(field()).toHaveValue('');
	expect(document.querySelector('[data-slot="command-palette-crumbs"]')).toBeNull();
});

test('each query aborts the load before it, an answer that is not the newest shows nothing, and the list is busy until the newest lands', async () => {
	const { load, calls } = deferredLoad();
	await renderOpen({ root: rootPage([group('Commands', [cmd('Absolute path')])], { load }) });
	await userEvent.keyboard('a');
	await userEvent.keyboard('b');
	await expect.poll(() => calls.map((call) => call.query)).toEqual(['', 'a', 'ab']);
	expect(calls.map((call) => call.signal.aborted)).toEqual([true, true, false]);
	const palette = slot('command-palette');
	const listbox = slot('command-palette-listbox');
	expect(palette.hasAttribute('data-busy')).toBe(true);
	expect(listbox.getAttribute('aria-busy')).toBe('true');

	calls[1]?.resolve([group('Stale', [cmd('Stale file')])]);
	await frames(2);
	expect(labels()).toEqual(['Absolute path']);
	expect(listbox.getAttribute('aria-busy')).toBe('true');

	calls[2]?.resolve([group('Fresh', [cmd('Fresh file')])]);
	await expect.poll(labels).toEqual(['Absolute path', 'Fresh file']);
	expect(palette.hasAttribute('data-busy')).toBe(false);
	expect(listbox.getAttribute('aria-busy')).not.toBe('true');

	calls[0]?.resolve([group('Mount', [cmd('Mount file')])]);
	await frames(2);
	expect(labels()).toEqual(['Absolute path', 'Fresh file']);
});

test('a reopen after a dismiss calls load once, with the kept query', async () => {
	const { load, calls } = deferredLoad();
	await renderOpen({ root: rootPage([group('Commands', [cmd('Absolute path')])], { load }) });
	await userEvent.keyboard('ab');
	await expect.poll(() => calls.at(-1)?.query).toBe('ab');
	calls.at(-1)?.resolve([]);
	await modK();
	await expect.element(content()).not.toBeInTheDocument();

	load.mockClear();
	await modK();
	await expect.element(field()).toHaveValue('ab');
	await frames(2);
	expect(load.mock.calls.map(([query]) => query)).toEqual(['ab']);
});

test('closing with a load in flight aborts it', async () => {
	const { load, calls } = deferredLoad();
	await renderOpen({ root: rootPage([group('Commands', [cmd('Absolute path')])], { load }) });
	await userEvent.keyboard('a');
	await expect.poll(() => calls.at(-1)?.query).toBe('a');
	const last = calls.at(-1);
	expect(last?.signal.aborted).toBe(false);

	await modK();
	await expect.element(content()).not.toBeInTheDocument();
	expect(last?.signal.aborted).toBe(true);
});

const announced = rootPage([
	group('Commands', [
		cmd('Change status'),
		cmd('Check health'),
		cmd('Open settings'),
		cmd('Rename session')
	])
]);

test('the result count is announced 1400 ms after the last key and not before, no match announces the empty line, and focus on the clear button announces nothing', async () => {
	await renderOpen({ root: announced });
	fakeTimers();

	await userEvent.keyboard('c');
	vi.advanceTimersByTime(1000);
	await userEvent.keyboard('h');
	await highlighted('Change status');
	vi.advanceTimersByTime(1399);
	flushSync();
	expect(status()).toBe('');
	vi.advanceTimersByTime(1);
	await expect.poll(status).toBe('2 results');

	await userEvent.keyboard('zzz');
	await expect.element(page.getByText('No results for "chzzz"')).toBeVisible();
	vi.advanceTimersByTime(1400);
	await expect.poll(status).toBe('No results for "chzzz"');

	await userEvent.keyboard('{Backspace}{Backspace}{Backspace}');
	await highlighted('Change status');
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'Clear', exact: true })).toHaveFocus();
	vi.advanceTimersByTime(1400);
	flushSync();
	expect(status()).toBe('');
});

test('in a locale whose one form covers 21, 21 results are announced with their number', async () => {
	const files = Array.from({ length: 21 }, (_, index) => cmd(`File ${index + 1}`));
	await renderOpen({ root: rootPage([group('Files', files)]), locale: 'ru' });
	expect(new Intl.PluralRules('ru').select(21)).toBe('one');
	fakeTimers();

	await userEvent.keyboard('file');
	await highlighted('File 1');
	expect(labels()).toHaveLength(21);
	vi.advanceTimersByTime(1400);
	await expect.poll(status).toBe('21 result');
});

test('with an empty snippet in place of the empty line, no match still announces the empty line text', async () => {
	await renderOpen({ root: announced, customEmpty: true });
	fakeTimers();

	await userEvent.keyboard('zzz');
	await expect.element(page.getByText('Nothing found for zzz')).toBeVisible();
	vi.advanceTimersByTime(1400);
	await expect.poll(status).toBe('No results for "zzz"');
});

test('a load held open is announced as Loading', async () => {
	await renderOpen({
		root: rootPage([group('Commands', [cmd('Archive')])], {
			load: () => new Promise<readonly CommandGroup[]>(() => {})
		})
	});
	fakeTimers();

	await userEvent.keyboard('a');
	await highlighted('Archive');
	vi.advanceTimersByTime(1400);
	await expect.poll(status).toBe('Loading');
});

test('a push announces the page at once and keeps it while its load lands, and a pop announces the parent and keeps it over the restored query', async () => {
	await renderOpen({
		root: rootPage([
			group('Pages', [
				pageItem(
					'About',
					subPage('About', [group('General', [cmd('Version'), cmd('License')])], {
						load: () =>
							new Promise<readonly CommandGroup[]>((resolve) =>
								setTimeout(() => resolve([group('Remote', [cmd('Changelog')])]), 50)
							)
					})
				)
			]),
			group('Commands', [cmd('Abort run')])
		])
	});
	fakeTimers();

	await userEvent.keyboard('ab');
	await highlighted('About');
	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveAccessibleName('About');
	vi.advanceTimersByTime(0);
	await expect.poll(status).toBe('About');
	vi.advanceTimersByTime(50);
	await expect.poll(labels).toEqual(['Version', 'License', 'Changelog']);
	vi.advanceTimersByTime(1400);
	flushSync();
	expect(status()).toBe('About');

	await userEvent.keyboard('{Escape}');
	await expect.element(field()).toHaveAccessibleName('Search');
	await expect.element(field()).toHaveValue('ab');
	vi.advanceTimersByTime(0);
	await expect.poll(status).toBe('Search');
	vi.advanceTimersByTime(1400);
	flushSync();
	expect(status()).toBe('Search');
});

test('the palette names its page and marks a push as push and a pop as pop', async () => {
	await renderOpen({ root: themeRoot });
	const palette = () => slot('command-palette');
	expect(palette().getAttribute('data-page')).toBe('root');

	await openTheme();
	expect(palette().getAttribute('data-page')).toBe('theme');
	expect(palette().getAttribute('data-direction')).toBe('push');
	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveAccessibleName('Search');
	expect(palette().getAttribute('data-direction')).toBe('pop');
});

test('under [data-rm] the new list, its rows and the crumb row are opaque from the first frame after a push', async () => {
	await renderOpen({ root: themeRoot, fast: '5000ms' });
	expect(
		getComputedStyle(slot('command-palette')).getPropertyValue('--palta-duration-fast').trim(),
		'the fast duration is in force'
	).toBe('5000ms');

	await openTheme();
	const parts = () => ({
		list: opacity(slot('command-palette-list')),
		listbox: opacity(slot('command-palette-listbox')),
		row: opacity(row('Light')),
		crumbs: opacity(slot('command-palette-crumbs'))
	});
	const shown = { list: 1, listbox: 1, row: 1, crumbs: 1 };
	expect(parts(), 'as the push renders').toEqual(shown);
	await frame();
	expect(parts(), 'in the first frame').toEqual(shown);
});
