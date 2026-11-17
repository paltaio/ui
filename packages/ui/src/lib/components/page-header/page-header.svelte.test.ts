import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { currentItem } from '../breadcrumb/breadcrumb.test.utils.js';
import { messageNode, slot, start, tab } from '../shared.test.utils.js';
import { computed, contentBox, near, rect, resolve, ringBox } from '../style.test.utils.js';
import PageHeaderHarness, { longTitle, type Part } from './PageHeaderHarness.test.svelte';
import PageHeaderScroller from './PageHeaderScroller.test.svelte';

const fades = CSS.supports('animation-timeline: scroll()');

type Dir = 'ltr' | 'rtl';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const actionBoxes = () => page.getByTestId('action').elements();
/** A start box, a two-item trail, a status badge and actions. */
const firstLine: Part[] = ['start', 'context', 'status', 'actions'];
/** The `data-slot` of every page header part, in document order, without the space spans. */
const slots = () =>
	[
		...document.querySelectorAll('[data-slot^="page-header"]:not([data-slot="page-header-space"])')
	].map((node) => node.getAttribute('data-slot'));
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
/**
 * The title group's child elements by their `data-slot`, a space span as `space for <part>` when
 * it holds one space and nothing else.
 */
const titleGroupNodes = () =>
	[...slot('page-header-title-group').children].map((node) => {
		const name = node.getAttribute('data-slot') ?? node.tagName;
		if (name !== 'page-header-space') return name;
		const text = node.textContent === ' ' ? '' : ` holding "${node.textContent}"`;
		return `space for ${node.getAttribute('data-for')}${text}`;
	});
/** The tab row's `nav`. */
const tabRow = () => {
	const nav = slot('page-header-tabs').querySelector('nav');
	if (!nav) throw new Error('the tab row holds no nav');
	return nav;
};
const firstTabLabel = () => {
	const label = tabRow().querySelector('[data-slot="nav-tabs-label"]');
	if (!label) throw new Error('the tab row has no label');
	return label;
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

test('renders a div with the title as an h1 and the given parts in reading order, a space between the parts of the title group, and nothing for parts not given', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		parts: ['context', 'start', 'status', 'help', 'caption', 'actions', 'tabs', 'description'],
		summary: 'short'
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
		'page-header-help',
		'page-header-status',
		'page-header-caption',
		'page-header-actions',
		'page-header-summary',
		'page-header-tabs',
		'page-header-description'
	]);
	expect(titleGroupNodes()).toEqual([
		'page-header-title',
		'space for help',
		'page-header-help',
		'space for status',
		'page-header-status',
		'space for caption',
		'page-header-caption'
	]);

	await rerender({ parts: ['status'], summary: undefined });
	await expect
		.poll(titleGroupNodes)
		.toEqual(['page-header-title', 'space for status', 'page-header-status']);

	await rerender({ parts: [] });
	await expect
		.poll(slots)
		.toEqual([
			'page-header',
			'page-header-content',
			'page-header-title-group',
			'page-header-title'
		]);
	expect(titleGroupNodes(), 'no space after a title with nothing after it').toEqual([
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

test('narrow with a trail, the start and the trail share the first line, the title wraps in full from the text edge, and the actions wrap on a row 8px under it without leaving the content box, in both variants and directions', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 390,
		title: longTitle,
		parts: [...firstLine, 'description'],
		actionWidths: [72, 72, 72, 72, 72]
	});

	for (const variant of ['inline', 'stacked'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir });
			const what = `${variant} ${dir}`;
			const title = slot('page-header-title');
			const start = middle(rect(element('start')));
			const trail = rect(slot('page-header-context'));

			near(middle(trail), start, `${what}: trail`);
			near(inlineEnd(trail, dir), contentEnd(dir), `${what}: the trail reaches the content edge`);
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

			const boxes = actionBoxes().map(rect);
			near(
				boxes[0].top,
				rect(slot('page-header-title-group')).bottom + 8,
				`${what}: the actions' row is 8px under the title`
			);
			near(inlineStart(boxes[0], dir), textEdge(dir), `${what}: first action's start`);
			expect(
				new Set(boxes.map((box) => Math.round(box.top))).size,
				`${what}: the actions wrap onto two lines`
			).toBe(2);
			const end = contentEnd(dir);
			for (const node of slot('page-header-content').querySelectorAll('*')) {
				if (node.getClientRects().length === 0) continue;
				const box = rect(node);
				const past = dir === 'ltr' ? box.right - end : end - box.left;
				expect(
					past,
					`${what}: ${node.getAttribute('data-slot') ?? node.tagName}`
				).toBeLessThanOrEqual(0.5);
			}
			const root = slot('page-header');
			expect(root.scrollWidth, `${what}: nothing scrolls sideways`).toBe(root.clientWidth);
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

test('the tab row spans the header, starts its first label on the text edge, and is the bottom of a header without a description, wide and narrow, in both variants and directions, with a trail, a start or neither', async () => {
	const { rerender } = await render(PageHeaderHarness, { parts: ['tabs'] });

	for (const width of [1000, 390]) {
		for (const variant of ['stacked', 'inline'] as const) {
			for (const before of ['none', 'context', 'start'] as const) {
				for (const dir of ['ltr', 'rtl'] as const) {
					await rerender({
						width,
						variant,
						dir,
						parts: before === 'none' ? ['tabs'] : [before, 'tabs']
					});
					const what = `${width}px ${variant} ${before} ${dir}`;
					const root = rect(slot('page-header'));
					const row = rect(slot('page-header-tabs'));

					near(row.left, root.left, `${what}: the row's left edge`, 0.5);
					near(row.right, root.right, `${what}: the row's right edge`, 0.5);
					near(
						inlineStart(rect(firstTabLabel()), dir),
						textEdge(dir),
						`${what}: the first label on the text edge`
					);
					near(root.bottom, rect(tabRow()).bottom, `${what}: the header ends at the row`, 0.5);
				}
			}
		}
	}
});

test('wide, the tab row stays put as the title, the description, help, the status, the caption, the actions, the start and the summary text change, in stacked with and without a trail and in inline with a trail', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 1000,
		summary: 'short',
		actionHeight: 32
	});
	const cases = [
		{ variant: 'stacked', trail: true, actionWidths: [64, 64, 64] },
		{ variant: 'stacked', trail: false, actionWidths: [64, 64, 64] },
		{ variant: 'inline', trail: true, actionWidths: [64] }
	] as const;

	for (const { variant, trail, actionWidths } of cases) {
		const parts: Part[] = trail ? ['context', 'tabs'] : ['tabs'];
		await rerender({
			variant,
			parts,
			actionWidths: [...actionWidths],
			title: 'Servers',
			summary: 'short',
			descriptionLines: 1
		});
		const what = `${variant}${trail ? ' with a trail' : ''}`;
		const top = rect(tabRow()).top;
		const stays = (change: string) =>
			near(rect(tabRow()).top, top, `${what}, ${change}: the tab row's top`, 0.5);

		await rerender({ title: longTitle });
		stays('a long title');
		await rerender({ parts: [...parts, 'description'], descriptionLines: 3 });
		stays('a three-line description');
		for (const part of ['help', 'status', 'caption', 'actions', 'start'] as const) {
			parts.push(part);
			await rerender({ parts: [...parts, 'description'] });
			stays(`with ${part}`);
		}
		await rerender({ summary: 'empty' });
		expect(lines(slot('page-header-summary')), `${what}: the summary is empty`).toEqual([]);
		stays('an empty summary');
		await rerender({ summary: 'long' });
		stays('a long summary');
	}
});

test('narrow, the tab row stays put as the description, the summary text, help and a status that fits change, in both variants, with and without a trail', async () => {
	const { rerender } = await render(PageHeaderHarness, { width: 390, title: 'Members' });

	for (const variant of ['stacked', 'inline'] as const) {
		for (const trail of [false, true]) {
			const parts: Part[] = trail ? ['context', 'tabs'] : ['tabs'];
			await rerender({ variant, parts, summary: 'short', descriptionLines: 1 });
			const what = `${variant}${trail ? ' with a trail' : ''}`;
			const top = rect(tabRow()).top;
			const stays = (change: string) =>
				near(rect(tabRow()).top, top, `${what}, ${change}: the tab row's top`, 0.5);

			await rerender({ parts: [...parts, 'description'], descriptionLines: 2 });
			stays('a two-line description');
			await rerender({ summary: 'empty' });
			stays('an empty summary');
			await rerender({ summary: 'long' });
			stays('a long summary');
			await rerender({ parts: [...parts, 'help'], summary: 'short' });
			stays('with help');
			await rerender({ parts: [...parts, 'help', 'status'] });
			stays('with help and a status');
		}
	}
});

test('narrow without a trail, the tab row stays put as one or two short actions come and go beside the title, with and without a summary, in both variants', async () => {
	const { rerender } = await render(PageHeaderHarness, { width: 390, title: 'Members' });

	for (const variant of ['stacked', 'inline'] as const) {
		for (const summary of [undefined, 'short'] as const) {
			await rerender({ variant, summary, parts: ['help', 'tabs'] });
			const what = `${variant}${summary ? ' with a summary' : ''}`;
			const top = rect(tabRow()).top;

			for (const actionWidths of [[72], [64, 64]]) {
				await rerender({ parts: ['help', 'actions', 'tabs'], actionWidths });
				const title = middle(lines(slot('page-header-title'))[0]);
				for (const [index, box] of actionBoxes().entries()) {
					near(
						middle(rect(box)),
						title,
						`${what}, ${actionWidths}: action ${index} beside the title`
					);
				}
				near(rect(tabRow()).top, top, `${what}, actions ${actionWidths}: the tab row's top`, 0.5);
			}
		}
	}
});

test('in a stacked header with a one-line title the tab row is 56px, 86px with a trail and 110px with a trail and a summary under the top when wide, 48px, 76px and 100px when narrow', async () => {
	const { rerender } = await render(PageHeaderHarness, { variant: 'stacked', parts: ['tabs'] });
	const cases = [
		{ width: 1000, trail: false, summary: undefined, top: 56 },
		{ width: 1000, trail: true, summary: undefined, top: 86 },
		{ width: 1000, trail: true, summary: 'short', top: 110 },
		{ width: 390, trail: false, summary: undefined, top: 48 },
		{ width: 390, trail: true, summary: undefined, top: 76 },
		{ width: 390, trail: true, summary: 'short', top: 100 }
	] as const;

	for (const { width, trail, summary, top } of cases) {
		await rerender({ width, summary, parts: trail ? ['context', 'tabs'] : ['tabs'] });
		const what = `${width}px${trail ? ', a trail' : ''}${summary ? ', a summary' : ''}`;

		near(rect(tabRow()).top - rect(slot('page-header-content')).top, top, `${what}: tab row`);
	}
});

test('the summary keeps one line and cuts a long sentence with an ellipsis, wide and narrow, and the focus ring of a link in it shows whole', async () => {
	const { rerender } = await render(PageHeaderHarness, { parts: ['tabs'], summary: 'long' });
	const summary = () => slot('page-header-summary');

	for (const width of [1000, 390]) {
		await rerender({ width });
		expect(lines(summary()), `${width}px: one line`).toHaveLength(1);
		expect(getComputedStyle(summary()).textOverflow, `${width}px`).toBe('ellipsis');
		expect(summary().scrollWidth, `${width}px: the sentence is cut`).toBeGreaterThan(
			summary().clientWidth
		);
	}

	await rerender({ width: 1000, summary: 'link' });
	const link = page.getByRole('link', { name: '4 sessions' });
	await tab(link);
	expect(getComputedStyle(link.element()).outlineStyle, 'the link shows a ring').not.toBe('none');
	const ring = ringBox(link.element());
	const clip = contentBox(summary());
	const style = getComputedStyle(summary());
	const padding = (side: 'Top' | 'Right' | 'Bottom' | 'Left') =>
		Number.parseFloat(style[`padding${side}`]);
	expect(ring.left, 'ring left').toBeGreaterThanOrEqual(clip.left - padding('Left') - 0.5);
	expect(ring.right, 'ring right').toBeLessThanOrEqual(clip.right + padding('Right') + 0.5);
	expect(ring.top, 'ring top').toBeGreaterThanOrEqual(clip.top - padding('Top') - 0.5);
	expect(ring.bottom, 'ring bottom').toBeLessThanOrEqual(clip.bottom + padding('Bottom') + 0.5);
});

test('narrow with a trail, help, the status and the caption follow the title, a part that starts a line starts at the text edge, and no part changes the height of a line, from 300px to 400px wide in 8px steps, in both variants', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		width: 400,
		title: 'Members',
		parts: ['context', 'help', 'status', 'caption']
	});
	const names = ['help', 'status', 'caption'] as const;

	for (const variant of ['inline', 'stacked'] as const) {
		const onTitleLine = new Set<string>();
		const startsLine = new Set<string>();
		for (let width = 300; width <= 400; width += 8) {
			await rerender({ variant, width });
			const what = `${variant} ${width}px`;
			const heading = slot('page-header-title');
			const leading = Number.parseFloat(getComputedStyle(heading).lineHeight);
			const titleLines = lines(heading);
			// A part starts a line when its top is more than half a leading below the top of what
			// comes before it: the title's last line box, or the part before it.
			let previousTop = titleLines[titleLines.length - 1].top;
			let count = titleLines.length;

			for (const name of names) {
				const box = rect(slot(`page-header-${name}`));
				if (box.top > previousTop + leading / 2) {
					count++;
					startsLine.add(name);
					near(box.left, textEdge('ltr'), `${what}: ${name} starts a line at the text edge`);
				} else if (count === titleLines.length) {
					onTitleLine.add(name);
				}
				previousTop = box.top;
			}
			near(
				rect(slot('page-header-title-group')).height,
				count * leading + (32 - leading),
				`${what}: title group of ${count} lines`
			);
		}
		expect(
			names.filter((name) => onTitleLine.has(name) && startsLine.has(name)),
			`${variant}: a part that follows the title at some widths and starts a line at others`
		).not.toEqual([]);
	}
});

test('the copy button in the caption shows at rest, with the pointer away and focus outside the header, wide and narrow', async () => {
	const { rerender } = await render(PageHeaderHarness, {
		parts: ['help', 'status', 'caption']
	});
	const copy = page.getByRole('button', { name: 'Copy server ID' });

	for (const width of [1000, 390]) {
		await rerender({ width });
		// The pointer and focus on the Start field, outside the header.
		await start().click();
		const root = slot('page-header');
		const button = copy.element();

		expect(getComputedStyle(button).visibility, `${width}px`).toBe('visible');
		for (let node: Element | null = button; node && node !== root; node = node.parentElement) {
			expect(
				getComputedStyle(node).opacity,
				`${width}px: ${node.getAttribute('data-slot') ?? node.tagName}`
			).toBe('1');
		}
	}
});

test("the focus rings of the help trigger and the caption's copy button clear the title's text and the caption's text, wide and narrow, in both variants", async () => {
	const { rerender } = await render(PageHeaderHarness, { parts: ['help', 'caption'] });
	const help = page.getByRole('button', { name: 'Help', exact: true });
	const copy = page.getByRole('button', { name: 'Copy server ID' });
	const clear = (ring: ReturnType<typeof ringBox>, box: DOMRect, what: string) =>
		expect
			.soft(
				overlap(
					new DOMRect(ring.left, ring.top, ring.right - ring.left, ring.bottom - ring.top),
					box
				),
				`${what}: ring ${ring.left}-${ring.right}, text ${box.left}-${box.right}`
			)
			.toBe(false);

	for (const width of [1000, 390]) {
		for (const variant of ['stacked', 'inline'] as const) {
			await rerender({ width, variant });
			const what = `${width}px ${variant}`;
			const titleLines = lines(slot('page-header-title'));
			const title = titleLines[titleLines.length - 1];
			const id = messageNode(slot('page-header-caption'));
			if (!id) throw new Error('the caption has no text');
			const range = document.createRange();
			range.selectNodeContents(id);
			const idBox = range.getBoundingClientRect();

			await tab(help);
			expect(help.element().matches(':focus-visible'), `${what}: help focus-visible`).toBe(true);
			clear(ringBox(help.element()), title, `${what}: help ring and the title`);
			await userEvent.tab();
			await expect.element(copy).toHaveFocus();
			expect(copy.element().matches(':focus-visible'), `${what}: copy focus-visible`).toBe(true);
			clear(ringBox(copy.element()), idBox, `${what}: copy ring and the caption text`);
		}
	}
});

test("the help trigger's icon is 11px after the title's last line box, narrow as wide, in both variants and directions", async () => {
	const { rerender } = await render(PageHeaderHarness, { parts: ['help'] });
	const gap = (dir: Dir) => {
		const titleLines = lines(slot('page-header-title'));
		const last = titleLines[titleLines.length - 1];
		const icon = slot('page-header-help').querySelector('svg');
		if (!icon) throw new Error('the help trigger has no icon');
		return dir === 'ltr' ? rect(icon).left - last.right : last.left - rect(icon).right;
	};

	for (const variant of ['stacked', 'inline'] as const) {
		for (const dir of ['ltr', 'rtl'] as const) {
			await rerender({ variant, dir, width: 1000 });
			const wide = gap(dir);
			near(wide, 11, `${variant} ${dir}: the gap wide`);
			await rerender({ width: 390 });
			near(gap(dir), wide, `${variant} ${dir}: the gap narrow and wide`);
		}
	}
});

test('with tabs, the description sits 12px under the tab row at the text edge, wide and narrow, in both variants, with and without a trail', async () => {
	const { rerender } = await render(PageHeaderHarness, { parts: ['tabs', 'description'] });

	for (const width of [1000, 390]) {
		for (const variant of ['stacked', 'inline'] as const) {
			for (const trail of [false, true]) {
				await rerender({
					width,
					variant,
					parts: trail ? ['context', 'tabs', 'description'] : ['tabs', 'description']
				});
				const what = `${width}px ${variant}${trail ? ' with a trail' : ''}`;
				const description = rect(slot('page-header-description'));

				near(description.top, rect(tabRow()).bottom + 12, `${what}: description's top`);
				near(description.left, textEdge('ltr'), `${what}: description's start`);
			}
		}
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
