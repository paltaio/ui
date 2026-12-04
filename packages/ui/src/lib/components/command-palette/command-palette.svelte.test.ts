import { afterEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { at, focus, frame, frames, parkMouse, press, slot, start } from '../shared.test.utils.js';
import { forcedColors } from '../style.test.utils.js';
import CommandPaletteHarness from './CommandPaletteHarness.test.svelte';
import {
	cmd,
	deferredLoad,
	field,
	group,
	headings,
	highlighted,
	input,
	labels,
	modK,
	options,
	renderOpen,
	row,
	rootPage,
	sessionPage,
	sessionRoot,
	settingsPage,
	themeRoot,
	trigger,
	wide
} from './command-palette.test.utils.js';
import type { CommandRunContext } from './index.js';

afterEach(parkMouse);

test('after a press on a crumb, on the back button and on the footer, the field has focus and ArrowDown moves the highlight', async () => {
	await renderOpen({ root: sessionRoot, pages: [sessionPage, settingsPage] });
	const crumbs = page.elementLocator(slot('command-palette-crumbs'));
	const moves = async (from: string, to: string) => {
		await highlighted(from);
		expect(document.activeElement, `on ${from}`).toBe(input());
		await userEvent.keyboard('{ArrowDown}');
		await highlighted(to);
	};

	await press(crumbs.getByRole('button', { name: 'Session', exact: true }));
	await expect.element(field()).toHaveAccessibleName('Session');
	await moves('Rename session', 'Close session');

	await press(page.getByRole('button', { name: 'Back', exact: true }));
	await expect.element(field()).toHaveAccessibleName('Search');
	await moves('Change status', 'Check health');

	await press(page.elementLocator(slot('command-palette-footer')));
	await moves('Check health', 'Session');
});

test('typing reorders the rows by score, moving the same row elements in the same list', async () => {
	await renderOpen({
		root: rootPage([group('Commands', [cmd('Open settings'), cmd('Settings sync')])])
	});
	await expect.poll(labels).toEqual(['Open settings', 'Settings sync']);
	const open = row('Open settings');
	const sync = row('Settings sync');
	const list = slot('command-palette-list');

	await userEvent.keyboard('set');
	await expect.poll(labels).toEqual(['Settings sync', 'Open settings']);
	const [first, second] = options();
	expect(first, 'Settings sync').toBe(sync);
	expect(second, 'Open settings').toBe(open);
	expect(slot('command-palette-list')).toBe(list);
});

test('with an empty query the page shows its always and empty groups in the data order, every item but searchOnly ones, with no limit and no fallback', async () => {
	await renderOpen({
		root: rootPage([
			group('Pinned', [cmd('Session one'), cmd('Session two')], { show: 'empty' }),
			group('Recent', [
				cmd('Deploy now'),
				cmd('Hidden command', { searchOnly: true }),
				cmd('Open settings')
			]),
			group('Matches', [cmd('Query only')], { show: 'query' }),
			group('Projects', [cmd('Payments API'), cmd('Payments web')], { limit: 1 }),
			group('Ask', [cmd('Ask the agent')], { fallback: true })
		])
	});

	await expect
		.poll(labels)
		.toEqual([
			'Session one',
			'Session two',
			'Deploy now',
			'Open settings',
			'Payments API',
			'Payments web'
		]);
	expect(headings()).toEqual(['Pinned', 'Recent', 'Projects']);
});

test('with a query the group with the best row comes first, equal scores keep the data order, and a group with no match is gone', async () => {
	await renderOpen({
		root: rootPage([
			group('Settings', [cmd('Open settings'), cmd('Rename session')]),
			group('Projects', [cmd('Staging deploy'), cmd('Docs site')]),
			group('Commands', [cmd('Deploy now'), cmd('Deploy later')])
		])
	});

	await userEvent.keyboard('deploy');
	await expect.poll(labels).toEqual(['Deploy now', 'Deploy later', 'Staging deploy']);
	expect(headings()).toEqual(['Commands', 'Projects']);
});

test('a disabled row shows, marked disabled, and the keys and the pointer pass it by', async () => {
	await renderOpen({
		root: rootPage([
			group('Commands', [
				cmd('Open settings'),
				cmd('Restart worker', { disabled: true }),
				cmd('Rename session')
			])
		])
	});
	const restart = row('Restart worker');
	expect(restart.getAttribute('aria-disabled')).toBe('true');
	expect(restart.hasAttribute('data-disabled')).toBe(true);

	await highlighted('Open settings');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Rename session');
	await commands.mouse({ to: at(page.elementLocator(restart)) });
	await frame();
	await highlighted('Rename session');
});

test('a limit shows that many rows and a "more" row, whose Enter shows the rest with the first added row highlighted, until the query changes', async () => {
	await renderOpen({
		root: rootPage([
			group(
				'Projects',
				['API', 'web', 'docs', 'CLI', 'site'].map((name) => cmd(`Payments ${name}`)),
				{ limit: 2 }
			)
		])
	});

	await userEvent.keyboard('pay');
	await expect.poll(labels).toEqual(['Payments API', 'Payments web', 'Show 3 more']);
	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await highlighted('Show 3 more');
	await userEvent.keyboard('{Enter}');
	await expect
		.poll(labels)
		.toEqual(['Payments API', 'Payments web', 'Payments docs', 'Payments CLI', 'Payments site']);
	await highlighted('Payments docs');
	await expect.element(field()).toHaveValue('pay');

	await userEvent.keyboard('m');
	await expect.poll(labels).toEqual(['Payments API', 'Payments web', 'Show 3 more']);
});

test('typing highlights the first row, and a loaded group arriving after ArrowDown keeps the row ArrowDown moved to', async () => {
	const { load, calls } = deferredLoad();
	await renderOpen({
		root: rootPage([group('Commands', [cmd('Open settings'), cmd('Settings sync')])], { load })
	});
	await highlighted('Open settings');

	await userEvent.keyboard('set');
	await highlighted('Settings sync');
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Open settings');
	await expect.poll(() => calls.at(-1)?.query).toBe('set');
	calls.at(-1)?.resolve([group('Files', [cmd('Settings file')])]);
	await expect.poll(labels).toEqual(['Settings sync', 'Open settings', 'Settings file']);
	await highlighted('Open settings');
});

test('a new root object with the same id keeps the highlight the arrows moved, shows its new row, and calls load no more', async () => {
	const load = vi.fn(async () => []);
	const rows = [cmd('Change status'), cmd('Check health'), cmd('Open settings')];
	const { rerender } = await renderOpen({ root: rootPage([group('Commands', rows)], { load }) });
	await expect.poll(() => load.mock.calls.length).toBe(1);
	await userEvent.keyboard('{ArrowDown}{ArrowDown}');
	await highlighted('Open settings');
	const id = input().getAttribute('aria-activedescendant');

	await rerender({
		root: rootPage([group('Commands', [...rows, cmd('Rename session')])], { load })
	});
	await expect
		.poll(labels)
		.toEqual(['Change status', 'Check health', 'Open settings', 'Rename session']);
	await highlighted('Open settings');
	expect(input().getAttribute('aria-activedescendant')).toBe(id);
	await frames(2);
	expect(load).toHaveBeenCalledOnce();
});

test('a page opens on its first row, and a pop highlights the row that opened it', async () => {
	await renderOpen({ root: themeRoot });
	await userEvent.keyboard('{ArrowDown}');
	await highlighted('Theme');

	await userEvent.keyboard('{Enter}');
	await expect.element(field()).toHaveAccessibleName('Theme');
	await highlighted('Light');
	await userEvent.keyboard('{Backspace}');
	await expect.element(field()).toHaveAccessibleName('Search');
	await highlighted('Theme');
});

test('in a fixed panel of 50 rows the highlighted row stays inside the listbox while the arrows go down 12 rows and back up', async () => {
	await wide();
	const files = Array.from({ length: 50 }, (_, index) => cmd(`File ${index + 1}`));
	await renderOpen({ root: rootPage([group('Files', files)]) });
	const listbox = slot('command-palette-listbox');
	expect(listbox.scrollHeight, 'the listbox scrolls').toBeGreaterThan(listbox.clientHeight);
	const inside = async (name: string) => {
		await highlighted(name);
		const box = listbox.getBoundingClientRect();
		const node = row(name).getBoundingClientRect();
		expect(node.top, `${name}, top`).toBeGreaterThanOrEqual(box.top - 0.5);
		expect(node.bottom, `${name}, bottom`).toBeLessThanOrEqual(box.bottom + 0.5);
	};

	for (let n = 2; n <= 13; n++) {
		await userEvent.keyboard('{ArrowDown}');
		await inside(`File ${n}`);
	}
	for (let n = 12; n >= 1; n--) {
		await userEvent.keyboard('{ArrowUp}');
		await inside(`File ${n}`);
	}
});

test('with no match the empty line names the query above a list that is not a listbox, and above the fallback row when one shows', async () => {
	const settings = group('Settings', [cmd('Open settings')]);
	const text = 'No results for "zzz"';
	const first = await renderOpen({ root: rootPage([settings]) });
	await userEvent.keyboard('zzz');
	await expect.element(page.getByText(text)).toBeVisible();
	expect(slot('command-palette-empty').textContent).toContain(text);
	expect(slot('command-palette-listbox').hasAttribute('role')).toBe(false);
	expect(document.querySelector('[role="listbox"]')).toBeNull();
	await first.unmount();

	await renderOpen({
		root: rootPage([settings, group('Ask', [cmd('Ask the agent')], { fallback: true })])
	});
	await userEvent.keyboard('zzz');
	await expect.element(page.getByText(text)).toBeVisible();
	await highlighted('Ask the agent');
	const empty = slot('command-palette-empty');
	expect(slot('command-palette-listbox').contains(empty)).toBe(false);
	expect(empty.getBoundingClientRect().bottom).toBeLessThanOrEqual(
		row('Ask the agent').getBoundingClientRect().top + 0.5
	);
});

test('the empty line shows the query as typed, also with characters a replacement pattern reads', async () => {
	await renderOpen({ root: rootPage([group('Settings', [cmd('Open settings')])]) });

	await userEvent.keyboard('a$&b');
	await expect.element(field()).toHaveValue('a$&b');
	await expect.element(page.getByText('No results for "a$&b"')).toBeVisible();
});

test('Mod+Enter runs the first fallback row with the typed text while another row is highlighted', async () => {
	const ask = vi.fn<(context: CommandRunContext) => void>();
	const docs = vi.fn<(context: CommandRunContext) => void>();
	await renderOpen({
		root: rootPage([
			group('Projects', [cmd('Docs site', { run: docs }), cmd('Docs api')]),
			group('Ask', [cmd('Ask the agent', { run: ask }), cmd('Ask again')], { fallback: true })
		])
	});

	await userEvent.keyboard('docs');
	await highlighted('Docs site');
	await userEvent.keyboard('{Control>}{Enter}{/Control}');
	expect(ask).toHaveBeenCalledOnce();
	expect(ask.mock.calls[0]?.[0].query).toBe('docs');
	expect(docs).not.toHaveBeenCalled();
});

test('the Trigger is named by the placeholder alone, with the keys of the shortcut in aria-keyshortcuts', async () => {
	await render(CommandPaletteHarness, { root: themeRoot });

	expect(trigger().element().querySelector('[data-slot="kbd"]'), 'the Kbd shows').not.toBeNull();
	await expect.element(trigger()).toHaveAccessibleName('Search');
	await expect.element(trigger()).toHaveAttribute('aria-keyshortcuts', 'Control+K');
});

test('the field is a list autocomplete combobox wired to the listbox, both named by the page, in a dialog named Command palette, and options carry their checked state and keys', async () => {
	await renderOpen({
		root: rootPage([
			group('Modes', [
				cmd('Light', { checked: true }),
				cmd('Dark', { checked: false }),
				cmd('Deploy now', {
					detail: 'staging',
					shortcut: { id: 'deploy-now', keys: 'mod+shift+y' }
				})
			])
		])
	});
	const listbox = page.getByRole('listbox');

	await expect.element(field()).toHaveAccessibleName('Search');
	await expect.element(field()).toHaveAttribute('aria-autocomplete', 'list');
	await expect.element(field()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(field()).toHaveAttribute('aria-controls', listbox.element().id);
	await expect.element(listbox).toHaveAccessibleName('Search');
	await expect.element(page.getByRole('dialog')).toHaveAccessibleName('Command palette');
	expect(row('Light').getAttribute('aria-checked')).toBe('true');
	expect(row('Dark').getAttribute('aria-checked')).toBe('false');
	const deploy = row('Deploy now');
	expect(deploy.hasAttribute('aria-checked')).toBe(false);
	expect(deploy.getAttribute('aria-keyshortcuts')).toBe('Control+Shift+Y');
	await expect.element(page.elementLocator(deploy)).toHaveAccessibleName(/^Deploy now ?staging$/);
});

test('the field is a plain text input with no autocomplete, spelling, correction or capitals, and a go key', async () => {
	await renderOpen({ root: themeRoot });
	const names = [
		'type',
		'autocomplete',
		'spellcheck',
		'enterkeyhint',
		'autocorrect',
		'autocapitalize'
	];

	expect(Object.fromEntries(names.map((name) => [name, input().getAttribute(name)]))).toEqual({
		type: 'text',
		autocomplete: 'off',
		spellcheck: 'false',
		enterkeyhint: 'go',
		autocorrect: 'off',
		autocapitalize: 'off'
	});
});

test('the field, focused from the keyboard, draws no focus ring', async () => {
	await render(CommandPaletteHarness, { root: themeRoot });
	focus(start());
	await modK();
	await expect.element(field()).toHaveFocus();

	expect(input().matches(':focus-visible')).toBe(true);
	expect(getComputedStyle(input()).outlineStyle).toBe('none');
});

test('in forced colors the Trigger placeholder is GrayText', async (context) => {
	const system = await forcedColors(context);
	await render(CommandPaletteHarness, { root: themeRoot });
	const placeholder = slot('command-palette-trigger-placeholder');

	expect(placeholder.textContent?.trim()).toBe('Search');
	expect(system('GrayText')).not.toBe(system('CanvasText'));
	expect(getComputedStyle(placeholder).color).toBe(system('GrayText'));
});

test('in forced colors the Trigger is Canvas with a CanvasText edge, as a field is', async (context) => {
	const system = await forcedColors(context);
	if (system('ButtonFace') === system('Canvas') && system('ButtonBorder') === system('CanvasText'))
		context.skip('the engine paints a button as it paints a field');
	await render(CommandPaletteHarness, { root: themeRoot });
	await commands.mouse({ to: at(start()) });
	const style = getComputedStyle(trigger().element());

	expect(style.backgroundColor).toBe(system('Canvas'));
	expect(style.borderTopColor).toBe(system('CanvasText'));
});

test('a medium Trigger keeps as much space after its Kbd as a medium Input with a Kbd at its end', async () => {
	await render(CommandPaletteHarness, { root: themeRoot });
	const reference = page
		.getByRole('textbox', { name: 'Reference' })
		.element()
		.closest('[data-slot="input"]');
	if (!reference) throw new Error('the Reference field has no input box');
	const end = (node: Element) => getComputedStyle(node).paddingInlineEnd;

	expect(end(reference), 'the Input takes its Kbd rule').not.toBe(
		getComputedStyle(reference).paddingInlineStart
	);
	expect(end(trigger().element())).toBe(end(reference));
});

test('a loaded group with the id of a static group renders beside it, and an item twice in one group renders once with a warning', async () => {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	onTestFinished(() => {
		warn.mockRestore();
	});
	const load = async () => [
		group('Remote', [cmd('Remote file'), cmd('Remote file')], { id: 'commands' })
	];
	await renderOpen({ root: rootPage([group('Commands', [cmd('Open settings')])], { load }) });

	await expect.poll(labels).toEqual(['Open settings', 'Remote file']);
	expect(headings()).toEqual(['Commands', 'Remote']);
	expect(warn.mock.calls.some((args) => args.join(' ').includes('remote-file'))).toBe(true);
});
