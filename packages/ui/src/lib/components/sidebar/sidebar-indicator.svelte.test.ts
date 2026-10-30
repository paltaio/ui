import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { parkMouse } from '../shared.test.utils.js';
import SidebarIndicatorHarness from './SidebarIndicatorHarness.test.svelte';
import { box, panel, shown } from './sidebar.test.utils.js';

function row(href: string) {
	const node = document.querySelector(`a[href="${href}"]`);
	if (!node) throw new Error(`no row links to ${href}`);
	return node;
}

/** The rows with an indicator: link and accessible name. */
const rows = [
	['#runs', 'Runs 140'],
	['#inbox', 'Inbox 3']
] as const;

const indicator = (node: Element) =>
	node.querySelector(
		'[data-slot="count-anchor"] > :is([data-slot="count-badge"], [data-slot="count-dot"])'
	);

function anchored(node: Element) {
	const mark = indicator(node);
	if (!mark) throw new Error('the row has no indicator in an anchor');
	return mark;
}

/** Whether a mark shows: it has a box, and it is opaque up to the panel. */
function showing(mark: Element) {
	const { width, height } = box(mark);
	return width > 0 && height > 0 && shown(mark) === 1;
}

test('collapsed, a row shows its indicator and keeps its badge in its name; expanded, the indicator does not show', async () => {
	const { rerender } = await render(SidebarIndicatorHarness, { open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	for (const [href, name] of rows) {
		const node = row(href);
		await expect.element(page.elementLocator(node)).toHaveAccessibleName(name);
		expect(showing(anchored(node)), `${href} indicator`).toBe(true);
	}

	await rerender({ open: true });
	await expect.element(panel()).toHaveAttribute('data-state', 'expanded');
	for (const [href, name] of rows) {
		const node = row(href);
		await expect.element(page.elementLocator(node)).toHaveAccessibleName(name);
		const mark = indicator(node);
		expect(mark !== null && showing(mark), `${href} indicator`).toBe(false);
	}
});

test('an icon in an anchor has the size and color of a plain row icon', async () => {
	await render(SidebarIndicatorHarness);
	await parkMouse();
	const plain = row('#overview').querySelector(':scope > svg');
	const icon = row('#runs').querySelector('[data-slot="count-anchor"] > svg');
	if (!plain) throw new Error('the plain row has no icon');
	if (!icon) throw new Error('the row has no icon in an anchor');
	const look = (node: Element) => [box(node).width, box(node).height, getComputedStyle(node).color];

	expect(look(icon)).toEqual(look(plain));
});

test('collapsed, each indicator grown by its 2px ring stays 1px inside its row', async () => {
	await render(SidebarIndicatorHarness, { open: false });
	await expect.element(panel()).toHaveAttribute('data-state', 'collapsed');
	for (const [href] of rows) {
		const button = row(href);
		const mark = box(anchored(button));
		const edge = box(button);

		expect(mark.top - 2, `${href} top`).toBeGreaterThanOrEqual(edge.top + 1);
		expect(mark.bottom + 2, `${href} bottom`).toBeLessThanOrEqual(edge.bottom - 1);
		expect(mark.left - 2, `${href} left`).toBeGreaterThanOrEqual(edge.left + 1);
		expect(mark.right + 2, `${href} right`).toBeLessThanOrEqual(edge.right - 1);
	}
});
