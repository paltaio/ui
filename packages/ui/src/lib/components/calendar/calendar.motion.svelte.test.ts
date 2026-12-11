import { flushSync } from 'svelte';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { frame, parkMouse } from '../shared.test.utils.js';
import { alpha, finish, lasting, seek } from '../style.test.utils.js';
import CalendarHarness from './CalendarHarness.test.svelte';
import { dayButton, focusedDay } from './calendar.test.utils.js';

afterEach(parkMouse);

/** Points of the motion, as fractions of each animation's duration, before its end. */
const points = [0, 0.25, 0.5, 0.75];

/**
 * Pauses the animations of `root` and everything in it that take time, measures with `measure` at
 * each of `points`, then finishes them and measures once more, at rest. With nothing animating,
 * every measure is the resting one.
 */
function across<T>(root: Element, measure: () => T) {
	const animations = lasting(root, { subtree: true });
	for (const animation of animations) animation.pause();
	const values = points.map((point) => {
		seek(animations, point);
		return measure();
	});
	finish(animations);
	return [...values, measure()];
}

/** The values strictly between `from` and `to`, more than `margin` from each: points part way. */
const partWay = (values: number[], from: number, to: number, margin: number) =>
	values.filter(
		(value) => value > Math.min(from, to) + margin && value < Math.max(from, to) - margin
	);

/** How much of `el` shows, in percent: its opacity times that of every element around it. */
function shownAt(el: Element) {
	let shown = 100;
	for (let node: Element | null = el; node; node = node.parentElement) {
		shown *= Number(getComputedStyle(node).opacity);
	}
	return shown;
}

/** Where an element sits along the row, from a point that does not move, and how much of it shows. */
interface Measure {
	/** Pixels from the point. */
	at: number;
	shown: number;
}

/** A measure taken from where the element rests. */
interface Place {
	/** Pixels from the place the element rests at, along the row. */
	offset: number;
	shown: number;
}

/**
 * Where the button of `date` sits from the left of its weekday header, and how much of it shows;
 * null while the day has no button.
 */
function cell(date: string): Measure | null {
	const button = dayButton(date);
	const td = button?.closest('td');
	const header = td?.closest('table')?.tHead?.rows[0]?.cells[td.cellIndex];
	if (!button || !td || !header) return null;
	const at = button.getBoundingClientRect().left - header.getBoundingClientRect().left;
	return { at, shown: shownAt(button) };
}

/**
 * Where the middle of the month title's text sits from the middle of the title, and how much of
 * it shows.
 */
function title(): Measure | null {
	const node = document.querySelector('[data-slot="calendar-title"]');
	if (!node) return null;
	const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
	let text = walker.nextNode();
	while (text && !text.textContent?.trim()) text = walker.nextNode();
	if (!text?.parentElement) return null;
	const range = document.createRange();
	range.selectNodeContents(text);
	const middle = (box: DOMRect) => box.left + box.width / 2;
	const at = middle(range.getBoundingClientRect()) - middle(node.getBoundingClientRect());
	return { at, shown: shownAt(text.parentElement) };
}

const present = <T>(value: T | null | undefined): value is T => value != null;

/** Each measure taken from the last one, where the element rests. */
const fromRest = (measures: Measure[]): Place[] =>
	measures.map(({ at, shown }) => ({ offset: at - measures.at(-1)!.at, shown }));

/**
 * Fails unless the new month's element starts hidden and slides to its place from `side`: 1 from
 * the right, -1 from the left, at most 12px away.
 */
function expectEnters(measured: Measure[], side: 1 | -1, what: string) {
	expect(measured, `${what} at every point`).toHaveLength(points.length + 1);
	const places = fromRest(measured);
	const offsets = places.map((place) => place.offset * side);
	const shown = places.map((place) => place.shown);
	expect(
		offsets[0],
		`${what} starts off its place, on the side the month comes from`
	).toBeGreaterThan(1);
	expect(Math.max(...offsets), `${what} starts at most 12px off`).toBeLessThanOrEqual(12.5);
	expect(partWay(offsets, 0, 12, 0.5).length, `points with ${what} part way`).toBeGreaterThan(1);
	expect(shown[0], `${what} starts hidden`).toBeLessThan(1);
}

/** Fails unless the element rests in place and fully shown at every point. */
function expectStill(measured: Measure[], what: string) {
	expect(measured, `${what} at every point`).toHaveLength(points.length + 1);
	const moving = fromRest(measured).filter(
		(place) => Math.abs(place.offset) > 0.5 || place.shown < 99
	);
	expect(moving, `points with ${what} off its place or part shown`).toEqual([]);
}

/** The animations that take time in the calendar, by name or the property they move. */
const animationNames = () =>
	lasting(calendarRoot(), { subtree: true }).map((animation) =>
		animation instanceof CSSAnimation
			? animation.animationName
			: animation instanceof CSSTransition
				? animation.transitionProperty
				: animation.id
	);

const calendarRoot = () => {
	const root = document.querySelector('[data-slot="calendar"], [data-slot="range-calendar"]');
	if (!root) throw new Error('no calendar');
	return root;
};

/**
 * Runs `act` and applies its update at once, so the motion it starts is measured from its start.
 */
function flushed(act: () => unknown) {
	act();
	flushSync();
}

const press = (key: string) => () =>
	document.activeElement?.dispatchEvent(
		new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
	);

const click = (name: string) => () =>
	(page.getByRole('button', { name, exact: true }).element() as HTMLElement).click();

const titleText = () => document.querySelector('[data-slot="calendar-title"]')?.textContent?.trim();

test('Page Down slides the next month in from the inline end, cells and title, with no motion at mount and none under reduced motion', async () => {
	const { rerender } = await render(CalendarHarness, { value: '2026-11-12' });
	expect(animationNames(), 'animations at mount').toEqual([]);

	dayButton('2026-11-12')?.focus();
	flushed(press('PageDown'));
	expect(titleText(), 'the key moved to December').toBe('December 2026');
	const turn = across(calendarRoot(), () => ({ cell: cell('2026-12-16'), title: title() }));
	await expect.poll(focusedDay, { message: 'focus on the new day' }).toBe('2026-12-12');
	expectEnters(turn.map((f) => f.cell).filter(present), 1, 'the cell');
	expectEnters(turn.map((f) => f.title).filter(present), 1, 'the title');

	await rerender({ reducedMotion: true });
	flushed(press('PageDown'));
	expect(titleText(), 'the key moved to January').toBe('January 2027');
	const reduced = across(calendarRoot(), () => cell('2027-01-13'));
	expectStill(reduced.filter(present), 'the cell under reduced motion');
});

test('a new first day of the week after a month change slides no cells in', async () => {
	const { rerender } = await render(CalendarHarness, { value: '2026-11-12' });
	dayButton('2026-11-12')?.focus();
	flushed(press('PageDown'));
	expect(titleText(), 'the key moved to December').toBe('December 2026');
	finish(lasting(calendarRoot(), { subtree: true }));
	await expect.poll(animationNames, { message: 'the month change ended' }).toEqual([]);
	// en-GB starts the week on Monday, so most cells move to a new place in their row.
	await rerender({ locale: 'en-GB' });
	expect(animationNames(), 'animations after the week start changes').toEqual([]);
});

test('a microsecond before and after the end of a month turn, the new month shows in full and the old one not at all', async () => {
	await render(CalendarHarness, { value: '2026-11-12' });
	flushed(click('Next month'));
	const root = calendarRoot();
	const animations = lasting(root, { subtree: true });
	expect(animationNames(), 'the turn').toEqual(expect.arrayContaining(['palta-calendar-leave']));
	for (const animation of animations) animation.pause();
	const opacities = (selector: string) =>
		[...root.querySelectorAll(selector)].map((el) => Number(getComputedStyle(el).opacity));
	for (const offset of [-0.001, 0.001]) {
		for (const animation of animations) {
			animation.currentTime = Number(animation.effect?.getComputedTiming().endTime) + offset;
		}
		const live = opacities(
			"[role='grid'] .palta-calendar-cell, .palta-calendar-title-text:not(.palta-calendar-leaving)"
		);
		const leaving = opacities('.palta-calendar-leaving');
		expect(leaving.length, 'leaving copies').toBeGreaterThan(0);
		expect(
			{ live: Math.min(...live), leaving: Math.max(...leaving) },
			`at ${offset}ms from the end`
		).toEqual({ live: expect.closeTo(1, 2), leaving: expect.closeTo(0, 2) });
	}
});

test('after a late frame across the end of a month turn, the new month shows in full', async () => {
	await render(CalendarHarness, { value: '2026-11-12' });
	const root = calendarRoot() as HTMLElement;
	root.style.setProperty('--palta-duration-quick', '600ms');
	const stale: string[] = [];
	let crossed = 0;
	for (let i = 0; crossed < 3 && i < 12; i++) {
		flushed(click(i % 2 ? 'Previous month' : 'Next month'));
		let turn: Animation | undefined;
		for (let f = 0; f < 30 && !turn?.startTime; f++) {
			await frame();
			turn = lasting(root, { subtree: true }).find(
				(a) => a instanceof CSSAnimation && a.animationName === 'palta-calendar-turn'
			);
		}
		if (turn?.startTime != null) {
			const end = Number(turn.startTime) + Number(turn.effect?.getComputedTiming().endTime);
			while (Number(document.timeline.currentTime) < end - 80) await frame();
			// One frame starting before the end and finishing past it; the read follows its render.
			const read = await new Promise<{
				crossed: boolean;
				remaining: number;
				past: number;
				shown: number;
				off: number;
			}>((resolve) =>
				requestAnimationFrame(() => {
					const remaining = end - Number(document.timeline.currentTime);
					// Skip turns where the runner stalled past the last frame before this one started.
					if (remaining <= 16) {
						resolve({ crossed: false, remaining, past: -remaining, shown: 1, off: 0 });
						return;
					}
					const until = performance.now() + remaining + 25;
					while (performance.now() < until);
					const channel = new MessageChannel();
					channel.port1.onmessage = () => {
						const live = [
							...root.querySelectorAll(
								"[role='grid'] .palta-calendar-cell, .palta-calendar-title-text:not(.palta-calendar-leaving)"
							)
						].map((el) => getComputedStyle(el));
						resolve({
							crossed: true,
							remaining,
							past: Number(document.timeline.currentTime) - end,
							shown: Math.min(...live.map((style) => Number(style.opacity))),
							off: Math.max(
								...live.map((style) => Math.abs(Number.parseFloat(style.translate) || 0))
							)
						});
					};
					channel.port2.postMessage(0);
				})
			);
			if (read.crossed) {
				crossed++;
				if (read.shown < 0.9 || read.off > 0.5) stale.push(`turn ${i}: ${JSON.stringify(read)}`);
			}
		}
		while (root.querySelector('.palta-calendar-leaving')) await frame();
	}
	expect(crossed, 'turns whose late frame crossed the end').toBeGreaterThanOrEqual(3);
	expect(stale, 'turns with the new month hidden or off its place after the late frame').toEqual(
		[]
	);
}, 60_000);

test('Previous month slides the month in from the inline start', async () => {
	await render(CalendarHarness, { value: '2026-11-12' });
	flushed(click('Previous month'));
	const turn = across(calendarRoot(), () => cell('2026-10-14'));
	expectEnters(turn.filter(present), -1, 'the cell');
});

test('right to left, Next month slides the month in from the left, its inline end', async () => {
	await render(CalendarHarness, { value: '2026-11-12', dir: 'rtl' });
	flushed(click('Next month'));
	const turn = across(calendarRoot(), () => cell('2026-12-16'));
	expectEnters(turn.filter(present), -1, 'the cell');
});

test('after the second pick of a range, the band, its lines and the half band at its ends fade in, and show at once under reduced motion', async () => {
	const { rerender } = await render(CalendarHarness, { kind: 'range' });
	const output = page.getByTestId('value');
	const cellOf = (date: string) => {
		const td = dayButton(date)?.closest('td');
		if (!td) throw new Error(`${date} has no cell`);
		return td;
	};
	/** The alphas of the band's fill and top line in a middle cell, and of the fill of an end's halves. */
	const band = (middle: string, end: string) => () => {
		const s = getComputedStyle(cellOf(middle));
		const halves = ['::before', '::after'].map((pseudo) =>
			alpha(getComputedStyle(cellOf(end), pseudo).backgroundColor)
		);
		return {
			fill: alpha(s.backgroundColor),
			line: alpha(s.borderTopColor),
			half: Math.max(...halves)
		};
	};
	const parts = ['fill', 'line', 'half'] as const;

	dayButton('2026-11-12')?.click();
	await expect.element(output).toHaveTextContent('2026-11-12 - open');
	// A read of the band before the pick, so the browser has its style to fade from.
	band('2026-11-14', '2026-11-12')();
	flushed(() => dayButton('2026-11-16')?.click());
	const fading = across(calendarRoot(), band('2026-11-14', '2026-11-12'));
	await expect.element(output).toHaveTextContent('2026-11-12 - 2026-11-16');
	for (const part of parts) {
		const values = fading.map((f) => f[part]);
		const end = values.at(-1)!;
		expect(values[0], `${part} as the pick starts its fade`).toBe(0);
		expect(
			partWay(values, 0, end, 0.01).length,
			`points with the ${part} part way`
		).toBeGreaterThan(1);
	}

	await rerender({ reducedMotion: true });
	dayButton('2026-11-20')?.click();
	await expect.element(output).toHaveTextContent('2026-11-20 - open');
	flushed(() => dayButton('2026-11-24')?.click());
	const reduced = across(calendarRoot(), band('2026-11-22', '2026-11-20'));
	await expect.element(output).toHaveTextContent('2026-11-20 - 2026-11-24');
	for (const part of parts) {
		const values = reduced.map((f) => f[part]);
		expect(
			partWay(values, 0, values.at(-1)!, 0.01),
			`points with the ${part} part way under reduced motion`
		).toEqual([]);
	}
});
