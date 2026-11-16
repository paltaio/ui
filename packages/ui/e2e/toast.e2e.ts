import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, waitForStillPage } from './animation.js';
import { openForced, probe } from './forced-colors.js';
import { open } from './gallery.js';
import { boxes, center, line, rect, visibleBox, within, type Box, type Point } from './geometry.js';
import { record } from './motion.js';
import { colorAt, decode } from './paint.js';
import { Finger } from './pointer.js';
import {
	away,
	button,
	content,
	deckTokens,
	dismiss,
	expectCollapsed,
	idOf,
	lastStopBefore,
	now,
	openIn,
	openTitles,
	raiseThree,
	restOnList,
	settle,
	stack,
	toast,
	toasts,
	trackAll,
	warningTitle
} from './toast.js';
import { pixels, rgba } from './tokens.js';

const layoutViewport = (page: Page) =>
	page.evaluate(() => ({
		width: document.documentElement.clientWidth,
		height: document.documentElement.clientHeight
	}));

/** Fails unless the box sits `--palta-space-4` from the viewport's bottom and end edges. */
async function expectAtCorner(page: Page, b: Box) {
	const vp = await layoutViewport(page);
	const inset = await pixels(page, '--palta-space-4');
	expect(vp.height - (b.y + b.height), 'distance from the bottom edge').toBeCloseTo(inset, 0);
	expect(vp.width - (b.x + b.width), 'distance from the end edge').toBeCloseTo(inset, 0);
}

/** Whether the element lies inside the viewport and a press at its middle lands on it. */
const hittable = (target: Locator) =>
	target.evaluate((el) => {
		const r = el.getBoundingClientRect();
		const { clientWidth, clientHeight } = document.documentElement;
		const inView = r.top >= 0 && r.left >= 0 && r.bottom <= clientHeight && r.right <= clientWidth;
		return inView && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
	});

/** The pixels of part of the viewport, with the countdowns left running. */
const shot = async (page: Page, clip: Box) =>
	(await decode(page, await page.screenshot({ clip, animations: 'allow' }))).data;

test.beforeEach(async ({ page }) => {
	await open(page, '/toast');
});

test.describe('layout', () => {
	test('a long warning sits at the corner at 1280px and 390px wide and wraps inside its box', async ({
		page
	}) => {
		await button(page, 'Show warning').click();
		const warning = toast(page, warningTitle);
		await expect(warning).toBeVisible();
		const inset = await pixels(page, '--palta-space-4');
		const measure = await pixels(page, '--palta-measure-toast');

		for (const width of [1280, 390]) {
			await page.setViewportSize({ width, height: 720 });
			await settle(page);
			const b = await rect(content(warning));
			await expectAtCorner(page, b);
			const vp = await layoutViewport(page);
			expect(b.width, `width at ${width}px`).toBeCloseTo(
				width === 1280 ? measure : vp.width - 2 * inset,
				0
			);

			const slots = ['toast-icon', 'toast-title', 'toast-description', 'toast-close'];
			const parts = await warning.evaluate(
				(li, slots) =>
					slots.map((slot) => {
						const el = li.querySelector(`[data-slot="${slot}"]`);
						if (!el) return { slot, box: null, cut: true };
						const { x, y, width, height } = el.getBoundingClientRect();
						const cut =
							el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
						return { slot, box: { x, y, width, height }, cut };
					}),
				slots
			);
			expect(
				parts.map(({ slot, box, cut }) => ({ slot, inside: !!box && within(box, b), cut })),
				`parts at ${width}px`
			).toEqual(slots.map((slot) => ({ slot, inside: true, cut: false })));
		}
	});

	test('at 320x256 a stack taller than the room keeps clear of the top 16px, and the newest and oldest close buttons take a click', async ({
		page
	}) => {
		await page.setViewportSize({ width: 320, height: 256 });
		await raiseThree(page);
		await away(page);
		await settle(page);

		const newest = dismiss(page, 'Saved');
		expect(await hittable(newest), 'the newest close button is in view').toBe(true);
		const c = center(await rect(newest));
		await page.mouse.click(c.x, c.y);
		await expect(toasts(page)).toHaveCount(2);
		await settle(page);

		const list = await rect(page.locator('[data-slot="toast-list"]'));
		const vp = await layoutViewport(page);
		const top = Math.max(list.y, 0);
		const bottom = Math.min(list.y + list.height, vp.height);
		await page.mouse.move(list.x + list.width / 2, (top + bottom) / 2);
		await settle(page);
		const nearTop = await page.evaluate(() =>
			[1, 8, 15].filter((y) =>
				document.elementFromPoint(innerWidth / 2, y)?.closest('[data-slot="toast"]')
			)
		);
		expect(nearTop, 'rows within 16px of the top that hit a toast').toEqual([]);
		const close = dismiss(page, warningTitle);
		// With the newest gone the stack may fit, so the wheel can take no step.
		for (let i = 0; i < 10 && !(await hittable(close)); i++) {
			await page.mouse.wheel(0, -60);
			await frames(page, 3);
		}
		expect(await hittable(close), 'the warning close button is in view').toBe(true);
		const w = center(await rect(close));
		await page.mouse.click(w.x, w.y);
		await expect(toast(page, warningTitle)).toHaveCount(0);
	});

	test('at 400% zoom Tab to the newest close button scrolls the fanned-out stack', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 1024 });
		await page.evaluate(() => (document.documentElement.style.zoom = '4'));
		await raiseThree(page);
		await away(page);
		const region = page.locator('[data-slot="toaster"]');

		const newest = dismiss(page, 'Saved');
		await (await lastStopBefore(page)).focus();
		const isFocused = (target: Locator) => target.evaluate((el) => el === document.activeElement);
		for (let i = 0; i < 5 && !(await isFocused(newest)); i++) await page.keyboard.press('Tab');
		await expect(newest).toBeFocused();
		await settle(page);
		// The stack glides to the focused toast once the deck has fanned out.
		await expect
			.poll(() => region.evaluate((el) => el.scrollTop), {
				message: 'the stack scrolled'
			})
			.toBeGreaterThan(0);
	});
});

test('the region takes no press beside or below a toast, nor at the corner once the toasts are gone', async ({
	page
}) => {
	const onRegion = (p: Point) =>
		page.evaluate(
			({ x, y }) => !!document.elementFromPoint(x, y)?.closest('[data-slot="toaster"]'),
			p
		);
	await button(page, 'Show warning').click();
	const warning = toast(page, warningTitle);
	await expect(warning).toBeVisible();
	await settle(page);
	const b = await rect(content(warning));
	expect(await onRegion(center(b)), 'the toast itself').toBe(true);
	expect(await onRegion({ x: b.x - 12, y: b.y + b.height / 2 }), 'beside the toast').toBe(false);
	expect(await onRegion({ x: b.x + b.width / 2, y: b.y + b.height + 8 }), 'below it').toBe(false);

	await dismiss(page, warningTitle).click();
	await expect(toasts(page)).toHaveCount(0);
	const vp = await layoutViewport(page);
	expect(await onRegion({ x: vp.width - 8, y: vp.height - 8 }), 'the corner').toBe(false);
});

test('with the pointer in the gap between two toasts both stay past 4s, and leave after it moves away', async ({
	page
}) => {
	await button(page, 'Show success').click();
	const raised = await now(page);
	await button(page, 'Show with description').click();
	await expect.poll(() => openTitles(page)).toEqual(['Saved', 'Settings saved']);
	await restOnList(page);

	const [first, second] = await boxes(content(toasts(page)));
	const gap = { x: first.x + first.width / 2, y: (first.y + first.height + second.y) / 2 };
	const inGap = await page.evaluate((p) => {
		const el = document.elementFromPoint(p.x, p.y);
		return !!el?.closest('[data-slot="toast-list"]') && !el.closest('[data-slot="toast-content"]');
	}, gap);
	expect(inGap, 'the point is on the list between the toasts').toBe(true);
	await page.mouse.move(gap.x, gap.y);

	await pass(page, 6000, raised);
	expect(await openTitles(page), 'at 6s with the pointer over the list').toEqual([
		'Saved',
		'Settings saved'
	]);
	await away(page);
	await expect(toasts(page)).toHaveCount(0, { timeout: 6000 });
});

test(
	'on a touch screen the hover on a toast does not hold its countdown',
	{ tag: '@touch' },
	async ({ page }) => {
		const noHover = await page.evaluate(() => matchMedia('(hover: none)').matches);
		expect(noHover, 'a screen that cannot hover').toBe(true);
		await button(page, 'Show success').tap();
		const raised = await now(page);
		const saved = toast(page, 'Saved');
		await expect(saved).toBeVisible();
		await settle(page);

		const p = center(await visibleBox(saved.locator('[data-slot="toast-title"]')));
		// A phone keeps the pointer where the finger lifts. Headless Chromium checks the hover again
		// at its last mouse position when the deck fans out, and a tap does not move that position.
		await page.mouse.move(p.x, p.y);
		const finger = await Finger.on(page);
		await finger.down(p);
		await frames(page, 3);
		await finger.up();
		await settle(page);
		const hovered = await page
			.locator('[data-slot="toast-list"]')
			.evaluate((el) => el.matches(':hover'));
		expect(hovered, 'the list is under the hover state').toBe(true);

		await pass(page, 6000, raised);
		expect(await toasts(page).count(), 'toasts 6s after the raise').toBe(0);
	}
);

test.describe('keyboard', () => {
	test('in Firefox, Tab onto the overflowing region of a deck fanned out under the pointer draws the ring around the list and none around the region', async ({
		page,
		browserName
	}) => {
		test.skip(browserName !== 'firefox', 'Firefox only');
		await page.setViewportSize({ width: 320, height: 256 });
		await raiseThree(page);
		await restOnList(page);

		const region = page.locator('[data-slot="toaster"]');
		const top = Math.floor((await rect(region)).y);
		// A ring around the region shows on screen only along its top edge, when there is room above it.
		const strip = top >= 8 ? { x: 0, y: top - 8, width: 320, height: 8 } : null;
		const list = await rect(page.locator('[data-slot="toast-list"]'));
		const vp = await layoutViewport(page);
		// The middle of the part of the list on screen: the stack may be scrolled.
		const shown = { top: Math.max(list.y, top), bottom: Math.min(list.y + list.height, vp.height) };
		const reach =
			(await pixels(page, '--palta-focus-offset')) +
			(await pixels(page, '--palta-focus-width')) / 2;
		const side = {
			x: Math.floor(list.x + list.width + reach),
			y: Math.floor((shown.top + shown.bottom) / 2),
			width: 1,
			height: 1
		};
		const before = strip && (await shot(page, strip));

		await (await lastStopBefore(page)).focus();
		const onRegion = () => region.evaluate((el) => el === document.activeElement);
		await page.keyboard.press('Tab');
		// Firefox can take Tab past the region to its first close button; Shift+Tab from there stops on it.
		if (!(await onRegion())) await page.keyboard.press('Shift+Tab');
		expect(await onRegion(), 'the region takes focus').toBe(true);
		await settle(page);

		// The focus color is translucent: the ring is it laid over what is there, read 4px further out,
		// past the ring, once the region has focus and the stack holds still.
		const [r, g, b, a] = await rgba(page, 'var(--palta-color-focus)');
		const ground = await shot(page, { ...side, x: side.x + 4 });
		const ring = [r, g, b].map((c, i) => ground[i] + (c - ground[i]) * (a / 255));
		const isRing = (rgb: number[]) => ring.every((c, i) => Math.abs(rgb[i] - c) <= 8);
		expect(isRing(await shot(page, side)), 'ring beside the list').toBe(true);
		if (strip && before) {
			const after = await shot(page, strip);
			const changed = after.filter((c, i) => Math.abs(c - before[i]) > 8).length;
			expect(changed, 'channels changed above the region').toBe(0);
		}
	});

	test('after a click took focus into the stack, Enter on the last toast returns focus to the button focused before the click', async ({
		page,
		browserName
	}) => {
		test.skip(browserName === 'webkit', 'WebKit does not focus a button on click');
		await button(page, 'Show success').click();
		const show = button(page, 'Show with description');
		await show.click();
		await expect(show).toBeFocused();
		await expect.poll(() => openTitles(page)).toEqual(['Saved', 'Settings saved']);
		await restOnList(page);

		const c = center(await visibleBox(dismiss(page, 'Saved')));
		await page.mouse.click(c.x, c.y);
		await expect(dismiss(page, 'Settings saved')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(show).toBeFocused();
		await expect(toasts(page)).toHaveCount(0);
	});
});

test.describe('deck', () => {
	test('with the pointer away the deck is collapsed, its card behind showing in the strip above the front', async ({
		page
	}) => {
		await raiseThree(page);
		await away(page);
		await settle(page);
		const tokens = await deckTokens(page);
		const looks = openIn(await page.evaluate(stack));
		expectCollapsed(looks, tokens);

		const [, behind, front] = looks;
		const list = await rect(page.locator('[data-slot="toast-list"]'));
		expect(list.height, 'height of the stack').toBeCloseTo(front.height + tokens.gap, 0);
		const strip = { x: front.x + front.width / 2, y: (behind.top + front.top) / 2 };
		const hit = await page.evaluate(
			({ x, y }) =>
				document
					.elementFromPoint(x, y)
					?.closest('[data-slot="toast"]')
					?.querySelector('[data-slot="toast-title"]')?.textContent,
			strip
		);
		expect(hit, 'the toast under the strip above the front').toMatch(/: Settings saved$/);
	});

	test('a mouse click on a close button of the expanded deck, then the pointer away, collapses it', async ({
		page
	}) => {
		await raiseThree(page);
		await restOnList(page);
		const c = center(await visibleBox(dismiss(page, 'Settings saved')));
		await page.mouse.click(c.x, c.y);
		await expect(toast(page, 'Settings saved')).toHaveCount(0);
		await away(page);
		await settle(page);
		expectCollapsed(openIn(await page.evaluate(stack)), await deckTokens(page));
	});

	test('in Firefox, Tab from the page into a collapsed deck with the warning behind a success lands on a close button', async ({
		page,
		browserName
	}) => {
		test.skip(browserName !== 'firefox', 'Firefox only');
		await button(page, 'Show warning').click();
		await button(page, 'Show success').click();
		await expect.poll(() => openTitles(page)).toEqual([warningTitle, 'Saved']);
		await away(page);
		await settle(page);
		expectCollapsed(openIn(await page.evaluate(stack)), await deckTokens(page));
		await (await lastStopBefore(page)).focus();
		await page.keyboard.press('Tab');
		const landed = await page.evaluate(
			() => document.activeElement?.getAttribute('data-slot') ?? document.activeElement?.tagName
		);
		expect(landed, 'where Tab lands').toBe('toast-close');
	});

	test(
		'on a touch screen a swipe that starts on the card behind the front of a collapsed deck moves nothing',
		{ tag: '@touch' },
		async ({ page }) => {
			// Warnings, which run no countdown, so both stay open however long the test takes.
			await button(page, 'Show warning').tap();
			await button(page, 'Show warning').tap();
			await expect.poll(async () => (await openTitles(page)).length).toBe(2);
			await settle(page);
			const [behind, front] = openIn(await page.evaluate(stack));
			const finger = await Finger.on(page);
			const start = { x: front.x + front.width * 0.3, y: (behind.top + front.top) / 2 };
			const looks = await record(
				page.locator('body'),
				stack,
				() => finger.drag(start, { x: start.x + front.width / 4 + 40, y: start.y }, { steps: 20 }),
				300
			);
			for (const card of [behind, front]) {
				const moved = trackAll(looks, card.id).filter((l) => Math.abs(l.x - card.x) > 0.5);
				expect(
					moved.map((l) => l.x),
					`frames that moved toast ${card.id} sideways`
				).toEqual([]);
			}
			expect(await openTitles(page), 'open after the release').toHaveLength(2);
		}
	);
});

test('a toast raised in a dialog takes Tab and a click over it, and a click in place after the dialog closes', async ({
	page
}) => {
	await button(page, 'Open dialog').click();
	const dialog = page.getByRole('dialog', { name: 'Edit name' });
	await expect(dialog).toBeVisible();
	await waitForStillPage(page);

	await dialog.getByRole('button', { name: 'Save', exact: true }).click();
	const saved = toast(page, 'Name saved');
	await expect(saved).toBeVisible();
	await settle(page);
	const b = await visibleBox(content(saved));
	await expectAtCorner(page, b);
	expect(await hittable(content(saved)), 'the toast is on top at its middle').toBe(true);

	const close = dismiss(page, 'Name saved');
	const focused = () => close.evaluate((el) => el === document.activeElement);
	for (let i = 0; i < 8 && !(await focused()); i++) await page.keyboard.press('Tab');
	await expect(close).toBeFocused();

	const c = center(await visibleBox(close));
	await page.mouse.click(c.x, c.y);
	await expect(saved).toHaveCount(0);
	await frames(page, 10);
	await expect(dialog).toHaveAttribute('data-state', 'open');
	await expect(dialog).toBeVisible();

	await dialog.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(saved).toBeVisible();
	await dialog.getByRole('button', { name: 'Close', exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await settle(page);
	await expect(saved).toBeVisible();
	const back = await visibleBox(content(saved));
	await expectAtCorner(page, back);
	expect(await hittable(content(saved)), 'the toast is on top at its middle').toBe(true);
	const again = center(await visibleBox(close));
	await page.mouse.click(again.x, again.y);
	await expect(saved).toHaveCount(0);
});

test.describe('swipe on a touch screen', { tag: '@touch' }, () => {
	/** Raises a success with a tap and returns its box at rest and the time it was raised. */
	async function raise(page: Page) {
		await button(page, 'Show success').tap();
		const raised = await now(page);
		const saved = toast(page, 'Saved');
		await expect(saved).toBeVisible();
		await settle(page);
		const box = content(saved);
		return { saved, box, rest: await rect(box), raised };
	}

	/** A point on the toast's text, `share` of its width from its start edge. */
	const on = (rest: Box, share: number): Point => ({
		x: rest.x + rest.width * share,
		y: rest.y + rest.height / 2
	});

	test('a short swipe toward the end edge moves the toast with the finger and puts it back', async ({
		page
	}) => {
		const { saved, box, rest } = await raise(page);
		const finger = await Finger.on(page);
		const start = on(rest, 0.3);
		const drag = rest.width / 8;
		await finger.down(start);
		await finger.through(line(start, { x: start.x + drag, y: start.y }, 12), 2);
		expect((await rect(box)).x - rest.x, 'the toast follows the finger').toBeGreaterThan(drag - 16);
		// A rest before the release, so the finger leaves with no speed.
		await pass(page, 150);
		await finger.up();
		await expect.poll(async () => (await rect(box)).x).toBeCloseTo(rest.x, 0);
		await expect(saved).toHaveAttribute('data-state', 'open');
	});

	test('a mostly vertical drag on a toast moves it sideways in no frame', async ({ page }) => {
		const { saved, rest } = await raise(page);
		const finger = await Finger.on(page);
		const start = on(rest, 0.3);
		const looks = await record(
			page.locator('body'),
			stack,
			() => finger.drag(start, { x: start.x + 30, y: start.y - 90 }, { steps: 15 }),
			200
		);
		const sideways = trackAll(looks, idOf(looks[0], 'Saved'))
			.map((l) => l.x - rest.x)
			.filter((dx) => Math.abs(dx) > 0.5);
		expect(sideways, 'frames with the toast moved sideways').toEqual([]);
		await expect(saved).toHaveAttribute('data-state', 'open');
	});

	test('a toast held in a swipe stays past its countdown, and leaves after the release', async ({
		page
	}) => {
		const { saved, raised, rest } = await raise(page);
		const finger = await Finger.on(page);
		const start = on(rest, 0.3);
		const held = { x: start.x + 40, y: start.y };
		await finger.down(start);
		await finger.through(line(start, held, 8));
		// The finger keeps moving a little, as a held finger does.
		for (let i = 0; (await now(page)) < raised + 5000; i++) {
			await finger.through([{ x: held.x + (i % 2) * 4, y: held.y }]);
			await pass(page, 200);
		}
		expect(await openTitles(page), 'open at 5s with the finger down').toEqual(['Saved']);
		await finger.through(line(held, start, 8));
		await finger.up();
		await expect(saved).toHaveCount(0, { timeout: 6000 });
	});
});

test('in forced colors a toast has a 1px CanvasText edge inside its box', async ({ page }) => {
	await openForced(page, '/toast');
	// A warning runs no countdown, so the screenshots, which finish running animations, leave it open.
	await button(page, 'Show warning').click();
	const warning = toast(page, warningTitle);
	await expect(warning).toBeVisible();
	await away(page);
	await settle(page);

	const text = (await probe(page, 'forced-color-adjust: none; color: CanvasText')).color;
	const ink = (text.match(/\d+/g) ?? []).slice(0, 3).map(Number);
	const isInk = (rgb: number[]) => rgb.every((c, i) => Math.abs(c - ink[i]) <= 8);
	const b = await rect(content(warning));
	const y = b.y + b.height / 2;
	const x = Math.round(b.x);
	expect(isInk(await colorAt(page, { x, y })), 'edge').toBe(true);
	expect(isInk(await colorAt(page, { x: x + 1, y })), '1px inside the edge').toBe(false);
});
