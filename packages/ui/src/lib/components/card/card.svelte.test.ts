import { afterEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frames, parkMouse, start, tab } from '../shared.test.utils.js';
import {
	computed,
	contentBox,
	near,
	outline,
	rect,
	resolve,
	settle,
	wrapsPretty
} from '../style.test.utils.js';
import { textStart } from '../table/table.test.utils.js';
import CardHarness, { type Row } from './CardHarness.test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;

/** An element inside the given test id, found by its `data-slot`. */
function part(id: string, name: string) {
	const node = element(id).querySelector<HTMLElement>(`[data-slot="${name}"]`);
	if (!node) throw new Error(`${id} has no ${name}`);
	return node;
}

const style = (node: Element, property: string, pseudo?: string) =>
	getComputedStyle(node, pseudo).getPropertyValue(property);
const fill = (node: Element) => getComputedStyle(node).backgroundColor;
const middle = (box: DOMRect) => box.top + box.height / 2;
const center = (box: DOMRect) => [box.left + box.width / 2, box.top + box.height / 2] as const;
const daemons = () => page.getByRole('link', { name: /^Daemons/ });
const webhooks = () => page.getByRole('table', { name: 'Webhooks' }).element() as HTMLElement;
/** The variant of the "Webhooks" table. */
const tableVariant = () => webhooks().dataset.variant;
/** Whether the "Webhooks" table's header sticks: `''` when it does, else null. */
const tableSticky = () => webhooks().getAttribute('data-sticky-header');

const daemonsRow: Row = {
	id: 'daemons',
	kind: 'link',
	title: 'Daemons',
	description: 'Machines that run sessions for this hub.',
	value: '3 paired'
};
const askRow: Row = {
	id: 'ask',
	kind: 'switch',
	title: 'Ask before running shell commands',
	description: 'Each command waits until you allow or deny it.'
};
const approvalsRow: Row = {
	id: 'approvals',
	kind: 'radio',
	title: 'Approvals',
	description: 'When a session stops to ask you first.'
};
const signOutRow: Row = {
	id: 'signout',
	kind: 'action',
	title: 'Sign out of every device',
	description: 'Every browser and phone signed in as you.'
};
const kinds = [daemonsRow, askRow, approvalsRow, signOutRow];

/** Long enough to wrap to three lines in a 480px card. */
const longDescription =
	'Each command a session runs in a shell waits here until you allow or deny it, and a denied command stops the session until you answer the question it asks next.';

afterEach(parkMouse);

test('the root is a div with no role, name or tab stop, and each part renders its own element, the title at its level', async () => {
	await render(CardHarness, { view: 'parts' });
	const root = element('form-card');
	const children = (node: Element) =>
		[...node.children].map((child) => [child.tagName, child.getAttribute('data-slot')]);

	expect(root.tagName).toBe('DIV');
	expect(root.dataset.slot).toBe('card');
	for (const name of ['role', 'aria-label', 'aria-labelledby', 'tabindex']) {
		expect(root.hasAttribute(name), name).toBe(false);
	}
	expect(children(root)).toEqual([
		['DIV', 'card-header'],
		['DIV', 'card-section'],
		['DIV', 'card-section'],
		['DIV', 'card-section'],
		['DIV', 'card-footer']
	]);
	expect(children(element('a-header'))).toEqual([['DIV', 'card-header-text']]);
	expect(children(part('a-header', 'card-header-text'))).toEqual([
		['H3', 'card-title'],
		['P', 'card-description']
	]);
	expect(children(element('b-header'))).toEqual([
		['DIV', 'card-header-text'],
		['DIV', 'card-header-actions']
	]);
	expect(children(element('heading-card'))).toEqual([
		['DIV', 'card-header'],
		['DIV', 'card-section']
	]);
	await expect
		.element(page.getByRole('heading', { level: 5, name: 'Keys', exact: true }))
		.toBeInTheDocument();
	expect(['a-md', 'a-none', 'a-list'].map((id) => element(id).dataset.padding)).toEqual([
		'md',
		'none',
		'list'
	]);
});

test('the root keeps its fill and outline while a link row in it is hovered and focused', async () => {
	await render(CardHarness, { view: 'parts' });
	const root = element('form-card');
	const look = () => [fill(root), ...outline(root)];
	const rest = look();

	await userEvent.hover(daemons());
	await frames(2);
	await settle(root);
	expect(look()).toEqual(rest);

	await tab(daemons());
	await frames(2);
	await settle(root);
	expect(look()).toEqual(rest);
});

test('a part after another has a 1px rule at its top, and a section right after the header has none and no top padding', async () => {
	await render(CardHarness, { view: 'parts' });
	const rule = (id: string) => style(element(id), 'border-block-start-width');

	expect(
		Object.fromEntries(
			['a-header', 'a-md', 'a-none', 'a-list', 'a-footer', 'b-header', 'b-none'].map((id) => [
				id,
				rule(id)
			])
		)
	).toEqual({
		'a-header': '0px',
		'a-md': '0px',
		'a-none': '1px',
		'a-list': '1px',
		'a-footer': '1px',
		'b-header': '0px',
		'b-none': '0px'
	});
	expect(style(element('a-none'), 'border-block-start-color')).toBe(
		resolve('var(--palta-color-border-subtle)', element('a-none'))
	);
	expect(style(element('a-md'), 'padding-block-start')).toBe('0px');
	expect(style(element('c-md'), 'padding-block-start')).not.toBe('0px');
});

test('a block at z-index 1 inside a card stays under a z-index 1 box before the card', async () => {
	await render(CardHarness, { view: 'stacking' });
	const outside = element('outside');
	const [x, y] = center(rect(outside));
	const block = rect(element('block'));

	expect(x > block.left && x < block.right && y > block.top && y < block.bottom).toBe(true);
	expect(document.elementFromPoint(x, y)).toBe(outside);
});

test('a sticky bar in a card sticks to the scroller around the card', async () => {
	await render(CardHarness, { view: 'sticky' });
	const scroller = element('scroller');

	scroller.scrollTop = 200;
	await frames(2);
	expect(scroller.scrollTop).toBe(200);
	near(rect(element('bar')).top, rect(scroller).top, 'bar top');
});

test('in a 320px card a title of one long word wraps and the actions stay inside the card', async () => {
	await render(CardHarness, { view: 'header', width: '320px' });
	const title = part('card', 'card-title');
	const trigger = rect(
		page.getByRole('button', { name: 'Actions for the card', exact: true }).element()
	);
	const box = contentBox(element('card'));

	expect(title.scrollWidth).toBeLessThanOrEqual(title.clientWidth);
	expect(trigger.left).toBeGreaterThanOrEqual(box.left - 0.5);
	expect(trigger.right).toBeLessThanOrEqual(box.right + 0.5);
});

test('a link row is a link and the other kinds are divs, each with its kind, and only a control row has a label of its own', async () => {
	await render(CardHarness, { view: 'rows', rows: kinds });
	/** Labels in the row outside its control, such as a radio group's own item labels. */
	const labels = (id: string) =>
		[...element(id).querySelectorAll('label')].filter(
			(label) => !label.closest('[data-slot="card-row-control"]')
		);

	expect(
		kinds.map(({ id }) => [element(id).tagName, element(id).dataset.slot, element(id).dataset.kind])
	).toEqual([
		['A', 'card-row', 'link'],
		['DIV', 'card-row', 'control'],
		['DIV', 'card-row', 'group'],
		['DIV', 'card-row', 'action']
	]);
	expect(labels('ask')).toEqual([part('ask', 'card-row-title')]);
	expect(labels('daemons')).toEqual([]);
	expect(labels('approvals')).toEqual([]);
	expect(labels('signout')).toEqual([]);
});

test('a control row names and describes its switch, and a click on the title toggles it', async () => {
	await render(CardHarness, { view: 'rows', rows: kinds });
	const ask = page.getByRole('switch', { name: askRow.title, exact: true });

	await expect
		.element(ask)
		.toHaveAccessibleDescription('Each command waits until you allow or deny it.');
	await expect.element(ask).not.toBeChecked();
	await userEvent.click(part('ask', 'card-row-title'));
	await expect.element(ask).toBeChecked();
});

test('a group row names and describes its radio group', async () => {
	await render(CardHarness, { view: 'rows', rows: kinds });

	await expect
		.element(page.getByRole('radiogroup', { name: 'Approvals', exact: true }))
		.toHaveAccessibleDescription('When a session stops to ask you first.');
});

test('an action row button keeps its own name and takes the description', async () => {
	await render(CardHarness, { view: 'rows', rows: kinds });

	await expect
		.element(page.getByRole('button', { name: signOutRow.title, exact: true }))
		.toHaveAccessibleDescription('Every browser and phone signed in as you.');
});

test('a link row is named by its title, description and value', async () => {
	await render(CardHarness, { view: 'rows', rows: kinds });

	await expect
		.element(
			page.getByRole('link', {
				name: 'Daemons Machines that run sessions for this hub. 3 paired',
				exact: true
			})
		)
		.toBeInTheDocument();
});

test('a disabled row dims its text; a disabled link row has no href, leaves the tab order and does not fill on hover', async () => {
	await render(CardHarness, {
		view: 'rows',
		rows: [
			{
				id: 'mute',
				kind: 'switch',
				title: 'Mute every session',
				description: 'Turned off by your hub admin.',
				disabled: true
			},
			{ id: 'region', kind: 'link', title: 'Region', value: 'eu-west', disabled: true },
			{ id: 'address', kind: 'link', title: 'Address', value: 'hub.example.com' }
		]
	});
	const region = element('region');
	const address = element('address');

	for (const name of ['card-row-title', 'card-row-description']) {
		const node = part('mute', name);
		expect(getComputedStyle(node).color, name).toBe(
			resolve('var(--palta-color-content-disabled)', node)
		);
	}
	expect(region.hasAttribute('href')).toBe(false);
	expect(region.getAttribute('role')).toBe('link');
	expect(region.getAttribute('aria-disabled')).toBe('true');

	await start().click();
	await userEvent.tab();
	await expect.element(page.getByRole('link', { name: /^Address/ })).toHaveFocus();

	await userEvent.hover(region);
	await frames(2);
	await settle(region);
	expect(fill(region)).toBe(computed('background-color', 'transparent', region));

	await userEvent.hover(address);
	await expect
		.poll(() => fill(address))
		.toBe(computed('background-color', 'var(--palta-color-state-hover)', address));
});

test('a control stays centered beside three lines of text, and with tall sits 2px below the top of the title', async () => {
	await render(CardHarness, {
		view: 'rows',
		width: '480px',
		rows: [
			{ ...askRow, id: 'wrap', description: longDescription },
			{ ...askRow, id: 'tall', title: 'Shell commands', description: longDescription, tall: true }
		]
	});
	const track = (id: string) => part(id, 'switch');
	const description = part('wrap', 'card-row-description');
	const line = parseFloat(getComputedStyle(description).lineHeight);

	expect(rect(description).height).toBeGreaterThan(line * 2.5);
	near(middle(rect(track('wrap'))), middle(rect(element('wrap'))), 'switch middle', 0.5);
	near(
		rect(track('tall')).top - rect(part('tall', 'card-row-title')).top,
		2,
		'tall switch below the title top',
		0.5
	);
});

test('a radio group goes under the text on its inline start, and a segmented one stays at the end beside it', async () => {
	await render(CardHarness, {
		view: 'rows',
		width: '480px',
		rows: [approvalsRow, { id: 'layout', kind: 'segmented', title: 'Layout' }]
	});
	const radios = rect(part('approvals', 'radio-group'));
	const segments = rect(part('layout', 'radio-group'));

	near(radios.left, rect(part('approvals', 'card-row-title')).left, 'radio group start', 0.5);
	expect(
		radios.top - rect(part('approvals', 'card-row-description')).bottom
	).toBeGreaterThanOrEqual(11.5);
	near(segments.right, contentBox(element('layout')).right, 'segmented end', 0.5);
	expect(segments.top).toBeLessThan(rect(part('layout', 'card-row-title')).bottom);
});

test('in a 25rem card a segmented group goes under the text on its inline start, 12px below the description', async () => {
	await render(CardHarness, {
		view: 'rows',
		width: '25rem',
		rows: [
			{
				id: 'layout',
				kind: 'segmented',
				title: 'Layout',
				description: 'How sessions are listed.'
			}
		]
	});
	const segments = rect(part('layout', 'radio-group'));

	near(segments.left, rect(part('layout', 'card-row-title')).left, 'segmented start', 0.5);
	expect(segments.top - rect(part('layout', 'card-row-description')).bottom).toBeGreaterThanOrEqual(
		11.5
	);
});

test('a tall select row puts the trigger 12px under the text at full width in a 25rem card, and on the title line as wide as its value in a 30rem card', async () => {
	const rows: Row[] = [
		{
			id: 'model',
			kind: 'select',
			title: 'Default model',
			description: 'Used when a kit does not name one.',
			tall: true
		}
	];
	const { rerender } = await render(CardHarness, { view: 'rows', width: '25rem', rows });
	const trigger = () => rect(part('model', 'select-trigger'));

	expect(trigger().top - rect(part('model', 'card-row-description')).bottom).toBeGreaterThanOrEqual(
		11.5
	);
	near(trigger().width, contentBox(element('model')).width, 'narrow trigger width', 0.5);

	await rerender({ view: 'rows', width: '30rem', rows });
	await expect.poll(() => trigger().top).toBeLessThan(rect(part('model', 'card-row-title')).bottom);
	const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
	expect(trigger().width).toBeGreaterThanOrEqual(7 * rem - 0.5);
	expect(trigger().width).toBeLessThan(contentBox(element('model')).width - 0.5);
});

const links: Row[] = [
	{
		id: 'hub',
		kind: 'link',
		title: 'Hub',
		value: 'https://hub-eu-west.example.com/projects/palta/settings/keys'
	},
	daemonsRow,
	{ id: 'keys', kind: 'link', title: 'Keys', value: '2' },
	{ id: 'kits', kind: 'link', title: 'Kits', value: '5' }
];

test('in a 320px card a long link row value takes at most half the card and is cut off', async () => {
	await render(CardHarness, { view: 'rows', width: '320px', rows: links });
	const value = part('hub', 'card-row-value');

	expect(rect(value).width).toBeLessThanOrEqual(rect(element('card')).width / 2 + 0.5);
	expect(value.scrollWidth).toBeGreaterThan(value.clientWidth);
});

test('right to left the link row chevron is mirrored', async () => {
	const { rerender } = await render(CardHarness, { view: 'rows', rows: links });
	const chevron = () => style(part('hub', 'card-row-chevron'), 'scale');

	expect(chevron()).not.toBe('-1 1');
	await rerender({ view: 'rows', rows: links, dir: 'rtl' });
	await expect.poll(chevron).toBe('-1 1');
});

test('right to left a link row value in a left-to-right script runs left to right', async () => {
	await render(CardHarness, { view: 'rows', rows: links, dir: 'rtl' });

	expect(style(part('hub', 'card-row-value'), 'direction')).toBe('ltr');
});

test('link rows reach the card edges, and the first takes the card corner radius', async () => {
	await render(CardHarness, { view: 'rows', rows: links });
	const card = rect(element('card'));
	const row = rect(element('hub'));

	near(row.left, card.left, 'row start', 0.5);
	near(row.right, card.right, 'row end', 0.5);
	expect(style(element('hub'), 'border-start-start-radius')).toBe(
		computed('border-start-start-radius', 'var(--palta-radius-lg)', element('hub'))
	);
});

test('the rules on both sides of a hovered or focused link row hide, and the others stay', async () => {
	await render(CardHarness, { view: 'rows', rows: links });
	const rules = () =>
		['daemons', 'keys', 'kits'].map((id) => Number(style(element(id), 'opacity', '::before')));

	expect(rules()).toEqual([1, 1, 1]);
	await userEvent.hover(element('daemons'));
	await expect.poll(rules).toEqual([0, 0, 1]);

	await start().click();
	await expect.poll(rules).toEqual([1, 1, 1]);
	await userEvent.tab();
	await userEvent.tab();
	await expect.element(daemons()).toHaveFocus();
	await expect.poll(rules).toEqual([0, 0, 1]);
});

test('every row after the first has a rule at its top in the rule color, 16px in from both ends', async () => {
	await render(CardHarness, {
		view: 'rows',
		rows: [askRow, { ...askRow, id: 'two' }, { ...askRow, id: 'three' }]
	});
	const second = element('two');

	expect(style(element('ask'), 'border-block-start-width', '::before')).toBe('0px');
	expect(
		['border-block-start-width', 'inset-inline-start', 'inset-inline-end'].map((property) =>
			style(second, property, '::before')
		)
	).toEqual(['1px', '16px', '16px']);
	expect(style(second, 'border-block-start-color', '::before')).toBe(
		resolve('var(--palta-color-border-rule)', second)
	);
});

test('a card is a surface unless flat, and a flat card has no fill, drop, clip or edge', async () => {
	const surface = await render(CardHarness, { view: 'rows', rows: [askRow] });
	expect(element('card').dataset.variant).toBe('surface');
	await surface.unmount();

	await render(CardHarness, { view: 'rows', rows: [askRow], variant: 'flat' });
	const root = element('card');
	expect(root.dataset.variant).toBe('flat');
	expect(fill(root)).toBe('rgba(0, 0, 0, 0)');
	expect(style(root, 'box-shadow')).toBe('none');
	expect(style(root, 'overflow')).toBe('visible');
	expect(style(root, 'content', '::after')).toBe('none');
});

test('a flat card puts 24px between its parts, with no inset and no rule between sections, and keeps the title tier', async () => {
	await render(CardHarness, { view: 'flat-parts' });
	const card = rect(element('card'));
	const [first, second, footer] = ['first', 'second', 'footer'].map((id) => rect(element(id)));
	const title = part('card', 'card-title');
	const surfaceTitle = part('surface-card', 'card-title');
	const tier = (node: Element) =>
		['font-size', 'line-height', 'font-weight'].map((property) => style(node, property));

	near(rect(title).left, card.left, 'title start', 0.5);
	near(rect(element('box')).top, rect(element('header')).bottom + 24, 'box top', 0.5);
	near(second.top, first.bottom + 24, 'second section top', 0.5);
	near(footer.top, second.bottom + 24, 'footer top', 0.5);
	expect(style(element('second'), 'border-block-start-width')).toBe('0px');
	near(rect(element('save')).right, card.right, 'button end', 0.5);
	near(card.bottom, footer.bottom, 'card bottom', 0.5);
	expect(tier(title)).toEqual(tier(surfaceTitle));
});

test('a flat card footer has a 1px rule at its top in the rule color, and its buttons 16px under the rule', async () => {
	await render(CardHarness, { view: 'flat-parts' });
	const footer = element('footer');

	expect(
		['border-block-start-width', 'border-block-start-style'].map((property) =>
			style(footer, property)
		)
	).toEqual(['1px', 'solid']);
	expect(style(footer, 'border-block-start-color')).toBe(
		resolve('var(--palta-color-border-rule)', footer)
	);
	near(rect(element('save')).top, rect(footer).top + 1 + 16, 'button top', 0.5);
});

test('in a 320px flat card a long description wraps', async () => {
	await render(CardHarness, {
		view: 'actions',
		variant: 'flat',
		description:
			'Calls sent when a run ends. Each call carries the run, its status and its files, is signed with the secret below, and is retried three times over an hour before it is marked failed.'
	});
	const description = part('card', 'card-description');
	const range = document.createRange();
	range.selectNodeContents(description);
	const lineTops = new Set(
		[...range.getClientRects()].filter((box) => box.width > 0).map((box) => Math.round(box.top))
	);

	expect(lineTops.size).toBeGreaterThan(1);
	expect(description.scrollWidth).toBeLessThanOrEqual(description.clientWidth);
});

test('in a flat header just wide enough for the text column, the gap and the actions, the actions center on the title line', async () => {
	const props = { view: 'actions', variant: 'flat' } as const;
	const { rerender } = await render(CardHarness, props);
	const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
	const fit = 16 * rem + 12 + rect(part('header', 'card-header-actions')).width;

	await rerender({ ...props, width: `${fit}px` });
	await expect.poll(() => rect(element('header')).width).toBeCloseTo(fit, 1);
	// The title is one line, so its box is its first line box.
	const title = rect(part('header', 'card-title'));
	const actions = rect(part('header', 'card-header-actions'));

	near(title.top, rect(element('header')).top, 'title top', 0.5);
	near(actions.top + actions.height / 2, title.top + title.height / 2, 'actions middle', 0.5);
});

test('actions wrapped under the text start 12px under it and end a flat header, and a surface header 16px under them', async () => {
	const props = { view: 'actions', variant: 'flat', width: '280px' } as const;
	const flat = await render(CardHarness, props);
	const actions = () => rect(part('header', 'card-header-actions'));
	const header = () => rect(element('header'));

	near(actions().top, rect(part('header', 'card-header-text')).bottom + 12, 'actions top', 0.5);
	near(actions().bottom, header().bottom, 'flat header bottom', 0.5);
	near(rect(element('section')).top, header().bottom + 24, 'section top', 0.5);

	await flat.unmount();

	await render(CardHarness, { ...props, variant: 'surface' });
	near(header().bottom, actions().bottom + 16, 'surface header bottom', 0.5);
});

test('rows in a flat card line their text up with the heading and their ends with the card, reaching 8px past both sides', async () => {
	const select: Row = {
		id: 'model',
		kind: 'select',
		title: 'Default model',
		description: 'Used when a kit does not name one.'
	};
	await render(CardHarness, {
		view: 'rows',
		width: '480px',
		variant: 'flat',
		heading: 'Server',
		rows: [daemonsRow, askRow, select]
	});
	const card = rect(element('card'));
	const second = element('ask');
	const inset = (property: string) => parseFloat(style(second, property, '::before'));
	const radius = computed(
		'border-start-start-radius',
		'var(--palta-radius-md)',
		element('daemons')
	);

	near(
		rect(part('daemons', 'card-row-title')).left,
		rect(part('header', 'card-title')).left,
		'row title start',
		0.5
	);
	near(rect(part('ask', 'switch')).right, card.right, 'switch end', 0.5);
	near(rect(element('daemons')).left, card.left - 8, 'row start', 0.5);
	near(
		rect(second).left + inset('inset-inline-start'),
		rect(part('ask', 'card-row-title')).left,
		'rule start',
		0.5
	);
	near(rect(second).right - inset('inset-inline-end'), card.right, 'rule end', 0.5);
	near(
		contentBox(element('daemons')).top,
		rect(element('header')).bottom + 24,
		'first row content top',
		0.5
	);
	near(rect(element('model')).bottom, card.bottom + 10, 'last row bottom', 0.5);
	expect(
		[
			'border-start-start-radius',
			'border-start-end-radius',
			'border-end-start-radius',
			'border-end-end-radius'
		].map((property) => style(element('daemons'), property))
	).toEqual([radius, radius, radius, radius]);
});

test('in a flat card a list section puts its rows text on the heading start, 24px under the header, and ends the card at the last row text', async () => {
	await render(CardHarness, { view: 'list', variant: 'flat' });
	const first = rect(part('first-row', 'list-row-title'));

	near(first.left, rect(part('header', 'card-title')).left, 'row title start', 0.5);
	near(first.top, rect(element('header')).bottom + 24, 'first row title top', 0.5);
	near(
		rect(element('card')).bottom,
		rect(part('second-row', 'list-row-title')).bottom,
		'card bottom',
		0.5
	);
});

test('a table without a variant in a flat card is plain, its text on the card title, and plain in a dialog around the card', async () => {
	const flat = await render(CardHarness, { view: 'table', variant: 'flat' });
	expect(tableVariant()).toBe('plain');
	near(
		textStart(page.getByRole('cell', { name: 'Build finished' }).element()),
		textStart(page.getByRole('heading', { name: 'Webhooks' }).element()),
		'the cell text on the title',
		0.5
	);
	await flat.unmount();

	await render(CardHarness, { view: 'table', variant: 'flat', inDialog: true });
	await expect.poll(tableVariant).toBe('plain');
});

test('a table follows its card when the variant changes after mount: its header sticks on a surface, not on flat', async () => {
	const { rerender } = await render(CardHarness, { view: 'table', variant: 'surface' });
	expect(tableSticky()).toBe('');

	await rerender({ view: 'table', variant: 'flat' });
	await expect.poll(tableSticky).toBeNull();

	await rerender({ view: 'table', variant: 'surface' });
	await expect.poll(tableSticky).toBe('');
});

test('the title, the description and the title and description of every row kind take text-wrap pretty, or balance where pretty is missing', async () => {
	const header = await render(CardHarness, {
		view: 'actions',
		description: 'Calls sent when a run ends.'
	});
	wrapsPretty({
		title: part('header', 'card-title'),
		description: part('header', 'card-description')
	});
	await header.unmount();

	await render(CardHarness, { view: 'rows', rows: kinds });
	wrapsPretty(
		Object.fromEntries(
			kinds.flatMap(({ id }) => [
				[`${id} title`, part(id, 'card-row-title')],
				[`${id} description`, part(id, 'card-row-description')]
			])
		)
	);
});
