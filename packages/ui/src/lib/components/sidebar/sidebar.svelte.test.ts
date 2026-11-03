import { modifiers } from '@palta/tokens/appearance';
import { breakpoints } from '@palta/tokens/breakpoints';
import axe from 'axe-core';
import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { slot } from '../shared.test.utils.js';
import { computed, near, outline, resolve, rowRing, settle } from '../style.test.utils.js';
import SidebarHarness, { long, restore } from './SidebarHarness.test.svelte';
import SidebarPageHeaderHarness from './SidebarPageHeaderHarness.test.svelte';
import SidebarScopeHarness from './SidebarScopeHarness.test.svelte';
import SidebarTrigger from './SidebarTrigger.svelte';
import { box, panel, token, trigger } from './sidebar.test.utils.js';

const nav = () => page.getByRole('navigation', { name: 'Sidebar' });
const sheet = () => page.getByRole('dialog', { name: 'Sidebar' });
const link = (name: string) => page.getByRole('link', { name });
const state = () => page.getByTestId('state');
const sheetState = () => page.getByTestId('sheet-state');
/** The accessible name of the active row: its label, then its badge. */
const web = 'Deploy web-01 Running';
const restoreRow = `${restore} 2m`;
const root = () => page.getByTestId('root');

const label = (row: Element) => {
	const node = row.querySelector('.palta-sidebar-label');
	if (!node) throw new Error('the row has no label');
	return node;
};

/** Records whether each keydown that reaches the window was already prevented. */
function prevented() {
	const seen: boolean[] = [];
	const record = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
	addEventListener('keydown', record);
	onTestFinished(() => removeEventListener('keydown', record));
	return seen;
}

/** Makes the browser report this `navigator.platform` until the test ends. */
function emulatePlatform(platform: string) {
	Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
	onTestFinished(() => {
		Reflect.deleteProperty(navigator, 'platform');
	});
}

/** Moves focus into the harness from its first field, so Tab starts from a known place. */
async function tabFromStart() {
	await page.getByRole('textbox', { name: 'Search' }).click();
	await userEvent.tab();
}

test('renders a named navigation landmark of lists, and a trigger that controls it', async () => {
	await render(SidebarHarness);
	await expect.element(nav()).toBeVisible();
	const node = nav().element();

	expect(node.tagName).toBe('NAV');
	await expect.element(nav()).toHaveAttribute('data-slot', 'sidebar-panel');
	await expect.element(nav()).toHaveAttribute('data-state', 'expanded');
	await expect.element(root()).toHaveAttribute('data-slot', 'sidebar-root');
	await expect.element(root()).toHaveAttribute('data-state', 'expanded');
	await expect.element(root()).not.toHaveAttribute('data-sheet');
	await expect.element(trigger()).toHaveAttribute('type', 'button');
	await expect.element(trigger()).toHaveAttribute('data-slot', 'sidebar-trigger');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'true');
	await expect.element(trigger()).toHaveAttribute('aria-controls', node.id);
	await expect.element(trigger()).toHaveAttribute('aria-keyshortcuts', 'Control+B');

	for (const list of node.querySelectorAll('ul')) {
		expect(list.dataset.slot).toBe('sidebar-menu');
		for (const item of list.children) {
			expect(item.tagName).toBe('LI');
			expect(item.getAttribute('data-slot')).toBe('sidebar-item');
		}
	}
	await expect.element(page.getByRole('group', { name: 'Deployments' })).toBeVisible();
	const slots = [...document.querySelectorAll('[data-slot^="sidebar-"]')].map(
		(element) => element.getAttribute('data-slot') ?? ''
	);
	for (const slot of [
		'header',
		'content',
		'footer',
		'group',
		'group-label',
		'group-action',
		'menu',
		'item',
		'button',
		'badge',
		'action',
		'inset'
	]) {
		expect(slots).toContain(`sidebar-${slot}`);
	}
});

test('the trigger collapses and expands the panel, open is bindable both ways, and only interaction reports', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(SidebarHarness, { onOpenChange });
	const node = panel().element();
	expect(box(node).width).toBe(token('--palta-measure-sidebar'));

	await trigger().click();
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await expect.element(root()).toHaveAttribute('data-state', 'collapsed');
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).toHaveAttribute('data-state', 'collapsed');
	await expect.element(state()).toHaveTextContent('Closed');
	expect(box(node).width).toBe(token('--palta-measure-sidebar-collapsed'));
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);

	await trigger().click();
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(onOpenChange).toHaveBeenLastCalledWith(true);

	await rerender({ open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await rerender({ open: true });
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(onOpenChange).toHaveBeenCalledTimes(2);
});

test('a trigger click that its handler prevents, or on a loading Button, does not toggle', async () => {
	const onOpenChange = vi.fn();
	const { rerender } = await render(SidebarHarness, {
		onOpenChange,
		triggerClick: (event: MouseEvent) => event.preventDefault()
	});

	await trigger().click();
	expect(onOpenChange).not.toHaveBeenCalled();
	await expect.element(state()).toHaveTextContent('Open');

	await rerender({ loading: true });
	(trigger().element() as HTMLElement).click();
	expect(onOpenChange).not.toHaveBeenCalled();
	await expect.element(state()).toHaveTextContent('Open');

	await rerender({ loading: false, triggerClick: undefined });
	await trigger().click();
	await expect.element(state()).toHaveTextContent('Closed');
	expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
});

test('mod+B toggles the panel with Control or Meta, and keeps focus on the row it is on', async () => {
	const onOpenChange = vi.fn();
	await render(SidebarHarness, { onOpenChange });
	const seen = prevented();
	await tabFromStart();
	await expect.element(link('Overview')).toHaveFocus();

	await userEvent.keyboard('{Control>}b{/Control}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await expect.element(link('Overview')).toHaveFocus();
	await userEvent.keyboard('{Meta>}b{/Meta}');
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(onOpenChange.mock.calls).toEqual([[false], [true]]);
	expect(seen.at(-1)).toBe(true);

	await userEvent.keyboard('{Control>}{Shift>}b{/Shift}{/Control}');
	await tick();
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(seen.at(-1)).toBe(false);
});

test('the shortcut is configurable', async () => {
	await render(SidebarHarness, { shortcut: 'alt+shift+s' });
	const seen = prevented();
	await expect.element(trigger()).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+S');

	await userEvent.keyboard('{Control>}b{/Control}');
	await tick();
	expect(seen.at(-1)).toBe(false);
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');

	await userEvent.keyboard('{Alt>}{Shift>}s{/Shift}{/Alt}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
});

test('a named key shows in aria-keyshortcuts as the browser names it, and works', async () => {
	await render(SidebarHarness, { shortcut: 'mod+arrowleft' });
	await expect.element(trigger()).toHaveAttribute('aria-keyshortcuts', 'Control+ArrowLeft');

	await userEvent.keyboard('{Control>}{ArrowLeft}{/Control}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
});

test('shortcut={false} turns the shortcut off', async () => {
	await render(SidebarHarness, { shortcut: false });
	const seen = prevented();
	await expect.element(trigger()).not.toHaveAttribute('aria-keyshortcuts');

	await userEvent.keyboard('{Control>}b{/Control}');
	await tick();
	expect(seen).toEqual([false, false]);
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
});

test('off Apple platforms, Control+B in a text input or a textarea toggles the panel, and the field keeps its focus and value', async () => {
	emulatePlatform('Win32');
	const onOpenChange = vi.fn();
	await render(SidebarHarness, { onOpenChange });
	const seen = prevented();
	const fields = [
		page.getByRole('textbox', { name: 'Search' }),
		page.getByRole('textbox', { name: 'Notes' })
	];
	for (const field of fields) {
		await field.fill('deploy');
		await field.click();
		await expect.element(field).toHaveFocus();

		for (const state of ['collapsed', 'expanded']) {
			await userEvent.keyboard('{Control>}b{/Control}');
			await expect.element(panel()).toHaveAttribute('data-state', state);
			expect(seen.at(-1)).toBe(true);
			await expect.element(field).toHaveFocus();
			await expect.element(field).toHaveValue('deploy');
		}

		await userEvent.keyboard('{Meta>}b{/Meta}');
		await tick();
		expect(seen.at(-1)).toBe(false);
	}
	expect(onOpenChange.mock.calls).toEqual([[false], [true], [false], [true]]);
});

test('on Apple platforms, Command+B in a text input or a textarea toggles the panel, and Control+B is left to the field', async () => {
	for (const platform of ['MacIntel', 'iPhone', 'iPad']) {
		emulatePlatform(platform);
		const onOpenChange = vi.fn();
		const { unmount } = await render(SidebarHarness, { onOpenChange });
		const seen = prevented();
		const search = page.getByRole('textbox', { name: 'Search' });
		await search.fill('deploy');
		await search.click();

		await userEvent.keyboard('{Control>}b{/Control}');
		await tick();
		expect(seen.at(-1), platform).toBe(false);
		await expect.element(panel()).toHaveAttribute('data-state', 'expanded');

		await userEvent.keyboard('{Meta>}b{/Meta}');
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
		expect(seen.at(-1), platform).toBe(true);
		await expect.element(search).toHaveFocus();
		await expect.element(search).toHaveValue('deploy');
		expect(onOpenChange.mock.calls, platform).toEqual([[false]]);

		// Outside a text field either key works.
		await page.getByRole('checkbox', { name: 'Done' }).click();
		await userEvent.keyboard('{Control>}b{/Control}');
		await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
		unmount();
	}
});

test('in a text field the shortcut with another modifier held, or prevented by the field, does nothing', async () => {
	emulatePlatform('Linux x86_64');
	const onOpenChange = vi.fn();
	await render(SidebarHarness, { onOpenChange });
	const seen = prevented();
	const search = page.getByRole('textbox', { name: 'Search' });
	await search.click();

	await userEvent.keyboard('{Control>}{Shift>}b{/Shift}{/Control}');
	await tick();
	expect(seen.at(-1)).toBe(false);

	const block = (event: Event) => event.preventDefault();
	search.element().addEventListener('keydown', block);
	onTestFinished(() => search.element().removeEventListener('keydown', block));
	await userEvent.keyboard('{Control>}b{/Control}');
	await tick();

	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('in a contenteditable editor the shortcut is left to the editor, and works from other controls', async () => {
	const onOpenChange = vi.fn();
	await render(SidebarHarness, { onOpenChange });
	const plain = document.createElement('div');
	plain.setAttribute('contenteditable', 'plaintext-only');
	plain.setAttribute('role', 'textbox');
	plain.setAttribute('aria-label', 'Plain editor');
	document.body.append(plain);
	onTestFinished(() => plain.remove());
	expect(plain.isContentEditable).toBe(true);
	const seen = prevented();

	for (const name of ['Editor', 'Plain editor']) {
		const editor = page.getByRole('textbox', { name });
		await editor.click();
		await expect.element(editor).toHaveFocus();
		for (const keys of ['{Control>}b{/Control}', '{Meta>}b{/Meta}']) {
			await userEvent.keyboard(keys);
			await tick();
			expect(seen.at(-1), name).toBe(false);
			await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
			await expect.element(editor).toHaveFocus();
		}
	}
	expect(onOpenChange).not.toHaveBeenCalled();

	await page.getByRole('checkbox', { name: 'Done' }).click();
	await userEvent.keyboard('{Control>}b{/Control}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
});

test('an app shortcut bound inside the panel content fires only with focus inside the app scope around the sidebar', async () => {
	const onAppKey = vi.fn();
	await render(SidebarScopeHarness, { onAppKey });
	(document.activeElement as HTMLElement | null)?.blur();
	await userEvent.keyboard('{Control>}k{/Control}');
	expect(onAppKey).not.toHaveBeenCalled();

	await tabFromStart();
	await expect.element(link('Overview')).toHaveFocus();
	await userEvent.keyboard('{Control>}k{/Control}');
	expect(onAppKey.mock.calls).toEqual([['palette']]);
});

test('with an app focus scope around the sidebar, the shortcut still toggles with focus on the page', async () => {
	await render(SidebarScopeHarness);
	(document.activeElement as HTMLElement | null)?.blur();
	expect(document.activeElement).toBe(document.body);

	await userEvent.keyboard('{Control>}b{/Control}');
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
});

test('a collapsed panel keeps each row named by its label, and keyboard focus shows the label in a tooltip', async () => {
	const { rerender } = await render(SidebarHarness, { open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	const overview = link('Overview');

	await expect.element(overview).toHaveAccessibleName('Overview');
	await expect.element(link(web)).toHaveAccessibleName(web);
	await expect.element(page.getByRole('button', { name: 'Activity' })).toBeVisible();
	const text = label(overview.element());
	expect(getComputedStyle(text).opacity).toBe('0');
	expect(box(text).width).toBe(0);

	await tabFromStart();
	await expect.element(overview).toHaveFocus();
	const tip = page.getByRole('tooltip');
	await expect.element(tip).toHaveTextContent('Overview');
	await expect.element(tip).toHaveAttribute('data-side', 'right');
	expect(box(tip.element()).left).toBeGreaterThanOrEqual(box(overview.element()).right);

	await rerender({ open: true });
	await expect.element(tip).not.toBeInTheDocument();
	await tabFromStart();
	await expect.element(overview).toHaveFocus();
	await tick();
	expect(tip.query()).toBeNull();
	expect(getComputedStyle(text).opacity).toBe('1');
});

test('below the breakpoint the panel is a sheet that the trigger opens as a modal dialog', async () => {
	const onOpenChange = vi.fn();
	const onSheetOpenChange = vi.fn();
	await render(SidebarHarness, {
		breakpoint: '100000px',
		open: false,
		onOpenChange,
		onSheetOpenChange
	});
	await expect.element(root()).toHaveAttribute('data-sheet', '');
	expect(panel().query()).toBeNull();
	const button = trigger().element();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	await expect.element(trigger()).not.toHaveAttribute('aria-controls');

	await trigger().click();
	await expect.element(sheet()).toBeVisible();
	const dialog = sheet().element();
	expect(dialog.tagName).toBe('DIALOG');
	expect(dialog.matches(':modal')).toBe(true);
	expect(dialog.getAttribute('data-side')).toBe('start');
	expect(dialog.contains(document.activeElement)).toBe(true);
	// The sheet shows the full panel, whatever the collapsed state beside the page.
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	await expect.element(panel()).toHaveAttribute('data-sheet', '');
	expect(button.getAttribute('aria-expanded')).toBe('true');
	expect(button.getAttribute('aria-controls')).toBe(panel().element().id);
	await expect.element(state()).toHaveTextContent('Closed');
	await expect.element(sheetState()).toHaveTextContent('Sheet open');

	await userEvent.keyboard('{Escape}');
	await expect.element(sheet()).not.toBeInTheDocument();
	await expect.element(trigger()).toHaveFocus();
	await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
	expect(onSheetOpenChange.mock.calls).toEqual([[true], [false]]);
	expect(onOpenChange).not.toHaveBeenCalled();
});

test('following a link in the sheet closes it and gives focus back to the trigger', async () => {
	await render(SidebarHarness, { breakpoint: '100000px' });
	await trigger().click();
	await expect.element(sheet()).toBeVisible();

	await page.getByRole('button', { name: 'Activity' }).click();
	await expect.element(sheet()).toBeVisible();

	await link(web).click();
	await expect.element(sheet()).not.toBeInTheDocument();
	expect(location.hash).toBe('#web');
	await expect.element(trigger()).toHaveFocus();
	await expect.element(sheetState()).toHaveTextContent('Sheet closed');
});

test('the shortcut opens the sheet from a text field, and the field keeps its value and gets focus back', async () => {
	emulatePlatform('Linux x86_64');
	await render(SidebarHarness, { breakpoint: '100000px' });
	const notes = page.getByRole('textbox', { name: 'Notes' });
	await notes.fill('deploy');
	await notes.click();
	await expect.element(notes).toHaveFocus();

	await userEvent.keyboard('{Control>}b{/Control}');
	await expect.element(sheet()).toBeVisible();
	await userEvent.keyboard('{Control>}b{/Control}');
	await expect.element(sheet()).not.toBeInTheDocument();
	await expect.element(state()).toHaveTextContent('Open');
	await expect.element(sheetState()).toHaveTextContent('Sheet closed');
	await expect.element(notes).toHaveFocus();
	await expect.element(notes).toHaveValue('deploy');
});

test('the breakpoint defaults to the breakpoint.sidebar token, and setting the custom property does not change it', async () => {
	expect(breakpoints.sidebar).toBe(
		getComputedStyle(document.documentElement).getPropertyValue('--palta-breakpoint-sidebar').trim()
	);
	const px = parseFloat(breakpoints.sidebar);
	const width = innerWidth,
		height = innerHeight;
	onTestFinished(() => page.viewport(width, height));

	await page.viewport(px - 1, 600);
	const narrow = await render(SidebarHarness, { breakpoint: null, token: '0px' });
	await expect.element(root()).toHaveAttribute('data-sheet', '');
	expect(panel().query()).toBeNull();
	await narrow.unmount();

	await page.viewport(px, 600);
	await render(SidebarHarness, { breakpoint: null, token: `${px * 2}px` });
	await expect.element(nav()).toBeVisible();
	await expect.element(root()).not.toHaveAttribute('data-sheet');
});

test('leaving the sheet layout closes the sheet and puts the panel back beside the page', async () => {
	const onSheetOpenChange = vi.fn();
	const { rerender } = await render(SidebarHarness, {
		breakpoint: '100000px',
		onSheetOpenChange
	});
	await trigger().click();
	await expect.element(sheet()).toBeVisible();

	await rerender({ breakpoint: '0px' });
	await expect.element(sheet()).not.toBeInTheDocument();
	await expect.element(nav()).toBeVisible();
	await expect.element(panel()).not.toHaveAttribute('data-sheet');
	await expect.element(state()).toHaveTextContent('Open');
	await expect.element(sheetState()).toHaveTextContent('Sheet closed');
	expect(onSheetOpenChange).toHaveBeenLastCalledWith(false);
});

test('the active row is marked, with aria-current="page" on a link', async () => {
	await render(SidebarHarness);

	await expect.element(link(web)).toHaveAttribute('aria-current', 'page');
	await expect.element(link(web)).toHaveAttribute('data-active', '');
	await expect.element(link('Overview')).not.toHaveAttribute('aria-current');
	await expect.element(link('Overview')).not.toHaveAttribute('data-active');
	const activity = page.getByRole('button', { name: 'Activity' });
	await expect.element(activity).toHaveAttribute('data-active', '');
	await expect.element(activity).not.toHaveAttribute('aria-current');
	await expect.element(activity).toHaveAttribute('type', 'button');
	const active = getComputedStyle(link(web).element()).backgroundColor;
	expect(active).not.toBe(getComputedStyle(link('Overview').element()).backgroundColor);
});

test('the content scrolls without a tab stop of its own: Tab goes from the header to the rows', async () => {
	await render(SidebarHarness, { height: '240px' });
	const viewport = nav()
		.element()
		.querySelector<HTMLElement>('[data-slot="sidebar-content"] [data-slot="scroll-area-viewport"]');
	if (!viewport) throw new Error('the content renders no viewport');

	expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight);
	await page.getByRole('textbox', { name: 'Filter' }).click();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'Deployments' })).toHaveFocus();
});

test('a disabled link row has no href and leaves the tab order', async () => {
	await render(SidebarHarness);
	const archived = link('Archived');

	await expect.element(archived).toHaveAttribute('aria-disabled', 'true');
	await expect.element(archived).toHaveAttribute('data-disabled', '');
	await expect.element(archived).toHaveAttribute('tabindex', '-1');
	await expect.element(archived).not.toHaveAttribute('href');
});

test('collapsed, every icon keeps its size and its place, on the center line of the collapsed width', async () => {
	const { rerender } = await render(SidebarHarness);
	const node = panel().element();
	const icons = [...node.querySelectorAll('[data-slot="sidebar-button"] > svg')];
	expect(icons.length).toBe(7);
	const center = box(node).left + token('--palta-measure-sidebar-collapsed') / 2;
	const places = icons.map((icon) => box(icon).left);
	for (const icon of icons) {
		expect(box(icon).left + box(icon).width / 2).toBe(center);
	}

	await rerender({ open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	for (const [index, icon] of icons.entries()) {
		expect(box(icon).width).toBe(token('--palta-icon-md'));
		expect(box(icon).left).toBe(places[index]);
	}
});

test('collapsed, content beside the menus and groups is hidden and leaves the tab order', async () => {
	const { rerender } = await render(SidebarHarness);
	const filter = page.getByRole('textbox', { name: 'Filter' }).element() as HTMLElement;
	const synced = page.getByTestId('synced').element();
	expect(getComputedStyle(filter).visibility).toBe('visible');
	expect(getComputedStyle(synced).visibility).toBe('visible');

	await rerender({ open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	for (const element of [filter, synced]) {
		expect(getComputedStyle(element).visibility).toBe('hidden');
		expect(getComputedStyle(element).opacity).toBe('0');
	}
	filter.focus();
	expect(document.activeElement).not.toBe(filter);
	await expect.element(link(web)).toBeVisible();
});

test('a long label stays on one line and ends in an ellipsis', async () => {
	await render(SidebarHarness);
	const row = link(long).element();
	const text = label(row);

	expect(getComputedStyle(text).textOverflow).toBe('ellipsis');
	expect(getComputedStyle(text).whiteSpace).toBe('nowrap');
	expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
	expect(box(row).height).toBe(token('--palta-control-md'));
	expect(box(text).right).toBeLessThanOrEqual(box(row).right);
});

/** The parts of a row with an action. */
function parts(name: string) {
	const row = link(name).element() as HTMLElement;
	const action = row.closest('li')?.querySelector<HTMLElement>('[data-slot="sidebar-action"]');
	if (!action) throw new Error('the row has no action');
	return { row, action, text: label(row), badge: row.querySelector('[data-slot="sidebar-badge"]') };
}

test('hover and focus reveal the row action over the end of the row, the keyboard reaches it, and the label holds still', async () => {
	await render(SidebarHarness);
	onTestFinished(() => page.getByRole('textbox', { name: 'Search' }).hover());
	for (const [name, more] of [
		[web, 'More for web-01'],
		[restoreRow, 'More for restore'],
		[long, 'More for billing']
	]) {
		const { row, action, text, badge } = parts(name);
		const before = box(text).toJSON();
		const mask = getComputedStyle(text).maskImage;
		expect(getComputedStyle(action).opacity).toBe('0');
		if (badge) expect(getComputedStyle(badge).opacity).toBe('1');

		await userEvent.hover(row);
		expect(getComputedStyle(action).opacity).toBe('1');
		if (badge) expect(getComputedStyle(badge).opacity).toBe('0');
		expect(box(text).toJSON()).toEqual(before);
		await page.getByRole('textbox', { name: 'Search' }).hover();
		expect(getComputedStyle(action).opacity).toBe('0');

		row.focus();
		await userEvent.tab();
		const button = page.getByRole('button', { name: more });
		await expect.element(button).toHaveFocus();
		expect(getComputedStyle(action).opacity).toBe('1');
		if (badge) expect(getComputedStyle(badge).opacity).toBe('0');
		expect(box(text).toJSON()).toEqual(before);
		// The action covers the badge, or the end of a label with no badge after it, which fades.
		const end = box(badge ?? text).right;
		expect(box(button.element()).left).toBeLessThan(end);
		if (!badge) expect(getComputedStyle(text).maskImage).not.toBe(mask);
	}
});

test('an action inside the row that reports an open menu keeps it revealed', async () => {
	await render(SidebarHarness, { actionOpen: true });
	const { action, badge } = parts(web);

	expect(getComputedStyle(action).opacity).toBe('1');
	expect(badge && getComputedStyle(badge).opacity).toBe('0');
	expect(getComputedStyle(parts(long).action).opacity).toBe('0');
});

test('at rest the action takes no room: a label runs up to its badge, or to the end of the row', async () => {
	await render(SidebarHarness);
	for (const name of [web, restoreRow]) {
		const { row, text, badge } = parts(name);
		if (!badge) throw new Error('the row has no badge');
		expect(box(text).right).toBeCloseTo(
			box(badge).left - parseFloat(getComputedStyle(row).columnGap),
			1
		);
	}
	expect(box(parts(restoreRow).badge as Element).width).toBeLessThan(token('--palta-control-sm'));
	const { row, text } = parts(long);
	expect(box(text).right).toBeCloseTo(
		box(row).right - parseFloat(getComputedStyle(row).paddingInlineEnd),
		1
	);
	expect(getComputedStyle(row).paddingInlineEnd).toBe(getComputedStyle(row).paddingInlineStart);
});

test('keyboard focus puts the focus line inside a row and the group trigger, and the sidebar trigger ring on a row action', async () => {
	await render(SidebarHarness);
	await tabFromStart();
	await expect.element(link('Overview')).toHaveFocus();
	const overview = link('Overview').element();
	expect(outline(overview)).toEqual(rowRing(overview));

	await userEvent.tab();
	await userEvent.tab();
	const group = page.getByRole('button', { name: 'Deployments' });
	await expect.element(group).toHaveFocus();
	expect(outline(group.element())).toEqual(rowRing(group.element()));

	(link(web).element() as HTMLElement).focus();
	await userEvent.tab();
	const action = page.getByRole('button', { name: 'More for web-01' });
	await expect.element(action).toHaveFocus();
	const actionRing = outline(action.element());
	(page.getByRole('textbox', { name: 'Notes' }).element() as HTMLElement).focus();
	await userEvent.tab({ shift: true });
	await expect.element(trigger()).toHaveFocus();
	expect(actionRing).toEqual(outline(trigger().element()));
});

test('an aria-describedby on a row stays, and joins the tooltip while collapsed', async () => {
	const { rerender } = await render(SidebarHarness);
	await expect.element(link(web)).toHaveAttribute('aria-describedby', 'row-note');
	await expect.element(link(web)).toHaveAccessibleDescription('Builds from main');

	await rerender({ open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	await tabFromStart();
	await userEvent.tab();
	await expect.element(link(web)).toHaveFocus();
	const tip = page.getByRole('tooltip');
	await expect.element(tip).toHaveTextContent('Deploy web-01');
	await expect
		.element(link(web))
		.toHaveAttribute('aria-describedby', `${tip.element().id} row-note`);
	await expect.element(link(web)).toHaveAccessibleDescription('Deploy web-01 Builds from main');
});

test('on a coarse pointer, rows take the row height of the density, collapsed too', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	const { rerender } = await render(SidebarHarness);
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const node = panel().element();
	const center = box(node).left + token('--palta-measure-sidebar-collapsed') / 2;

	for (const [density, height] of [
		['comfortable', 40],
		['compact', 34]
	] as const) {
		await rerender({ density, open: true });
		await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
		const rows = [...node.querySelectorAll<HTMLElement>('[data-slot="sidebar-button"]')];
		for (const row of rows) expect(box(row).height).toBe(height);

		await rerender({ open: false });
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
		for (const row of rows) {
			expect(box(row).height).toBe(height);
			expect(box(row).width).toBeLessThanOrEqual(token('--palta-measure-sidebar-collapsed'));
			const icon = row.querySelector('svg');
			if (!icon) throw new Error('the row has no icon');
			expect(box(icon).left + box(icon).width / 2).toBe(center);
		}
	}
});

test("the header's first row centers on the first line of a page header at the top of the inset, expanded and collapsed", async () => {
	const width = innerWidth,
		height = innerHeight;
	onTestFinished(() => page.viewport(width, height));
	await page.viewport(1280, 800);
	const { rerender } = await render(SidebarPageHeaderHarness);
	const middle = (node: Element) => box(node).top + box(node).height / 2;

	await expect.element(nav()).toHaveAttribute('data-state', 'expanded');
	near(middle(link('Overview').element()), middle(slot('page-header-context')), 'expanded');

	await rerender({ open: false });
	await expect.element(nav()).toHaveAttribute('data-state', 'collapsed');
	near(middle(link('Overview').element()), middle(slot('page-header-context')), 'collapsed');
});

test('right to left, the panel sits on the right, its tooltips open to the left, and the trigger icon mirrors', async () => {
	await render(SidebarHarness, { dir: 'rtl', open: false });
	const node = panel().element();
	expect(box(node).right).toBe(box(root().element()).right);
	expect(box(page.getByTestId('inset').element()).right).toBeLessThanOrEqual(box(node).left);
	const icon = trigger().element().querySelector('svg');
	if (!icon) throw new Error('the trigger has no icon');
	expect(getComputedStyle(icon).scale).toBe('-1 1');

	await tabFromStart();
	const tip = page.getByRole('tooltip');
	await expect.element(tip).toHaveAttribute('data-side', 'left');
	expect(box(tip.element()).right).toBeLessThanOrEqual(box(link('Overview').element()).left);
});

test('right to left, the sheet comes in from the right edge', async () => {
	await render(SidebarHarness, { dir: 'rtl', breakpoint: '100000px' });
	await trigger().click();
	await expect.element(sheet()).toBeVisible();

	const edges = box(sheet().element());
	expect(edges.right).toBe(innerWidth);
	expect(edges.left).toBeGreaterThan(0);
});

test('reduced motion collapses at once, even with a duration set', async () => {
	await render(SidebarHarness, { duration: 5000, reducedMotion: true });
	const node = panel().element();

	await trigger().click();
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	expect(node.getAnimations()).toEqual([]);
	expect(box(node).width).toBe(token('--palta-measure-sidebar-collapsed'));
});

test('prefers-reduced-motion makes a set duration 0', async () => {
	onTestFinished(() => commands.emulateReducedMotion(false));
	await commands.emulateReducedMotion(true);
	await render(SidebarHarness, { duration: 5000 });
	const node = panel().element();

	await trigger().click();
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	expect(node.getAnimations()).toEqual([]);
	expect(box(node).width).toBe(token('--palta-measure-sidebar-collapsed'));
});

test('a collapsible group opens and closes its rows, and gives way to a hairline when collapsed', async () => {
	const { rerender } = await render(SidebarHarness);
	const group = page.getByRole('button', { name: 'Deployments' });

	const row = link(web).element();
	await expect.element(group).toHaveAttribute('aria-expanded', 'true');
	await group.click();
	await expect.element(group).toHaveAttribute('aria-expanded', 'false');
	await expect.poll(() => row.checkVisibility()).toBe(false);
	await group.click();
	await expect.element(link(web)).toBeVisible();

	const controls = [
		group.element(),
		page.getByRole('button', { name: 'New deployment' }).element()
	];
	const labelRow = group.element().parentElement;
	if (!(labelRow instanceof HTMLElement)) throw new Error('the trigger has no label row');
	await page.getByRole('textbox', { name: 'Search' }).click();
	await rerender({ open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	for (const control of controls) {
		expect(getComputedStyle(control).visibility).toBe('hidden');
		(control as HTMLElement).focus();
		expect(document.activeElement).not.toBe(control);
	}
	expect(getComputedStyle(labelRow, '::after').visibility).toBe('visible');
	expect(box(labelRow).height).toBe(token('--palta-control-sm'));
	await expect.element(page.getByRole('group', { name: 'Deployments' })).toBeInTheDocument();
});

test('warns in development about a shortcut it cannot read', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	const valid = await render(SidebarHarness);
	await expect.element(nav()).toBeVisible();
	await valid.unmount();
	expect(warn).not.toHaveBeenCalled();

	await render(SidebarHarness, { shortcut: 'mod+hyper+b' });
	await expect.poll(() => warn.mock.calls.length).toBe(1);
	expect(warn.mock.calls[0][0]).toContain('hyper');
	await expect.element(trigger()).not.toHaveAttribute('aria-keyshortcuts');
});

test('a part outside Sidebar.Root says where it belongs', async () => {
	onTestFinished(() => {
		vi.restoreAllMocks();
	});
	vi.spyOn(console, 'error').mockImplementation(() => {});
	await expect(async () => render(SidebarTrigger)).rejects.toThrow(
		'Sidebar.Trigger must be inside Sidebar.Root'
	);
});

test('in paper an idle row takes the idle text color and the current row the current weight', async () => {
	await render(SidebarHarness, { theme: 'paper' });
	await expect.element(nav()).toBeVisible();
	await commands.mouse({ to: { selector: '[data-testid="synced"]', x: 0.5, y: 0.5 } });
	await settle(nav().element());
	const idle = link('Overview').element();
	const current = link(web).element();

	expect(getComputedStyle(idle).color).toBe(resolve('var(--palta-color-content-idle)', idle));
	expect(getComputedStyle(current).fontWeight).toBe(
		computed('font-weight', 'var(--palta-weight-nav-current)', current)
	);
});

test('expanded, collapsed, and as a sheet, in every theme, there are no axe violations', async () => {
	for (const theme of modifiers.theme.contexts) {
		const wide = await render(SidebarHarness, { theme });
		await expect.element(nav()).toBeVisible();
		expect((await axe.run(wide.container)).violations).toEqual([]);
		const contrast = await axe.run(nav().element(), { runOnly: ['color-contrast'] });
		expect(contrast.violations).toEqual([]);

		await trigger().click();
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
		expect((await axe.run(wide.container)).violations).toEqual([]);
		await wide.unmount();

		const narrow = await render(SidebarHarness, { theme, breakpoint: '100000px' });
		await trigger().click();
		await expect.element(sheet()).toBeVisible();
		expect((await axe.run(narrow.container)).violations).toEqual([]);
		const inSheet = await axe.run(sheet().element(), { runOnly: ['color-contrast'] });
		expect(inSheet.violations).toEqual([]);
		await narrow.unmount();
	}
});
