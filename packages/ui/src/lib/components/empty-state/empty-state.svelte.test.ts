import { createRawSnippet } from 'svelte';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { iconInbox } from '../../icons/index.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { px } from '../style.test.utils.js';
import EmptyState from './EmptyState.svelte';
import EmptyStateHarness from './EmptyStateHarness.test.svelte';
import EmptyStateSidebar from './EmptyStateSidebar.test.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));
const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const part = (root: Element, slot: string) => {
	const node = root.querySelector(`[data-slot="${slot}"]`);
	if (!node) throw new Error(`${slot} not rendered`);
	return node as HTMLElement;
};
const token = (name: string) =>
	getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const box = (node: Element) => node.getBoundingClientRect();

test('renders only the title when no other part is given', async () => {
	const { container } = await render(EmptyState, { title: 'No sessions yet' });
	const root = part(container, 'empty-state');

	expect([...root.children].map((child) => child.getAttribute('data-slot'))).toEqual([
		'empty-state-title'
	]);
	expect(root.firstElementChild?.tagName).toBe('P');
	expect(root.dataset.size).toBe('md');
	expect(root.getAttribute('role')).toBeNull();
});

test('renders the icon, title, body, and actions in order', async () => {
	const { container } = await render(EmptyState, {
		title: 'No sessions yet',
		icon: iconInbox,
		size: 'sm',
		children: text('Start one from a project.'),
		action: createRawSnippet(() => ({ render: () => '<button>New session</button>' }))
	});
	const root = part(container, 'empty-state');

	expect([...root.children].map((child) => child.getAttribute('data-slot'))).toEqual([
		'icon',
		'empty-state-title',
		'empty-state-description',
		'empty-state-actions'
	]);
	expect(root.dataset.size).toBe('sm');
	expect(part(root, 'icon').getAttribute('aria-hidden')).toBe('true');
	expect(part(root, 'empty-state-description').tagName).toBe('DIV');
	await expect.element(page.getByRole('button', { name: 'New session' })).toBeVisible();
});

test('heading renders the title as a heading of that level', async () => {
	const { rerender } = await render(EmptyState, { title: 'No sessions yet' });
	await expect.element(page.getByRole('heading')).not.toBeInTheDocument();

	await rerender({ heading: 3 });
	const heading = page.getByRole('heading', { level: 3, name: 'No sessions yet' });
	expect(heading.element().tagName).toBe('H3');
});

test('class, ref, and other attributes reach the root', async () => {
	const { container } = await render(EmptyState, {
		title: 'No sessions yet',
		class: ['extra', { active: true }],
		id: 'sessions-empty',
		'aria-label': 'Sessions'
	});
	const root = part(container, 'empty-state');

	expect([...root.classList]).toEqual(['palta-empty-state', 'extra', 'active']);
	expect(root.id).toBe('sessions-empty');
	expect(root.getAttribute('aria-label')).toBe('Sessions');
	expect(root.getAttribute('title')).toBeNull();

	await render(EmptyStateHarness);
	expect(element('harness').dataset.ref).toBe('base-md');
});

test('a long unbroken query wraps inside 240px', async () => {
	await render(EmptyStateHarness, { width: 240 });

	expect(element('harness').scrollWidth).toBe(240);
	for (const size of ['md', 'sm']) {
		const root = element(`card-${size}`);
		const title = part(root, 'empty-state-title');
		expect(root.scrollWidth).toBe(root.clientWidth);
		expect(box(title).right).toBeLessThanOrEqual(box(root).right);
		expect(box(title).height).toBeGreaterThan(parseFloat(getComputedStyle(title).lineHeight));
	}
});

test('md is a centered column, with the description narrower than the card and the icon in the middle', async () => {
	await render(EmptyStateHarness, { width: 1200 });
	const root = element('card-md');
	const style = getComputedStyle(root);
	const body = part(root, 'empty-state-description');
	const icon = part(root, 'icon');

	expect(style.alignItems).toBe('center');
	expect(style.textAlign).toBe('center');
	expect(box(body).width).toBeLessThan(box(root).width / 2);
	expect(box(icon).left + box(icon).width / 2).toBeCloseTo(box(root).left + box(root).width / 2);
});

test('sm is start-aligned with the icon beside the title, on the center of its first line', async () => {
	await render(EmptyStateHarness, { width: 1200 });
	const root = element('card-sm');
	const title = part(root, 'empty-state-title');
	const body = part(root, 'empty-state-description');
	const icon = part(root, 'icon');

	expect(getComputedStyle(root).textAlign).toBe('start');
	expect(box(icon).left).toBe(box(root).left);
	expect(box(icon).right).toBeLessThan(box(title).left);
	expect(box(body).left).toBe(box(title).left);
	expect(part(root, 'empty-state-actions').getBoundingClientRect().left).toBe(box(title).left);
	const firstLine = parseFloat(token('--palta-leading-small'));
	expect(box(icon).top + box(icon).height / 2).toBeCloseTo(box(title).top + firstLine / 2);
});

test('in a sidebar group the text without an icon starts on the group label, and with an icon the text lines up with the row labels and the icon with the row icons', async () => {
	await render(EmptyStateSidebar);
	const row = document.querySelector('.palta-sidebar-button') as HTMLElement;
	const label = box(row.querySelector('.palta-sidebar-label') as Element);
	const rowIcon = box(row.querySelector('.palta-icon') as Element);
	const groupLabel = element('text')
		.closest('.palta-sidebar-group')
		?.querySelector('.palta-sidebar-group-text');
	if (!groupLabel) throw new Error('the state is not in a labelled group');
	const center = (rect: DOMRect) => rect.left + rect.width / 2;

	expect(box(part(element('text'), 'empty-state-title')).left).toBe(box(groupLabel).left);
	expect(box(part(element('text'), 'empty-state-description')).left).toBe(box(groupLabel).left);
	expect(box(part(element('icon'), 'empty-state-title')).left).toBe(label.left);
	expect(center(box(part(element('icon'), 'icon')))).toBe(center(rowIcon));
});

test('in a sidebar group a small state has a title under the medium size; collapsed, it keeps its expanded layout and fades out', async () => {
	const { rerender } = await render(EmptyStateSidebar);
	const state = element('text');
	expect(state.dataset.size).toBe('sm');
	const title = part(state, 'empty-state-title');
	expect(Number.parseFloat(getComputedStyle(title).fontSize)).toBeLessThan(px('--palta-text-body'));
	const expanded = box(state);

	await rerender({ open: false });
	await expect.element(page.getByTestId('panel')).toHaveAttribute('data-state', 'collapsed');
	expect(box(state).width).toBe(expanded.width);
	expect(box(state).height).toBe(expanded.height);
	expect(getComputedStyle(state).opacity).toBe('0');
});

test('has no axe violations in every theme', async () => {
	await expectNoAxe(EmptyStateHarness, [{}], { contrast: true });
});
