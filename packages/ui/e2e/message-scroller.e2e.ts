import { expect, type Page, test } from '@playwright/test';
import { frames, pass } from './animation.js';
import { axeViolations } from './axe.js';
import { countChanges, scrollTop } from './dom.js';
import { open } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import {
	barShowing,
	barShown,
	type ExampleName,
	examples,
	expectAtEndAfterOneWrite,
	fromEnd,
	modes,
	placeBelowTop,
	pointFromEdge,
	settle,
	startStream,
	stopStream,
	stopWatchingLoad,
	toolCall,
	topIn,
	topmostVisible,
	toStart,
	type Transcript,
	transcript,
	watchLoad,
	watchHovered,
	wheelToEnd,
	withoutScrollAnchoring
} from './message-scroller.js';
import { Finger } from './pointer.js';
import { pixels } from './tokens.js';

test.describe('parts and roles', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message-scroller');
	});

	for (const theme of ['carbon', 'graphite']) {
		test(`every example has no axe violations in ${theme}, at the end and away`, async ({
			page
		}) => {
			await page.evaluate(
				(theme) => document.documentElement.setAttribute('data-theme', theme),
				theme
			);
			for (const name of Object.keys(examples) as ExampleName[]) {
				expect(await axeViolations(page, transcript(page, name).region), name).toEqual([]);
			}
			const t = transcript(page, 'streaming');
			await toStart(t.viewport);
			await expect(t.jump).toHaveAttribute('data-state', 'visible');
			await pass(page, 400);
			expect(await axeViolations(page, t.region), 'streaming, away').toEqual([]);
		});
	}
});

test.describe('server markup', () => {
	test.use({ javaScriptEnabled: false });

	test('without script every transcript shows its top, with the status region in the markup', async ({
		page
	}) => {
		await page.goto('/message-scroller', { waitUntil: 'networkidle' });
		for (const name of Object.keys(examples) as ExampleName[]) {
			const t = transcript(page, name);
			expect(await scrollTop(t.viewport), `${name}: offset`).toBe(0);
			expect(await topIn(t.start), `${name}: the start region at the top`).toBeCloseTo(0, 0);
			await expect(t.status, name).toHaveAttribute('role', 'status');
			await expect(t.jump, name).toHaveAttribute('data-state', 'hidden');
		}
	});
});

for (const mode of modes) {
	test.describe(mode.name, () => {
		test.beforeEach(async ({ page }) => {
			if (!mode.native) await withoutScrollAnchoring(page);
		});

		test.describe('initial position', () => {
			test('loaded from the server, each transcript is at the end from the first frame after its one mount write, and none is ever hidden', async ({
				page
			}) => {
				await watchLoad(page);
				await open(page, '/message-scroller');
				await frames(page, 2);
				expectAtEndAfterOneWrite(await stopWatchingLoad(page), { before: 'any' });
			});

			test('navigated to on the client, each transcript is at the end in its first frame, after exactly one write', async ({
				page
			}) => {
				// The page's stylesheets load on the first visit, so the client render below mounts
				// with them in place: a stylesheet that lands after mount changes the viewport's size,
				// which the transcript follows with a write of its own.
				await watchLoad(page);
				await open(page, '/message-scroller');
				await page.getByRole('link', { name: 'ScrollArea', exact: true }).click();
				await expect(page).toHaveURL(/\/scroll-area$/);
				await expect(page.locator('[data-slot="message-scroller"]')).toHaveCount(0);
				await page.evaluate(() => {
					const seen = (window as Window & { loadFrames?: Record<string, unknown> }).loadFrames;
					for (const key of Object.keys(seen ?? {})) delete seen?.[key];
				});
				await page.getByRole('link', { name: 'MessageScroller', exact: true }).click();
				await expect(page).toHaveURL(/\/message-scroller$/);
				await expect(page.locator('[data-slot="message-scroller"]')).toHaveCount(
					Object.keys(examples).length
				);
				await frames(page, 2);
				expectAtEndAfterOneWrite(await stopWatchingLoad(page), { before: 'none' });
			});
		});

		test.describe('stopping and resuming', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			/**
			 * Streams after `leave` has moved the reader away, and checks that the reader stays: the
			 * topmost message in view keeps its place, the root stays away from the end, and the jump
			 * control shows.
			 */
			async function staysAway(page: Page, t: Transcript, leave: () => Promise<unknown>) {
				await startStream(t);
				await frames(page, 10);
				await leave();
				await settle(t.viewport);
				await expect(t.root).not.toHaveAttribute('data-at-end');
				const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
				const top = await topIn(watched);
				const away = await fromEnd(t.viewport);
				const arrivals = await countChanges(t.root, 'data-at-end', '');
				await frames(page, 40);
				expect(
					Math.abs((await topIn(watched)) - top),
					'the message in view stays'
				).toBeLessThanOrEqual(1);
				expect(await fromEnd(t.viewport), 'the reply grows below').toBeGreaterThan(away);
				expect(await arrivals(), 'back at the end').toBe(0);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await stopStream(t);
			}

			test('the wheel up stops following at once', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await staysAway(page, t, async () => {
					const at = center(await visibleBox(t.viewport));
					await page.mouse.move(at.x, at.y);
					await page.mouse.wheel(0, -300);
				});
			});

			test('ArrowUp on the viewport stops following at once', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await staysAway(page, t, async () => {
					await t.viewport.focus();
					await page.keyboard.press('ArrowUp');
				});
			});

			test('dragging the thumb up stops following at once', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await staysAway(page, t, async () => {
					await t.viewport.hover();
					await expect(t.bar).toHaveAttribute('data-state', 'visible');
					const b = await visibleBox(t.thumb);
					await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
					await page.mouse.down();
					await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 40, { steps: 4 });
					await page.mouse.up();
				});
			});

			test('a selection dragged past the top edge scrolls up and stops following', async ({
				page
			}) => {
				const t = transcript(page, 'streaming');
				await expect(t.root).toHaveAttribute('data-at-end');
				await page.evaluate(() => scrollTo(0, 0));
				const box = await visibleBox(t.viewport);
				expect(box.y, 'room above the transcript').toBeGreaterThan(30);
				const text = await t.viewport.evaluate((el) => {
					const top = el.getBoundingClientRect().top + el.clientTop;
					const p = [...el.querySelectorAll('[data-message] p')].find((node) => {
						const r = node.getBoundingClientRect();
						return r.top >= top + 20 && r.bottom <= top + el.clientHeight;
					});
					if (!p) throw new Error('no paragraph in view');
					const r = p.getBoundingClientRect();
					return { x: r.left + 4, y: r.top + Math.min(r.height / 2, 8) };
				});
				const before = await scrollTop(t.viewport);
				await page.mouse.move(text.x, text.y);
				await page.mouse.down();
				await page.mouse.move(text.x + 20, box.y - 20, { steps: 6 });
				await pass(page, 800);
				const during = await scrollTop(t.viewport);
				await page.mouse.up();
				expect(during, 'the selection scrolled up').toBeLessThan(before - 50);
				await expect(t.root).not.toHaveAttribute('data-at-end');
			});

			test('the wheel back to the end resumes following', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await toStart(t.viewport);
				await expect(t.root).not.toHaveAttribute('data-at-end');
				await wheelToEnd(page, t);
				await expect(t.root).toHaveAttribute('data-at-end');
				await startStream(t);
				await frames(page, 30);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await stopStream(t);
			});
		});

		test.describe('the jump control', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			test('it shows only while away, and never while a reply streams at the end', async ({
				page
			}) => {
				const t = transcript(page, 'streaming');
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
				await expect(page.getByRole('button', { name: 'Jump to latest' })).toHaveCount(0);
				const shows = await countChanges(t.jump, 'data-state', 'visible');
				await startStream(t);
				await t.button('Add message').click();
				await frames(page, 60);
				await stopStream(t);
				expect(await shows(), 'shown while following').toBe(0);

				await toStart(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await expect(t.jump).toBeVisible();
				await expect(transcript(page, 'empty').jump).toHaveAttribute('data-state', 'hidden');
			});

			test('a press scrolls to the end at once while the reply grows, focuses the viewport, and following resumes', async ({
				page
			}) => {
				const t = transcript(page, 'streaming');
				await startStream(t);
				await toStart(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await t.jump.click();
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await expect(t.viewport).toBeFocused();
				await frames(page, 30);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await expect(t.root).toHaveAttribute('data-at-end');
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
				await stopStream(t);
			});

			test('it is a small control that reads Jump to latest: the icon is hidden, and it lies over the bottom center of the viewport', async ({
				page
			}) => {
				const t = transcript(page, 'streaming');
				await toStart(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await expect(t.jump).toHaveText('Jump to latest');
				const icons = t.jump.locator('svg');
				expect(await icons.count()).toBeGreaterThan(0);
				for (const icon of await icons.all())
					await expect(icon).toHaveAttribute('aria-hidden', 'true');
				const jump = await visibleBox(t.jump);
				const viewport = await visibleBox(t.viewport);
				expect(
					Math.abs(jump.x + jump.width / 2 - (viewport.x + viewport.width / 2)),
					'centered'
				).toBeLessThanOrEqual(1);
				expect(jump.y + jump.height, 'over the bottom of the viewport').toBeLessThanOrEqual(
					viewport.y + viewport.height
				);
				expect(jump.y + jump.height, 'near the bottom').toBeGreaterThan(
					viewport.y + viewport.height * 0.75
				);
				expect(jump.height).toBeCloseTo(await pixels(page, '--palta-control-sm'), 0);
				expect(jump.width).toBeGreaterThanOrEqual(24);
				expect(jump.height).toBeGreaterThanOrEqual(24);
			});
		});

		test.describe('size changes', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			test('a tool call expanded in view pushes what follows down and keeps the message above it', async ({
				page
			}) => {
				const t = transcript(page, 'resizing');
				const trigger = await toolCall(t);
				const { holder, watched } = await placeBelowTop(t, trigger, 0.5);
				const next = holder.locator('xpath=following-sibling::*[@data-message][1]');
				const top = await topIn(watched);
				const nextTop = await topIn(next);

				await trigger.click();
				await expect(trigger).toHaveAttribute('aria-expanded', 'true');
				await pass(page, 600);
				expect(Math.abs((await topIn(watched)) - top)).toBeLessThanOrEqual(1);
				expect(await topIn(next), 'what follows moves down').toBeGreaterThan(nextTop + 10);

				await trigger.click();
				await expect(trigger).toHaveAttribute('aria-expanded', 'false');
				await pass(page, 600);
				expect(Math.abs((await topIn(watched)) - top)).toBeLessThanOrEqual(1);
				expect(
					Math.abs((await topIn(next)) - nextTop),
					'what follows comes back'
				).toBeLessThanOrEqual(1);
			});
		});

		test.describe('scrollers inside messages', () => {
			test('a wide block in a message scrolls sideways first, and the wheel down it scrolls the transcript', async ({
				page
			}) => {
				await open(page, '/message-scroller');
				const t = transcript(page, 'streaming');
				const found = await t.messages.evaluate((root) => {
					const wide = [...root.querySelectorAll('*')].find((el) => {
						const s = getComputedStyle(el);
						return /(auto|scroll)/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
					});
					if (!wide) return false;
					wide.setAttribute('data-test-wide', '');
					wide.scrollIntoView({ block: 'center' });
					return true;
				});
				expect(found, 'a message holds a block wider than the transcript').toBe(true);
				await settle(t.viewport);
				const wide = t.messages.locator('[data-test-wide]');
				const b = await visibleBox(wide);
				await page.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 10));
				const top = await scrollTop(t.viewport);
				await page.mouse.wheel(120, 0);
				await expect.poll(() => wide.evaluate((el) => Math.abs(el.scrollLeft))).toBeGreaterThan(0);
				expect(await scrollTop(t.viewport)).toBe(top);
				// Firefox sends the wheels that follow within 1.5s to the element that scrolled last.
				await pass(page, 1600);
				await page.mouse.wheel(0, -120);
				await expect.poll(() => scrollTop(t.viewport)).toBeLessThan(top);
			});
		});
	});
}

test.describe('the scrollbar while following', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message-scroller');
	});

	test('a mouse 20px from the edge shows the scrollbar within 2 frames while a reply streams at the end, and 30px does not', async ({
		page
	}) => {
		const t = transcript(page, 'streaming');
		await t.viewport.scrollIntoViewIfNeeded();
		await startStream(t);
		await pointFromEdge(t, 30);
		await pass(page, 1200);
		await expect(t.root).toHaveAttribute('data-at-end');
		expect(await barShown(t), '30px from the edge').toBe(false);
		const hovered = await watchHovered(t, 20);
		await pointFromEdge(t, 20);
		await frames(page, 2);
		expect(await barShowing(t), '20px from the edge').toBe(true);
		const { moved, frames: seen } = await hovered();
		if (moved === null) throw new Error('the mouse never reached 20px from the edge');
		expect(seen[moved], 'data-hovered in the first frame after the move').toBe(true);
		await expect.poll(() => barShown(t), '20px from the edge, shown').toBe(true);
		await pointFromEdge(t, 30);
		await expect.poll(() => barShown(t), 'after leaving the zone').toBe(false);
		await stopStream(t);
	});

	test('a text drag from a message into the gutter selects to the line end', async ({ page }) => {
		const t = transcript(page, 'streaming');
		await t.viewport.scrollIntoViewIfNeeded();
		await toStart(t.viewport);
		await settle(t.viewport);
		const line = await t.viewport.evaluate((el) => {
			const top = el.getBoundingClientRect().top + el.clientTop;
			const p = [...el.querySelectorAll('[data-message] p')].find((node) => {
				const r = node.getBoundingClientRect();
				return r.top >= top + 20 && r.top + 30 <= top + el.clientHeight;
			});
			if (!p?.firstChild) throw new Error('no paragraph in view');
			p.setAttribute('data-test-line', '');
			const range = document.createRange();
			range.selectNodeContents(p);
			const first = range.getClientRects()[0];
			const content = el.querySelector('[data-slot="scroll-area-content"]');
			if (!content) throw new Error('no content wrapper');
			const box = content.getBoundingClientRect();
			const style = getComputedStyle(content);
			return {
				x: first.left + first.width / 2,
				y: first.top + first.height / 2,
				end: first.right,
				gutter: box.right - parseFloat(style.paddingRight) / 2
			};
		});
		await page.mouse.move(line.x, line.y);
		await page.mouse.down();
		await page.mouse.move(line.gutter, line.y, { steps: 6 });
		await page.mouse.up();
		const reached = await page.evaluate(() => {
			const selection = getSelection();
			if (!selection || selection.rangeCount === 0) return null;
			const rects = selection.getRangeAt(0).getClientRects();
			return rects[rects.length - 1]?.right ?? null;
		});
		expect(reached, 'the selection reaches the line end').not.toBeNull();
		expect(
			Math.abs((reached ?? NaN) - line.end),
			'the selection ends at the line end'
		).toBeLessThanOrEqual(1);
	});
});

test.describe('touch', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message-scroller');
	});

	test(
		'a finger dragging the transcript down stops following, and up to the end resumes it',
		{ tag: '@touch' },
		async ({ page }) => {
			const t = transcript(page, 'narrow');
			await t.viewport.scrollIntoViewIfNeeded();
			await startStream(t, { perFrame: false });
			const b = await visibleBox(t.viewport);
			const x = b.x + b.width / 2;
			const finger = await Finger.on(page);
			await finger.drag({ x, y: b.y + b.height * 0.3 }, { x, y: b.y + b.height * 0.8 });
			await settle(t.viewport);
			await expect(t.root).not.toHaveAttribute('data-at-end');
			await expect(t.jump).toHaveAttribute('data-state', 'visible');
			const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
			const top = await topIn(watched);
			await pass(page, 600);
			expect(Math.abs((await topIn(watched)) - top)).toBeLessThanOrEqual(1);

			for (let i = 0; i < 5 && !(await t.root.getAttribute('data-at-end')); i++) {
				await finger.drag(
					{ x, y: b.y + b.height * 0.9 },
					{ x, y: b.y + b.height * 0.1 },
					{ pace: 0 }
				);
				await settle(t.viewport);
			}
			await expect(t.root).toHaveAttribute('data-at-end');
			await pass(page, 600);
			expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
			await stopStream(t);
		}
	);
});
