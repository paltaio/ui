import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { NavTabsBarItem, NavTabsItem } from '#lib';
import { defaultMessages } from '../../config/messages.js';
import { formatCount } from '../../format/count.js';
import { iconActivity, iconBot, iconHome, iconList, iconUser } from '../../icons/index.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { named, parkMouse, tab } from '../shared.test.utils.js';
import { near, px, rect, resolve } from '../style.test.utils.js';
import NavTabsBarHarness from './NavTabsBarHarness.test.svelte';
import NavTabsHarness from './NavTabsHarness.test.svelte';

const nav = () => page.getByRole('navigation');
const root = () => page.getByTestId('root').element() as HTMLElement;
const link = (name: string) => page.getByRole('link', { name, exact: true });
const linkElements = () => nav().getByRole('link').elements() as HTMLAnchorElement[];
const parts = (name: string, within: ParentNode) => [
	...within.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)
];

// The second href starts with the first, as a page below a section does.
const items: NavTabsItem[] = [
	{ href: '/files', label: 'Files' },
	{ href: '/files/shared', label: 'Shared' },
	{ href: '/activity', label: 'Activity' }
];

const longLabel = 'Every report the team filed this quarter';
const longItems: NavTabsItem[] = [
	{ href: '/reports', label: longLabel },
	{ href: '/files', label: 'Files' }
];

const counted: NavTabsItem[] = [
	{ href: '#overview', label: 'Overview' },
	{ href: '#runs', label: 'Runs', count: 12 },
	{ href: '#sessions', label: 'Sessions', count: 3, markLabel: '3 open' },
	{ href: '#logs', label: 'Logs', dot: true },
	{ href: '#webhooks', label: 'Webhooks', count: 1204 }
];

/** The link to `href` in the row. */
function linkTo(href: string) {
	const a = root().querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
	if (!a) throw new Error(`no link to ${href}`);
	return a;
}

/** The count or dot after a link's label, or null while it shows neither. */
const markOf = (a: Element) => a.querySelector<HTMLElement>('[data-slot="nav-tabs-mark"]');

/** The elements that carry `aria-current`, as `tag value text`. */
const marked = () =>
	[...document.querySelectorAll('[aria-current]')].map(
		(el) => `${el.tagName} ${el.getAttribute('aria-current')} ${el.textContent?.trim()}`
	);

/** A color painted over others, top last, as RGB bytes. */
function painted(...colors: string[]) {
	const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
	if (!context) throw new Error('no 2d context');
	for (const color of colors) {
		context.fillStyle = color;
		context.fillRect(0, 0, 1, 1);
	}
	return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}

/**
 * A screenshot of the nav, read near its bottom edge: which of `colors` the pixel at viewport `x`,
 * `up` CSS pixels above the bottom edge (0 is the last row), is closest to.
 */
async function bottomOf(element: HTMLElement, colors: Record<string, number[]>) {
	const base64 = await page.screenshot({ element, save: false });
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
	const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
	if (!context) throw new Error('no 2d context');
	context.drawImage(bitmap, 0, 0);
	const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
	const box = rect(element);
	const scale = width / box.width;
	return (x: number, up: number) => {
		const column = Math.floor((x - box.left) * scale);
		const row = height - 1 - Math.floor((up + 0.5) * scale);
		const i = (row * width + column) * 4;
		const pixel = [data[i], data[i + 1], data[i + 2]];
		const distance = (color: number[]) =>
			Math.max(...color.map((channel, index) => Math.abs(channel - pixel[index])));
		const [name, color] = Object.entries(colors).sort(
			([, a], [, b]) => distance(a) - distance(b)
		)[0];
		return distance(color) <= 32 ? name : `rgb(${pixel.join(', ')})`;
	};
}

afterEach(async () => {
	await parkMouse();
});

test('a navigation landmark named by label holds one list of the links, in item order, with their hrefs and texts', async () => {
	const { rerender } = await render(NavTabsHarness, { items, label: 'Project' });

	await expect.element(nav()).toHaveAccessibleName('Project');
	expect(root().tagName).toBe('NAV');
	expect(root().dataset.slot).toBe('nav-tabs');
	expect(root().classList.contains('extra')).toBe(true);
	await expect.element(page.getByTestId('ref')).toHaveTextContent('NAV');

	const lists = nav().getByRole('list').elements();
	expect(lists).toHaveLength(1);
	const [list] = lists;
	expect(list.getAttribute('role')).toBe('list');
	expect(list.dataset.slot).toBe('nav-tabs-list');

	const links = linkElements();
	expect(links.map((a) => [a.textContent?.trim(), a.getAttribute('href')])).toEqual(
		items.map((item) => [item.label, item.href])
	);
	for (const a of links) {
		expect(a.dataset.slot).toBe('nav-tabs-link');
		expect(a.parentElement?.dataset.slot).toBe('nav-tabs-item');
		expect(a.parentElement?.parentElement).toBe(list);
		expect(parts('nav-tabs-label', a)).toHaveLength(1);
	}
	expect(
		document.querySelectorAll('[role="tab"], [role="tablist"], [role="tabpanel"], [aria-selected]')
	).toHaveLength(0);

	await rerender({ items: [] });
	await expect.poll(() => page.getByRole('navigation').query()).toBeNull();
});

test('aria-current="page" is on the one link whose href equals current, follows current, and is on none without a match', async () => {
	const { rerender } = await render(NavTabsHarness, { items, current: '/files/shared' });

	expect(marked()).toEqual(['A page Shared']);

	await rerender({ current: '/activity' });
	await expect.poll(marked).toEqual(['A page Activity']);

	await rerender({ current: '/settings' });
	await expect.poll(marked).toEqual([]);

	await rerender({ current: '/files' });
	await expect.poll(marked).toEqual(['A page Files']);

	await rerender({ current: undefined });
	await expect.poll(marked).toEqual([]);
});

test('links are 32px tall, with idle text in the secondary color and the current link in the primary', async () => {
	await render(NavTabsHarness, { items, current: '/files/shared' });

	const links = linkElements();
	for (const a of links) near(rect(a).height, 32, `${a.textContent} height`, 0.5);
	const [files, shared] = links;
	expect(getComputedStyle(files).color).toBe(
		resolve('var(--palta-color-content-secondary)', files)
	);
	expect(getComputedStyle(shared).color).toBe(
		resolve('var(--palta-color-content-primary)', shared)
	);
});

test('the current link draws a 2px accent line along its own bottom edge, over the 1px rule that spans the nav', async () => {
	await render(NavTabsHarness, { items, current: '/files' });

	const surface = getComputedStyle(root().parentElement!).backgroundColor;
	const colors = {
		surface: painted(surface),
		line: painted(surface, resolve('var(--palta-color-accent)', root())),
		rule: painted(surface, resolve('var(--palta-color-border-default)', root()))
	};
	const [files, shared, activity] = linkElements();
	const navBox = rect(root());
	const center = (a: Element) => (rect(a).left + rect(a).right) / 2;

	const at = await bottomOf(root(), colors);
	const filesBox = rect(files);
	expect(
		[at(center(files), 0), at(center(files), 1), at(center(files), 2)],
		'under the current link'
	).toEqual(['line', 'line', 'surface']);
	expect(
		[at(filesBox.left + 1.5, 0), at(filesBox.right - 1.5, 0)],
		'the line reaches both ends of the link'
	).toEqual(['line', 'line']);
	expect(
		[at(rect(shared).left + 1.5, 0), at(rect(shared).left + 1.5, 1)],
		'the line stops at the link'
	).toEqual(['rule', 'surface']);
	expect(
		[at(center(activity), 0), at(center(activity), 1)],
		'under an idle link, the rule only'
	).toEqual(['rule', 'surface']);
	expect(at(navBox.right - 1.5, 0), 'the rule reaches the end of the nav').toBe('rule');
});

test('--palta-nav-tabs-inset moves the links in from the start', async () => {
	await render(NavTabsHarness, { items, inset: '8px' });

	const [files] = linkElements();
	near(rect(files).left, rect(root()).left + 8, 'the first link starts 8px in', 0.5);
});

test('Tab and Shift+Tab go through the links in order and then leave the row; arrow keys, Home and End leave focus where it is', async () => {
	await render(NavTabsHarness, { items, current: '/files/shared' });
	/** The name of each field or link focus reaches, one key at a time. */
	const press = async (key: string, times: number) => {
		const reached: (string | null)[] = [];
		for (let i = 0; i < times; i++) {
			await userEvent.keyboard(key);
			const element = document.activeElement;
			reached.push(element?.getAttribute('aria-label') ?? element?.textContent?.trim() ?? null);
		}
		return reached;
	};

	await tab(link('Files'));
	expect(await press('{Tab}', 3)).toEqual(['Shared', 'Activity', 'End']);
	expect(await press('{Shift>}{Tab}{/Shift}', 2)).toEqual(['Activity', 'Shared']);
	for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
		expect(await press(`{${key}}`, 1), key).toEqual(['Shared']);
	}
});

test("the focus ring's box lies inside the link and clear of its line, and a click shows none", async () => {
	await render(NavTabsHarness, { items, current: '/files' });
	const [files, shared] = linkElements();

	await tab(link('Files'));
	expect(getComputedStyle(files).outlineStyle, 'the link draws no outline over its line').toBe(
		'none'
	);
	const ring = getComputedStyle(files, '::before');

	const px = (value: string) => Number.parseFloat(value);
	const box = rect(files);
	// An outline that does not paint still computes its default width.
	const width = ring.outlineStyle === 'none' ? 0 : px(ring.outlineWidth);
	const out = px(ring.outlineOffset) + width;
	const ringBox = {
		left: box.left + px(ring.left) - out,
		right: box.right - px(ring.right) + out,
		top: box.top + px(ring.top) - out,
		bottom: box.bottom - px(ring.bottom) + out
	};
	expect(ringBox.left, 'start').toBeGreaterThanOrEqual(box.left - 0.5);
	expect(ringBox.right, 'end').toBeLessThanOrEqual(box.right + 0.5);
	expect(ringBox.top, 'top').toBeGreaterThanOrEqual(box.top - 0.5);
	const lineTop = box.bottom - 2;
	expect(ringBox.bottom, 'a pixel or more above the line').toBeLessThanOrEqual(lineTop - 1);

	await link('Shared').click();
	expect(getComputedStyle(shared, '::before').outlineStyle, 'after a click').toBe('none');
});

test('a label wider than the row is cut with an ellipsis on one line inside the nav, and its link keeps the full name', async () => {
	await render(NavTabsHarness, { width: '160px', items: longItems, current: '/reports' });

	const a = link(longLabel);
	await expect.element(a).toHaveAccessibleName(longLabel);
	const [label] = parts('nav-tabs-label', a.element());
	const style = getComputedStyle(label);
	expect(style.textOverflow).toBe('ellipsis');
	expect(style.overflowX, 'the label clips its text').not.toBe('visible');
	expect(label.scrollWidth, 'the text is longer than the label').toBeGreaterThan(label.clientWidth);

	const range = document.createRange();
	range.selectNodeContents(label);
	const tops = new Set([...range.getClientRects()].map((box) => Math.round(box.top)));
	expect(tops.size, 'one line').toBe(1);

	const navBox = rect(root());
	for (const element of [a.element(), label]) {
		const box = rect(element);
		expect(box.left, element.tagName).toBeGreaterThanOrEqual(navBox.left - 0.5);
		expect(box.right, element.tagName).toBeLessThanOrEqual(navBox.right + 0.5);
	}
});

test('axe finds nothing in every theme, contrast included, with a current link and with a cut label', async () => {
	await expectNoAxe(
		NavTabsHarness,
		[
			{ items, current: '/files/shared' },
			{ items: longItems, width: '160px', current: '/reports' }
		],
		{ contrast: true }
	);
});

test('a count or a dot is read after the label: the real number, or the mark label', async () => {
	await render(NavTabsHarness, { items: counted, current: '#runs' });
	const over = defaultMessages.countOver.replace('{count}', formatCount(99, 'en'));
	// The text the count shows, or null for a dot; undefined for no mark.
	const cases = [
		['#overview', 'Overview', undefined],
		['#runs', named('Runs', formatCount(12, 'en')), formatCount(12, 'en')],
		['#sessions', named('Sessions', '3 open'), formatCount(3, 'en')],
		['#logs', named('Logs', defaultMessages.tabDot), null],
		['#webhooks', named('Webhooks', formatCount(1204, 'en')), over]
	] as const;

	for (const [href, name, shown] of cases) {
		const a = linkTo(href);
		await expect.element(page.elementLocator(a)).toHaveAccessibleName(name);
		const mark = markOf(a);
		expect(mark === null, href).toBe(shown === undefined);
		if (shown === undefined) continue;
		const count = mark?.querySelector('[data-slot="count-badge"]');
		expect(count?.textContent ?? null, href).toBe(shown);
		expect(mark?.querySelector('[data-slot="count-dot"]') != null, href).toBe(shown === null);
	}
});

test('links with a count or a dot stay 32px tall, with the mark inside the link on its middle', async () => {
	await render(NavTabsHarness, { items: counted, current: '#runs' });

	for (const a of linkElements()) {
		const box = rect(a);
		const href = a.getAttribute('href') ?? '';
		near(box.height, 32, `${href} height`, 0.5);
		const mark = markOf(a);
		if (href === '#overview') continue;
		expect(mark, href).not.toBeNull();
		const inner = rect(mark!);
		expect(inner.height, href).toBeGreaterThan(0);
		expect(inner.left, href).toBeGreaterThanOrEqual(box.left - 0.5);
		expect(inner.right, href).toBeLessThanOrEqual(box.right + 0.5);
		expect(inner.top, href).toBeGreaterThanOrEqual(box.top - 0.5);
		expect(inner.bottom, href).toBeLessThanOrEqual(box.bottom + 0.5);
		near(inner.top + inner.height / 2, box.top + box.height / 2, `${href} middle`, 0.5);
	}
});

test('in a 240px row a long label is cut and its count shows whole inside the link, on the label line', async () => {
	const long = 'Deploy log for web-01 in eu-west, region';
	await render(NavTabsHarness, {
		width: '240px',
		items: [{ href: '#log', label: long, count: 12 }],
		current: '#log'
	});
	const a = linkTo('#log');
	const [label] = parts('nav-tabs-label', a);
	expect(label.scrollWidth, 'the label is cut').toBeGreaterThan(label.clientWidth);

	const mark = markOf(a);
	expect(mark).not.toBeNull();
	const count = mark!.querySelector<HTMLElement>('[data-slot="count-badge"]');
	expect(count?.textContent).toBe(formatCount(12, 'en'));
	for (const part of [mark!, count!]) {
		expect(part.scrollWidth, part.dataset.slot).toBe(part.clientWidth);
	}
	const box = rect(a);
	const inner = rect(mark!);
	const line = rect(label);
	expect(inner.left, 'after the label').toBeGreaterThanOrEqual(line.right - 0.5);
	expect(inner.right, 'inside the link').toBeLessThanOrEqual(box.right + 0.5);
	expect(inner.top, 'on the label line').toBeLessThan(line.bottom);
	expect(inner.bottom, 'on the label line').toBeGreaterThan(line.top);
});

test('axe finds nothing in every theme, contrast included, with counts and dots on idle and current links', async () => {
	await expectNoAxe(NavTabsHarness, [{ items: counted, current: '#runs' }], {
		contrast: true,
		prepare: () => {
			expect(markOf(linkTo('#runs')), 'the current link shows its count').not.toBeNull();
			expect(markOf(linkTo('#webhooks')), 'an idle link shows its count').not.toBeNull();
		}
	});
});

const barItems: NavTabsBarItem[] = [
	{ href: '#overview', label: 'Overview', icon: iconHome },
	{
		href: '#tasks',
		label: 'Tasks',
		icon: iconList,
		count: 3,
		tone: 'warning',
		markLabel: '3 to review'
	},
	{ href: '#sessions', label: 'Sessions', icon: iconBot, count: 128 },
	{
		href: '#profiles',
		label: 'Profiles',
		icon: iconUser,
		dot: true,
		tone: 'danger',
		markLabel: 'needs attention'
	},
	{ label: 'More', icon: iconActivity, dot: true, open: false, onSelect: () => {} }
];

const plainBarItems: NavTabsBarItem[] = [
	{ href: '#chats', label: 'Chats', dot: true, tone: 'danger' },
	{ href: '#media', label: 'Media', count: 12, tone: 'warning' },
	{ href: '#settings', label: 'Settings', count: 0 }
];

/** The links and buttons of the bar, in order. */
const cells = () => [
	...root().querySelectorAll<HTMLElement>(
		'[data-slot="nav-tabs-link"], [data-slot="nav-tabs-button"]'
	)
];

/** The count or dot of a cell. */
const barMark = (cell: Element) =>
	cell.querySelector<HTMLElement>('[data-slot="count-badge"], [data-slot="count-dot"]');

test('the cells of a bar are its links and its button in item order, and only the link whose href equals current is current', async () => {
	await render(NavTabsBarHarness, {
		items: [
			{ href: '/files', label: 'Files' },
			{ href: '/files/shared', label: 'Shared' },
			{ label: 'More', open: false, onSelect: () => {} }
		],
		current: '/files/shared'
	});

	expect(root().dataset.variant).toBe('bar');
	expect(
		cells().map((cell) => [cell.getAttribute('href'), cell.getAttribute('aria-current')])
	).toEqual([
		['/files', null],
		['/files/shared', 'page'],
		[null, null]
	]);
});

test('three or five cells of a bar share its width equally, and a label too long for its cell is cut inside it, beside a whole dot', async () => {
	const labels = ['Me', 'Notifications and alerts', 'Tasks', 'Sessions', 'Overview'];
	const { rerender } = await render(NavTabsBarHarness, { items: [] });

	for (const count of [3, 5]) {
		await rerender({
			items: labels.slice(0, count).map((label) => ({ href: `#${label}`, label, icon: iconList }))
		});
		await expect.poll(() => cells().length).toBe(count);

		const bar = rect(root());
		const boxes = cells().map(rect);
		const padding = px('--palta-space-1');
		near(boxes[0].left, bar.left + padding, `${count} cells, start`, 0.5);
		near(boxes[count - 1].right, bar.right - padding, `${count} cells, end`, 0.5);
		for (const [index, box] of boxes.entries()) {
			near(box.width, boxes[0].width, `${count} cells, width of cell ${index + 1}`, 0.5);
			near(box.top, boxes[0].top, `${count} cells, top of cell ${index + 1}`, 0.5);
		}

		const [label] = parts('nav-tabs-label', cells()[1]);
		expect(label.scrollWidth, 'the long label is cut').toBeGreaterThan(label.clientWidth);
		expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
		expect(rect(label).left, 'the long label, start').toBeGreaterThanOrEqual(boxes[1].left - 0.5);
		expect(rect(label).right, 'the long label, end').toBeLessThanOrEqual(boxes[1].right + 0.5);
	}

	await rerender({ items: labels.map((label) => ({ href: `#${label}`, label, dot: true })) });
	await expect.poll(() => cells().every((cell) => barMark(cell) !== null)).toBe(true);
	const [label] = parts('nav-tabs-label', cells()[1]);
	expect(label.scrollWidth, 'the label before a dot is cut').toBeGreaterThan(label.clientWidth);
	const dot = rect(barMark(cells()[1])!);
	near(dot.width, 6, 'dot width', 0.1);
	near(dot.height, 6, 'dot height', 0.1);
});

test('the button of a bar says it opens a dialog and whether it is open, and one press focuses it and then calls onSelect once', async () => {
	/** Whether the button had focus at each call of `onSelect`. */
	const calls: boolean[] = [];
	const itemsWith = (open: boolean): NavTabsBarItem[] => [
		{ href: '#overview', label: 'Overview', icon: iconHome },
		{
			label: 'More',
			icon: iconActivity,
			open,
			onSelect: () => calls.push(document.activeElement === more.element())
		}
	];
	const more = page.getByRole('button', { name: 'More', exact: true });
	const { rerender } = await render(NavTabsBarHarness, { items: itemsWith(false) });

	await expect.element(more).toHaveAttribute('aria-haspopup', 'dialog');
	await expect.element(more).toHaveAttribute('aria-expanded', 'false');

	// A click with no pointer behind it, as a screen reader sends, moves no focus by itself.
	(more.element() as HTMLElement).click();
	expect(calls, 'after a click with no pointer').toEqual([true]);
	await more.click();
	expect(calls, 'after a mouse click').toEqual([true, true]);
	await userEvent.keyboard('{Enter}');
	expect(calls, 'after Enter').toEqual([true, true, true]);

	await rerender({ items: itemsWith(true) });
	await expect.element(more).toHaveAttribute('aria-expanded', 'true');
});

test('a cell of a bar is named by its label and then the words of its mark, which shows in its tone', async () => {
	const { rerender } = await render(NavTabsBarHarness, { items: barItems });
	const over = defaultMessages.countOver.replace('{count}', formatCount(99, 'en'));
	/** The tone whose color paints a count's text or a dot's fill, and the text. */
	const shown = (cell: Element) => {
		const mark = barMark(cell);
		if (!mark) return null;
		const { color, backgroundColor } = getComputedStyle(mark);
		const paint = mark.dataset.slot === 'count-dot' ? backgroundColor : color;
		const tone = ['warning', 'danger'].find(
			(name) => resolve(`var(--palta-color-status-${name})`, root()) === paint
		);
		return [tone ?? 'neutral', mark.textContent];
	};
	const expectCells = async (
		expected: readonly (readonly [name: string | RegExp, mark: string[] | null])[]
	) => {
		await expect.poll(() => cells().length).toBe(expected.length);
		for (const [index, [name, mark]] of expected.entries()) {
			const cell = cells()[index];
			await expect.element(page.elementLocator(cell)).toHaveAccessibleName(name);
			expect(shown(cell), String(name)).toEqual(mark);
		}
	};

	await expectCells([
		['Overview', null],
		[named('Tasks', '3 to review'), ['warning', formatCount(3, 'en')]],
		[named('Sessions', formatCount(128, 'en')), ['neutral', over]],
		[named('Profiles', 'needs attention'), ['danger', '']],
		[named('More', defaultMessages.tabDot), ['neutral', '']]
	]);

	await rerender({ items: plainBarItems });
	await expectCells([
		[named('Chats', defaultMessages.tabDot), ['danger', '']],
		[named('Media', formatCount(12, 'en')), ['warning', formatCount(12, 'en')]],
		['Settings', null]
	]);
});

test('--palta-nav-tabs-safe-bottom adds its length under the cells, inside the bar', async () => {
	const { rerender } = await render(NavTabsBarHarness, { items: barItems, safeBottom: '0px' });
	const height = rect(root()).height;
	const cellHeight = rect(cells()[0]).height;

	await rerender({ safeBottom: '34px' });
	await expect.poll(() => rect(root()).height - height).toBeCloseTo(34, 0);
	const cell = rect(cells()[0]);
	near(cell.height, cellHeight, 'cell height', 0.5);
	near(
		rect(root()).bottom - cell.bottom,
		34 + px('--palta-space-1'),
		'from the cells to the bottom edge',
		0.5
	);
});

test('in a 320px bar of five, "99+" starts at the middle of its icon and stays clear of the focus ring of its cell, in both directions', async () => {
	const { rerender } = await render(NavTabsBarHarness, { items: barItems, width: '320px' });

	for (const dir of ['ltr', 'rtl'] as const) {
		await rerender({ dir });
		await expect.poll(() => getComputedStyle(root()).direction).toBe(dir);
		const cell = cells()[2];
		const [icon] = parts('icon', cell);
		expect(icon, 'the cell has an icon').toBeDefined();
		const mark = rect(barMark(cell)!);
		const box = rect(cell);
		const middle = (rect(icon).left + rect(icon).right) / 2;

		expect(mark.width, dir).toBeGreaterThan(0);
		near(dir === 'ltr' ? mark.left : mark.right, middle, `${dir} start`, 1.5);
		// The 2px ring around the mark, then the 2px focus ring inside the edge of the cell.
		const clear = 4;
		const end = dir === 'ltr' ? box.right - mark.right : mark.left - box.left;
		expect(end, `${dir}, from the mark to the end of the cell`).toBeGreaterThanOrEqual(clear - 0.1);
		expect(
			mark.top - box.top,
			`${dir}, from the top of the cell to the mark`
		).toBeGreaterThanOrEqual(clear - 0.5);
	}
});

test('axe finds nothing in every theme, contrast included, in a bar with icons and in one without', async () => {
	// Axe cannot measure the contrast of a count that sits over an icon.
	const dotted = barItems.map((item) => ({ ...item, count: undefined }));
	await expectNoAxe(
		NavTabsBarHarness,
		[
			{ items: dotted, current: '#profiles' },
			{ items: plainBarItems, current: '#media' }
		],
		{
			contrast: true,
			prepare: () => {
				const currentCell = root().querySelector('[aria-current="page"]');
				expect(currentCell && barMark(currentCell), 'the current cell has a mark').not.toBeNull();
			}
		}
	);
});
