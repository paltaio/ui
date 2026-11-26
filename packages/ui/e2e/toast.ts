import { expect, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
import type { Frame } from './motion.js';
import { center, visibleBox } from './geometry.js';
import { pixels } from './tokens.js';

export const warningTitle =
	'2 of 5 files were not stored: quarterly-report-final-version-2026.pdf, notes.txt';

export const toasts = (page: Page) => page.locator('[data-slot="toast"]');

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The toast row with this title; the title starts with the hidden kind word. */
export const toast = (page: Page, title: string) =>
	toasts(page).filter({
		has: page.locator('[data-slot="toast-title"]', {
			hasText: new RegExp(`^\\w+: ${literal(title)}$`)
		})
	});

/** The box a toast draws, inside its row. */
export const content = (row: Locator) => row.locator('[data-slot="toast-content"]');

export const dismiss = (page: Page, title: string) =>
	toast(page, title).getByRole('button', { name: 'Dismiss', exact: true });

/** Finds page buttons also while a dialog makes the page inert. */
export const button = (page: Page, name: string) =>
	page.getByRole('button', { name, exact: true, includeHidden: true });

/** The titles of the open toasts in page order, without the kind word, read at once. */
export const openTitles = (page: Page) =>
	page
		.locator('[data-slot="toast"][data-state="open"] [data-slot="toast-title"]')
		.evaluateAll((els) =>
			els.map((el) => {
				const kind = el.querySelector('[data-slot="toast-kind"]')?.textContent ?? '';
				return (el.textContent ?? '').slice(kind.length).trim();
			})
		);

export const now = (page: Page) => page.evaluate(() => performance.now());

/**
 * Waits until nothing on the page animates but the toasts' countdowns. It lets two frames pass
 * first, so a transition that a hover, a focus or a press just set off has started. An animation
 * on a scroll or view timeline moves only with scrolling, so it does not count.
 */
export async function settle(page: Page, timeout?: number) {
	await frames(page, 2);
	await expect
		.poll(
			() =>
				page.evaluate(
					() =>
						document
							.getAnimations()
							.filter(
								(a) =>
									a.playState === 'running' &&
									a.timeline === document.timeline &&
									a.effect?.getComputedTiming().iterations !== Infinity &&
									!(a instanceof CSSAnimation && a.animationName === 'palta-toast-countdown')
							).length
				),
			{ timeout }
		)
		.toBe(0);
}

/** Moves the pointer onto the page heading, away from the toasts. */
export async function away(page: Page) {
	const p = center(await visibleBox(page.locator('h1')));
	await page.mouse.move(p.x, p.y);
}

/** Marks the last element before the toaster that Tab stops on. */
export async function lastStopBefore(page: Page) {
	const marked = await page.evaluate(() => {
		const region = document.querySelector('[data-slot="toaster"]');
		if (!region) return false;
		const stops = [
			...document.querySelectorAll<HTMLElement>(
				'a[href], button, input, select, textarea, summary, [tabindex]'
			)
		].filter(
			(el) =>
				el.tabIndex >= 0 &&
				!el.matches(':disabled') &&
				!el.closest('[inert]') &&
				el.checkVisibility({ visibilityProperty: true }) &&
				region.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING
		);
		stops.at(-1)?.setAttribute('data-e2e-before', '');
		return stops.length > 0;
	});
	expect(marked, 'a tab stop before the toaster').toBe(true);
	return page.locator('[data-e2e-before]');
}

/** Raises the warning, then a success with a description and a plain one, and waits for them. */
export async function raiseThree(page: Page, timeout?: number) {
	await button(page, 'Show warning').click();
	// Raised from the keyboard: the warning may cover the buttons by now.
	for (const name of ['Show with description', 'Show success']) {
		await button(page, name).focus();
		await page.keyboard.press('Enter');
	}
	await expect
		.poll(() => openTitles(page), { timeout })
		.toEqual([warningTitle, 'Settings saved', 'Saved']);
	await settle(page, timeout);
}

/** One toast as a frame shows it. */
export interface Look {
	/** The same number for the same row element through a recording. */
	id: number;
	title: string;
	state: string | null;
	/** Whether its box renders: connected, and not hidden by `visibility`. */
	shown: boolean;
	x: number;
	top: number;
	bottom: number;
	width: number;
	height: number;
	/** The opacity of its box and of every part between it and the row, multiplied. */
	opacity: number;
	/** The opacity its text shows at: `opacity` times the text part's own. */
	ink: number;
	/** The title of the toast a press lands on 2px below the box's middle bottom, if any. */
	below: string | null;
	/** The list's top edge, where the stack's rows start. */
	listTop: number;
	/** The top of the region's padding box, where its scrollport clips. */
	regionTop: number;
}

/**
 * Every toast row on the page in this frame, in page order. A `measure` for `record`, so it runs
 * in the page and uses nothing from this module.
 */
export const stack = (): Look[] => {
	const w = window as Window & { __toastIds?: WeakMap<Element, number>; __toastNext?: number };
	const ids = (w.__toastIds ??= new WeakMap());
	const titleOf = (row: Element | null | undefined) => {
		const title = row?.querySelector('[data-slot="toast-title"]');
		if (!title) return null;
		const kind = title.querySelector('[data-slot="toast-kind"]')?.textContent ?? '';
		return (title.textContent ?? '').slice(kind.length).trim();
	};
	const list = document.querySelector('[data-slot="toast-list"]');
	const region = document.querySelector('[data-slot="toaster"]');
	const listTop = list ? list.getBoundingClientRect().top : NaN;
	const regionTop = region ? region.getBoundingClientRect().top + region.clientTop : NaN;
	return [...document.querySelectorAll('[data-slot="toast"]')].map((row) => {
		if (!ids.has(row)) {
			w.__toastNext = (w.__toastNext ?? 0) + 1;
			ids.set(row, w.__toastNext);
		}
		const box = row.querySelector('[data-slot="toast-content"]');
		if (!box) throw new Error('a toast row without its content part');
		const r = box.getBoundingClientRect();
		let opacity = 1;
		for (let n: Element | null = box; n && n !== row.parentElement; n = n.parentElement) {
			opacity *= Number(getComputedStyle(n).opacity);
		}
		const text = box.querySelector('[data-slot="toast-text"]');
		const hit = document.elementFromPoint(r.x + r.width / 2, r.bottom + 2);
		return {
			id: ids.get(row) ?? 0,
			title: titleOf(row) ?? '',
			state: row.getAttribute('data-state'),
			shown: box.checkVisibility({ visibilityProperty: true }),
			x: r.x,
			top: r.top,
			bottom: r.bottom,
			width: r.width,
			height: r.height,
			opacity,
			ink: text ? opacity * Number(getComputedStyle(text).opacity) : 0,
			below: titleOf(hit?.closest('[data-slot="toast"]')),
			listTop,
			regionTop
		};
	});
};

/** The toasts of a frame that are open, oldest first. */
export const openIn = (looks: Look[]) => looks.filter((l) => l.state === 'open');

/** The deck's measures: the gap between toasts and the step a card behind sits above the next. */
export const deckTokens = async (page: Page) => ({
	gap: await pixels(page, '--palta-space-2'),
	step: await pixels(page, '--palta-space-3')
});

/**
 * Fails unless the open toasts form a collapsed deck: each card `k` steps behind the front sits
 * `k` steps above it (the step plus the 5% of the gap its scale takes off the gap above its box),
 * 5% narrower per step about the same middle, with its text hidden, and the front shows its text.
 */
export function expectCollapsed(open: Look[], { gap, step }: { gap: number; step: number }) {
	const front = open.at(-1)!;
	expect(front.ink, 'text of the front toast').toBeGreaterThan(0.99);
	open
		.slice(0, -1)
		.reverse()
		.forEach((card, i) => {
			const k = i + 1;
			const what = `card ${k} behind the front`;
			expect(front.top - card.top, `${what}: height above the front`).toBeCloseTo(
				k * (step + 0.05 * gap),
				0
			);
			expect(card.width, `${what}: width`).toBeCloseTo(front.width * (1 - 0.05 * k), 0);
			expect(card.x + card.width / 2, `${what}: middle`).toBeCloseTo(front.x + front.width / 2, 0);
			expect(card.ink, `${what}: text`).toBeLessThan(0.01);
		});
}

/** Fails unless the open toasts form the list: one width, a gap apart, every text shown. */
export function expectExpanded(open: Look[], { gap }: { gap: number }) {
	const front = open.at(-1)!;
	open.forEach((l, i) => {
		expect(l.width, `width of toast ${i + 1}`).toBeCloseTo(front.width, 0);
		expect(l.ink, `text of toast ${i + 1}`).toBeGreaterThan(0.99);
		if (i > 0) expect(l.top - open[i - 1].bottom, `gap above toast ${i + 1}`).toBeCloseTo(gap, 0);
	});
}

/** Moves the pointer onto the newest open toast, over the list, and waits for the deck to settle. */
export async function restOnList(page: Page, timeout?: number) {
	// The newest toast's place once its arrival has ended, so it does not rise from under the pointer.
	await settle(page, timeout);
	const newest = page.locator('[data-slot="toast"][data-state="open"]').last();
	const p = center(await visibleBox(content(newest)));
	await page.mouse.move(p.x, p.y);
	await settle(page, timeout);
}

/** Clicks a page button from script, which leaves the pointer where it is. */
export const trigger = (target: Locator) => target.evaluate((el) => (el as HTMLElement).click());

/** A toast in each frame it is in, with the frame's time. */
export const track = (looks: Frame<Look[]>[], id: number) =>
	looks.flatMap((frame) => {
		const look = frame.value.find((l) => l.id === id);
		return look ? [{ t: frame.t, ...look }] : [];
	});

/** A toast in every frame; fails when a frame lacks it. */
export function trackAll(looks: Frame<Look[]>[], id: number) {
	const own = track(looks, id);
	expect(own.length, `frames with toast ${id}`).toBe(looks.length);
	return own;
}

/** The id of the first toast with this title in any frame; fails when none has it. */
export function idIn(looks: Frame<Look[]>[], title: string) {
	const look = looks.flatMap((f) => f.value).find((l) => l.title === title);
	expect(look, `a toast titled ${title}`).toBeDefined();
	return look!.id;
}

/** The id of the toast with this title in a frame; fails when none has it. */
export function idOf(frame: Frame<Look[]>, title: string) {
	const look = frame.value.find((l) => l.title === title);
	expect(look, `a toast titled ${title}`).toBeDefined();
	return look!.id;
}

/** The largest change between two neighboring values. */
export const maxStep = (values: number[]) =>
	values.reduce((max, v, i) => (i === 0 ? max : Math.max(max, Math.abs(v - values[i - 1]))), 0);

/** Fails on a frame that moves any toast's box by more than a third of `row`, up or down. */
export function expectNoJump(looks: Frame<Look[]>[], row: number, what: string) {
	const ids = new Set(looks.flatMap((f) => f.value.map((l) => l.id)));
	for (const id of ids) {
		const tops = track(looks, id)
			.filter((l) => l.shown)
			.map((l) => l.top);
		expect(maxStep(tops), `${what}: largest one-frame step of toast ${id}`).toBeLessThanOrEqual(
			row / 3
		);
	}
}

/** Fails on a frame whose list top is more than a pixel from the first frame's. */
export function expectTopHolds(looks: Frame<Look[]>[], what: string) {
	const tops = looks.map((f) => f.value[0]?.listTop).filter((t) => t !== undefined);
	expect(
		tops.filter((t) => Math.abs(t - tops[0]) > 1),
		`${what}: frames with the top of the stack moved`
	).toEqual([]);
}

/** Fails on a frame with a toast box above the region's scrollport. */
export function expectInsideTop(looks: Frame<Look[]>[], what: string) {
	const above = looks.flatMap((f) =>
		f.value.filter((l) => l.shown && l.opacity > 0 && l.top < l.regionTop - 0.5)
	);
	expect(
		above.map((l) => `${l.title}: ${l.top} < ${l.regionTop}`),
		`${what}: boxes above the region's top padding edge`
	).toEqual([]);
}
