import { modifiers } from '@paltaio/ui-tokens/appearance';
import { on } from 'svelte/events';
import { describe, expect, onTestFinished, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frames, slot } from '../shared.test.utils.js';
import {
	alpha,
	computed,
	forcedColors,
	line,
	lines,
	near,
	resolve,
	screenshotPixels,
	settle
} from '../style.test.utils.js';
import SidebarHarness from './SidebarHarness.test.svelte';
import SidebarArrowsHarness from './SidebarArrowsHarness.test.svelte';
import SidebarGroupMarkHarness from './SidebarGroupMarkHarness.test.svelte';
import SidebarSkipLinkHarness from './SidebarSkipLinkHarness.test.svelte';
import SidebarUserMenuHarness from './SidebarUserMenuHarness.test.svelte';
import { box, panel, prevented, token } from './sidebar.test.utils.js';

const link = (name: string) => page.getByRole('link', { name });
const root = () => page.getByTestId('root');

describe('group marks', () => {
	/** The badge of a group, by the group's test id. */
	const groupBadge = (id: string) =>
		page.getByTestId(id).element().querySelector('[data-slot="sidebar-group-badge"]');

	test("a collapsible group's badge is part of its label button's name, and the group keeps the label as its name", async () => {
		await render(SidebarGroupMarkHarness);
		const admin = page.getByTestId('admin');

		await expect
			.element(admin.getByRole('button', { name: /^Admin/ }))
			.toHaveAccessibleName('Admin 1 host down');
		await expect.element(admin).toHaveAccessibleName('Admin');
	});

	test("open and closed, a collapsible group's badge shows at the end of the label row, where row badges end", async () => {
		for (const dir of ['ltr', 'rtl'] as const) {
			const end = (node: Element) => (dir === 'rtl' ? box(node).left : box(node).right);
			const { rerender, unmount } = await render(SidebarGroupMarkHarness, { dir });
			const rowBadge = page
				.getByRole('link', { name: /^Queue/ })
				.element()
				.querySelector('[data-slot="sidebar-badge"]');
			if (!rowBadge) throw new Error('the Queue row has no badge');

			for (const adminOpen of [true, false]) {
				const what = `${dir}, ${adminOpen ? 'open' : 'closed'}`;
				await rerender({ dir, adminOpen });
				await expect
					.element(page.getByRole('button', { name: /^Admin/ }))
					.toHaveAttribute('aria-expanded', String(adminOpen));
				const mark = groupBadge('admin');
				if (!mark) throw new Error(`${what}: the Admin group has no badge`);
				expect(box(mark).width, what).toBeGreaterThan(0);
				expect(box(mark).height, what).toBeGreaterThan(0);
				near(end(mark), end(rowBadge), what);
			}
			await unmount();
		}
	});

	test("in a group that is not collapsible, the badge comes after the label and sits right before the group's action", async () => {
		for (const dir of ['ltr', 'rtl'] as const) {
			/** The space from the inline end of `a` to the inline start of `b`. */
			const space = (a: Element, b: Element) =>
				dir === 'rtl' ? box(a).left - box(b).right : box(b).left - box(a).right;
			const { unmount } = await render(SidebarGroupMarkHarness, { dir });
			const jobs = page.getByTestId('jobs').element();
			const text = jobs.querySelector('.palta-sidebar-group-text');
			const action = jobs.querySelector('[data-slot="sidebar-group-action"]');
			const mark = groupBadge('jobs');
			if (!text || !action) throw new Error(`${dir}: the Jobs group has no label or action`);
			if (!mark) throw new Error(`${dir}: the Jobs group has no badge`);

			expect(mark.closest('[data-slot="sidebar-group-label"]'), dir).toBe(text.parentElement);
			expect(text.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect(mark.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect(space(text, mark), `${dir}: label to badge`).toBeGreaterThanOrEqual(0);
			near(space(mark, action), token('--palta-space-1'), `${dir}: badge to action`);
			await unmount();
		}
	});
});

describe('the signed-in user', () => {
	const userRow = () => page.getByRole('button', { name: /^Ada Park/ });
	const projects = () => page.getByRole('button', { name: 'Projects' });

	/** Whether `node` has a `highlight` fill, or an outline or top border in it at least 1px wide. */
	function highlighted(node: Element, highlight: string) {
		const style = getComputedStyle(node);
		const line = (kind: 'outline' | 'border-top') =>
			style.getPropertyValue(`${kind}-style`) !== 'none' &&
			parseFloat(style.getPropertyValue(`${kind}-width`)) >= 1 &&
			style.getPropertyValue(`${kind}-color`) === highlight;
		return style.backgroundColor === highlight || line('outline') || line('border-top');
	}

	test('the user row is a menu button named by the name and the role; Enter opens the menu at its first item, the row keeps the hover fill with no pointer over it, and Escape gives focus back', async () => {
		await render(SidebarUserMenuHarness);
		await page.getByRole('textbox', { name: 'Start' }).hover();
		const row = userRow();
		const node = row.element() as HTMLElement;
		const fill = computed('background-color', 'var(--palta-color-state-hover)', node);
		await expect.element(row).toHaveAttribute('aria-haspopup', 'menu');
		await expect.element(row).toHaveAccessibleName(/^Ada Park.*Admin$/);
		expect(getComputedStyle(node).backgroundColor).not.toBe(fill);

		node.focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByRole('menu')).toBeVisible();
		await expect.element(page.getByRole('menuitem', { name: 'Account' })).toHaveFocus();
		expect(node.matches(':hover')).toBe(false);
		await expect.poll(() => getComputedStyle(node).backgroundColor).toBe(fill);

		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		await expect.element(row).toHaveFocus();
	});

	test('in forced colors the open user row shows its state in Highlight, as open and selected rows do', async (context) => {
		const system = await forcedColors(context);
		await render(SidebarUserMenuHarness);
		await page.getByRole('textbox', { name: 'Start' }).hover();
		const node = userRow().element() as HTMLElement;
		const highlight = system('Highlight');
		expect(highlighted(node, highlight), 'closed').toBe(false);

		node.focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByRole('menu')).toBeVisible();
		await expect.poll(() => highlighted(node, highlight), { message: 'open' }).toBe(true);
	});

	test('an expanded row that opens no popup, such as a disclosure, keeps the fill and color of a plain row', async () => {
		await render(SidebarUserMenuHarness, { disclosure: true });
		await page.getByRole('textbox', { name: 'Start' }).hover();
		const node = projects().element();
		const plain = getComputedStyle(link('Overview').element());
		await expect.element(projects()).toHaveAttribute('aria-expanded', 'true');
		await expect.element(projects()).not.toHaveAttribute('aria-haspopup');

		expect(getComputedStyle(node).backgroundColor).toBe(plain.backgroundColor);
		expect(getComputedStyle(node).color).toBe(plain.color);
	});

	test('in forced colors an expanded row that opens no popup shows no Highlight', async (context) => {
		const system = await forcedColors(context);
		await render(SidebarUserMenuHarness, { disclosure: true });
		await page.getByRole('textbox', { name: 'Start' }).hover();
		await expect.element(projects()).toHaveAttribute('aria-expanded', 'true');

		expect(highlighted(projects().element(), system('Highlight'))).toBe(false);
	});

	test('an active row whose menu is open keeps the active fill', async () => {
		await render(SidebarUserMenuHarness, { active: true });
		await page.getByRole('textbox', { name: 'Start' }).hover();
		const row = userRow();
		const node = row.element() as HTMLElement;
		const fill = computed('background-color', 'var(--palta-color-state-selected)', node);
		await expect.element(row).toHaveAttribute('data-active');

		node.focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByRole('menu')).toBeVisible();
		await expect.element(row).toHaveAttribute('aria-expanded', 'true');
		await settle(node);
		expect(getComputedStyle(node).backgroundColor).toBe(fill);
	});

	test('collapsed, the user row is as large as the other rows', async () => {
		await render(SidebarUserMenuHarness, { open: false });
		await expect.element(page.getByRole('navigation')).toHaveAttribute('data-state', 'collapsed');
		const user = box(userRow().element());

		for (const name of ['Overview', 'Docs']) {
			const other = box(link(name).element());
			expect(user.width, name).toBe(other.width);
			expect(user.height, name).toBe(other.height);
		}
	});
});

describe('skip link', () => {
	const skip = () => page.getByRole('link', { name: 'Skip to content' });

	async function tabToSkip() {
		await page.getByRole('textbox', { name: 'Start' }).click();
		await userEvent.tab();
		await expect.element(skip()).toHaveFocus();
	}

	test('the skip link is clipped until focused, then shows over the top start of the root', async () => {
		await render(SidebarSkipLinkHarness);
		const node = skip().element();
		expect(box(node).width).toBeLessThanOrEqual(1);
		expect(box(node).height).toBeLessThanOrEqual(1);

		await tabToSkip();
		await expect.element(skip()).toHaveAccessibleName('Skip to content');
		const at = box(node);
		const edges = box(root().element());
		const top = parseFloat(
			computed('inline-size', 'calc(var(--palta-gap-canvas) + var(--palta-space-4))', node)
		);
		expect(at.height).toBeGreaterThanOrEqual(token('--palta-control-md'));
		near(at.top - edges.top, top, 'top');
		near(at.left - edges.left, token('--palta-space-2'), 'start');
		expect(at.right).toBeLessThanOrEqual(edges.right);
		expect(at.bottom).toBeLessThanOrEqual(edges.bottom);
	});

	test('focused, the skip link has an opaque fill in every theme', async () => {
		for (const theme of modifiers.theme.contexts) {
			const { unmount } = await render(SidebarSkipLinkHarness, { theme });
			await tabToSkip();
			expect(alpha(getComputedStyle(skip().element()).backgroundColor), theme).toBe(1);
			await unmount();
		}
	});

	test('focused in forced colors, the skip link has an opaque system background', async (context) => {
		const system = await forcedColors(context);
		await render(SidebarSkipLinkHarness);
		await tabToSkip();
		const fill = getComputedStyle(skip().element()).backgroundColor;

		expect(alpha(fill)).toBe(1);
		expect(['Canvas', 'ButtonFace', 'Field', 'Highlight'].map(system)).toContain(fill);
	});

	test('Enter moves focus to the main without changing the address; the main shows no ring and gets its attributes back on blur', async () => {
		await render(SidebarSkipLinkHarness);
		const main = page.getByTestId('main');
		const node = main.element();
		const hash = location.hash;
		expect(node.hasAttribute('tabindex')).toBe(false);

		await tabToSkip();
		await userEvent.keyboard('{Enter}');
		await expect.element(main).toHaveFocus();
		expect(location.hash).toBe(hash);
		expect(getComputedStyle(node).outlineStyle).toBe('none');

		await userEvent.tab();
		await expect.element(page.getByRole('button', { name: 'Retry' })).toHaveFocus();
		expect(node.hasAttribute('tabindex')).toBe(false);
		expect(node.hasAttribute('data-sidebar-skip-target')).toBe(false);
	});

	test('with no main the inset takes focus; a target id takes it instead, and keeps its own tabindex', async () => {
		const { unmount } = await render(SidebarSkipLinkHarness, { main: false });
		await tabToSkip();
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByTestId('inset')).toHaveFocus();
		await unmount();

		// `target` is also a mount option, so the props go in `props`.
		await render(SidebarSkipLinkHarness, { props: { target: 'details', detailsTabindex: 0 } });
		const details = page.getByTestId('details');
		await tabToSkip();
		await userEvent.keyboard('{Enter}');
		await expect.element(details).toHaveFocus();
		await userEvent.tab();
		await expect.element(page.getByRole('button', { name: 'Cancel run' })).toHaveFocus();
		await expect.element(details).toHaveAttribute('tabindex', '0');
		await expect.element(details).not.toHaveAttribute('data-sidebar-skip-target');
	});
});

describe('arrows across groups', () => {
	/** A row's link or button, or a group's label button, by its text. */
	function member(name: string) {
		const node = [
			...document.querySelectorAll<HTMLElement>(
				'[data-slot="sidebar-button"], .palta-sidebar-group-trigger'
			)
		].find((el) => el.textContent?.trim() === name);
		if (!node) throw new Error(`no row or group label reads ${name}`);
		return node;
	}

	const focused = () => document.activeElement?.textContent?.trim() ?? '';

	/** Presses `key` `count` times and returns the text of the element focused after each press. */
	async function walk(key: string, count: number) {
		const seen: string[] = [];
		for (let i = 0; i < count; i++) {
			await userEvent.keyboard(`{${key}}`);
			seen.push(focused());
		}
		return seen;
	}

	test('Down and Up walk every row and group label in order, across menus and groups, past a disabled row and the rows of a closed group', async () => {
		await render(SidebarArrowsHarness);
		const order = ['storage', 'Backups', 'Snapshots', 'Volumes', 'admin', 'Usage'];

		member('Drafts').focus();
		expect(await walk('ArrowDown', 6)).toEqual(order);
		expect(await walk('ArrowUp', 6)).toEqual([...order.slice(0, -1).reverse(), 'Drafts']);
	});

	test("Home and End go to the content's first and last row; at the ends the arrows keep focus and prevent their default", async () => {
		await render(SidebarArrowsHarness);
		const seen = prevented();

		for (const from of ['Backups', 'storage', 'Snapshots', 'Usage', 'Drafts']) {
			member(from).focus();
			await userEvent.keyboard('{Home}');
			expect(focused(), `Home from ${from}`).toBe('Inbox');
			member(from).focus();
			await userEvent.keyboard('{End}');
			expect(focused(), `End from ${from}`).toBe('Usage');
		}

		member('Inbox').focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(focused()).toBe('Inbox');
		expect(seen.at(-1)).toBe(true);
		member('Usage').focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toBe('Usage');
		expect(seen.at(-1)).toBe(true);
	});

	test('the header and the footer menus keep their own arrows and ends', async () => {
		await render(SidebarArrowsHarness);

		member('Home').focus();
		expect(await walk('ArrowDown', 2)).toEqual(['Search', 'Search']);
		member('Docs').focus();
		expect(await walk('ArrowDown', 2)).toEqual(['Settings', 'Settings']);
		await userEvent.keyboard('{Home}');
		expect(focused()).toBe('Docs');
		member('Inbox').focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(focused()).toBe('Inbox');
	});

	test('collapsed, Down from the first content row reaches every shown content row once, in order, and no group label', async () => {
		await render(SidebarArrowsHarness, { open: false });
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');

		member('Inbox').focus();
		const reached = [focused()];
		for (let i = 0; i < 10; i++) {
			await userEvent.keyboard('{ArrowDown}');
			if (focused() === reached.at(-1)) break;
			reached.push(focused());
		}
		expect(reached).toEqual(['Inbox', 'Drafts', 'Backups', 'Snapshots', 'Volumes', 'Usage']);
	});

	test("open and collapsed, Down and Up reach a row whose button is wrapped inside its item, and only an item's first button", async () => {
		for (const open of [true, false]) {
			const what = open ? 'open' : 'collapsed';
			const { unmount } = await render(SidebarArrowsHarness, { open, wrapped: true });
			await expect.element(panel()).toHaveAttribute('data-state', open ? 'expanded' : 'collapsed');
			const order = ['Pinned', 'Trash', open ? 'storage' : 'Backups'];

			member('Drafts').focus();
			expect(await walk('ArrowDown', 3), `${what}, Down`).toEqual(order);
			expect(await walk('ArrowUp', 3), `${what}, Up`).toEqual(['Trash', 'Pinned', 'Drafts']);
			await unmount();
		}
	});

	test('Down on a row that opens a menu opens it at its first item, and Alt+Down moves nothing', async () => {
		await render(SidebarArrowsHarness, { menuRow: true });
		const rows: string[] = [];
		const record = (event: Event) => {
			if (
				event.target instanceof HTMLElement &&
				event.target.matches('[data-slot="sidebar-button"]')
			)
				rows.push(event.target.textContent?.trim() ?? '');
		};
		const node = panel().element();

		member('Exports').focus();
		onTestFinished(on(node, 'focusin', record));
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(page.getByRole('menuitem', { name: 'Export as CSV' })).toHaveFocus();
		expect(rows, 'rows that took focus').toEqual([]);
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();

		member('Inbox').focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		expect(focused()).toBe('Inbox');
	});
});

describe('forced colors', () => {
	const row = (name: string) => {
		const node = page.getByText(name, { exact: true }).element().closest('.palta-sidebar-button');
		if (!node) throw new Error(`no row ${name}`);
		return node as HTMLElement;
	};

	test('the current row has a Highlight bar and the others none', async (context) => {
		const system = await forcedColors(context);
		await render(SidebarHarness);
		const bar = (node: Element) => getComputedStyle(node, '::before').backgroundColor;

		expect(bar(row('Activity'))).toBe(system('Highlight'));
		expect(bar(row('Account'))).not.toBe(system('Highlight'));
	});

	test('a disabled row and its icon are GrayText', async (context) => {
		const system = await forcedColors(context);
		await render(SidebarHarness);
		const node = row('Archived');
		await settle(node);

		expect(getComputedStyle(node).color).toBe(system('GrayText'));
		const icon = node.querySelector('.palta-icon');
		if (!icon) throw new Error('the row has no icon');
		expect(getComputedStyle(icon).color).toBe(system('GrayText'));
	});

	test('a hovered row has a 1px Highlight line inside its box', async (context) => {
		const system = await forcedColors(context);
		if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
		await render(SidebarHarness);

		await userEvent.hover(link('Overview'));
		expect(link('Overview').element().matches(':hover')).toBe(true);
		expect(lines(link('Overview').element())).toContainEqual(line(system('Highlight')));
	});

	test('the line of a collapsed group is CanvasText', async (context) => {
		const system = await forcedColors(context);
		await render(SidebarHarness, { open: false });
		await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
		const labelRow = page
			.getByRole('group', { name: 'Deployments' })
			.element()
			.querySelector('.palta-sidebar-group-label');
		if (!labelRow) throw new Error('the group has no label row');

		expect(getComputedStyle(labelRow, '::after').backgroundColor).toBe(system('CanvasText'));
	});

	test("a card scrolled across the inset's top edge does not cover it", async (context) => {
		const system = await forcedColors(context);
		await render(SidebarHarness, { cover: true });
		const inset = page.getByTestId('inset').element() as HTMLElement;
		const card = page.getByTestId('cover').element();
		inset.scrollTop += box(card).top - box(inset).top + 20;
		await frames(2);
		near(box(inset).top - box(card).top, 20, 'the card crosses the top edge by');

		const { data, scale } = await screenshotPixels(inset);
		const start = Math.ceil((box(card).left - box(inset).left) * scale);
		const end = Math.floor((box(card).right - box(inset).left) * scale);
		const canvasText = system('CanvasText');
		const edge = (canvasText.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
		if (edge.length !== 3) throw new Error(`CanvasText computes to ${canvasText}`);

		let covered = 0;
		for (let i = start * 4; i < end * 4; i += 4) {
			if (edge.some((channel, c) => Math.abs(data[i + c] - channel) > 30)) covered++;
		}
		expect(end - start, 'device pixels under the card').toBeGreaterThan(0);
		expect(covered, `of ${end - start} device pixels of the top edge under the card`).toBe(0);
	});

	test('the inset has no border in the sheet layout', async (context) => {
		await forcedColors(context);
		await render(SidebarHarness, { breakpoint: '100000px' });

		expect(getComputedStyle(page.getByTestId('inset').element()).borderTopStyle).toBe('none');
	});

	test('a hovered group trigger has a 1px Highlight line inside its box', async (context) => {
		const system = await forcedColors(context);
		if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
		await render(SidebarHarness);
		const trigger = page.getByRole('button', { name: 'Deployments' });

		await userEvent.hover(trigger);
		expect(trigger.element().matches(':hover')).toBe(true);
		expect(lines(trigger.element())).toContainEqual(line(system('Highlight')));
	});
});

describe('footer', () => {
	test('the footer has a 1px border-default line at its top', async () => {
		await render(SidebarHarness);
		const footer = slot('sidebar-footer');
		const style = getComputedStyle(footer);

		expect([style.borderTopStyle, style.borderTopWidth, style.borderTopColor]).toEqual([
			'solid',
			'1px',
			resolve('var(--palta-color-border-default)', footer)
		]);
	});

	test("collapsed, the footer's first group draws no hairline, plain or collapsible, and the group after it does", async () => {
		const drawn = (name: string) => {
			const labelRow = page
				.getByRole('group', { name })
				.element()
				.querySelector('.palta-sidebar-group-label');
			if (!labelRow) throw new Error(`the group ${name} has no label row`);
			const after = getComputedStyle(labelRow, '::after');
			return after.content !== 'none' && after.display !== 'none' && after.opacity === '1';
		};

		for (const footerGroups of ['plain', 'collapsible'] as const) {
			const { unmount } = await render(SidebarHarness, { open: false, footerGroups });
			await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');

			await expect.poll(() => drawn('Help'), { message: `${footerGroups}: Help` }).toBe(true);
			expect(drawn('Appearance'), `${footerGroups}: Appearance`).toBe(false);
			await unmount();
		}
	});
});
