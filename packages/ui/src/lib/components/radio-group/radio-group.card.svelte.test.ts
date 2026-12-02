import { expect, test } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { forcedColors, resolve, settle, shownColors } from '../style.test.utils.js';
import RadioGroupCardHarness from './RadioGroupCardHarness.test.svelte';
import { input, radio } from './radio-group.test.utils.js';

const storage = [
	{ value: 'ssd', label: 'SSD', description: 'Fast reads and writes for databases.' },
	{ value: 'hdd', label: 'HDD', description: 'Large volumes at a lower price.' },
	{ value: 'archive', label: 'Archive', description: 'Kept for years and restored within hours.' }
];

const charts = [
	{ value: 'line', label: 'Line', description: 'Change over time.' },
	{ value: 'bar', label: 'Bar', description: 'Compare amounts across groups.' },
	{ value: 'area', label: 'Area', description: 'Totals over time, stacked.' },
	{ value: 'scatter', label: 'Scatter', description: 'How two measures relate.' },
	{ value: 'pie', label: 'Pie', description: 'Parts of one whole.' }
];

/** The card of a radio: the label around it. */
const cardOf = (name: string) => {
	const card = input(name).closest('label');
	if (!card) throw new Error(`${name} is not inside a label`);
	return card;
};

/** The color of each side of an element's border, top first. */
const edge = (element: Element) => {
	const style = getComputedStyle(element);
	return [
		style.borderTopColor,
		style.borderRightColor,
		style.borderBottomColor,
		style.borderLeftColor
	];
};

/** The same color on every side, top first. */
const all = (color: string) => [color, color, color, color];

/**
 * The color a radio's dot paints in: the color in its background image, or its text color when
 * the image draws in currentColor.
 */
const dotColor = (control: Element) => {
	const style = getComputedStyle(control);
	return shownColors(style.backgroundImage)[0] ?? style.color;
};

/**
 * Moves the pointer onto the note above the group, off every card, so no card reads as hovered
 * wherever the pointer was left.
 */
const pointerOffCards = () => commands.mouse({ to: { selector: '#storage-note', x: 0.5, y: 0.5 } });

/** The fill, edge and dot of a radio. */
const look = (control: Element) => ({
	fill: getComputedStyle(control).backgroundColor,
	edge: edge(control),
	dot: dotColor(control)
});

test('a card radio keeps the aria-describedby it is given, after its description', async () => {
	await render(RadioGroupCardHarness, {
		options: [{ ...storage[0], 'aria-describedby': 'storage-note' }, ...storage.slice(1)]
	});

	await expect
		.element(radio('SSD'))
		.toHaveAccessibleDescription('Fast reads and writes for databases. Billed by the month.');
});

test('an aria-label or aria-labelledby given to a card radio names it, and its description still describes it', async () => {
	await render(RadioGroupCardHarness, {
		options: [
			{ ...storage[0], 'aria-label': 'Solid state drive' },
			{ ...storage[1], 'aria-labelledby': 'storage-name' },
			storage[2]
		]
	});

	await expect
		.element(radio('Solid state drive'))
		.toHaveAccessibleDescription('Fast reads and writes for databases.');
	await expect
		.element(radio('Hard disk drive'))
		.toHaveAccessibleDescription('Large volumes at a lower price.');
});

test('the radio sits at the start of its card on the first line of the label, and the description is smaller than the label', async () => {
	await render(RadioGroupCardHarness, { options: storage, value: 'ssd', columns: 3 });
	const card = cardOf('SSD');
	const control = input('SSD');
	const label = card.querySelector('[data-slot="radio-group-item-label"]')!;
	const description = card.querySelector('[data-slot="radio-group-item-description"]')!;
	const [cardBox, radioBox, labelBox] = [card, control, label].map((element) =>
		element.getBoundingClientRect()
	);
	const style = getComputedStyle(card);
	const inset = parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
	const fontSize = (element: Element) => parseFloat(getComputedStyle(element).fontSize);

	expect(
		Math.abs(radioBox.left - (cardBox.left + inset)),
		'radio at the start'
	).toBeLessThanOrEqual(0.5);
	expect(labelBox.left, 'label after the radio').toBeGreaterThanOrEqual(radioBox.right);
	expect(
		Math.abs(radioBox.top + radioBox.height / 2 - (labelBox.top + labelBox.height / 2)),
		'radio on the first line'
	).toBeLessThanOrEqual(1);
	expect(fontSize(description)).toBeLessThan(fontSize(label));
});

test("a card's label and description take text-wrap-style balance", async () => {
	await render(RadioGroupCardHarness, { options: charts });
	const card = cardOf('Bar');
	const style = (part: string) => {
		const node = card.querySelector(`[data-slot="radio-group-item-${part}"]`)!;
		return getComputedStyle(node).getPropertyValue('text-wrap-style');
	};

	expect({ label: style('label'), description: style('description') }).toEqual({
		label: 'balance',
		description: 'balance'
	});
});

test('a checked card radio is filled with the action color around an on-action dot, its card has the 60% action edge, and an unchecked card keeps the rest edge', async () => {
	await render(RadioGroupCardHarness, { options: storage, value: 'ssd' });
	await pointerOffCards();
	const checked = cardOf('SSD');
	await settle(checked.parentElement!);
	const action = resolve('var(--palta-color-action)', checked);

	expect(look(input('SSD')), 'radio').toEqual({
		fill: action,
		edge: all(action),
		dot: resolve('var(--palta-color-on-action)', checked)
	});
	expect(edge(checked), 'checked card').toEqual(
		all(resolve('color-mix(in oklab, var(--palta-color-action) 60%, transparent)', checked))
	);
	expect(edge(cardOf('HDD')), 'unchecked card').toEqual(
		all(resolve('var(--palta-color-border-default)', checked))
	);
});

test('hover gives an unchecked card the strong border edge', async (context) => {
	if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
	await render(RadioGroupCardHarness, { options: storage, value: 'ssd' });
	const card = cardOf('HDD');

	await userEvent.hover(card);
	expect(card.matches(':hover')).toBe(true);
	await settle(card);
	expect(edge(card)).toEqual(all(resolve('var(--palta-color-border-strong)', card)));
});

test('an invalid card group rings each unchecked radio in the danger color, and its cards and checked radio look as in a valid group', async () => {
	const { rerender } = await render(RadioGroupCardHarness, { options: storage, value: 'ssd' });
	const group = cardOf('SSD').closest('[role="radiogroup"]')!;
	const cards = () =>
		storage.map(({ label }) => ({
			edge: edge(cardOf(label)),
			fill: getComputedStyle(cardOf(label)).backgroundColor
		}));
	await pointerOffCards();
	await settle(group);
	const valid = { cards: cards(), checked: look(input('SSD')) };

	await rerender({ invalid: true });
	await pointerOffCards();
	await settle(group);
	const danger = resolve('var(--palta-color-status-danger)', group);
	for (const name of ['HDD', 'Archive']) expect(edge(input(name)), name).toEqual(all(danger));
	expect(cards(), 'cards').toEqual(valid.cards);
	expect(look(input('SSD')), 'checked radio').toEqual(valid.checked);
});

test('a disabled checked card radio has the disabled checked colors', async () => {
	await render(RadioGroupCardHarness, { options: storage, value: 'hdd', disabled: true });
	const control = input('HDD');
	await settle(control);

	expect(getComputedStyle(control).backgroundColor, 'fill').toBe(
		resolve('var(--palta-color-state-selected)', control)
	);
	expect(dotColor(control), 'dot').toBe(resolve('var(--palta-color-content-disabled)', control));
});

test('the arrows check the cards in page order, not by grid row, going round', async () => {
	await render(RadioGroupCardHarness, { options: charts, value: 'line', columns: 3 });

	input('Line').focus();
	const steps: [string, string][] = [
		['ArrowDown', 'Bar'],
		['ArrowRight', 'Area'],
		['ArrowDown', 'Scatter'],
		['ArrowRight', 'Pie'],
		['ArrowRight', 'Line'],
		['ArrowUp', 'Pie'],
		['ArrowLeft', 'Scatter']
	];
	for (const [key, name] of steps) {
		await userEvent.keyboard(`{${key}}`);
		await expect.element(radio(name)).toHaveFocus();
		await expect.element(radio(name)).toBeChecked();
	}
});

test('a disabled card shows the not-allowed cursor all over', async () => {
	await render(RadioGroupCardHarness, { options: storage, value: 'hdd', disabled: true });

	for (const name of ['SSD', 'HDD']) {
		const card = cardOf(name);
		const cursors = [card, ...card.querySelectorAll('*')].map(
			(element) => getComputedStyle(element).cursor
		);
		expect(new Set(cursors), name).toEqual(new Set(['not-allowed']));
	}
});

test('checking a card moves nothing', async () => {
	await render(RadioGroupCardHarness, { options: storage, value: 'ssd', columns: 3 });
	const group = cardOf('SSD').closest('[role="radiogroup"]')!;
	const layout = () =>
		[group, ...group.querySelectorAll('*')].map((element) =>
			element.getBoundingClientRect().toJSON()
		);
	const before = layout();

	await radio('HDD').click();
	await expect.element(radio('HDD')).toBeChecked();
	await settle(group);
	expect(layout()).toEqual(before);
});

test('in forced colors a checked card radio has a Highlight ring and dot on Canvas', async (context) => {
	const system = await forcedColors(context);
	await render(RadioGroupCardHarness, { options: storage, value: 'ssd' });
	await pointerOffCards();
	const node = input('SSD');
	await settle(node);
	const style = getComputedStyle(node);

	expect([style.borderTopColor, style.color, style.backgroundColor]).toEqual([
		system('Highlight'),
		system('Highlight'),
		system('Canvas')
	]);
});
