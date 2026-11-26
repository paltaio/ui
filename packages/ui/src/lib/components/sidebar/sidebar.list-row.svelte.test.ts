import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { focus, start } from '../shared.test.utils.js';
import { rect, resolve } from '../style.test.utils.js';
import SidebarListRowHarness from './SidebarListRowHarness.test.svelte';
import SidebarRowMarksHarness from './SidebarRowMarksHarness.test.svelte';
import SidebarUserMenuHarness from './SidebarUserMenuHarness.test.svelte';
import { chain, shown } from './sidebar.test.utils.js';

const session = () => page.getByRole('link', { name: /^Fix the tooltip gap/ });
const backup = () => page.getByRole('link', { name: /^Nightly backup/ });
const action = () => page.getByRole('button', { name: 'Actions for Fix the tooltip gap' });

/** The part of a row's `ListRowContent`, by its `data-slot`. */
function part(row: Element, name: string) {
	const node = row.querySelector<HTMLElement>(`[data-slot="${name}"]`);
	if (!node) throw new Error(`the row has no ${name}`);
	return node;
}

/** The rows of the panel, in order. */
const panelRows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="sidebar-button"]')];

/** The first two words of a row's text, to name it in a message. */
const named = (row: Element) => row.textContent?.trim().split(/\s+/).slice(0, 2).join(' ');

/** The width of the element left after every ancestor up to the panel that clips it. */
function unclipped(node: Element) {
	let { left, right } = rect(node);
	for (const el of chain(node).slice(1)) {
		if (getComputedStyle(el).overflowX === 'visible') continue;
		left = Math.max(left, rect(el).left);
		right = Math.min(right, rect(el).right);
	}
	return Math.max(0, right - left);
}

/** Expects the mark's center within half a pixel of the row's center, across and down. */
function expectCentered(mark: Element, row: Element, name: string | undefined) {
	const box = rect(row);
	const inner = rect(mark);
	expect(
		Math.abs(inner.left + inner.width / 2 - (box.left + box.width / 2)),
		`${name}: across`
	).toBeLessThanOrEqual(0.5);
	expect(
		Math.abs(inner.top + inner.height / 2 - (box.top + box.height / 2)),
		`${name}: down`
	).toBeLessThanOrEqual(0.5);
}

describe('ListRowContent in a row', () => {
	test('a two-line session row is 46px tall', async () => {
		await render(SidebarListRowHarness);

		expect(rect(session().element()).height).toBe(46);
	});

	test('the active row lifts its second line to the secondary color, and a disabled row grays its status icon', async () => {
		await render(SidebarListRowHarness);
		const line = part(session().element(), 'list-row-description');
		const icon = part(backup().element(), 'list-row-start').querySelector('svg');
		if (!icon) throw new Error('the row has no status icon');

		expect(getComputedStyle(line).color).toBe(
			resolve('var(--palta-color-content-secondary)', line)
		);
		expect(getComputedStyle(icon).color).toBe(resolve('var(--palta-color-content-disabled)', icon));
	});

	test('collapsed, a session row shows its status icon in the place and at the size of a plain icon, and fades its text', async () => {
		await render(SidebarListRowHarness, { open: false });
		const row = session().element();
		const icon = part(row, 'list-row-start').querySelector('svg');
		const home = page.getByRole('link', { name: 'Home' }).element().querySelector('svg');
		if (!icon || !home) throw new Error('a row has no icon');

		await expect.poll(() => shown(part(row, 'list-row-title'))).toBe(0);
		expect(shown(icon)).toBe(1);
		expect(rect(icon).width).toBe(rect(home).width);
		expect(unclipped(icon)).toBeCloseTo(rect(icon).width, 1);
		expect(Math.abs(rect(icon).left - rect(home).left)).toBeLessThan(0.5);
	});

	test('collapsed, the status icon of a two-line row and the avatar of the user row sit centered in their rows', async () => {
		const cases = [
			{ harness: SidebarListRowHarness, rows: [session, backup] },
			{
				harness: SidebarUserMenuHarness,
				rows: [() => page.getByRole('button', { name: /^Ada Park/ })]
			}
		];
		for (const { harness, rows } of cases) {
			const { unmount } = await render(harness, { open: false });
			await expect.element(page.getByRole('navigation')).toHaveAttribute('data-state', 'collapsed');
			for (const row of rows) {
				const node = row().element();
				const mark = node.querySelector(
					':scope > [data-slot="avatar"], [data-slot="list-row-start"] > svg'
				);
				if (!mark) throw new Error('the row has no avatar or status icon');
				expectCentered(mark, node, named(node));
			}
			await unmount();
		}
	});

	test('on a coarse pointer, collapsed, the mark of every row sits centered in its row', async (context) => {
		onTestFinished(async () => {
			await commands.emulateTouch(false);
		});
		if (!(await commands.emulateTouch(true)))
			context.skip('the engine cannot emulate a touch screen');
		await render(SidebarRowMarksHarness, { open: false });
		expect(matchMedia('(pointer: coarse)').matches).toBe(true);
		await expect.element(page.getByRole('navigation')).toHaveAttribute('data-state', 'collapsed');

		expect(panelRows()).toHaveLength(6);
		for (const row of panelRows()) {
			const mark = row.querySelector(
				':scope > :is(.palta-icon, [data-slot="avatar"]), [data-slot="list-row-start"] > svg'
			);
			if (!mark) throw new Error(`${named(row)} has no mark`);
			expectCentered(mark, row, named(row));
		}
	});

	test('expanded, a two-line row of either size holds its content inside its padding, and no row overlaps the next', async () => {
		for (const size of ['sm', 'md'] as const) {
			const { unmount } = await render(SidebarRowMarksHarness, { size });
			const all = panelRows();
			expect(all).toHaveLength(6);
			all.forEach((row, i) => {
				const box = rect(row);
				const what = `${size}, ${named(row)}`;
				const next = all[i + 1];
				if (next)
					expect(box.bottom, `${what}: over the next row`).toBeLessThanOrEqual(
						rect(next).top + 0.5
					);
				if (!row.querySelector('[data-lines="2"]')) return;
				const style = getComputedStyle(row);
				const content = rect(part(row, 'list-row-content'));
				expect(content.top, `${what}: top`).toBeGreaterThanOrEqual(
					box.top + parseFloat(style.paddingTop) - 0.5
				);
				expect(content.bottom, `${what}: bottom`).toBeLessThanOrEqual(
					box.bottom - parseFloat(style.paddingBottom) + 0.5
				);
			});
			await unmount();
		}
	});

	test('on a row with an action, the label holding the content has no mask', async () => {
		await render(SidebarListRowHarness);
		const label = session().element().querySelector('.palta-sidebar-label');
		if (!label) throw new Error('the row has no label');

		expect(getComputedStyle(label).maskImage).toBe('none');
	});
});

describe('one Tab stop per menu', () => {
	test('a menu whose first row is a disabled button takes Tab on that row, which ignores presses', async () => {
		const onPaused = vi.fn();
		await render(SidebarListRowHarness, { onPaused });
		const paused = page.getByRole('button', { name: 'Paused queue' });

		await start().click();
		await userEvent.tab();
		await expect.element(paused).toHaveFocus();
		await expect.element(paused).toHaveAttribute('aria-disabled', 'true');
		await userEvent.keyboard('{Enter} ');
		await paused.click({ force: true });
		expect(onPaused).not.toHaveBeenCalled();
	});

	test('a row action is out of the tab order until focus is in its row', async () => {
		await render(SidebarListRowHarness);
		const end = page.getByRole('textbox', { name: 'End' });

		await expect.element(action()).toHaveAttribute('tabindex', '-1');
		focus(page.getByRole('link', { name: 'Home' }));
		await userEvent.tab();
		await expect.element(end).toHaveFocus();

		focus(session());
		await userEvent.tab();
		await expect.element(action()).toHaveFocus();
		await userEvent.tab();
		await expect.element(end).toHaveFocus();
	});

	test('Tab enters a menu on its active row', async () => {
		await render(SidebarListRowHarness);

		focus(page.getByRole('button', { name: 'Paused queue' }));
		await userEvent.tab();
		await expect.element(session()).toHaveFocus();
	});

	test('a row action rendered while focus is outside the menu stays out of the tab order', async () => {
		const { rerender } = await render(SidebarListRowHarness);
		await start().click();
		await rerender({ homeAction: true });

		focus(page.getByRole('button', { name: 'Paused queue' }));
		await userEvent.tab();
		await expect.element(session()).toHaveFocus();
	});

	test('a disabled submit row does not submit its form', async () => {
		const onSubmit = vi.fn();
		await render(SidebarListRowHarness, { onSubmit });

		await page.getByRole('button', { name: 'Paused queue' }).click({ force: true });
		expect(onSubmit).not.toHaveBeenCalled();
	});
});
