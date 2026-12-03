import { tick } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { press as pointerPress, start } from '../shared.test.utils.js';
import { forcedColors, line, outline, resolve } from '../style.test.utils.js';
import TimeFieldHarness from './TimeFieldHarness.test.svelte';
import type { HourCycle, Part } from './clock.js';
import type { TimeFieldHourCycle } from './types.js';
import {
	at,
	box,
	focused,
	key,
	periods,
	segment,
	segments,
	shown,
	type
} from './time-field.test.utils.js';

const row = () => box().querySelector<HTMLElement>('[data-slot="time-field-group"]')!;
/** The parts in DOM order. */
const order = () => segments().map((node) => node.dataset.segment);
const locate = (part: Part) => page.elementLocator(segment(part));
const format = (locale: string, options: Intl.DateTimeFormatOptions, hour: number, minute = 0) =>
	new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(at(hour, minute));

/** The hour cycle the locale resolves to, before `h24` is read as `h23`. */
const resolved = (locale: string, options: Intl.DateTimeFormatOptions = {}) =>
	new Intl.DateTimeFormat(locale, { hour: 'numeric', ...options }).resolvedOptions().hourCycle;

/** The effective hour cycle of a locale and an `hourCycle` prop. */
function cycle(locale: string, hourCycle?: TimeFieldHourCycle): HourCycle {
	if (hourCycle === 24) return 'h23';
	const hc = resolved(locale, hourCycle === 12 ? { hour12: true } : {});
	return hc === undefined || hc === 'h24' ? 'h23' : hc;
}

const mousedown = (target: Element, button = 0) =>
	target.dispatchEvent(new MouseEvent('mousedown', { button, bubbles: true, cancelable: true }));

test('the hour cycle comes from the locale, from hourCycle 12 and 24, with h24 read as h23', async () => {
	// The cases reach every cycle in this engine: h24 and h11 come from locale tags.
	expect(resolved('en-u-hc-h24')).toBe('h24');
	expect(cycle('ja-u-hc-h11')).toBe('h11');
	expect([cycle('en'), cycle('de'), cycle('de', 12)]).toEqual(['h12', 'h23', 'h12']);

	const want = {
		h12: { min: '1', max: '12', now: '12', text: '12', period: true },
		h11: { min: '0', max: '11', now: '0', text: '00', period: true },
		h23: { min: '0', max: '23', now: '0', text: '00', period: false }
	};
	const cases: [string, TimeFieldHourCycle?][] = [
		['en'],
		['de'],
		['de', 12],
		['en', 24],
		['ja-u-hc-h11'],
		['en-u-hc-h24']
	];
	for (const [locale, hourCycle] of cases) {
		const label = `${locale} ${hourCycle ?? ''}`;
		const { unmount } = await render(TimeFieldHarness, { locale, hourCycle, value: '00:30' });
		const { min, max, now, text, period } = want[cycle(locale, hourCycle)];
		const hour = segment('hour');

		expect(hour.getAttribute('aria-valuemin'), label).toBe(min);
		expect(hour.getAttribute('aria-valuemax'), label).toBe(max);
		expect(hour.getAttribute('aria-valuenow'), label).toBe(now);
		expect(hour.textContent, label).toBe(text);
		expect(order().includes('dayPeriod'), label).toBe(period);
		await unmount();
	}
});

/**
 * The row's children by part: a segment's part, a literal's text in quotes, and the time span
 * with its own children.
 */
function layout() {
	const describe = (node: Element): string => {
		const el = node as HTMLElement;
		switch (el.dataset.slot) {
			case 'time-field-segment':
				return el.dataset.segment!;
			case 'time-field-literal':
				return JSON.stringify(el.textContent);
			case 'time-field-time':
				return `time(${[...el.children].map(describe).join(' ')})`;
			default:
				return `<${el.localName} data-slot="${el.dataset.slot ?? ''}">`;
		}
	};
	return [...row().children].map(describe);
}

/** The layout `formatToParts` gives for a locale and cycle, as `layout` describes the row. */
function partsLayout(locale: string, hourCycle: HourCycle) {
	const parts = new Intl.DateTimeFormat(locale, {
		hour: 'numeric',
		minute: '2-digit',
		hourCycle,
		timeZone: 'UTC'
	}).formatToParts(at(15, 5));
	const describe = (part: Intl.DateTimeFormatPart) =>
		part.type === 'literal' ? JSON.stringify(part.value) : part.type;
	const hour = parts.findIndex((part) => part.type === 'hour');
	const minute = parts.findIndex((part) => part.type === 'minute');
	return [
		...parts.slice(0, hour).map(describe),
		`time(${parts
			.slice(hour, minute + 1)
			.map(describe)
			.join(' ')})`,
		...parts.slice(minute + 1).map(describe)
	];
}

test('the day period and the literals sit where the locale puts them: ko and ja before the hour, ja with no literal there', async () => {
	// The first two children of the row: ko has a literal after the day period, ja none.
	const cases: [string, TimeFieldHourCycle | undefined, RegExp | null][] = [
		['ko', undefined, /^dayPeriod "[^"]+"$/],
		['ja', 12, /^dayPeriod time\(/],
		['en', undefined, null]
	];
	for (const [locale, hourCycle, first] of cases) {
		const { unmount } = await render(TimeFieldHarness, { locale, hourCycle, value: '15:05' });
		const rendered = layout();

		expect(rendered, locale).toEqual(partsLayout(locale, cycle(locale, hourCycle)));
		expect(order(), locale).toEqual(
			locale === 'en' ? ['hour', 'minute', 'dayPeriod'] : ['dayPeriod', 'hour', 'minute']
		);
		for (const literal of row().querySelectorAll('[data-slot="time-field-literal"]'))
			expect(literal.getAttribute('aria-hidden'), locale).toBe('true');
		if (first) expect(rendered.slice(0, 2).join(' '), locale).toMatch(first);
		await unmount();
	}
});

test('in ar-EG under a dir="rtl" ancestor, Tab goes hour, minute, period and the arrows follow the screen: period, hour, minute', async () => {
	const { unmount } = await render(TimeFieldHarness, {
		locale: 'ar-EG',
		dir: 'rtl',
		value: '09:30'
	});
	expect(order()).toEqual(['hour', 'minute', 'dayPeriod']);
	const [period, hour, minute] = (['dayPeriod', 'hour', 'minute'] as const).map((part) =>
		segment(part).getBoundingClientRect()
	);
	expect(period.right).toBeLessThanOrEqual(hour.left + 0.5);
	expect(hour.right).toBeLessThanOrEqual(minute.left + 0.5);

	await start().click();
	for (const part of ['hour', 'minute', 'dayPeriod']) {
		await userEvent.tab();
		expect(focused()).toBe(part);
	}

	const steps: [string, Part][] = [
		['ArrowLeft', 'dayPeriod'],
		['ArrowLeft', 'dayPeriod'],
		['ArrowRight', 'hour'],
		['ArrowRight', 'minute'],
		['ArrowRight', 'minute'],
		['ArrowLeft', 'hour']
	];
	segment('hour').focus();
	for (const [name, part] of steps) {
		await key(name);
		expect(focused(), `rtl ${name}`).toBe(part);
	}
	await unmount();

	await render(TimeFieldHarness, { value: '09:30' });
	const ltr: [string, Part][] = [
		['ArrowLeft', 'hour'],
		['ArrowRight', 'minute'],
		['ArrowRight', 'dayPeriod'],
		['ArrowRight', 'dayPeriod'],
		['ArrowLeft', 'minute']
	];
	segment('hour').focus();
	for (const [name, part] of ltr) {
		await key(name);
		expect(focused(), `ltr ${name}`).toBe(part);
	}
});

test('the focused segment takes the selected fill and the others none', async () => {
	await render(TimeFieldHarness, { value: '09:30' });
	segment('minute').focus();
	const fill = (part: Part) => getComputedStyle(segment(part)).backgroundColor;

	expect(fill('minute')).toBe(resolve('var(--palta-color-state-selected)', segment('minute')));
	for (const part of ['hour', 'dayPeriod'] as const)
		expect(fill(part), part).toBe('rgba(0, 0, 0, 0)');
});

test('a segment keeps its size as its value changes, nothing beside it moves, and the day period sits in the middle of its room', async () => {
	const parts = () => [
		box(),
		...box().querySelectorAll<HTMLElement>(
			'[data-slot="time-field-segment"], [data-slot="time-field-literal"]'
		)
	];
	const edges = () =>
		parts().map((node) => {
			const { left, right, top, bottom } = node.getBoundingClientRect();
			return [left, right, top, bottom];
		});
	// ms names its day periods PG and PTG: the 12:00 name is the wider one.
	const [midnight, noon] = periods('ms');
	expect(noon.length).toBeGreaterThan(midnight.length);
	/** How far the day period's text sits from the middle of its segment. */
	const offCenter = () => {
		const text = document.createRange();
		text.selectNodeContents(segment('dayPeriod'));
		const [inner, outer] = [
			text.getBoundingClientRect(),
			segment('dayPeriod').getBoundingClientRect()
		];
		return Math.abs(inner.left + inner.width / 2 - (outer.left + outer.width / 2));
	};
	const cases: [Record<string, unknown>, [Part, string, string[]][]][] = [
		[
			{ value: '01:30' },
			[
				['hour', 'ArrowDown', ['12', '30', 'AM']],
				['hour', 'Backspace', ['01', '30', 'AM']],
				['hour', 'Backspace', ['(--)', '30', 'AM']],
				['minute', 'Delete', ['(--)', '03', 'AM']],
				['minute', 'Delete', ['(--)', '(--)', 'AM']],
				['dayPeriod', 'ArrowUp', ['(--)', '(--)', 'PM']],
				['dayPeriod', 'Delete', ['(--)', '(--)', '(AM)']]
			]
		],
		[
			{ value: '09:30', locale: 'ms', hourCycle: 12 },
			[
				['dayPeriod', 'ArrowUp', ['09', '30', noon]],
				['dayPeriod', 'Delete', ['09', '30', `(${midnight})`]]
			]
		]
	];
	for (const [props, steps] of cases) {
		const { unmount } = await render(TimeFieldHarness, props);
		const rest = edges();
		expect(offCenter()).toBeLessThan(0.5);
		for (const [part, name, want] of steps) {
			segment(part).focus();
			await key(name);
			expect(shown(), `${part} ${name}`).toEqual(want);
			edges().forEach((now, index) => {
				const at = `${part} ${name}, part ${index}`;
				now.forEach((edge, side) =>
					expect(Math.abs(edge - rest[index][side]), at).toBeLessThan(0.1)
				);
			});
			expect(offCenter(), `${part} ${name}: the day period text`).toBeLessThan(0.5);
		}
		await unmount();
	}
});

test('in forced colors empty segments are GrayText and set ones are not', async (context) => {
	const system = await forcedColors(context);
	await render(TimeFieldHarness, { hourCycle: 12 });
	segment('hour').focus();
	await type('9');
	(document.activeElement as HTMLElement).blur();
	const color = (part: Part) => getComputedStyle(segment(part)).color;

	expect(system('GrayText')).not.toBe(system('CanvasText'));
	expect(color('hour')).toBe(system('CanvasText'));
	expect(color('minute')).toBe(system('GrayText'));
	expect(color('dayPeriod')).toBe(system('GrayText'));
});

test('in forced colors the segments and literals of a disabled field are GrayText', async (context) => {
	const system = await forcedColors(context);
	await render(TimeFieldHarness, { value: '18:00', disabled: true });
	const literals = [...box().querySelectorAll<HTMLElement>('[data-slot="time-field-literal"]')];

	expect(system('GrayText')).not.toBe(system('CanvasText'));
	expect(literals.length).toBeGreaterThan(0);
	for (const node of [...segments(), ...literals])
		expect(getComputedStyle(node).color, node.textContent!).toBe(system('GrayText'));
});

test('in forced colors an invalid field draws a second 1px CanvasText line inside its edge', async (context) => {
	const system = await forcedColors(context);
	await render(TimeFieldHarness, { error: 'Pick a time within opening hours.' });

	expect(outline(box())).toEqual(line(system('CanvasText'), '-2px'));
});

/**
 * The ink in each row of a screenshot of `element`, as runs of columns: pixels away from the color
 * of its top left corner, which is padding. Rows with no ink are left out.
 */
async function inkRuns(element: HTMLElement) {
	const base64 = await page.screenshot({ element, save: false });
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
	const canvas = document.createElement('canvas');
	canvas.width = bitmap.width;
	canvas.height = bitmap.height;
	const context = canvas.getContext('2d');
	if (!context) throw new Error('no 2d context');
	context.drawImage(bitmap, 0, 0);
	const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
	const rows: string[] = [];
	for (let y = 0; y < height; y++) {
		const runs: string[] = [];
		let from = -1;
		for (let x = 0; x <= width; x++) {
			const i = (y * width + x) * 4;
			const ink =
				x < width && [0, 1, 2].reduce((sum, c) => sum + Math.abs(data[i + c] - data[c]), 0) > 60;
			if (ink && from < 0) from = x;
			if (!ink && from >= 0) {
				runs.push(`${from}-${x - 1}`);
				from = -1;
			}
		}
		if (runs.length > 0) rows.push(runs.join(' '));
	}
	return rows;
}

test('in forced colors an empty hour or minute paints its bar and no dashes', async (context) => {
	await forcedColors(context);
	await render(TimeFieldHarness, { hourCycle: 12 });
	const rows = await inkRuns(segment('minute'));

	// Every row with ink is the bar: one run, across the same columns.
	expect(rows.length).toBeGreaterThan(0);
	expect(rows, rows.join(' | ')).toEqual(rows.map(() => rows[0]));
	expect(rows[0]).not.toContain(' ');
});

test('an empty hour or minute draws a bar across its room in place of its dashes', async () => {
	await render(TimeFieldHarness, { hourCycle: 12 });
	segment('hour').focus();
	await type('9');
	(document.activeElement as HTMLElement).blur();
	const fill = (part: Part) =>
		getComputedStyle(segment(part)).getPropertyValue('-webkit-text-fill-color');
	const bar = (part: Part) => {
		const style = getComputedStyle(segment(part), '::after');
		return style.visibility === 'visible' && style.borderTopStyle === 'solid'
			? parseFloat(style.borderTopWidth)
			: 0;
	};

	expect(shown()).toEqual(['09', '(--)', '(AM)']);
	expect(fill('minute')).toBe('rgba(0, 0, 0, 0)');
	expect(bar('minute')).toBeGreaterThan(0);
	for (const part of ['hour', 'dayPeriod'] as const) {
		expect(fill(part), part).not.toBe('rgba(0, 0, 0, 0)');
		expect(bar(part), part).toBe(0);
	}
});

test('in a Field the box is as wide as its segments, its padding and its border', async () => {
	await render(TimeFieldHarness, { value: '15:05' });
	const style = getComputedStyle(box());
	const edges = ['padding-left', 'padding-right', 'border-left-width', 'border-right-width'].reduce(
		(sum, name) => sum + parseFloat(style.getPropertyValue(name)),
		0
	);

	expect(box().getBoundingClientRect().width).toBeCloseTo(
		row().getBoundingClientRect().width + edges,
		0
	);
});

test('each segment has its range, value and value text, and an empty one reads Empty', async () => {
	const { rerender } = await render(TimeFieldHarness, { value: '15:05' });
	const want = {
		hour: ['1', '12', '3', format('en', { hour: 'numeric', hourCycle: 'h12' }, 15)],
		minute: ['0', '59', '5', '05'],
		dayPeriod: ['0', '1', '1', 'PM']
	};
	for (const [part, [min, max, now, text]] of Object.entries(want)) {
		const node = segment(part as Part);
		expect(
			['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'].map((name) =>
				node.getAttribute(name)
			),
			part
		).toEqual([min, max, now, text]);
	}

	await rerender({ value: '' });
	for (const node of segments()) {
		expect(node.hasAttribute('aria-valuenow'), node.dataset.segment).toBe(false);
		expect(node.getAttribute('aria-valuetext'), node.dataset.segment).toBe('Empty');
	}

	segment('hour').focus();
	await type('3');
	expect(focused()).toBe('minute');
	await expect.element(locate('hour')).toHaveAttribute('aria-valuenow', '3');
	await expect.element(locate('hour')).toHaveAttribute('aria-valuetext', '3');
});

test('the segments are named by their part and the label, and the first one, or every one while invalid, is described', async () => {
	const value = format('en', { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' }, 15, 5);
	const { rerender, unmount } = await render(TimeFieldHarness, {
		value: '15:05',
		description: 'Local time.',
		required: true
	});
	const group = page.getByRole('group', { name: 'Start time' });

	await expect.element(group).toHaveAccessibleDescription(`${value} Local time.`);
	await expect.element(locate('hour')).toHaveAccessibleName('Hour Start time');
	await expect.element(locate('minute')).toHaveAccessibleName('Minute Start time');
	await expect.element(locate('dayPeriod')).toHaveAccessibleName('AM/PM Start time');
	await expect.element(locate('hour')).toHaveAccessibleDescription('Local time.');
	await expect.element(locate('minute')).toHaveAccessibleDescription('');
	await expect.element(locate('dayPeriod')).toHaveAccessibleDescription('');
	for (const node of segments()) {
		expect(node.getAttribute('aria-required'), node.dataset.segment).toBe('true');
		expect(node.getAttribute('aria-invalid'), node.dataset.segment).not.toBe('true');
	}

	await rerender({ error: 'Enter a time' });
	for (const part of ['hour', 'minute', 'dayPeriod'] as const) {
		await expect.element(locate(part)).toHaveAccessibleDescription('Local time. Enter a time');
		await expect.element(locate(part)).toHaveAttribute('aria-invalid', 'true');
	}
	await rerender({ value: '' });
	await expect.element(group).toHaveAccessibleDescription('Local time. Enter a time');
	await unmount();

	await render(TimeFieldHarness, { field: false, value: '15:05' });
	await expect.element(page.getByRole('group', { name: 'Start time' })).toBeInTheDocument();
	await expect.element(locate('hour')).toHaveAccessibleName('Hour Start time');
	await expect.element(locate('dayPeriod')).toHaveAccessibleName('AM/PM Start time');
});

test('a value from outside fills every segment and calls nothing', async () => {
	const onValueChange = vi.fn();
	const { rerender } = await render(TimeFieldHarness, { value: '09:30', onValueChange });

	await rerender({ value: '18:45' });
	expect(shown()).toEqual(['06', '45', 'PM']);
	segment('hour').focus();
	await type('3');
	await rerender({ value: '' });
	expect(shown()).toEqual(['(--)', '(--)', '(AM)']);
	expect(onValueChange.mock.calls).toEqual([['15:45']]);
});

test('a value from outside that is not HH:mm in range empties every segment', async () => {
	const { rerender } = await render(TimeFieldHarness, { value: '09:30' });
	for (const value of ['24:00', '12:60', '9:30', '09:30:00', '0930', 'noon']) {
		await rerender({ value });
		expect(shown(), value).toEqual(['(--)', '(--)', '(AM)']);
		await rerender({ value: '09:30' });
		expect(shown()).toEqual(['09', '30', 'AM']);
	}
});

test('a change of hourCycle or locale shows the value in the new clock and clears a partial time', async () => {
	const set = await render(TimeFieldHarness, { value: '15:05' });
	await set.rerender({ hourCycle: 24 });
	expect(shown()).toEqual(['15', '05']);
	await set.rerender({ hourCycle: undefined, locale: 'ko' });
	expect(shown()).toEqual(['오후', '03', '05']);
	await set.unmount();

	const partial = await render(TimeFieldHarness, { locale: 'ko' });
	segment('dayPeriod').focus();
	await type('p3');
	expect(shown()).toEqual(['오후', '03', '(--)']);
	await partial.rerender({ locale: 'en' });
	expect(shown()).toEqual(['(--)', '(--)', '(AM)']);
});

test('a mousedown on the box outside the segments focuses the first empty segment, else the last', async () => {
	await render(TimeFieldHarness, { hourCycle: 24 });
	mousedown(box());
	expect(focused()).toBe('hour');
	await type('9');
	await start().click();

	mousedown(row().querySelector('[data-slot="time-field-literal"]')!);
	expect(focused()).toBe('minute');
	await type('30');
	await start().click();
	mousedown(row(), 2);
	expect(focused()).toBe(null);
	mousedown(segment('hour'));
	expect(focused()).toBe(null);
	mousedown(box());
	expect(focused()).toBe('minute');
});

test('a disabled field has no tab stops, takes no focus from a click and ignores keys', async () => {
	const onValueChange = vi.fn();
	await render(TimeFieldHarness, { value: '18:00', disabled: true, onValueChange });

	for (const node of segments())
		expect(node.getAttribute('aria-disabled'), node.dataset.segment).toBe('true');
	await start().click();
	await userEvent.tab();
	expect(focused()).toBe(null);
	for (const part of ['hour', 'minute', 'dayPeriod'] as const) {
		await pointerPress(page.elementLocator(segment(part)));
		expect(focused(), part).toBe(null);
	}
	segment('minute').dispatchEvent(
		new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })
	);
	await tick();
	expect(shown()).toEqual(['06', '00', 'PM']);
	expect(onValueChange).not.toHaveBeenCalled();
});

test('on a coarse pointer the field takes no tap above its box', async (context) => {
	onTestFinished(async () => {
		await commands.emulateTouch(false);
	});
	if (!(await commands.emulateTouch(true)))
		context.skip('the engine cannot emulate a touch screen');
	await render(TimeFieldHarness);
	expect(matchMedia('(pointer: coarse)').matches).toBe(true);
	const field = box();
	field.scrollIntoView({ block: 'center' });
	const top = field.getBoundingClientRect().top;
	const minute = segment('minute').getBoundingClientRect();
	const x = minute.left + minute.width / 2;

	expect(field.contains(document.elementFromPoint(x, top + 1)), '1px inside the top').toBe(true);
	expect(field.contains(document.elementFromPoint(x, top - 4)), '4px above').toBe(false);
});
