import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frames, slot } from '../shared.test.utils.js';
import { computed, contentBox, near, rect, resolve } from '../style.test.utils.js';
import PageHeaderHarness, { longTitle, type Part } from './PageHeaderHarness.test.svelte';
import PageHeaderScroller from './PageHeaderScroller.test.svelte';

const fades = CSS.supports('animation-timeline: scroll()');

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const titleRow: Part[] = ['start', 'status', 'actions'];
/** The `data-slot` of every page header part, in document order. */
const slots = () =>
	[...document.querySelectorAll('[data-slot^="page-header"]')].map((node) =>
		node.getAttribute('data-slot')
	);
/** The edge of the header's content box the inline end of its rows lines up with. */
const contentEnd = (dir: 'ltr' | 'rtl') => {
	const box = contentBox(slot('page-header-content'));
	return dir === 'ltr' ? box.right : box.left;
};
const inlineEnd = (node: Element, dir: 'ltr' | 'rtl') =>
	dir === 'ltr' ? rect(node).right : rect(node).left;
/** The line boxes of an element's text, top to bottom. */
function lines(node: Element) {
	const range = document.createRange();
	range.selectNodeContents(node);
	const boxes = [...range.getClientRects()].filter((box) => box.width > 0);
	return [...new Map(boxes.map((box) => [Math.round(box.top), box])).values()].sort(
		(a, b) => a.top - b.top
	);
}
const header = () => element('header');
const scroller = () => element('scroller');
const edge = () =>
	computed('box-shadow', 'inset 0 -1px 0 var(--palta-color-border-subtle)', header());
/**
 * A computed box shadow with its color as a canvas paints it, so a color an animation serializes
 * in Oklab compares equal to the same color computed in another space.
 */
function shadow(value: string) {
	const end = value.indexOf(')') + 1;
	const context = new OffscreenCanvas(1, 1).getContext('2d');
	if (!context) throw new Error('no 2d context');
	context.fillStyle = value.slice(0, end);
	context.fillRect(0, 0, 1, 1);
	return { color: [...context.getImageData(0, 0, 1, 1).data], rest: value.slice(end).trim() };
}

test('renders a div with the title as an h1 and the given parts in reading order, and nothing for parts not given', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		parts: ['context', 'start', 'status', 'actions', 'description']
	});
	const root = slot('page-header');

	expect(root.tagName).toBe('DIV');
	expect(root.getAttribute('role')).toBeNull();
	const heading = page.getByRole('heading', { level: 1, name: 'Servers' });
	expect(heading.element()).toBe(slot('page-header-title'));
	expect(slot('page-header-description').tagName).toBe('DIV');
	expect(slots()).toEqual([
		'page-header',
		'page-header-content',
		'page-header-context',
		'page-header-row',
		'page-header-start',
		'page-header-title-group',
		'page-header-title',
		'page-header-status',
		'page-header-actions',
		'page-header-description'
	]);

	await rerender({ parts: [] });
	await expect
		.poll(slots)
		.toEqual([
			'page-header',
			'page-header-content',
			'page-header-row',
			'page-header-title-group',
			'page-header-title'
		]);

	await rerender({ heading: 3 });
	await expect.element(page.getByRole('heading', { level: 3, name: 'Servers' })).toBeVisible();
	expect(slot('page-header-title').tagName).toBe('H3');
});

test('at 600px a long title truncates on one line, the status keeps its width and the actions stay on the row', async () => {
	await render(PageHeaderHarness, { width: 600, title: longTitle, parts: titleRow });
	const title = slot('page-header-title');
	const style = getComputedStyle(title);

	expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
	expect(style.overflowX).not.toBe('visible');
	expect(style.textOverflow).toBe('ellipsis');
	near(rect(element('badge')).width, rect(element('reference-badge')).width, 'status width');
	expect(rect(element('actions')).top).toBeLessThan(rect(title).bottom);
});

test('at 520px the actions wrap to their own line at the inline end, under a title group that fills the first, in both directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 520,
		title: longTitle,
		parts: titleRow
	});

	for (const dir of ['ltr', 'rtl'] as const) {
		await rerender({ dir });
		const title = slot('page-header-title');
		const group = slot('page-header-title-group');
		const actions = element('actions');

		expect(title.scrollWidth, `${dir}: the title still truncates`).toBeGreaterThan(
			title.clientWidth
		);
		expect(rect(actions).top, `${dir}: actions under the title group`).toBeGreaterThanOrEqual(
			rect(group).bottom
		);
		near(inlineEnd(actions, dir), contentEnd(dir), `${dir}: actions' inline end`);
		near(inlineEnd(group, dir), contentEnd(dir), `${dir}: title group's inline end`);
		expect(rect(group).width, `${dir}: title group width`).toBeGreaterThanOrEqual(256);
	}
});

test('at 320px the title wraps beside the start, centered on its first line, with the actions on a row under it', async () => {
	await render(PageHeaderHarness, { width: 320, title: longTitle, parts: titleRow });
	const title = slot('page-header-title');
	const actions = element('actions');
	const start = rect(element('start'));
	const [first, ...rest] = lines(title);

	expect(rest.length, 'the title wraps').toBeGreaterThan(0);
	near(start.top + start.height / 2, first.top + first.height / 2, 'start center');
	expect(rect(actions).top).toBeGreaterThanOrEqual(rect(title).bottom);
	near(inlineEnd(actions, 'ltr'), contentEnd('ltr'), "actions' inline end");
});

test('sticky keeps the header at the top of its scroller, filled with the canvas color, at z-index 2', async () => {
	await render(PageHeaderScroller, { sticky: true });
	const style = getComputedStyle(header());

	expect(style.position).toBe('sticky');
	expect(style.top).toBe('0px');
	expect(style.zIndex).toBe('2');
	expect(style.backgroundColor).toBe(resolve('var(--palta-color-surface-canvas)', header()));

	const top = rect(scroller()).top;
	scroller().scrollTop = 600;
	await expect
		.poll(() => scroller().scrollTop, { message: 'the scroller scrolled past the header' })
		.toBeGreaterThan(500);
	await expect.poll(() => Math.abs(rect(header()).top - top)).toBeLessThanOrEqual(1);
});

test('--palta-page-header-surface sets the sticky fill', async () => {
	await render(PageHeaderScroller, {
		sticky: true,
		surface: 'var(--palta-color-surface-card)'
	});
	const card = resolve('var(--palta-color-surface-card)', header());

	expect(card).not.toBe(resolve('var(--palta-color-surface-canvas)', header()));
	expect(getComputedStyle(header()).backgroundColor).toBe(card);
});

test('without sticky or divider the header is static, unfilled and has no line', async () => {
	await render(PageHeaderScroller);
	const style = getComputedStyle(header());

	expect(style.position).toBe('static');
	expect(style.backgroundColor).toBe(computed('background-color', 'transparent', header()));
	expect(style.boxShadow).toBe('none');
});

test('divider draws a 1px subtle line inside the bottom edge', async () => {
	await render(PageHeaderScroller, { divider: true });

	expect(getComputedStyle(header()).boxShadow).toBe(edge());
});

test.skipIf(fades)(
	'sticky alone shows the line at rest where scroll-driven animations are missing',
	async () => {
		await render(PageHeaderScroller, { sticky: true });

		expect(getComputedStyle(header()).boxShadow).toBe(edge());
	}
);

test.runIf(fades)(
	'the sticky line is hidden at the top of the scroller and shows once it has scrolled',
	async () => {
		await render(PageHeaderScroller, { sticky: true });
		const painted = () => shadow(getComputedStyle(header()).boxShadow);
		const hidden = shadow(computed('box-shadow', 'inset 0 -1px 0 transparent', header()));

		await expect.poll(painted).toEqual(hidden);
		scroller().scrollTop = 600;
		await expect.poll(painted).toEqual(shadow(edge()));
	}
);

test.runIf(fades)('divider keeps the sticky line shown at the top of the scroller', async () => {
	await render(PageHeaderScroller, { sticky: true, divider: true });
	await frames(3);

	expect(getComputedStyle(header()).boxShadow).toBe(edge());
});
