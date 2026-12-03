import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { expectNoAxe } from '../axe.test.utils.js';
import { iconChevron, iconHistory, iconSlash } from '../../icons/index.js';
import { frame, markup, parkMouse, start } from '../shared.test.utils.js';
import {
	computed,
	forcedColors,
	line,
	lines,
	outline,
	rect,
	resolve
} from '../style.test.utils.js';
import { tooltip } from '../tooltip/tooltip.test.utils.js';
import BreadcrumbHarness from './BreadcrumbHarness.test.svelte';
import { currentItem } from './breadcrumb.test.utils.js';
import type { BreadcrumbItem } from './types.js';

const nav = () => page.getByRole('navigation');
const root = () => page.getByTestId('root').element() as HTMLElement;
/** The list items a reader and the eye find: those with `display: none` are left out. */
const shown = () => nav().getByRole('listitem');
const more = (count: number) =>
	page.getByRole('button', { name: `Show ${count} more`, exact: true });
const menuItems = () => page.getByRole('menuitem');
const parts = (name: string, within: ParentNode = document) => [
	...within.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)
];
const collapse = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();
const texts = (elements: Element[]) => elements.map((element) => collapse(element.textContent));
const display = (element: Element) => getComputedStyle(element).display;
/** The rendered icon of an icon part, which is the `svg` itself or wraps it. */
const svgOf = (part: Element) => (part.matches('svg') ? part : part.querySelector('svg'));

/** Items `A`, `B`, ... as links to `#a`, `#b`, ..., the last one current. */
const links = (count: number): BreadcrumbItem[] =>
	Array.from({ length: count }, (_, index) => {
		const id = String.fromCharCode(97 + index);
		return { id, label: id.toUpperCase(), href: `#${id}` };
	});

/** Opens the menu of a trigger with a click and returns the text of its items, in order. */
async function openMenu(trigger: ReturnType<typeof more>) {
	await trigger.click();
	await expect.element(page.getByRole('menu')).toBeVisible();
	return texts(menuItems().elements());
}

afterEach(async () => {
	await parkMouse();
});

test('a named nav landmark holds a list of the items; only the last is current, as text, out of the tab order', async () => {
	const items: BreadcrumbItem[] = [
		{ id: 'p', label: 'palta-ui', href: '#p' },
		{ id: 'b', label: 'Sessions', onSelect: () => {} },
		{ id: 's', label: 'Fix the tooltip gap', href: '#s' }
	];
	const { rerender } = await render(BreadcrumbHarness, { items });

	await expect.element(nav()).toHaveAccessibleName('Breadcrumb');
	expect(root().tagName).toBe('NAV');
	expect(root().dataset.slot).toBe('breadcrumb');
	expect(root().classList.contains('extra')).toBe(true);
	await expect.element(page.getByTestId('ref')).toHaveTextContent('NAV');
	expect(nav().getByRole('list').elements()).toHaveLength(1);
	expect(shown().elements()).toHaveLength(3);

	const marked = [...document.querySelectorAll('[aria-current]')];
	expect(marked, 'one element carries aria-current').toHaveLength(1);
	const last = marked[0] as HTMLElement;
	expect(last.tagName).toBe('SPAN');
	expect(last.dataset.slot).toBe('breadcrumb-current');
	expect(last.getAttribute('aria-current')).toBe('page');
	expect(collapse(last.textContent)).toBe('Fix the tooltip gap');
	expect(
		page.getByRole('link', { name: 'Fix the tooltip gap' }).query(),
		'href is ignored'
	).toBeNull();

	await start().click();
	await userEvent.tab();
	await expect.element(page.getByRole('link', { name: 'palta-ui' })).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('button', { name: 'Sessions' })).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('textbox', { name: 'End' })).toHaveFocus();

	await rerender({ current: 'location' });
	await expect.poll(() => last.getAttribute('aria-current')).toBe('location');

	await rerender({ label: 'Lineage' });
	await expect.element(nav()).toHaveAccessibleName('Lineage');

	await rerender({ heading: 'Folder path' });
	await expect.element(nav()).toHaveAccessibleName('Folder path');

	await rerender({ items: [] });
	await expect.poll(() => page.getByRole('navigation').query()).toBeNull();
	expect(document.querySelector('[data-slot="breadcrumb"]')).toBeNull();
});

test('href makes a link, onSelect a plain button that calls it once per click, neither a span', async () => {
	const onSelect = vi.fn();
	await render(BreadcrumbHarness, {
		items: [
			{ id: 'l', label: 'Project', href: '#project' },
			{ id: 'b', label: 'Session', onSelect },
			{ id: 't', label: 'Archive' },
			{ id: 'c', label: 'Run 12' }
		]
	});

	const link = page.getByRole('link', { name: 'Project' });
	await expect.element(link).toHaveAttribute('href', '#project');
	await expect.element(link).toHaveAttribute('data-slot', 'breadcrumb-link');

	const button = page.getByRole('button', { name: 'Session' });
	const node = button.element() as HTMLButtonElement;
	expect(node.tagName).toBe('BUTTON');
	expect(node.type).toBe('button');
	expect(node.classList.contains('palta-plain-button')).toBe(true);
	expect(node.dataset.slot).toBe('breadcrumb-button');

	const [text] = parts('breadcrumb-text');
	expect(text.tagName).toBe('SPAN');
	expect(collapse(text.textContent)).toBe('Archive');
	expect(page.getByRole('link', { name: 'Archive' }).query()).toBeNull();
	expect(page.getByRole('button', { name: 'Archive' }).query()).toBeNull();

	await button.click();
	expect(onSelect).toHaveBeenCalledOnce();
});

test('a hidden separator follows every item but the last, and mirrors with the order under rtl', async () => {
	const { rerender } = await render(BreadcrumbHarness, { items: links(4) });

	const items = parts('breadcrumb-item');
	expect(items).toHaveLength(4);
	items.forEach((item, index) => {
		const separators = parts('breadcrumb-separator', item);
		expect(separators, `item ${index}`).toHaveLength(index < 3 ? 1 : 0);
		for (const separator of separators) {
			expect(
				separator.closest('[aria-hidden="true"]'),
				'out of the accessibility tree'
			).not.toBeNull();
			expect(svgOf(separator)).not.toBeNull();
		}
	});
	expect(parts('breadcrumb-separator')).toHaveLength(3);

	await rerender({ dir: 'rtl' });
	const separator = parts('breadcrumb-separator')[0];
	await expect.poll(() => getComputedStyle(separator).scale).toBe('-1 1');
	expect(rect(items[0]).left, 'the first item sits right of the second').toBeGreaterThan(
		rect(items[1]).left
	);
});

test('a separator takes no point of the crumbs beside it, left to right and right to left', async () => {
	const { rerender } = await render(BreadcrumbHarness, { items: links(4) });
	/** Whether the point 1px inside the given side of each link crumb, at its middle, is that crumb. */
	const inside = (side: 'left' | 'right') =>
		parts('breadcrumb-link').map((crumb) => {
			const box = rect(crumb);
			const x = side === 'left' ? box.left + 1 : box.right - 1;
			return crumb.contains(document.elementFromPoint(x, box.top + box.height / 2));
		});
	expect(parts('breadcrumb-link')).toHaveLength(3);

	expect(inside('right'), 'left to right, 1px inside the end of each crumb').toEqual([
		true,
		true,
		true
	]);

	await rerender({ dir: 'rtl' });
	await expect.poll(() => getComputedStyle(parts('breadcrumb-separator')[0]).scale).toBe('-1 1');
	expect(inside('left'), 'right to left, 1px inside the end of each crumb').toEqual([
		true,
		true,
		true
	]);
	expect(
		inside('right').slice(1),
		'right to left, 1px inside the start of each crumb after a separator'
	).toEqual([true, true]);
});

for (const [variant, glyph] of [
	['plain', iconSlash],
	['well', iconChevron]
] as const) {
	test(`in ${variant} the separators and the separator after the trigger draw the ${variant === 'plain' ? 'slash' : 'chevron'}`, async () => {
		await render(BreadcrumbHarness, {
			items: links(5),
			variant: variant === 'plain' ? undefined : variant
		});

		const separators = [...parts('breadcrumb-separator'), ...parts('breadcrumb-more-separator')];
		expect(parts('breadcrumb-more-separator').length).toBeGreaterThan(0);
		for (const separator of separators) expect(svgOf(separator)!.innerHTML).toBe(markup(glyph));
		expect(root().dataset.variant).toBe(variant);
	});
}

test('the count rule: with items up to maxItems every one shows and no trigger renders', async () => {
	await render(BreadcrumbHarness, { items: links(4) });

	expect(texts(shown().elements())).toEqual(['A', 'B', 'C', 'D']);
	expect(page.getByRole('button').query()).toBeNull();
	expect(document.querySelector('[data-more="count"]')).toBeNull();
});

test('the count rule: one item past maxItems collapses two into the menu, and maxItems under 4 counts as 4', async () => {
	const { rerender } = await render(BreadcrumbHarness, { items: links(5) });

	expect(shown().elements()).toHaveLength(4);
	expect(texts(parts('breadcrumb-item'))).toEqual(['A', 'D', 'E']);
	await expect.element(more(2)).toBeVisible();
	expect(
		more(2).element().closest('[data-slot="breadcrumb-more"]')?.getAttribute('data-more')
	).toBe('count');
	expect(await openMenu(more(2))).toEqual(['B', 'C']);
	await userEvent.keyboard('{Escape}');

	await rerender({ maxItems: 2 });
	await expect.element(more(2)).toBeVisible();
	expect(texts(parts('breadcrumb-item'))).toEqual(['A', 'D', 'E']);
});

test('the count rule: a fractional maxItems keeps every item, inline or in the menu, exactly once', async () => {
	await render(BreadcrumbHarness, { items: links(6), maxItems: 4.5 });

	const inline = texts(parts('breadcrumb-item'));
	const trigger = page.getByRole('button', { name: /^Show \d+ more$/ });
	const collapsed = await openMenu(trigger);
	expect([...inline, ...collapsed].sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
});

test('the count rule: seven items show the first, a menu of four in trail order with each kind, and the last two', async () => {
	const onSelect = vi.fn();
	await render(BreadcrumbHarness, {
		items: [
			{ id: 'a', label: 'Workspace', href: '#a' },
			{ id: 'b', label: 'Planner', href: '#b', status: 'info', statusLabel: 'Running' },
			{ id: 'c', label: 'Researcher', onSelect },
			{ id: 'd', label: 'Archive' },
			{ id: 'e', label: 'Test writer', href: '#e', status: 'danger', statusLabel: 'Failed' },
			{ id: 'f', label: 'Reviewer', href: '#f' },
			{ id: 'g', label: 'Fixer' }
		]
	});

	expect(shown().elements()).toHaveLength(4);
	expect(texts(parts('breadcrumb-item')), 'collapsed items are not rendered inline').toEqual([
		'Workspace',
		'Reviewer',
		'Fixer'
	]);
	expect(await openMenu(more(4))).toEqual([
		'Planner, Running',
		'Researcher',
		'Archive',
		'Test writer, Failed'
	]);

	const planner = page.getByRole('menuitem', { name: 'Planner, Running' });
	await expect.element(planner).toHaveAccessibleName('Planner, Running');
	expect(planner.element().tagName).toBe('A');
	await expect.element(planner).toHaveAttribute('href', '#b');
	await expect
		.element(page.getByRole('menuitem', { name: 'Archive' }))
		.toHaveAttribute('aria-disabled', 'true');
	await page.getByRole('menuitem', { name: 'Researcher' }).click();
	expect(onSelect).toHaveBeenCalledOnce();
});

const seven = links(7);

test('narrow mode: under 30rem a seven-item trail shows the narrow trigger, the parent and the current item', async () => {
	const { rerender } = await render(BreadcrumbHarness, { items: seven, width: '320px' });

	expect(texts(shown().elements()).filter(Boolean)).toEqual(['F', 'G']);
	expect(shown().elements()).toHaveLength(3);
	await expect.element(more(5)).toBeVisible();
	expect(
		more(5).element().closest('[data-slot="breadcrumb-more"]')?.getAttribute('data-more')
	).toBe('narrow');
	for (const item of parts('breadcrumb-item')) {
		const hidden = item.dataset.narrow === 'hide';
		expect(display(item) === 'none', collapse(item.textContent)).toBe(hidden);
	}
	expect(display(document.querySelector('[data-more="count"]')!)).toBe('none');
	expect(await openMenu(more(5))).toEqual(['A', 'B', 'C', 'D', 'E']);
	await userEvent.keyboard('{Escape}');

	await rerender({ width: '30rem' });
	await expect.poll(() => display(document.querySelector('[data-more="narrow"]')!)).toBe('none');
	await expect.element(more(4)).toBeVisible();
	expect(texts(shown().elements()).filter(Boolean)).toEqual(['A', 'F', 'G']);
});

test('narrow mode: four items narrow to a menu of two, and three items hide nothing', async () => {
	const { rerender } = await render(BreadcrumbHarness, { items: links(4), width: '320px' });

	expect(texts(shown().elements()).filter(Boolean)).toEqual(['C', 'D']);
	expect(await openMenu(more(2))).toEqual(['A', 'B']);
	await userEvent.keyboard('{Escape}');

	await rerender({ items: links(3) });
	await expect.poll(() => texts(shown().elements())).toEqual(['A', 'B', 'C']);
	expect(page.getByRole('button').query()).toBeNull();
});

test('a status shows its icon in the status color and puts the state in words in the name, inline and in the menu', async () => {
	const lineage: BreadcrumbItem[] = [
		{ id: 'p', label: 'Planner', href: '#p', status: 'progress', statusLabel: 'Running' },
		{ id: 'w', label: 'Test writer', href: '#w', status: 'danger', statusLabel: 'Failed' },
		{ id: 'r', label: 'Reviewer', href: '#r' },
		{ id: 'c', label: 'Fixer', status: 'warning', statusLabel: 'Waiting for you' }
	];
	const { rerender } = await render(BreadcrumbHarness, { items: lineage });

	const link = page.getByRole('link', { name: 'Test writer, Failed' });
	await expect.element(link).toHaveAccessibleName('Test writer, Failed');
	const [icon] = parts('breadcrumb-icon', link.element());
	expect(icon.dataset.status).toBe('danger');
	expect(icon.closest('[aria-hidden="true"]')).not.toBeNull();
	const svg = svgOf(icon)!;
	expect(getComputedStyle(svg).color).toBe(resolve('var(--palta-color-status-danger)', svg));
	const [status] = parts('breadcrumb-status', link.element());
	expect(status.textContent).toBe(', Failed');
	expect(rect(status).width, 'the status text is visually hidden').toBeLessThanOrEqual(1);
	const planner = page.getByRole('link', { name: 'Planner, Running' }).element();
	const [progress] = parts('breadcrumb-icon', planner);
	expect(progress?.dataset.status).toBe('progress');
	expect(getComputedStyle(progress).color).toBe(
		resolve('var(--palta-color-status-progress)', progress)
	);

	const [current] = parts('breadcrumb-current');
	expect(parts('breadcrumb-icon', current)[0]?.dataset.status).toBe('warning');
	expect(parts('breadcrumb-status', current)[0]?.textContent).toBe(', Waiting for you');

	await rerender({ items: [lineage[0], lineage[1], ...links(3)] });
	await openMenu(more(2));
	const item = page.getByRole('menuitem', { name: 'Test writer, Failed' });
	await expect.element(item).toHaveAccessibleName('Test writer, Failed');
	expect(item.element().getAttribute('data-status')).toBe('danger');
	const menuSvg = item.element().querySelector('svg')!;
	expect(getComputedStyle(menuSvg).color).toBe(
		resolve('var(--palta-color-status-danger)', menuSvg)
	);
});

test('an icon without a status is decorative and tertiary', async () => {
	await render(BreadcrumbHarness, {
		items: [
			{ id: 'h', label: 'History', href: '#h', icon: iconHistory },
			{ id: 'c', label: 'Today' }
		]
	});

	const [icon] = parts('breadcrumb-icon');
	expect(icon.hasAttribute('data-status')).toBe(false);
	expect(icon.closest('[aria-hidden="true"]')).not.toBeNull();
	const svg = svgOf(icon)!;
	expect(getComputedStyle(svg).color).toBe(resolve('var(--palta-color-content-tertiary)', svg));
	await expect.element(page.getByRole('link', { name: 'History' })).toHaveAccessibleName('History');
});

test('a link or button tooltip repeats the name, with the status, so it describes nothing; tooltips={false} shows none', async () => {
	const items: BreadcrumbItem[] = [
		{ id: 'p', label: 'Planner', href: '#p', status: 'info', statusLabel: 'Running' },
		{ id: 'd', label: 'Docs', onSelect: () => {} },
		{ id: 'c', label: 'Fixer' }
	];
	const { rerender } = await render(BreadcrumbHarness, { items });

	await start().click();
	await userEvent.tab();
	const planner = page.getByRole('link', { name: 'Planner, Running' });
	await expect.element(planner).toHaveFocus();
	await expect.element(tooltip()).toBeVisible();
	expect(collapse(tooltip().element().textContent)).toBe('Planner, Running');
	await expect.element(planner).toHaveAccessibleName('Planner, Running');
	await expect.element(planner).not.toHaveAttribute('aria-describedby');

	await userEvent.tab();
	const docs = page.getByRole('button', { name: 'Docs' });
	await expect.element(docs).toHaveFocus();
	await expect.element(tooltip('Docs')).toBeVisible();
	await expect.element(tooltip('Planner')).not.toBeInTheDocument();
	expect(collapse(tooltip().element().textContent)).toBe('Docs');
	await expect.element(docs).not.toHaveAttribute('aria-describedby');

	await start().click();
	await expect.element(tooltip()).not.toBeInTheDocument();
	await rerender({ tooltips: false });
	await userEvent.tab();
	await expect.element(planner).toHaveFocus();
	await userEvent.tab();
	await expect.element(docs).toHaveFocus();
	await frame();
	expect(tooltip('Docs').query()).toBeNull();
});

const long = (word: string) =>
	`${word} ${'with a label far longer than any trail has room for '.repeat(2)}`;

/** Fails unless every shown item lies inside the nav and the nav has nothing to scroll. */
function expectFits() {
	const navBox = rect(root());
	expect(root().scrollWidth, 'nothing to scroll').toBeLessThanOrEqual(root().clientWidth);
	const items = shown().elements();
	const top = rect(items[0]).top;
	for (const item of items) {
		const box = rect(item);
		const what = collapse(item.textContent) || 'trigger';
		expect(box.left, what).toBeGreaterThanOrEqual(navBox.left - 0.5);
		expect(box.right, what).toBeLessThanOrEqual(navBox.right + 0.5);
		expect(Math.abs(box.top - top), `${what} on the first line`).toBeLessThanOrEqual(1);
	}
	for (const label of parts('breadcrumb-label').filter((label) => label.offsetParent)) {
		const size = Number.parseFloat(getComputedStyle(label).fontSize);
		expect(label.clientWidth, 'a character and the ellipsis show').toBeGreaterThanOrEqual(size);
	}
	for (const icon of [...parts('breadcrumb-icon'), ...parts('breadcrumb-separator')]) {
		const box = rect(svgOf(icon)!);
		if (box.width > 0) expect(box.width, 'icons keep their shape').toBeCloseTo(box.height, 0);
	}
	for (const trigger of page.getByRole('button', { name: /^Show \d+ more$/ }).elements()) {
		const box = rect(trigger);
		expect(box.width, 'triggers keep their shape').toBeCloseTo(box.height, 0);
	}
}

test('a long label truncates on its label span to one line, capped at 12em, 24em when current, and keeps its full name', async () => {
	const ancestor = long('Planner');
	const current = long('The current step');
	await render(BreadcrumbHarness, {
		width: '900px',
		items: [
			{ id: 'p', label: ancestor, href: '#p' },
			{ id: 'c', label: current }
		]
	});

	const [label, currentLabel] = parts('breadcrumb-label');
	const style = getComputedStyle(label);
	expect(style.whiteSpace).toBe('nowrap');
	expect(style.textOverflow).toBe('ellipsis');
	expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
	const range = document.createRange();
	range.selectNodeContents(label);
	const tops = new Set([...range.getClientRects()].map((box) => Math.round(box.top)));
	expect(tops.size, 'one line').toBe(1);

	const em = Number.parseFloat(style.fontSize);
	expect(rect(label).width).toBeLessThanOrEqual(12 * em + 1);
	expect(rect(currentLabel).width).toBeGreaterThan(12 * em + 1);
	expect(rect(currentLabel).width).toBeLessThanOrEqual(24 * em + 1);

	const link = page.getByRole('link', { name: ancestor });
	await expect.element(link).toHaveAccessibleName(collapse(ancestor));
	expect(getComputedStyle(link.element()).overflow, 'the link does not clip its focus ring').toBe(
		'visible'
	);
});

for (const variant of ['plain', 'well'] as const) {
	test(`in ${variant} the widest wide trail fits at 30rem, and the narrow trail fits at 240px`, async () => {
		const statuses = ['info', 'warning', 'danger', 'success'] as const;
		const wide: BreadcrumbItem[] = statuses.map((status) => ({
			id: status,
			label: long(status),
			href: `#${status}`,
			status,
			statusLabel: status
		}));
		const { rerender } = await render(BreadcrumbHarness, {
			width: '30rem',
			items: wide,
			variant
		});
		expect(shown().elements()).toHaveLength(4);
		if (variant === 'well') {
			const list = nav().getByRole('list').element();
			const [current] = parts('breadcrumb-current');
			const fill = (element: Element) => getComputedStyle(element).backgroundColor;
			const none = computed('background-color', 'transparent', list);
			expect(fill(list), 'the well has a fill').not.toBe(none);
			expect(fill(current), 'the current segment has a fill').not.toBe(none);
			expect(fill(current), 'the current segment stands out from the well').not.toBe(fill(list));
		}
		expectFits();

		const narrow: BreadcrumbItem[] = seven.map((item, index) => ({
			...item,
			label: long(item.label),
			status: statuses[index % 4],
			statusLabel: statuses[index % 4]
		}));
		await rerender({ width: '240px', items: narrow });
		await expect.poll(() => shown().elements().length).toBe(3);
		expectFits();
	});
}

test('end="parent" keeps the current item in the list and for assistive tech and hides it and the separator before it from view', async () => {
	const { rerender } = await render(BreadcrumbHarness, { items: links(3), end: 'parent' });

	expect(shown().elements()).toHaveLength(3);
	const [current] = parts('breadcrumb-current');
	expect(current.getAttribute('aria-current')).toBe('page');
	await expect.element(shown().last()).toHaveTextContent('C');
	const item = currentItem();
	expect(rect(item).width, 'hidden from view').toBeLessThanOrEqual(1);
	expect(rect(item).height, 'hidden from view').toBeLessThanOrEqual(1);
	expect(getComputedStyle(item).clipPath).toBe('inset(50%)');
	const separator = parts('breadcrumb-separator')[1];
	expect(display(separator), 'the separator after the parent').toBe('none');

	await rerender({ style: '--palta-breadcrumb-end-separator: flex' });
	await expect.poll(() => display(separator)).toBe('flex');

	await rerender({ items: links(1) });
	await expect.poll(() => page.getByRole('navigation').query()).toBeNull();
});

test("an ancestor's custom properties set the trail's type, crumb size, current color and container", async () => {
	const { rerender } = await render(BreadcrumbHarness, {
		items: seven,
		width: '320px',
		style: [
			'--palta-breadcrumb-text: var(--palta-text-body)',
			'--palta-breadcrumb-leading: var(--palta-leading-body)',
			'--palta-breadcrumb-crumb-size: 18px',
			'--palta-breadcrumb-current: var(--palta-color-content-secondary)',
			'--palta-breadcrumb-container: normal'
		].join('; ')
	});
	const style = getComputedStyle(root());

	expect(style.fontSize).toBe(computed('font-size', 'var(--palta-text-body)', root()));
	expect(style.lineHeight).toBe(computed('line-height', 'var(--palta-leading-body)', root()));
	for (const crumb of [...parts('breadcrumb-link'), ...parts('breadcrumb-current')]) {
		expect(rect(crumb).height, collapse(crumb.textContent)).toBeCloseTo(18, 1);
	}
	await expect.element(more(4)).toBeVisible();
	expect(rect(more(4).element()).height, 'the count trigger').toBeCloseTo(18, 1);
	const [current] = parts('breadcrumb-current');
	expect(getComputedStyle(current).color).toBe(
		resolve('var(--palta-color-content-secondary)', current)
	);
	expect(display(document.querySelector('[data-more="narrow"]')!), 'no narrow mode').toBe('none');

	await rerender({ fit: true });
	const fit = page.getByTestId('fit').element();
	const list = nav().getByRole('list').element();
	expect(rect(fit).width, 'the trail takes its own width').toBeGreaterThan(0);
	expect(rect(fit).width).toBeCloseTo(rect(list).width, 0);
});

test('axe finds nothing in every theme, wide and narrow, in both variants, with every kind, a status and both triggers', async () => {
	const items: BreadcrumbItem[] = [
		{ id: 'a', label: 'Workspace', href: '#a' },
		{ id: 'b', label: 'Planner', href: '#b', status: 'info', statusLabel: 'Running' },
		{ id: 'c', label: 'Researcher', onSelect: () => {} },
		{ id: 'd', label: 'Archive' },
		{ id: 'e', label: 'Test writer', onSelect: () => {}, status: 'danger', statusLabel: 'Failed' },
		{ id: 'f', label: 'Reviewer' },
		{ id: 'g', label: 'Fixer', status: 'warning', statusLabel: 'Waiting for you' }
	];
	await expectNoAxe(
		BreadcrumbHarness,
		[
			{ items, width: '600px', well: true },
			{ items, width: '320px', well: true }
		],
		{ contrast: true }
	);
});

test('in forced colors a hovered crumb has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(BreadcrumbHarness, { items: links(3) });
	const crumb = page.getByRole('link', { name: 'A', exact: true });

	await userEvent.hover(crumb);
	expect(crumb.element().matches(':hover')).toBe(true);
	expect(lines(crumb.element())).toContainEqual(line(system('Highlight')));
});

test('in forced colors the well has a 1px CanvasText edge inside its box', async (context) => {
	const system = await forcedColors(context);
	await render(BreadcrumbHarness, { items: links(3), variant: 'well' });
	const list = root().querySelector('.palta-breadcrumb-list');
	if (!list) throw new Error('the trail has no list');

	expect(outline(list)).toEqual(line(system('CanvasText')));
});
