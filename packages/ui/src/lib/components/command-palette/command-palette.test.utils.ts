import type { ComponentProps } from 'svelte';
import { expect, onTestFinished, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { IconData } from '../../icons/types.js';
import type { HotkeyDefinition } from '../../keys/shortcut.js';
import { slot } from '../shared.test.utils.js';
import CommandPaletteHarness from './CommandPaletteHarness.test.svelte';
import type { CommandGroup, CommandItem, CommandPage, CommandRunContext } from './index.js';

export const field = () => page.getByRole('combobox');
export const input = () => field().element() as HTMLInputElement;
export const content = () => page.getByTestId('content');
export const trigger = () => page.elementLocator(slot('command-palette-trigger'));
export const state = () => page.getByTestId('state');

/** The text of the status region. */
export const status = () => slot('command-palette-status').textContent ?? '';

export const modK = () => userEvent.keyboard('{Control>}k{/Control}');

export function keydown(target: Element, key: string, init: KeyboardEventInit = {}) {
	const event = new KeyboardEvent('keydown', { ...init, key, bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	return event;
}

const squash = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

/** The label of a row: the text of its label part, or of the whole row when it has none. */
const label = (option: Element) =>
	squash((option.querySelector('.palta-list-option-text') ?? option).textContent);

/** The options the list shows, in DOM order. */
export const options = () => [
	...(document
		.querySelector('[data-slot="command-palette-listbox"]')
		?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])
];

export const labels = () => options().map(label);

/** The option labelled `text`, the first one when two groups hold it. */
export function row(text: string) {
	const node = options().find((option) => label(option) === text);
	if (!node) throw new Error(`no option is labelled ${text}; shown: ${labels().join(', ')}`);
	return node;
}

/** The headings of the groups shown, in order; '' for a group without one. */
export const headings = () =>
	[...document.querySelectorAll('[data-slot="command-palette-group"]')].map((group) =>
		squash(group.querySelector('.palta-list-label')?.textContent)
	);

/** The option the field names as its active descendant. */
function activeOption() {
	const id = document
		.querySelector('[data-slot="command-palette-input"]')
		?.getAttribute('aria-activedescendant');
	return id ? document.getElementById(id) : null;
}

/** The label of the option the field names as its active descendant, or null. */
function current() {
	const node = activeOption();
	return node ? label(node) : null;
}

/**
 * Waits until the option labelled `text` is the highlighted one: the field's active descendant,
 * with `aria-selected="true"` and `data-highlighted`, and no other option has `aria-selected`.
 */
export async function highlighted(text: string) {
	await expect.poll(current).toBe(text);
	const node = activeOption();
	if (!node) throw new Error(`${text} is no longer highlighted`);
	expect(node.getAttribute('aria-selected'), text).toBe('true');
	expect(node.hasAttribute('data-highlighted'), text).toBe(true);
	const others = options().filter((option) => option !== node);
	expect(others.filter((option) => option.hasAttribute('aria-selected')).map(label)).toEqual([]);
}

/** Renders the harness with the palette open, and waits for focus in its field. */
export async function renderOpen(props: ComponentProps<typeof CommandPaletteHarness> = {}) {
	const screen = await render(CommandPaletteHarness, { ...props, open: true });
	await expect.element(field()).toHaveFocus();
	return screen;
}

/** Makes the viewport wide enough for the panel's own size until the test ends. */
export async function wide() {
	const [width, height] = [innerWidth, innerHeight];
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(1024, 768);
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

type Run = (context: CommandRunContext) => HTMLElement | null | void;

interface ItemOptions {
	id?: string;
	keywords?: readonly string[];
	detail?: string;
	icon?: IconData;
	shortcut?: HotkeyDefinition;
	checked?: boolean;
	disabled?: boolean;
	searchOnly?: boolean;
	verb?: string;
}

/** An item that runs `run`, with an id made from its label. */
export function cmd(
	label: string,
	{ run = () => {}, keepOpen, ...more }: ItemOptions & { run?: Run; keepOpen?: boolean } = {}
): CommandItem {
	return { ...more, id: more.id ?? slug(label), label, run, keepOpen };
}

/** An item that opens `page`, with an id made from its label. */
export function pageItem(label: string, page: CommandPage, more: ItemOptions = {}): CommandItem {
	return { ...more, id: more.id ?? slug(label), label, page };
}

/** A group with a heading, and an id made from it. */
export function group(
	heading: string,
	items: readonly CommandItem[],
	more: Omit<CommandGroup, 'id' | 'heading' | 'items'> & { id?: string } = {}
): CommandGroup {
	return { ...more, id: more.id ?? slug(heading), heading, items };
}

/** The root page, "Search". */
export const rootPage = (
	groups: readonly CommandGroup[],
	more: Omit<CommandPage, 'id' | 'label' | 'groups'> = {}
): CommandPage => ({ ...more, id: 'root', label: 'Search', groups });

/** A page above the root, with an id made from its label. */
export const subPage = (
	label: string,
	groups: readonly CommandGroup[],
	more: Omit<CommandPage, 'id' | 'label' | 'groups'> = {}
): CommandPage => ({ ...more, id: slug(label), label, groups });

export const themePage = subPage('Theme', [
	group('Modes', [
		cmd('Light', { checked: true }),
		cmd('Dark', { checked: false }),
		cmd('System', { checked: false })
	])
]);

/** A root page whose second item opens "Theme". */
export const themeRoot = rootPage([
	group('Commands', [cmd('Change status'), pageItem('Theme', themePage), cmd('Check health')])
]);

export const settingsPage = subPage('Settings', [
	group('Notifications', [cmd('Notifications on'), cmd('Notifications off')])
]);

export const sessionPage = subPage('Session', [
	group('Session', [
		cmd('Rename session'),
		cmd('Close session'),
		pageItem('Settings', settingsPage)
	])
]);

/** A root page whose last item opens "Session", whose last item opens "Settings". */
export const sessionRoot = rootPage([
	group('Commands', [cmd('Change status'), cmd('Check health'), pageItem('Session', sessionPage)])
]);

interface LoadCall {
	query: string;
	signal: AbortSignal;
	resolve: (groups: readonly CommandGroup[]) => void;
}

/** A `load` whose answers the test gives, call by call. */
export function deferredLoad() {
	const calls: LoadCall[] = [];
	const load = vi.fn(
		(query: string, signal: AbortSignal) =>
			new Promise<readonly CommandGroup[]>((resolve) => calls.push({ query, signal, resolve }))
	);
	return { load, calls };
}
