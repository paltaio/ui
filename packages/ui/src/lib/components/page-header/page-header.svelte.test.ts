import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { currentItem } from '../breadcrumb/breadcrumb.test.utils.js';
import { slot } from '../shared.test.utils.js';
import { computed, contentBox, near, rect, resolve } from '../style.test.utils.js';
import PageHeaderHarness, { longTitle, type Part } from './PageHeaderHarness.test.svelte';
import PageHeaderScroller from './PageHeaderScroller.test.svelte';

const fades = CSS.supports('animation-timeline: scroll()');

type Dir = 'ltr' | 'rtl';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const actionBoxes = () => page.getByTestId('action').elements();
/** A start box, a two-item trail, a status badge and actions. */
const firstLine: Part[] = ['start', 'context', 'status', 'actions'];
/** The `data-slot` of every page header part, in document order. */
const slots = () =>
	[...document.querySelectorAll('[data-slot^="page-header"]')].map((node) =>
		node.getAttribute('data-slot')
	);
const content = () => contentBox(slot('page-header-content'));
/** The inline start of the header's content box, where its text lines up. */
const textEdge = (dir: Dir) => (dir === 'ltr' ? content().left : content().right);
const contentEnd = (dir: Dir) => (dir === 'ltr' ? content().right : content().left);
const inlineStart = (box: DOMRect, dir: Dir) => (dir === 'ltr' ? box.left : box.right);
const inlineEnd = (box: DOMRect, dir: Dir) => (dir === 'ltr' ? box.right : box.left);
const middle = (box: DOMRect) => box.top + box.height / 2;
/** The middle of a wide header's first line, which is 32px tall. */
const firstLineMiddle = () => content().top + 16;
const overlap = (a: DOMRect, b: DOMRect) =>
	a.left < b.right - 0.5 &&
	b.left < a.right - 0.5 &&
	a.top < b.bottom - 0.5 &&
	b.top < a.bottom - 0.5;
/** The line boxes of an element's text, top to bottom. */
function lines(node: Element) {
	const range = document.createRange();
	range.selectNodeContents(node);
	const boxes = [...range.getClientRects()].filter((box) => box.width > 0);
	return [...new Map(boxes.map((box) => [Math.round(box.top), box])).values()].sort(
		(a, b) => a.top - b.top
	);
}
/** A word of x's about `width` pixels wide in the font of `within`. */
function word(width: number, within: Element) {
	const probe = document.createElement('span');
	probe.style.cssText = 'position: absolute; white-space: nowrap';
	probe.textContent = 'x'.repeat(100);
	within.append(probe);
	const each = rect(probe).width / 100;
	probe.remove();
	return 'x'.repeat(Math.round(width / each));
}
/** The separator after the context trail's parent: the last one in the trail. */
const endSeparator = () => {
	const separators = slot('page-header-context').querySelectorAll(
		'[data-slot="breadcrumb-separator"]'
	);
	return separators[separators.length - 1] as HTMLElement;
};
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
		'page-header-start',
		'page-header-context',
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
			'page-header-title-group',
			'page-header-title'
		]);

	await rerender({ heading: 3 });
	await expect.element(page.getByRole('heading', { level: 3, name: 'Servers' })).toBeVisible();
	expect(slot('page-header-title').tagName).toBe('H3');
});

test('a trail in context ends at its parent unless it sets end, and a lineage in the description keeps its current item', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		variant: 'inline',
		width: 720,
		title: longTitle,
		parts: [...firstLine, 'description'],
		actionWidths: [64, 64, 64],
		lineage: true
	});
	const trailEnd = () => rect(currentItem(slot('page-header-context')));

	expect(trailEnd().width, "the trail's current item is hidden").toBeLessThanOrEqual(1);
	expect(trailEnd().height, "the trail's current item is hidden").toBeLessThanOrEqual(1);
	expect(
		rect(currentItem(slot('page-header-description'))).width,
		"the lineage's current item shows"
	).toBeGreaterThan(1);

	await rerender({ end: 'current' });
	await expect
		.poll(() => trailEnd().width, { message: 'end="current" shows it' })
		.toBeGreaterThan(1);
});

test('inline at 720px, the start, the trail, the truncated title and the actions center on one first line, the title right after the trail', async () => {
	await render(PageHeaderHarness, {
		variant: 'inline',
		width: 720,
		title: longTitle,
		parts: firstLine,
		actionWidths: [64, 64, 64]
	});
	const title = slot('page-header-title');
	const style = getComputedStyle(title);

	expect(title.scrollWidth, 'the title truncates').toBeGreaterThan(title.clientWidth);
	expect(style.overflowX).not.toBe('visible');
	expect(style.textOverflow).toBe('ellipsis');
	near(rect(element('badge')).width, rect(element('reference-badge')).width, 'status width');

	const center = firstLineMiddle();
	near(middle(rect(element('start'))), center, 'start');
	near(middle(rect(slot('page-header-context'))), center, 'trail');
	near(middle(lines(title)[0]), center, "title's line");
	for (const [index, box] of actionBoxes().entries()) {
		near(middle(rect(box)), center, `action ${index}`);
	}

	const separator = endSeparator();
	expect(getComputedStyle(separator).display, 'the separator after the parent shows').not.toBe(
		'none'
	);
	const gap = rect(slot('page-header-title-group')).left - rect(separator).right;
	expect(gap, 'the title group follows the separator').toBeGreaterThanOrEqual(0);
	expect(gap, 'the title group follows the separator').toBeLessThanOrEqual(5);
});

test('inline at 528px, the title group keeps 18rem and the actions wrap at the inline end beside it, in both directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		variant: 'inline',
		width: 528,
		title: longTitle,
		parts: firstLine,
		actionWidths: [64, 64, 64]
	});

	for (const dir of ['ltr', 'rtl'] as const) {
		await rerender({ dir });
		const group = rect(slot('page-header-title-group'));
		const boxes = actionBoxes().map(rect);

		expect(group.width, `${dir}: title group width`).toBeGreaterThanOrEqual(288);
		expect(
			new Set(boxes.map((box) => Math.round(box.top))).size,
			`${dir}: the actions wrap`
		).toBeGreaterThanOrEqual(2);
		for (const [index, box] of boxes.entries()) {
			expect(overlap(box, group), `${dir}: action ${index} clear of the title group`).toBe(false);
		}
		near(inlineEnd(boxes[boxes.length - 1], dir), contentEnd(dir), `${dir}: last action's end`);
	}

	await rerender({ dir: 'ltr', buttons: true });
	const buttons = slot('page-header-actions').querySelectorAll('[data-slot="button"]');
	const references = element('reference-actions').querySelectorAll('[data-slot="button"]');
	expect(buttons).toHaveLength(references.length);
	for (const [index, button] of [...buttons].entries()) {
		near(rect(button).width, rect(references[index]).width, `button ${index} width`, 0.5);
	}
});

test("inline at 32rem, a long parent's label truncates but keeps 32px, and nothing leaves the content box", async () => {
	await render(PageHeaderHarness, {
		variant: 'inline',
		width: 512,
		title: longTitle,
		parts: firstLine,
		longParent: true,
		actionWidths: [64, 64, 64]
	});

	const label = slot('page-header-context').querySelector<HTMLElement>(
		'[data-slot="breadcrumb-item"]:not([data-current]) [data-slot="breadcrumb-label"]'
	);
	if (!label) throw new Error('the trail has no parent label');
	expect(rect(label).width, "the parent's label keeps 32px").toBeGreaterThanOrEqual(32);
	expect(label.scrollWidth, "the parent's label truncates").toBeGreaterThan(label.clientWidth);
	expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
	expect(rect(slot('page-header-title-group')).width, 'title group width').toBeGreaterThanOrEqual(
		288
	);
	const box = content();
	// A plain trail pulls back by its crumbs' padding, so its first crumb's text starts at the edge.
	const pullBack = Number.parseFloat(computed('margin-left', 'var(--palta-space-1)'));
	for (const node of slot('page-header-content').querySelectorAll('*')) {
		if (node.getClientRects().length === 0) continue;
		const { left, right, top, bottom } = rect(node);
		const what = `${node.getAttribute('data-slot') ?? node.tagName}: ${left}-${right}, ${top}-${bottom}`;
		expect(
			left >= box.left - pullBack - 0.5 &&
				right <= box.right + 0.5 &&
				top >= box.top - 0.5 &&
				bottom <= box.bottom + 0.5,
			what
		).toBe(true);
	}
});

test('stacked at 600px, the start, the trail and the actions share the first line, and the title and description sit under it at the text edge', async () => {
	await render(PageHeaderHarness, {
		variant: 'stacked',
		width: 600,
		title: longTitle,
		parts: [...firstLine, 'description'],
		actionWidths: [64, 64, 64]
	});
	const title = slot('page-header-title');
	const trail = rect(slot('page-header-context'));
	const actions = rect(slot('page-header-actions'));
	const center = firstLineMiddle();

	near(middle(rect(element('start'))), center, 'start');
	near(middle(trail), center, 'trail');
	near(middle(actions), center, 'actions');
	near(actions.right, contentEnd('ltr'), "actions' inline end");
	expect(
		rect(slot('page-header-title-group')).top,
		'title row under the first line'
	).toBeGreaterThanOrEqual(trail.bottom);
	near(rect(title).left, textEdge('ltr'), "title's inline start");
	near(rect(slot('page-header-description')).left, textEdge('ltr'), "description's inline start");
	expect(title.scrollWidth, 'the title truncates').toBeGreaterThan(title.clientWidth);
	expect(getComputedStyle(endSeparator()).display, 'the separator after the parent').toBe('none');
});

test('narrow, the start, the trail and the action share the first line and the title wraps in full from the text edge, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: longTitle,
		parts: [...firstLine, 'description']
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const what = `${variant} ${dir}`;
			const title = slot('page-header-title');
			const start = middle(rect(element('start')));

			near(middle(rect(slot('page-header-context'))), start, `${what}: trail`);
			near(middle(rect(actionBoxes()[0])), start, `${what}: action`);
			const titleLines = lines(title);
			expect(titleLines.length, `${what}: the title wraps`).toBeGreaterThan(1);
			near(inlineStart(titleLines[0], dir), textEdge(dir), `${what}: title's first line`);
			near(
				inlineStart(rect(slot('page-header-description')), dir),
				textEdge(dir),
				`${what}: description`
			);
			expect(
				rect(element('badge')).top,
				`${what}: the status follows the title's last line`
			).toBeGreaterThanOrEqual(titleLines[titleLines.length - 1].top - 1);
			expect(page.getByRole('heading', { name: longTitle, exact: true }).element()).toBe(title);
		}
	}
});

test('narrow without a trail, the start keeps a column beside the title, whose lines start past it, and the description takes a line of its own from the text edge, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: longTitle,
		parts: ['start', 'status', 'actions', 'description']
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const what = `${variant} ${dir}`;
			const titleLines = lines(slot('page-header-title'));
			expect(titleLines.length, `${what}: the title wraps`).toBeGreaterThan(1);
			const [first, second] = titleLines;

			near(middle(rect(element('start'))), middle(first), `${what}: start`);
			const action = rect(actionBoxes()[0]);
			near(middle(action), middle(first), `${what}: action`);
			near(inlineEnd(action, dir), contentEnd(dir), `${what}: action's inline end`);
			const column = dir === 'ltr' ? textEdge(dir) + 40 : textEdge(dir) - 40;
			near(inlineStart(first, dir), column, `${what}: title's first line`);
			near(inlineStart(second, dir), column, `${what}: title's second line`);
			const description = rect(slot('page-header-description'));
			near(inlineStart(description, dir), textEdge(dir), `${what}: description's start`);
			near(inlineEnd(description, dir), contentEnd(dir), `${what}: description's end`);
		}
	}
});

test('narrow without a trail, one action shares the title line, and without a description the header ends at the actions, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: 'Members',
		parts: ['actions'],
		actionWidths: [72]
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const what = `${variant} ${dir}`;

			near(
				middle(rect(actionBoxes()[0])),
				middle(lines(slot('page-header-title'))[0]),
				`${what}: action`
			);
			near(content().bottom, rect(slot('page-header-actions')).bottom, `${what}: content's end`);
		}
	}
});

test('narrow without a trail, actions that leave the title less than 12rem wrap under it from the text edge, 8px from the title and the description, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: 'Members',
		parts: ['actions', 'description'],
		actionWidths: [72, 72, 72]
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const what = `${variant} ${dir}`;
			const actions = rect(slot('page-header-actions'));
			const boxes = actionBoxes().map(rect);
			const description = rect(slot('page-header-description'));

			near(actions.top, rect(slot('page-header-title-group')).bottom + 8, `${what}: actions' top`);
			near(inlineStart(boxes[0], dir), textEdge(dir), `${what}: first action's start`);
			for (const [index, box] of boxes.entries()) {
				near(box.top, boxes[0].top, `${what}: action ${index} on the first action's line`);
			}
			near(description.top, actions.bottom + 8, `${what}: description's top`);
			near(inlineStart(description, dir), textEdge(dir), `${what}: description's start`);
		}
	}
});

test('narrow without a trail, actions wrapped under a title beside a start begin at the text edge, and the start stays on the title line, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: 'Members',
		parts: ['start', 'actions'],
		actionWidths: [72, 72, 72]
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const what = `${variant} ${dir}`;
			const titleLine = lines(slot('page-header-title'))[0];

			near(middle(rect(element('start'))), middle(titleLine), `${what}: start`);
			near(
				inlineStart(rect(actionBoxes()[0]), dir),
				textEdge(dir),
				`${what}: first action's start`
			);
		}
	}
});

test('narrow without a trail, a word too wide to sit beside the action keeps one line and moves the action under it, in both variants', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		parts: ['actions'],
		actionWidths: [72]
	});

	for (const variant of ['inline', 'stacked'] as const) {
		await rerender({ variant, title: 'Members' });
		// Between the 278px left beside the action and the 358px content.
		await rerender({ title: word(318, slot('page-header-title')) });
		const group = rect(slot('page-header-title-group'));

		expect(lines(slot('page-header-title')).length, `${variant}: title lines`).toBe(1);
		expect(
			rect(actionBoxes()[0]).top,
			`${variant}: the action is under the title`
		).toBeGreaterThanOrEqual(group.bottom - 0.5);
	}
});

test('narrow without a trail, a title wider than the content breaks inside it, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: 'x'.repeat(60),
		parts: []
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const end = contentEnd(dir);
			for (const node of slot('page-header-content').querySelectorAll('*')) {
				const box = rect(node);
				const past = dir === 'ltr' ? box.right - end : end - box.left;
				expect(past, `${variant} ${dir}: ${node.getAttribute('data-slot')}`).toBeLessThanOrEqual(
					0.5
				);
			}
		}
	}
});

test('narrow with a trail, a one-word title about 260px wide followed by a status leaves no line empty and a wrapped status starts at the edge, from 280px to 400px wide in 8px steps and every width where the layout changes, in both variants', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 400,
		parts: ['context', 'status']
	});

	for (const variant of ['inline', 'stacked'] as const) {
		await rerender({ variant, width: 400, title: 'Members' });
		const title = word(260, slot('page-header-title'));
		let wrapped = 0;
		let beside = 0;
		const check = async (width: number) => {
			await rerender({ width, title });
			const what = `${variant} ${width}px`;
			const heading = slot('page-header-title');
			const leading = Number.parseFloat(getComputedStyle(heading).lineHeight);
			const titleLines = lines(heading);
			const badge = rect(element('badge'));
			const column = contentBox(slot('page-header-title-group'));

			expect(
				Math.round(rect(heading).height / leading),
				`${what}: the title's box spans only its text's lines`
			).toBe(titleLines.length);
			const wraps = badge.top >= titleLines[titleLines.length - 1].bottom - 1;
			if (wraps) {
				wrapped++;
				near(badge.left, column.left, `${what}: a status on its own line starts at the edge`);
			} else beside++;
			return `${titleLines.length} ${wraps}`;
		};
		let previous = await check(280);
		for (let width = 288; width <= 400; width += 8) {
			const layout = await check(width);
			if (layout !== previous) {
				for (let between = width - 7; between < width; between++) await check(between);
			}
			previous = layout;
		}
		expect(wrapped, `${variant}: widths where the status wraps`).toBeGreaterThan(0);
		expect(beside, `${variant}: widths where the status follows the title`).toBeGreaterThan(0);
	}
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

test('without sticky the header is static, unfilled and has no line', async () => {
	await render(PageHeaderScroller);
	const style = getComputedStyle(header());

	expect(style.position).toBe('static');
	expect(style.backgroundColor).toBe(computed('background-color', 'transparent', header()));
	expect(style.boxShadow).toBe('none');
});

test.skipIf(fades)(
	'a sticky header shows no line at the top or scrolled where scroll-driven animations are missing',
	async () => {
		await render(PageHeaderScroller, { sticky: true });

		expect(getComputedStyle(header()).boxShadow, 'at the top').toBe('none');
		scroller().scrollTop = 600;
		await expect
			.poll(() => scroller().scrollTop, { message: 'the scroller scrolled past the header' })
			.toBeGreaterThan(500);
		expect(getComputedStyle(header()).boxShadow, 'scrolled').toBe('none');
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
