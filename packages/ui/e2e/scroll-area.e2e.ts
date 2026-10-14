import { expect, test, type Locator, type Page } from '@playwright/test';
import { pass } from './animation.js';
import { scrollTop } from './dom.js';
import { example, open } from './gallery.js';
import { visibleBox } from './geometry.js';
import { between, expectFalling, record, type Frame } from './motion.js';
import { Finger } from './pointer.js';
import { tokenDuration } from './tokens.js';

const scrollLeft = (viewport: Locator) => viewport.evaluate((el) => el.scrollLeft);
const maxTop = (viewport: Locator) => viewport.evaluate((el) => el.scrollHeight - el.clientHeight);
const now = (page: Page) => page.evaluate(() => performance.now());
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** The `scrollHideDelay` of the gallery areas, which keep the default. */
const hideDelay = 600;
/** Milliseconds without a scroll event after which scrolling counts as stopped. */
const scrollEnd = 100;

const opacity = (bar: Locator) => bar.evaluate((el) => parseFloat(getComputedStyle(el).opacity));

/** The opacity of the element and the page time, read on each frame by `record`. */
const opacityNow = (el: Element) => ({
	opacity: parseFloat(getComputedStyle(el).opacity),
	now: performance.now()
});

type Opacity = Frame<{ opacity: number; now: number }>;

/** The frames from page time `from` on, as opacity against milliseconds since `from`. */
const since = (frames: Opacity[], from: number) =>
	frames
		.map(({ value }) => ({ ms: value.now - from, opacity: value.opacity }))
		.filter(({ ms }) => ms >= 0);

type Stamped = Element & { stamps?: Record<string, number[]> };

/** From now on, notes the page time of each `type` event at the element. Resolves to a reader. */
async function stamps(target: Locator, type: string) {
	await target.evaluate((el: Stamped, type) => {
		const list: number[] = [];
		(el.stamps ??= {})[type] = list;
		el.addEventListener(type, (event) => {
			if (event.target === el) list.push(performance.now());
		});
	}, type);
	return () => target.evaluate((el: Stamped, type) => el.stamps?.[type] ?? [], type);
}

type Logged = Element & { states?: (string | null)[] };

/** From now on, notes each value the `data-state` of the element takes. Resolves to a reader. */
async function stateLog(target: Locator) {
	await target.evaluate((el: Logged) => {
		const states: (string | null)[] = (el.states = []);
		new MutationObserver(() => states.push(el.getAttribute('data-state'))).observe(el, {
			attributeFilter: ['data-state']
		});
	});
	return () => target.evaluate((el: Logged) => el.states ?? []);
}

/** Whether a click at the middle of the element lands on it or inside it. */
const takesClicks = (target: Locator) =>
	target.evaluate((el) => {
		const r = el.getBoundingClientRect();
		const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
		return hit !== null && el.contains(hit);
	});

/** The track of a horizontal scrollbar, its thumb, and the scroll range of the viewport. */
const horizontalTrack = (bar: Locator) =>
	bar.evaluate((el) => {
		const thumb = el.querySelector('[data-slot="scroll-area-thumb"]');
		const viewport = el.parentElement?.querySelector(':scope > [data-slot="scroll-area-viewport"]');
		if (!thumb || !viewport) throw new Error('no thumb or no viewport');
		const b = el.getBoundingClientRect();
		const t = thumb.getBoundingClientRect();
		const s = getComputedStyle(el);
		const left = b.left + parseFloat(s.paddingLeft);
		const right = b.right - parseFloat(s.paddingRight);
		return {
			left,
			right,
			y: b.top + b.height / 2,
			thumb: { left: t.left, right: t.right, length: t.width },
			range: right - left - t.width,
			max: viewport.scrollWidth - viewport.clientWidth
		};
	});

interface Sample {
	type: string;
	x: number;
	left: number;
}

type Sampled = HTMLElement & { samples?: Sample[] };

/**
 * From now on, notes at each press and move on the scrollbar the pointer and the scroll offset of
 * the viewport once the scrollbar has handled the event. Resolves to a reader of the samples from
 * the press on.
 */
async function sampleDrag(bar: Locator) {
	await bar.evaluate((el: Sampled) => {
		const viewport = el.parentElement?.querySelector(':scope > [data-slot="scroll-area-viewport"]');
		if (!viewport) throw new Error('no viewport beside the scrollbar');
		const samples: Sample[] = (el.samples = []);
		const take = (event: PointerEvent) =>
			samples.push({ type: event.type, x: event.clientX, left: viewport.scrollLeft });
		el.addEventListener('pointerdown', take);
		el.addEventListener('pointermove', take);
	});
	return async () => {
		const samples = await bar.evaluate((el: Sampled) => el.samples ?? []);
		return samples.slice(samples.findIndex(({ type }) => type === 'pointerdown'));
	};
}

/** Where the cards of a snapping row come to rest: each card start, and the end. */
const snapPositions = (viewport: Locator) =>
	viewport.evaluate((el) => {
		const box = el.getBoundingClientRect();
		const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
		const max = el.scrollWidth - el.clientWidth;
		const starts = [...el.querySelectorAll('li')].map((li) =>
			Math.min(Math.max(li.getBoundingClientRect().left - box.left + el.scrollLeft - pad, 0), max)
		);
		return [...new Set([...starts, max].map(Math.round))].sort((a, b) => a - b);
	});

const fromSnap = (viewport: Locator, snaps: number[]) =>
	viewport.evaluate(
		(el, snaps) => Math.min(...snaps.map((snap) => Math.abs(el.scrollLeft - snap))),
		snaps
	);

/** Waits until the scroll position has held for 10 frames, past any smooth scrolling. */
const waitForScrollEnd = (viewport: Locator) =>
	viewport.evaluate(
		(el) =>
			new Promise<void>((resolve) => {
				let last = '';
				let still = 0;
				const check = () => {
					const now = `${el.scrollLeft},${el.scrollTop}`;
					still = now === last ? still + 1 : 0;
					last = now;
					if (still >= 10) resolve();
					else requestAnimationFrame(check);
				};
				requestAnimationFrame(check);
			})
	);

/** Presses a key and waits for the scrolling it starts to end. */
async function scrollKey(page: Page, viewport: Locator, key: string) {
	await page.keyboard.press(key);
	await waitForScrollEnd(viewport);
}

/** From the viewport, the ScrollArea root around it. */
const root = 'xpath=ancestor::*[@data-slot="scroll-area"][1]';

/** The ScrollArea viewport around a table, inside a gallery example. */
const tableViewport = (region: Locator, name: string) =>
	region
		.getByRole('table', { name })
		.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');

/** The scrollbar beside a viewport. */
const scrollbar = (viewport: Locator, orientation: 'vertical' | 'horizontal') =>
	viewport
		.locator(root)
		.locator(`[data-slot="scroll-area-scrollbar"][data-orientation="${orientation}"]`);

test.describe('keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/scroll-area');
	});

	test('Tab reaches a list that overflows, and the keys scroll it', async ({ page }) => {
		const viewport = page.getByRole('region', { name: 'Recent events' });
		await expect(viewport).toHaveAttribute('tabindex', '0');
		expect(await maxTop(viewport)).toBeGreaterThan(0);

		await page.getByRole('heading', { name: 'A list in a fixed height' }).click();
		await page.keyboard.press('Tab');
		await expect(viewport).toBeFocused();

		await scrollKey(page, viewport, 'ArrowDown');
		await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(0);
		const afterArrow = await scrollTop(viewport);
		await scrollKey(page, viewport, 'PageDown');
		await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(afterArrow);
		await scrollKey(page, viewport, 'End');
		const max = await maxTop(viewport);
		await expect.poll(() => scrollTop(viewport)).toBeGreaterThanOrEqual(max - 1);
		await scrollKey(page, viewport, 'Home');
		await expect.poll(() => scrollTop(viewport)).toBe(0);
		await scrollKey(page, viewport, 'Space');
		await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(0);
		await scrollKey(page, viewport, 'PageUp');
		await expect.poll(() => scrollTop(viewport)).toBe(0);
	});

	test('the arrows scroll a wide table sideways', async ({ page }) => {
		const viewport = page.getByRole('region', { name: 'Servers' });
		await expect(viewport).toHaveAttribute('tabindex', '0');
		await viewport.focus();
		await scrollKey(page, viewport, 'ArrowRight');
		await expect.poll(() => scrollLeft(viewport)).toBeGreaterThan(0);
		await scrollKey(page, viewport, 'ArrowLeft');
		await expect.poll(() => scrollLeft(viewport)).toBe(0);
	});

	test('both axes scroll from the keys', async ({ page }) => {
		const viewport = page.getByRole('region', { name: 'Backup log' });
		await expect(viewport).toHaveAttribute('tabindex', '0');
		await viewport.focus();
		await scrollKey(page, viewport, 'ArrowDown');
		await scrollKey(page, viewport, 'ArrowRight');
		await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(0);
		await expect.poll(() => scrollLeft(viewport)).toBeGreaterThan(0);
	});

	test('the scroll position stays where the user leaves it', async ({ page }) => {
		const viewport = page.getByRole('region', { name: 'Recent events' });
		await viewport.focus();
		await scrollKey(page, viewport, 'PageDown');
		await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(0);
		const at = await scrollTop(viewport);
		await page.mouse.move(2, 2);
		await expect(
			viewport.locator(root).locator('[data-slot="scroll-area-scrollbar"]').first()
		).toHaveAttribute('data-state', 'hidden');
		expect(await scrollTop(viewport)).toBe(at);
	});
});

test.describe('tab order', () => {
	test('a ScrollArea whose content fits stays out of the tab order, and joins it once the content overflows', async ({
		page
	}) => {
		await open(page, '/table');
		const compact = tableViewport(
			page.getByRole('region', { name: 'Compact', exact: true }),
			"Last night's backups"
		);
		expect(await compact.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		await expect(compact).toHaveAttribute('tabindex', '-1');

		await page.setViewportSize({ width: 390, height: 844 });
		await expect.poll(() => compact.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
		await expect(compact).toHaveAttribute('tabindex', '0');

		await page.setViewportSize({ width: 1280, height: 720 });
		await expect(compact).toHaveAttribute('tabindex', '-1');
	});

	test('Tab skips a ScrollArea whose content fits', async ({ page }) => {
		await open(page, '/table');
		const region = page.getByRole('region', { name: 'Compact', exact: true });
		const compact = tableViewport(region, "Last night's backups");
		await expect(compact).toHaveAttribute('tabindex', '-1');
		await region.getByRole('heading', { name: 'Compact' }).click();
		for (let i = 0; i < 3; i++) {
			await page.keyboard.press('Tab');
			expect(await compact.evaluate((el) => el.contains(document.activeElement))).toBe(false);
		}
	});
});

test.describe('scrollbars', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/scroll-area');
	});

	test('type hover shows the scrollbar while the pointer is over the area, without moving the content', async ({
		page
	}) => {
		const viewport = page.getByRole('region', { name: 'Events, hover' });
		const area = viewport.locator(root);
		const bar = area.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]');
		const content = viewport.locator('[data-slot="scroll-area-content"]');
		const width = () => content.evaluate((el) => el.getBoundingClientRect().width);

		await page.mouse.move(2, 2);
		await expect(bar).toHaveAttribute('data-state', 'hidden');
		const before = await width();
		await viewport.hover();
		await expect(bar).toHaveAttribute('data-state', 'visible');
		expect(await width()).toBe(before);
		await page.mouse.move(2, 2);
		await expect(bar).toHaveAttribute('data-state', 'hidden');
	});

	test('type auto shows the scrollbar at rest, and only on the axis that overflows', async ({
		page
	}) => {
		const area = page.getByRole('region', { name: 'Events, auto' }).locator(root);
		await page.mouse.move(2, 2);
		await expect(
			area.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]')
		).toHaveAttribute('data-state', 'visible');
		const horizontal = area.locator(
			'[data-slot="scroll-area-scrollbar"][data-orientation="horizontal"]'
		);
		if ((await horizontal.count()) > 0)
			await expect(horizontal).toHaveAttribute('data-state', 'hidden');
	});

	test('type scroll shows the scrollbar while the area scrolls', async ({ page }) => {
		const viewport = page.getByRole('region', { name: 'Events, scroll' });
		const bar = viewport
			.locator(root)
			.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]');
		await viewport.hover();
		await expect(bar).toHaveAttribute('data-state', 'hidden');
		await viewport.focus();
		const states = await stateLog(bar);
		await page.keyboard.press('PageDown');
		await expect.poll(states).toEqual(['visible', 'hidden']);
	});

	test('the wheel over the horizontal scrollbar scrolls sideways, and dragging the thumb scrolls', async ({
		page
	}) => {
		const viewport = page.getByRole('region', { name: 'Servers' });
		const bar = viewport
			.locator(root)
			.locator('[data-slot="scroll-area-scrollbar"][data-orientation="horizontal"]');
		const thumb = bar.locator('[data-slot="scroll-area-thumb"]');
		await viewport.hover();
		await expect(bar).toHaveAttribute('data-state', 'visible');
		const t = await thumb.boundingBox();
		if (!t) throw new Error('the thumb is not visible');

		await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
		await page.mouse.wheel(0, 40);
		await expect.poll(() => scrollLeft(viewport)).toBeGreaterThan(0);

		await viewport.evaluate((el) => (el.scrollLeft = 0));
		await waitForScrollEnd(viewport);
		await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2);
		await page.mouse.down();
		await page.mouse.move(t.x + t.width / 2 + 20, t.y + t.height / 2, { steps: 4 });
		await page.mouse.up();
		await expect.poll(() => scrollLeft(viewport)).toBeGreaterThan(0);
	});

	test('in right-to-left text the horizontal thumb starts at the right', async ({ page }) => {
		const viewport = example(page, 'Right to left').getByRole('region', { name: 'Snapshots' });
		const bar = viewport
			.locator(root)
			.locator('[data-slot="scroll-area-scrollbar"][data-orientation="horizontal"]');
		await expect(bar).toHaveAttribute('data-state', 'visible');
		const edges = await bar.evaluate((el) => {
			const thumb = el.querySelector('[data-slot="scroll-area-thumb"]');
			const b = el.getBoundingClientRect();
			const t = thumb?.getBoundingClientRect();
			return t ? { start: b.right - t.right, end: t.left - b.left } : null;
		});
		expect(edges).not.toBeNull();
		expect(edges?.start ?? Infinity).toBeLessThan(edges?.end ?? 0);
		expect(edges?.start ?? Infinity).toBeLessThanOrEqual(4);

		await viewport.focus();
		await scrollKey(page, viewport, 'ArrowLeft');
		await expect.poll(() => scrollLeft(viewport)).toBeLessThan(0);
	});

	test('the fade marks the edges with more content beyond them', async ({ page }) => {
		const viewport = page.getByRole('region', { name: 'Events, fading' });
		const area = viewport.locator(root);
		await expect(area).toHaveAttribute('data-overflow-y-end');
		await expect(area).not.toHaveAttribute('data-overflow-y-start');
		await viewport.focus();
		await page.keyboard.press('End');
		await expect(area).toHaveAttribute('data-overflow-y-start');
		await expect(area).not.toHaveAttribute('data-overflow-y-end');
	});
});

test.describe('hiding', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/scroll-area');
	});

	test(
		'after the pointer leaves, the scrollbar stays for the delay, then fades out and lets clicks through',
		{ tag: '@motion' },
		async ({ page }) => {
			const exit = await tokenDuration(page, '--palta-duration-moderate');
			const viewport = page.getByRole('region', { name: 'Events, hover' });
			const bar = scrollbar(viewport, 'vertical');
			await viewport.hover();
			await expect.poll(() => opacity(bar)).toBe(1);
			const left = await stamps(viewport.locator(root), 'pointerleave');

			const frames = await record(
				bar,
				opacityNow,
				() => page.mouse.move(2, 2),
				hideDelay + exit + 300
			);
			const [leftAt] = await left();
			if (leftAt === undefined) throw new Error('the pointer never left the area');
			const after = since(frames, leftAt);
			const held = after.filter(({ ms }) => ms <= hideDelay - 100).map((f) => f.opacity);
			const gone = after.filter(({ ms }) => ms >= hideDelay + exit + 150).map((f) => f.opacity);
			expect(held.length).toBeGreaterThan(0);
			expect(held, 'opacity during the delay').toEqual(held.map(() => 1));
			expect(gone.length).toBeGreaterThan(0);
			expect(gone, 'opacity once the fade ends').toEqual(gone.map(() => 0));
			const percent = after.map((f) => f.opacity * 100);
			expectFalling(percent);
			expect(between(percent, 0, 100).length, 'frames mid-fade').toBeGreaterThan(1);
			expect(await takesClicks(bar), 'the hidden scrollbar takes clicks').toBe(false);
		}
	);

	test(
		'type scroll shows the scrollbar while the wheel scrolls, and fades it out the delay after scrolling stops',
		{ tag: '@motion' },
		async ({ page }) => {
			const exit = await tokenDuration(page, '--palta-duration-moderate');
			const enter = await tokenDuration(page, '--palta-duration-hover');
			const viewport = page.getByRole('region', { name: 'Events, scroll' });
			const bar = scrollbar(viewport, 'vertical');
			await viewport.scrollIntoViewIfNeeded();
			const box = await visibleBox(viewport);
			await page.mouse.move(box.x + 20, box.y + 20);
			await expect(bar).toHaveAttribute('data-state', 'hidden');
			await expect.poll(() => opacity(bar)).toBe(0);
			const scrolled = await stamps(viewport, 'scroll');

			const frames = await record(
				bar,
				opacityNow,
				() => page.mouse.wheel(0, 120),
				scrollEnd + hideDelay + exit + 400
			);
			const times = await scrolled();
			const first = times[0];
			const last = times.at(-1);
			if (first === undefined || last === undefined) throw new Error('the wheel did not scroll');
			const shown = frames
				.filter(({ value }) => value.now >= first + enter + 100 && value.now <= last + hideDelay)
				.map((f) => f.value.opacity);
			const gone = frames
				.filter(({ value }) => value.now >= last + scrollEnd + hideDelay + exit + 150)
				.map((f) => f.value.opacity);
			expect(shown.length).toBeGreaterThan(0);
			// Scrolling that stops before the fade-in ends holds the scrollbar where the fade-in got to.
			expect(shown[0], 'opacity while scrolling').toBeGreaterThan(0.99);
			expect(shown, 'opacity while scrolling and during the delay').toEqual(
				shown.map(() => shown[0])
			);
			expect(gone.length).toBeGreaterThan(0);
			expect(gone, 'opacity once the fade ends').toEqual(gone.map(() => 0));
		}
	);

	test(
		'the pointer coming back during the delay keeps the scrollbar shown',
		{ tag: '@motion' },
		async ({ page }) => {
			const exit = await tokenDuration(page, '--palta-duration-moderate');
			const viewport = page.getByRole('region', { name: 'Events, hover' });
			const bar = scrollbar(viewport, 'vertical');
			await viewport.scrollIntoViewIfNeeded();
			const box = await visibleBox(viewport);
			await viewport.hover();
			await expect.poll(() => opacity(bar)).toBe(1);
			const left = await stamps(viewport.locator(root), 'pointerleave');

			let back = Infinity;
			const frames = await record(
				bar,
				opacityNow,
				async () => {
					await page.mouse.move(2, 2);
					await pass(page, 200);
					await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
					back = await now(page);
				},
				hideDelay + exit + 300
			);
			const [leftAt] = await left();
			if (leftAt === undefined) throw new Error('the pointer never left the area');
			expect(back - leftAt, 'milliseconds away from the area').toBeLessThan(hideDelay - 100);
			const opacities = since(frames, leftAt).map((f) => f.opacity);
			expect(opacities, 'opacity from leaving on').toEqual(opacities.map(() => 1));
			await expect(bar).toHaveAttribute('data-state', 'visible');
		}
	);

	test(
		'type scroll keeps the scrollbar shown when the pointer reaches it during the delay',
		{ tag: '@motion' },
		async ({ page }) => {
			const exit = await tokenDuration(page, '--palta-duration-moderate');
			const viewport = page.getByRole('region', { name: 'Events, scroll' });
			const bar = scrollbar(viewport, 'vertical');
			await viewport.scrollIntoViewIfNeeded();
			const box = await visibleBox(viewport);
			await page.mouse.move(box.x + 20, box.y + 20);
			const scrolled = await stamps(viewport, 'scroll');

			let onBar = Infinity;
			const frames = await record(
				bar,
				opacityNow,
				async () => {
					await page.mouse.wheel(0, 120);
					await waitForScrollEnd(viewport);
					const b = await visibleBox(bar);
					await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
					onBar = await now(page);
				},
				hideDelay + exit + 300
			);
			const last = (await scrolled()).at(-1);
			if (last === undefined) throw new Error('the wheel did not scroll');
			expect(onBar - last, 'milliseconds from the last scroll to the scrollbar').toBeGreaterThan(
				scrollEnd
			);
			expect(onBar - last, 'milliseconds from the last scroll to the scrollbar').toBeLessThan(
				hideDelay - 100
			);
			const opacities = frames.map((f) => f.value.opacity);
			const shown = opacities.indexOf(1);
			expect(shown, 'the scrollbar shows').toBeGreaterThanOrEqual(0);
			expect(opacities.slice(shown), 'opacity once shown').toEqual(
				opacities.slice(shown).map(() => 1)
			);
		}
	);
});

test.describe('dragging the thumb', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/scroll-area');
	});

	test('the content follows the pointer on every move, with neither smooth scrolling nor snapping, and snaps on release', async ({
		page
	}) => {
		const viewport = page.getByRole('region', { name: 'Snapshots, snapping' });
		const bar = scrollbar(viewport, 'horizontal');
		await viewport.scrollIntoViewIfNeeded();
		const styles = await viewport.evaluate((el) => {
			const s = getComputedStyle(el);
			return { behavior: s.scrollBehavior, snap: s.scrollSnapType };
		});
		expect(styles).toEqual({ behavior: 'smooth', snap: 'x mandatory' });
		await viewport.hover();
		await expect(bar).toHaveAttribute('data-state', 'visible');
		const track = await horizontalTrack(bar);
		const snaps = await snapPositions(viewport);
		expect(snaps.length, 'snap positions').toBeGreaterThanOrEqual(6);
		// A press on the track puts the middle of the thumb under the pointer.
		const grab = track.thumb.length / 2;
		const pointerFor = (position: number) =>
			track.left + grab + (position / track.max) * track.range;
		const positionFor = (x: number) =>
			clamp((x - track.left - grab) / track.range, 0, 1) * track.max;
		const midway = (i: number) => (snaps[i] + snaps[i + 1]) / 2;
		const samples = await sampleDrag(bar);

		await page.mouse.move(track.right - 2, track.y);
		await page.mouse.down();
		await page.mouse.move(pointerFor(midway(3)), track.y, { steps: 8 });
		await page.mouse.move(pointerFor(midway(1)), track.y, { steps: 4 });
		const moves = await samples();
		expect(moves.length).toBeGreaterThan(8);
		moves.forEach(({ x, left }, i) => {
			expect(
				Math.abs(left - positionFor(x)),
				`event ${i}: scroll offset off the pointer`
			).toBeLessThanOrEqual(1);
		});

		await pass(page, 300);
		const held = await scrollLeft(viewport);
		const lastX = moves.at(-1)?.x ?? NaN;
		expect(
			Math.abs(held - positionFor(lastX)),
			'held still, the content stays put'
		).toBeLessThanOrEqual(1);
		expect(await fromSnap(viewport, snaps), 'held between two snap positions').toBeGreaterThan(10);

		await page.mouse.up();
		await expect.poll(() => fromSnap(viewport, snaps)).toBeLessThan(1);
	});

	test('in right-to-left text, the horizontal thumb follows the pointer and the content scrolls with it', async ({
		page
	}) => {
		const viewport = example(page, 'Right to left').getByRole('region', { name: 'Snapshots' });
		const bar = scrollbar(viewport, 'horizontal');
		await viewport.scrollIntoViewIfNeeded();
		await expect(bar).toHaveAttribute('data-state', 'visible');
		const track = await horizontalTrack(bar);
		const samples = await sampleDrag(bar);
		const x = track.thumb.right - track.thumb.length / 2;

		await page.mouse.move(x, track.y);
		await page.mouse.down();
		await page.mouse.move(x - track.range / 2, track.y, { steps: 6 });
		await page.mouse.move(x - track.range / 4, track.y, { steps: 3 });
		const moves = await samples();
		const down = moves[0];
		const last = moves.at(-1);
		if (!down || !last) throw new Error('no press on the scrollbar');
		moves.forEach(({ x, left }, i) => {
			const expected = -clamp((down.x - x) / track.range, 0, 1) * track.max;
			expect(
				Math.abs(left - expected),
				`event ${i}: scroll offset off the pointer`
			).toBeLessThanOrEqual(1);
		});
		expect(last.left, 'scrolled toward the end, on the left').toBeLessThan(-track.max / 8);
		const moved = await horizontalTrack(bar);
		expect(
			Math.abs(track.thumb.right - moved.thumb.right - (down.x - last.x)),
			'the thumb moves with the pointer'
		).toBeLessThanOrEqual(1);
		await page.mouse.up();
	});
});

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test(
		'after the pointer leaves, the scrollbar stays for the delay, then hides at once',
		{ tag: '@motion' },
		async ({ page }) => {
			await open(page, '/scroll-area');
			const viewport = page.getByRole('region', { name: 'Events, hover' });
			const bar = scrollbar(viewport, 'vertical');
			await viewport.hover();
			await expect.poll(() => opacity(bar)).toBe(1);
			const left = await stamps(viewport.locator(root), 'pointerleave');

			const frames = await record(bar, opacityNow, () => page.mouse.move(2, 2), hideDelay + 300);
			const [leftAt] = await left();
			if (leftAt === undefined) throw new Error('the pointer never left the area');
			const after = since(frames, leftAt);
			const held = after.filter(({ ms }) => ms <= hideDelay - 100).map((f) => f.opacity);
			const gone = after.filter(({ ms }) => ms >= hideDelay + 150).map((f) => f.opacity);
			expect(held.length).toBeGreaterThan(0);
			expect(held, 'opacity during the delay').toEqual(held.map(() => 1));
			expect(gone.length).toBeGreaterThan(0);
			expect(gone, 'opacity after the delay').toEqual(gone.map(() => 0));
			expect(
				after.map((f) => f.opacity).filter((value) => value > 0 && value < 1),
				'frames mid-fade'
			).toEqual([]);
		}
	);

	test('the scrollbars show and hide at once', async ({ page }) => {
		await open(page, '/scroll-area');
		const viewport = page.getByRole('region', { name: 'Events, hover' });
		const bar = viewport
			.locator(root)
			.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]');
		await viewport.hover();
		await expect(bar).toHaveAttribute('data-state', 'visible');
		const running = await bar.evaluate(
			(el) =>
				el.getAnimations({ subtree: true }).filter((animation) => animation.playState === 'running')
					.length
		);
		expect(running).toBe(0);
		expect(await bar.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
	});
});

test('a finger scrolls the list', { tag: '@touch' }, async ({ page }) => {
	await open(page, '/scroll-area');
	const viewport = page.getByRole('region', { name: 'Recent events' });
	await viewport.scrollIntoViewIfNeeded();
	const box = await visibleBox(viewport);
	const finger = await Finger.on(page);
	const x = box.x + box.width / 2;
	const y = box.y + box.height * 0.8;
	await finger.down({ x, y });
	for (let i = 1; i <= 10; i++) await finger.through([{ x, y: y - i * 15 }], 0);
	await finger.up();
	await expect.poll(() => scrollTop(viewport)).toBeGreaterThan(0);
	await expect(
		viewport
			.locator(root)
			.locator('[data-slot="scroll-area-scrollbar"][data-orientation="vertical"]')
	).toHaveAttribute('data-state', 'visible');
});
