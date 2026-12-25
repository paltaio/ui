import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { tabbables } from '../../focus/tabbable.js';
import { iconStatusDangerFill } from '../../icons/index.js';
import { expectNoAxe } from '../axe.test.utils.js';
import { focus, markup, parkMouse, start } from '../shared.test.utils.js';
import {
	adjust,
	alpha,
	computed,
	contentBox,
	control,
	disabledFieldText,
	fieldBox,
	forcedColors,
	line,
	lines,
	near,
	opacity,
	outline,
	rect,
	resolve,
	ringColor,
	screenshotPixels
} from '../style.test.utils.js';
import ListRowHarness, { type Row } from './ListRowHarness.test.svelte';
import ListRowSelectedHarness from './ListRowSelectedHarness.test.svelte';

const long = 'Quarterly report on storage costs across every region and team';
const word = 'x'.repeat(60);

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;

/** The part of a row, or of an anatomy's host, by its `data-slot`. */
function part(id: string, name: string) {
	const node = element(id).querySelector<HTMLElement>(`[data-slot="${name}"]`);
	if (!node) throw new Error(`${id} has no ${name}`);
	return node;
}

const has = (id: string, name: string) =>
	element(id).querySelector(`[data-slot="${name}"]`) !== null;

const link = (name: string) => page.getByRole('link', { name, exact: true });
const button = (name: string) => page.getByRole('button', { name, exact: true });
const actionsFor = (title: string) => button(`Actions for ${title}`);
const middle = (box: DOMRect) => box.top + box.height / 2;
const color = (node: Element) => getComputedStyle(node).color;
const svg = (node: Element) => {
	const icon = node.querySelector('svg');
	if (!icon) throw new Error('no icon');
	return icon;
};

/** Link rows A to E, named Alpha to Echo, each with an actions button. */
const sessions = (...changes: Partial<Row>[]): Row[] =>
	['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].map((title, index) => ({
		id: title.toLowerCase(),
		title,
		link: true,
		actions: true,
		...changes[index]
	}));

/** The targets in the list whose `tabIndex` is 0. */
const stops = () =>
	[
		...document.querySelectorAll<HTMLElement>(
			'[data-slot="list-row-list"] [data-slot="list-row-target"]'
		)
	].filter((target) => target.tabIndex === 0);

afterEach(parkMouse);

test('the anatomy is spans only, so it stays whole inside a button', async () => {
	await render(ListRowHarness, {
		host: 'button',
		contents: [
			{
				id: 'row',
				title: 'Fix the tooltip gap',
				description: 'palta-ui',
				status: { tone: 'warning', label: 'Waiting for you' },
				meta: '4m',
				unread: 3
			}
		]
	});
	const root = part('row', 'list-row-content');

	const tags = [root, ...root.querySelectorAll('*')]
		.filter((node) => !node.parentElement?.closest('svg'))
		.map((node) => node.tagName.toLowerCase());
	expect(tags.filter((tag) => tag !== 'span' && tag !== 'svg')).toEqual([]);
});

test('a row is named by its title, status, unread count, second line and meta, in that order', async () => {
	await render(ListRowHarness, {
		contents: [
			{
				id: 'full',
				title: 'Fix the tooltip gap',
				status: { tone: 'warning', label: 'Waiting for you' },
				unread: 3,
				description: 'palta-ui',
				meta: '4m',
				icon: true
			},
			{ id: 'bare', title: 'Fix the tooltip gap' }
		]
	});

	await expect
		.element(page.getByTestId('full'))
		.toHaveAccessibleName(/^Fix the tooltip gap ?, Waiting for you ?, 3 unread palta-ui 4m$/);
	await expect.element(page.getByTestId('bare')).toHaveAccessibleName('Fix the tooltip gap');
});

test('the start icon sits on the title line, and the title and second line truncate beside a meta and count at full width', async () => {
	await render(ListRowHarness, {
		contents: [
			{ id: 'one', title: long, meta: '12m ago', unread: 3, icon: true },
			{
				id: 'two',
				title: long,
				description: `${long} in the second line`,
				meta: '12m ago',
				unread: 140,
				icon: true
			}
		]
	});

	for (const id of ['one', 'two']) {
		const icon = rect(svg(part(id, 'list-row-start')));
		expect(Math.abs(middle(icon) - middle(rect(part(id, 'list-row-title')))), id).toBeLessThan(0.5);
		for (const name of ['list-row-meta', 'list-row-unread']) {
			const node = part(id, name);
			expect(node.scrollWidth, `${id} ${name}`).toBeLessThanOrEqual(node.clientWidth);
		}
	}
	for (const node of [
		part('one', 'list-row-title'),
		part('two', 'list-row-title'),
		part('two', 'list-row-description')
	]) {
		expect(getComputedStyle(node).textOverflow).toBe('ellipsis');
		expect(node.scrollWidth).toBeGreaterThan(node.clientWidth);
	}
});

test('a title alone fills the row, and right to left the start column is on the right', async () => {
	const contents = [
		{ id: 'bare', title: long },
		{ id: 'one', title: long, meta: '12m ago', icon: true }
	];
	const { rerender } = await render(ListRowHarness, { contents });

	const box = contentBox(part('bare', 'list-row-content'));
	const title = rect(part('bare', 'list-row-title'));
	expect(Math.abs(title.left - box.left)).toBeLessThan(0.5);
	expect(Math.abs(title.right - box.right)).toBeLessThan(0.5);

	await rerender({ contents, dir: 'rtl' });
	await expect.poll(() => getComputedStyle(part('one', 'list-row-content')).direction).toBe('rtl');
	expect(rect(part('one', 'list-row-start')).left).toBeGreaterThanOrEqual(
		rect(part('one', 'list-row-title')).right
	);
});

test('with wrap, an unbroken word wraps inside the row', async () => {
	await render(ListRowHarness, {
		contents: [{ id: 'row', title: word, description: word, wrap: true }]
	});
	const title = part('row', 'list-row-title');
	const line = parseFloat(getComputedStyle(title).lineHeight);

	expect(rect(title).height).toBeGreaterThan(line * 1.5);
	for (const node of [title, part('row', 'list-row-description'), element('row')]) {
		expect(node.scrollWidth).toBeLessThanOrEqual(node.clientWidth);
	}
});

test('with a meta, a one-line row is 40px tall and a two-line row 58px', async () => {
	await render(ListRowHarness, {
		rows: [
			{ id: 'one', title: 'Quarterly report', meta: '4m ago', link: true },
			{ id: 'two', title: 'Quarterly report', description: 'Finance', meta: '4m ago', link: true }
		]
	});

	expect(rect(element('one')).height).toBe(40);
	expect(rect(element('two')).height).toBe(58);
});

test('an empty thumbnail is 40px square, 32px in a small row, and takes its size from the list up to 64 by 48px', async () => {
	const rows: Row[] = [
		{ id: 'md', title: long, link: true, thumbnail: 'empty' },
		{ id: 'sm', title: long, link: true, size: 'sm', thumbnail: 'empty' }
	];
	const sizes = () =>
		['md', 'sm'].map((id) => {
			const { width, height } = rect(part(id, 'list-row-thumbnail'));
			return [Math.round(width * 10) / 10, Math.round(height * 10) / 10];
		});
	const { rerender } = await render(ListRowHarness, { list: true, rows });
	expect(sizes()).toEqual([
		[40, 40],
		[32, 32]
	]);

	await rerender({ list: true, rows, thumbnailWidth: '54px', thumbnailHeight: '34px' });
	expect(sizes()).toEqual([
		[54, 34],
		[54, 34]
	]);

	await rerender({ list: true, rows, thumbnailWidth: '100px', thumbnailHeight: '100px' });
	expect(sizes()).toEqual([
		[64, 48],
		[64, 48]
	]);
});

test('beside a thumbnail shorter or taller than the text, the lines stay together in its middle, with the meta and the count where a row without one has them', async () => {
	const one: Row = { id: 'one', title: 'Quarterly report', meta: '4m ago', unread: 3, link: true };
	const two: Row = { ...one, id: 'two', description: 'Finance' };
	const rows: Row[] = [
		one,
		two,
		{ ...one, id: 'one pictured', thumbnail: 'empty' },
		{ ...two, id: 'two pictured', thumbnail: 'empty' },
		{ id: 'one bare', title: 'Quarterly report', link: true, thumbnail: 'empty' },
		{
			id: 'two bare',
			title: 'Quarterly report',
			description: 'Finance',
			link: true,
			thumbnail: 'empty'
		},
		{
			id: 'end',
			title: 'Quarterly report',
			description: 'Finance',
			toggle: true,
			thumbnail: 'empty'
		}
	];
	const { rerender } = await render(ListRowHarness, { rows });

	for (const [thumbnailHeight, heights] of [
		['34px', { one: 54, two: 58 }],
		['48px', { one: 68, two: 68 }]
	] as const) {
		await rerender({ rows, thumbnailHeight });
		for (const id of ['one', 'two'] as const) {
			const pictured = `${id} pictured`;
			// Bare, no meta, count or `end` holds the height of a line.
			for (const row of [pictured, `${id} bare`]) {
				const what = `${row} at ${thumbnailHeight}`;
				const title = rect(part(row, 'list-row-title'));
				const last = id === 'two' ? rect(part(row, 'list-row-description')) : title;
				const slot = rect(part(row, 'list-row-thumbnail'));

				near((title.top + last.bottom) / 2, middle(slot), `${what}, middle of the text`, 0.5);
				if (id === 'two') near(last.top, title.bottom, `${what}, second line`, 0.5);
				near(rect(element(row)).height, heights[id], `${what}, height of the row`, 0.5);
			}
			for (const name of ['list-row-meta', 'list-row-unread']) {
				const below = (row: string) =>
					middle(rect(part(row, name))) - rect(part(row, 'list-row-title')).top;
				near(below(pictured), below(id), `${pictured} at ${thumbnailHeight}, ${name}`, 0.5);
			}
		}
		near(
			middle(rect(part('end', 'list-row-end'))),
			middle(rect(part('end', 'list-row-thumbnail'))),
			`end at ${thumbnailHeight}`,
			0.5
		);
	}
});

test('an avatar with a name in the thumbnail is not in the name of the row', async () => {
	await render(ListRowHarness, {
		rows: [{ id: 'row', title: 'Release notes', link: true, thumbnail: 'avatar' }]
	});

	expect(
		part('row', 'list-row-thumbnail').querySelector('[aria-label="Ana Torres"]')
	).not.toBeNull();
	await expect
		.element(page.getByTestId('row').getByRole('link'))
		.toHaveAccessibleName('Release notes');
});

test('an img, a video or a canvas covers the whole thumbnail', async () => {
	const kinds = ['img', 'video', 'canvas'] as const;
	await render(ListRowHarness, {
		rows: kinds.map((kind) => ({ id: kind, title: kind, link: true, thumbnail: kind })),
		thumbnailWidth: '54px',
		thumbnailHeight: '34px'
	});
	const picture = (id: string) => {
		const node = part(id, 'list-row-thumbnail').firstElementChild;
		if (!node) throw new Error(`the thumbnail of ${id} is empty`);
		return node;
	};
	await expect.poll(() => (picture('img') as HTMLImageElement).naturalWidth).toBe(200);

	for (const kind of kinds) {
		const slot = rect(part(kind, 'list-row-thumbnail'));
		const box = rect(picture(kind));
		for (const side of ['left', 'top', 'right', 'bottom'] as const)
			near(box[side], slot[side], `${kind} ${side}`, 0.1);
		expect(getComputedStyle(picture(kind)).objectFit, kind).toBe('cover');
	}
});

test('an avatar keeps its size in the middle of the thumbnail, with nothing drawn around it and the count on its corner whole', async () => {
	await render(ListRowHarness, {
		rows: [
			{ id: 'small', title: 'Small', link: true, thumbnail: 'small avatar' },
			{ id: 'plain', title: 'Plain', link: true, thumbnail: 'avatar' },
			{ id: 'counted', title: 'Counted', link: true, thumbnail: 'counted avatar' }
		]
	});
	const avatarOf = (id: string) => rect(part(id, 'avatar'));

	const slot = rect(part('small', 'list-row-thumbnail'));
	near(avatarOf('small').width, 32, 'width of the small avatar', 0.1);
	near(middle(avatarOf('small')), middle(slot), 'middle of the small avatar', 0.5);
	near(avatarOf('small').left - slot.left, slot.right - avatarOf('small').right, 'its sides', 0.5);

	for (const id of ['plain', 'counted']) {
		const row = element(id);
		const { data, width, scale } = await screenshotPixels(row);
		/** The color at a point of the page. */
		const at = (x: number, y: number) => {
			const column = Math.floor((x - rect(row).left) * scale);
			const start = (Math.floor((y - rect(row).top) * scale) * width + column) * 4;
			return [...data.slice(start, start + 3)].join();
		};
		const box = rect(part(id, 'list-row-thumbnail'));
		const surface = at(box.right + 6, box.bottom + 6);
		const [x, y, radius] = [box.left + box.width / 2, middle(box), box.width / 2];

		// The corner at the bottom start, outside the circle of the avatar.
		const around = new Set<string>();
		for (let dx = 0.5; dx < radius; dx++) {
			for (let dy = 0.5; dy < radius; dy++) {
				if (Math.hypot(dx, dy) > radius + 1.5) around.add(at(x - dx, y + dy));
			}
		}
		expect([...around], `around the ${id} avatar`).toEqual([surface]);

		if (id === 'counted') {
			const count = rect(part(id, 'count-badge'));
			expect(count.right, 'the count reaches past the thumbnail').toBeGreaterThan(box.right + 3);
			expect(at(box.right + 2, middle(count)), 'the count past the thumbnail').not.toBe(surface);
		}
	}
});

test('a status shows its filled glyph in the start column in its status color', async () => {
	await render(ListRowHarness, {
		contents: [
			{ id: 'row', title: 'Nightly backup', status: { tone: 'danger', label: 'Failed' } },
			{ id: 'busy', title: 'Weekly backup', status: { tone: 'progress', label: 'Running' } }
		]
	});
	const icon = svg(part('row', 'list-row-start'));

	expect(color(icon)).toBe(resolve('var(--palta-color-status-danger)', icon));
	expect(icon.innerHTML).toBe(markup(iconStatusDangerFill));
	const busy = part('busy', 'list-row-start');
	expect(color(busy)).toBe(resolve('var(--palta-color-status-progress)', busy));
});

test('unread shows a count capped at 99+ or a dot, says it in words, and shows nothing at 0', async () => {
	const contents = [
		{ id: 'many', title: 'Release notes', unread: 140 },
		{ id: 'none', title: 'Draft', unread: 0 },
		{ id: 'dot', title: 'Inbox', unread: true }
	];
	await render(ListRowHarness, { contents });

	expect(part('many', 'list-row-unread').textContent?.trim()).toBe('99+');
	await expect.element(page.getByTestId('many')).toHaveAccessibleName(/140 unread$/);

	expect(has('none', 'list-row-unread')).toBe(false);
	await expect.element(page.getByTestId('none')).toHaveAccessibleName('Draft');

	expect(part('dot', 'list-row-unread').querySelector('[data-slot="count-dot"]')).not.toBeNull();
	await expect.element(page.getByTestId('dot')).toHaveAccessibleName(/^Inbox ?,? Unread$/);
});

test('href makes a link, onSelect a button that calls it once per click, and a row with neither has no focusable element', async () => {
	const onSelect = vi.fn();
	await render(ListRowHarness, {
		onSelect,
		rows: [
			{ id: 'link', title: 'Quarterly report', link: true },
			{ id: 'button', title: 'Open the inbox', button: true },
			{ id: 'plain', title: 'Storage used' }
		]
	});

	expect(link('Quarterly report').element().getAttribute('href')).toBe('#link');
	const target = button('Open the inbox').element() as HTMLButtonElement;
	expect(target.type).toBe('button');
	expect(tabbables(element('plain'))).toEqual([]);

	await button('Open the inbox').click();
	expect(onSelect).toHaveBeenCalledExactlyOnceWith('button');
});

test('selected sets aria-current on one element of the row: page or location on a link, true on a button or a plain row', async () => {
	await render(ListRowHarness, {
		rows: [
			{ id: 'page', title: 'Page', link: true, selected: true },
			{ id: 'location', title: 'Location', link: true, selected: true, current: 'location' },
			{ id: 'button', title: 'Button', button: true, selected: true },
			{ id: 'plain', title: 'Plain', selected: true, actions: true }
		]
	});

	for (const [id, target, value] of [
		['page', link('Page').element(), 'page'],
		['location', link('Location').element(), 'location'],
		['button', button('Button').element(), 'true'],
		['plain', element('plain'), 'true']
	] as const) {
		const marked = [element(id), ...element(id).querySelectorAll('[aria-current]')].filter((node) =>
			node.hasAttribute('aria-current')
		);
		expect(marked, id).toEqual([target]);
		expect(target.getAttribute('aria-current'), id).toBe(value);
		expect(element(id).hasAttribute('data-selected'), id).toBe(true);
	}
});

test('outside a list a disabled link has no href and leaves the tab order, a disabled button is disabled, and their actions stay', async () => {
	await render(ListRowHarness, {
		rows: [
			{ id: 'link', title: 'Archived report', link: true, disabled: true, actions: true },
			{ id: 'button', title: 'Paused queue', button: true, disabled: true, actions: true }
		]
	});
	const archived = link('Archived report').element();

	expect(archived.hasAttribute('href')).toBe(false);
	expect(archived.getAttribute('aria-disabled')).toBe('true');
	expect((button('Paused queue').element() as HTMLButtonElement).disabled).toBe(true);
	for (const [id, title] of [
		['link', 'Archived report'],
		['button', 'Paused queue']
	] as const) {
		expect(tabbables(element(id)), id).toEqual([actionsFor(title).element()]);
		expect(element(id).hasAttribute('data-disabled'), id).toBe(true);
	}
});

test('in a list Tab enters on a first row that is or becomes disabled, as a link and as a button, and a click on that button does nothing', async () => {
	const onSelect = vi.fn();
	// Changed in place, so the row sees `disabled` change and nothing else, as with an app's state.
	const rows = $state(sessions());
	const { rerender } = await render(ListRowHarness, { list: true, onSelect, rows });
	rows[0].disabled = true;
	await expect.element(link('Alpha')).toHaveAttribute('aria-disabled', 'true');

	await start().click();
	await userEvent.tab();
	await expect.element(link('Alpha')).toHaveFocus();

	const buttons = sessions().map((row, index) => ({
		...row,
		link: false,
		button: true,
		disabled: index === 0
	}));
	await rerender({ list: true, onSelect, rows: buttons });
	await expect.poll(stops).toEqual([button('Alpha').element()]);
	await start().click();
	await userEvent.tab();
	await expect.element(button('Alpha')).toHaveFocus();
	await expect.element(button('Alpha')).toHaveAttribute('aria-disabled', 'true');
	expect((button('Alpha').element() as HTMLButtonElement).disabled).toBe(false);

	await button('Alpha').click({ force: true });
	await userEvent.keyboard('{Enter} ');
	expect(onSelect).not.toHaveBeenCalled();
});

test('a disabled row colors its title, status icon and unread dot with the disabled color', async () => {
	await render(ListRowHarness, {
		rows: [
			{
				id: 'row',
				title: 'Nightly backup',
				link: true,
				disabled: true,
				unread: true,
				status: { tone: 'danger', label: 'Failed' }
			}
		]
	});
	const disabled = (property: string, node: Element) =>
		computed(property, 'var(--palta-color-content-disabled)', node);
	const title = part('row', 'list-row-title');
	const icon = svg(part('row', 'list-row-start'));
	const dot = part('row', 'list-row-unread').querySelector('[data-slot="count-dot"]');
	if (!dot) throw new Error('no dot');

	expect(color(title)).toBe(disabled('color', title));
	expect(color(icon)).toBe(disabled('color', icon));
	expect(getComputedStyle(dot).backgroundColor).toBe(disabled('background-color', dot));
});

test('focus on an action shows the actions', async () => {
	await render(ListRowHarness, {
		rows: [{ id: 'row', title: 'Quarterly report', link: true, actions: true }]
	});
	const actions = part('row', 'list-row-actions');

	expect(opacity(actions)).toBe(0);
	focus(actionsFor('Quarterly report'));
	await expect.poll(() => opacity(actions)).toBe(1);
});

test('in a small row with actions, a lone dot or one-digit count keeps the title clear of the trigger', async () => {
	await render(ListRowHarness, {
		rows: [
			{ id: 'dot', title: long, size: 'sm', link: true, actions: true, unread: true },
			{ id: 'count', title: long, size: 'sm', link: true, actions: true, unread: 3 }
		]
	});

	for (const id of ['dot', 'count']) {
		const title = rect(part(id, 'list-row-title'));
		const trigger = rect(part(id, 'list-row-actions').querySelector('button') as Element);
		expect(title.right, id).toBeLessThanOrEqual(trigger.left + 0.5);
	}
});

test('the tab stop moves to a row that becomes selected', async () => {
	const { rerender } = await render(ListRowHarness, { list: true, rows: sessions() });
	expect(stops()).toEqual([link('Alpha').element()]);

	await rerender({ list: true, rows: sessions({}, {}, { selected: true }) });
	await expect.poll(stops).toEqual([link('Charlie').element()]);
});

test('a list takes its name from aria-label', async () => {
	await render(ListRowHarness, { list: true, rows: sessions() });

	await expect.element(page.getByRole('list')).toHaveAccessibleName('Sessions');
});

test('actions rendered while focus is outside the list stay out of the tab order', async () => {
	const late = (actions: boolean) =>
		sessions().map((row) => ({ ...row, actions: actions && row.id !== 'alpha' }));
	const { rerender } = await render(ListRowHarness, { list: true, rows: late(false) });
	await start().click();
	await rerender({ list: true, rows: late(true) });

	await userEvent.tab();
	await expect.element(link('Alpha')).toHaveFocus();
	await userEvent.tab();
	await expect.element(page.getByRole('textbox', { name: 'End' })).toHaveFocus();
});

test('Down on a row action is left to the action', async () => {
	await render(ListRowHarness, { list: true, rows: sessions() });
	focus(link('Alpha'));
	await userEvent.tab();
	await expect.element(actionsFor('Alpha')).toHaveFocus();

	await userEvent.keyboard('{ArrowDown}');
	await expect.element(actionsFor('Alpha')).toHaveFocus();
});

test('a row holds its actions out of the tab order until focus is in it, then gives them back as they were', async () => {
	await render(ListRowHarness, { list: true, rows: sessions() });

	await expect.element(actionsFor('Alpha')).toHaveAttribute('tabindex', '-1');
	await expect.element(actionsFor('Bravo')).toHaveAttribute('tabindex', '-1');

	focus(link('Alpha'));
	await expect.element(actionsFor('Alpha')).not.toHaveAttribute('tabindex');
	await expect.element(actionsFor('Bravo')).toHaveAttribute('tabindex', '-1');

	focus(link('Bravo'));
	await expect.element(actionsFor('Alpha')).toHaveAttribute('tabindex', '-1');
	await expect.element(actionsFor('Bravo')).not.toHaveAttribute('tabindex');

	focus(start());
	await expect.element(actionsFor('Bravo')).toHaveAttribute('tabindex', '-1');
});

test('focusNext() from outside the list focuses the row after the tab stop', async () => {
	const { component } = await render(ListRowHarness, {
		list: true,
		rows: sessions({}, { selected: true })
	});
	focus(start());

	component.focusNext();
	await expect.element(link('Charlie')).toHaveFocus();
	expect(stops()).toEqual([link('Charlie').element()]);
});

test('when the focused row leaves a list, focus goes to the row after it, and nowhere once the list is empty', async () => {
	const rows = sessions().slice(0, 3);
	const { rerender } = await render(ListRowHarness, { list: true, rows });

	focus(link('Bravo'));
	await rerender({ list: true, rows: [rows[0], rows[2]] });
	await expect.element(link('Charlie')).toHaveFocus();

	await rerender({ list: true, rows: [] });
	expect(document.activeElement).toBe(document.body);
});

test('when the focused row leaves a list with both its neighbours, focus goes to the first row left', async () => {
	const [alpha, bravo, ...rest] = sessions();
	const { rerender } = await render(ListRowHarness, {
		list: true,
		rows: [[alpha, bravo], ...rest]
	});

	focus(link('Alpha'));
	await rerender({ list: true, rows: rest });
	await expect.element(link('Charlie')).toHaveFocus();
});

test('outside a list, when the focused row leaves, focus goes to the row after it', async () => {
	const rows = sessions().slice(0, 3);
	const { rerender } = await render(ListRowHarness, { rows });

	focus(link('Bravo'));
	await rerender({ rows: [rows[0], rows[2]] });
	await expect.element(link('Charlie')).toHaveFocus();
});

test('has no axe violations in every theme, with every kind, a status, unread, selected, disabled and actions', async () => {
	await expectNoAxe(ListRowHarness, [
		{
			rows: [
				{
					id: 'link',
					title: 'Quarterly report',
					description: 'Finance',
					link: true,
					selected: true,
					status: { tone: 'warning', label: 'Waiting for you' },
					unread: 12,
					meta: '4m ago',
					actions: true
				},
				{ id: 'button', title: 'Open the inbox', button: true, unread: true, actions: true },
				{ id: 'off', title: 'Archived', link: true, disabled: true, actions: true },
				{ id: 'plain', title: 'Notify me', description: 'When a run fails.', toggle: true }
			]
		},
		{ list: true, rows: sessions({ selected: true }, { disabled: true }, { unread: 3 }) }
	]);
});

test('in forced colors a hovered row has a 1px Highlight line inside its box', async (context) => {
	const system = await forcedColors(context);
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(ListRowHarness, { rows: sessions() });

	await userEvent.hover(link('Alpha'));
	expect(link('Alpha').element().matches(':hover')).toBe(true);
	expect([...lines(element('alpha')), ...lines(part('alpha', 'list-row-target'))]).toContainEqual(
		line(system('Highlight'))
	);
});

test('in forced colors a disabled row and its icon are GrayText', async (context) => {
	const system = await forcedColors(context);
	await render(ListRowHarness, {
		rows: [{ id: 'row', title: 'Nightly backup', link: true, disabled: true, icon: true }]
	});

	expect(color(part('row', 'list-row-title'))).toBe(system('GrayText'));
	expect(color(svg(part('row', 'list-row-start')))).toBe(system('GrayText'));
});

test("in forced colors the controls in a selected plain row's end take forced-color-adjust auto, and a checked Checkbox and a disabled pressed Toggle keep none", async (context) => {
	await forcedColors(context);
	await render(ListRowSelectedHarness);

	for (const [name, node] of [
		['ghost Button', control('button', 'Retry backup')],
		['link Button', control('link', 'Open')],
		['unchecked Checkbox', control('checkbox', 'Share backup')],
		['Input box', fieldBox(control('textbox', 'Label'), '.palta-input')],
		['Select box', fieldBox(control('combobox', 'Level'), '.palta-select')],
		['select without a box', control('combobox', 'Format')],
		['Textarea', control('textbox', 'Note')]
	] as const)
		expect.soft(adjust(node), name).toBe('auto');
	expect.soft(adjust(control('checkbox', 'Keep backup')), 'checked Checkbox').toBe('none');
	expect.soft(adjust(control('button', 'Lock')), 'disabled pressed Toggle').toBe('none');
});

test("in forced colors the Buttons in a selected row's end and actions are ButtonText on ButtonFace, and a disabled one GrayText on ButtonFace", async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);

	for (const [name, node] of [
		['ghost in end', control('button', 'Retry backup')],
		['link in end', control('link', 'Open')],
		['ghost in actions', control('button', 'Actions for deploy')],
		['link in actions', control('link', 'Log')]
	] as const) {
		const style = getComputedStyle(node);
		expect.soft(style.backgroundColor, `${name} face`).toBe(system('ButtonFace'));
		expect.soft(style.color, `${name} text`).toBe(system('ButtonText'));
	}
	for (const [name, node] of [
		['disabled in end', control('button', 'Delete')],
		['disabled in actions', control('button', 'Archive')]
	] as const) {
		const style = getComputedStyle(node);
		expect.soft(style.backgroundColor, `${name} face`).toBe(system('ButtonFace'));
		expect.soft(style.color, `${name} text`).toBe(system('GrayText'));
	}
});

test("in forced colors the Input, Select and Textarea boxes in a selected plain row's end are Field with FieldText, and a disabled field has GrayText text", async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);

	for (const [name, node] of [
		['Input', fieldBox(control('textbox', 'Label'), '.palta-input')],
		['Select', fieldBox(control('combobox', 'Level'), '.palta-select')],
		['Textarea', control('textbox', 'Note')]
	] as const) {
		const style = getComputedStyle(node);
		expect.soft(style.backgroundColor, `${name} fill`).toBe(system('Field'));
		expect.soft(style.color, `${name} text`).toBe(system('FieldText'));
	}
	for (const [name, text] of disabledFieldText(page.getByTestId('plain')))
		expect.soft(text, `${name} text`).toBe(system('GrayText'));
});

test('in forced colors a badge in a selected row has HighlightText text, edge and icon and no fill', async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);
	const highlightText = system('HighlightText');

	for (const id of ['plain', 'link']) {
		const badge = part(id, 'list-row-end').querySelector('.palta-badge');
		if (!badge) throw new Error(`${id} has no badge`);
		const style = getComputedStyle(badge);
		expect.soft(style.color, `${id} badge text`).toBe(highlightText);
		expect.soft(style.outlineColor, `${id} badge edge`).toBe(highlightText);
		expect.soft(alpha(style.backgroundColor), `${id} badge fill`).toBe(0);
	}
	const icon = part('plain', 'list-row-end').querySelector('.palta-status-badge .palta-icon');
	if (!icon) throw new Error('the status badge has no icon');
	expect.soft(color(icon), 'status badge icon').toBe(highlightText);
});

test('in forced colors a focused action Button of a selected link row has its ring in HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);
	const action = button('Actions for deploy');

	// Tab from the row's link, so the action takes keyboard focus.
	part('link', 'list-row-target').focus();
	await userEvent.tab();
	await expect.element(action).toHaveFocus();
	expect(action.element().matches(':focus-visible')).toBe(true);
	expect(getComputedStyle(action.element()).outlineColor).toBe(system('HighlightText'));
});

test('in forced colors a focused invalid native Select in a selected row has its ring in HighlightText', async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);
	const priority = page.getByRole('combobox', { name: 'Priority', exact: true });

	// Tab from the select before it, so the invalid select takes keyboard focus.
	control('combobox', 'Level').focus();
	await userEvent.tab();
	await expect.element(priority).toHaveFocus();
	expect(priority.element().matches(':focus-visible')).toBe(true);
	expect(outline(fieldBox(priority.element(), '.palta-select'))).toEqual([
		'solid',
		'2px',
		'2px',
		system('HighlightText')
	]);
});

test("in forced colors a focused Button in the end of an Input in a selected row's end has its ring in CanvasText", async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);

	control('textbox', 'Filter').focus();
	await userEvent.tab();
	expect(await ringColor(button('Clear filter'))).toBe(system('CanvasText'));
});

test("in forced colors a focused ButtonGroup button, ToggleGroup item or segmented radio in a selected row's end draws its ring in HighlightText", async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);
	const highlightText = system('HighlightText');

	control('button', 'Clear filter').focus();
	await userEvent.tab();
	expect.soft(await ringColor(button('Previous')), 'ButtonGroup button').toBe(highlightText);
	await userEvent.tab();
	await userEvent.tab();
	await userEvent.keyboard('{Home}');
	expect.soft(await ringColor(button('Raw')), 'ToggleGroup item').toBe(highlightText);
	await userEvent.tab();
	expect
		.soft(await ringColor(page.getByRole('radio', { name: 'File', exact: true })), 'radio')
		.toBe(highlightText);
});

test("in forced colors a text link in an app color in a selected row's end takes HighlightText with no backplate", async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);

	const node = control('link', 'Details');
	// Under auto, Chromium paints a Canvas backplate behind the text, on the row's Highlight.
	expect.soft(adjust(node), 'forced-color-adjust').toBe('none');
	expect.soft(getComputedStyle(node).color, 'text').toBe(system('HighlightText'));
});

test("in forced colors a HoverCard term in an app color in a selected row's end or actions is HighlightText with no backplate", async (context) => {
	const system = await forcedColors(context);
	await render(ListRowSelectedHarness);

	for (const [name, term] of [
		['end', control('button', 'retention window')],
		['actions', control('button', 'deploy window')]
	] as const) {
		// Under auto, Chromium paints a Canvas backplate behind the text, on the row's Highlight.
		expect.soft(adjust(term), `${name} forced-color-adjust`).toBe('none');
		expect.soft(getComputedStyle(term).color, `${name} text`).toBe(system('HighlightText'));
	}
});
