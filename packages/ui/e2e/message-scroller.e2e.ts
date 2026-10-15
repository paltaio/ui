import { expect, type Page, test } from '@playwright/test';
import { frames, pass } from './animation.js';
import { countChanges, scrollTop } from './dom.js';
import { open } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import {
	axeViolations,
	barShown,
	bottomIn,
	choose,
	type ExampleName,
	examples,
	expectAtEndAfterOneWrite,
	fromEnd,
	fromEndBy,
	lastHeight,
	modes,
	placeBelowTop,
	pointFromEdge,
	readFrom,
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
	wheelToEnd,
	withoutScrollAnchoring
} from './message-scroller.js';
import { Finger } from './pointer.js';
import { pixels } from './tokens.js';

test.describe('parts and roles', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message-scroller');
	});

	test('every example renders its transcript as a named region with its parts', async ({
		page
	}) => {
		for (const name of Object.keys(examples) as ExampleName[]) {
			const t = transcript(page, name);
			await expect(t.root, name).toHaveCount(1);
			await expect(t.viewport, name).toHaveAttribute('data-slot', 'scroll-area-viewport');
			await expect(t.start, name).toHaveCount(1);
			await expect(t.messages, name).toHaveCount(1);
			await expect(t.end, name).toHaveAttribute('aria-hidden', 'true');
			expect(
				await t.end.evaluate((el) => el.parentElement?.firstElementChild === el),
				`${name}: the end sentinel comes first in the DOM`
			).toBe(true);
			await expect(t.jump, name).toHaveAttribute('type', 'button');
			await expect(t.status, name).toHaveAttribute('role', 'status');
			expect(
				await t.root.evaluate((el) => el.lastElementChild?.getAttribute('data-slot')),
				`${name}: the status region comes after the children`
			).toBe('message-scroller-status');
		}
	});

	test('the end sentinel is last on screen, takes no room, and catches no press', async ({
		page
	}) => {
		for (const name of ['streaming', 'resizing', 'large'] as const) {
			const t = transcript(page, name);
			await t.viewport.scrollIntoViewIfNeeded();
			expect(Math.abs(await fromEnd(t.viewport)), `${name}: at the end`).toBeLessThan(1);
			const geometry = await t.viewport.evaluate((el) => {
				const end = el.querySelector('[data-slot="message-scroller-end"]');
				const content = el.querySelector('[data-slot="scroll-area-content"]');
				const all = el.querySelectorAll('[data-message]');
				const last = all[all.length - 1];
				if (!end || !content || !last) throw new Error('no sentinel, content or message');
				const e = end.getBoundingClientRect();
				const hit = document.elementFromPoint(e.left + e.width / 2, e.top + e.height / 2);
				return {
					below: e.bottom - last.getBoundingClientRect().bottom,
					room: content.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom,
					pointer: getComputedStyle(end).pointerEvents,
					hitsSentinel: hit !== null && end.contains(hit),
					hitsMessage: hit !== null && last.contains(hit)
				};
			});
			expect(geometry.below, `${name}: the sentinel ends with the content`).toBeGreaterThanOrEqual(
				-0.5
			);
			expect(
				Math.abs(geometry.room),
				`${name}: no room after the last message`
			).toBeLessThanOrEqual(1);
			expect(geometry.pointer, name).toBe('none');
			expect(geometry.hitsSentinel, `${name}: a press over the sentinel`).toBe(false);
			expect(geometry.hitsMessage, `${name}: a press over the sentinel reaches the message`).toBe(
				true
			);
		}
	});

	test('no transcript is a live region or busy, and the messages container has no role', async ({
		page
	}) => {
		const t = transcript(page, 'streaming');
		const live = () =>
			page.evaluate(() =>
				[
					...document.querySelectorAll(
						'[data-slot="message-scroller"] :is([aria-live], [aria-busy], [role="log"], [role="feed"])'
					)
				]
					.filter((el) => el.getAttribute('data-slot') !== 'message-scroller-status')
					.map((el) => el.outerHTML.slice(0, 80))
			);
		expect(await live()).toEqual([]);
		await expect(t.messages).not.toHaveAttribute('role');
		await startStream(t);
		await frames(page, 20);
		expect(await live()).toEqual([]);
		await stopStream(t);
	});

	test('the messages show in DOM order from top to bottom', async ({ page }) => {
		const t = transcript(page, 'streaming');
		await toStart(t.viewport);
		const tops = await t.all.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
		expect(tops.length).toBeGreaterThan(10);
		tops.slice(1).forEach((top, i) => expect(top, `message ${i + 2}`).toBeGreaterThan(tops[i]));
	});

	test('the status region announces the discrete events of the streaming example', async ({
		page
	}) => {
		const t = transcript(page, 'streaming');
		await expect(t.status).toHaveText('');
		await startStream(t);
		await expect(t.status).toHaveText('Assistant is replying');
		await stopStream(t);
		await expect(t.status).toHaveText('Assistant replied');
		const box = await t.status.evaluate((el) => {
			const r = el.getBoundingClientRect();
			return r.width * r.height;
		});
		expect(box, 'visually hidden').toBeLessThanOrEqual(1);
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

			test('an empty transcript shows its empty state centered, and its first message at the top', async ({
				page
			}) => {
				await open(page, '/message-scroller');
				const t = transcript(page, 'empty');
				const heading = t.region.getByRole('heading', { name: 'No messages yet' });
				await expect(heading).toBeVisible();
				await expect(t.start).toBeVisible();
				await expect(t.viewport).toHaveAttribute('tabindex', '-1');
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
				await expect(t.root).toHaveAttribute('data-at-end');
				const centers = await t.messages.evaluate((el) => {
					const state = el.querySelector('[data-slot="empty-state"]');
					if (!state) throw new Error('no empty state');
					const a = el.getBoundingClientRect();
					const b = state.getBoundingClientRect();
					return { messages: a.top + a.height / 2, state: b.top + b.height / 2 };
				});
				expect(Math.abs(centers.messages - centers.state), 'centered').toBeLessThanOrEqual(2);
				const fill = await t.viewport.evaluate((el) => {
					const start = el.querySelector('[data-slot="message-scroller-start"]');
					const messages = el.querySelector('[data-slot="message-scroller-messages"]');
					if (!start || !messages) throw new Error('no start or messages');
					return (
						start.getBoundingClientRect().height +
						messages.getBoundingClientRect().height -
						el.clientHeight
					);
				});
				expect(Math.abs(fill), 'the start and the messages fill the viewport').toBeLessThanOrEqual(
					1
				);

				await t.button('Send a message').click();
				await expect(t.all.first()).toBeVisible();
				const gaps = await t.all.first().evaluate((el) => {
					const viewport = el.closest('[data-slot="scroll-area-viewport"]');
					if (!viewport) throw new Error('no viewport');
					const top = viewport.getBoundingClientRect().top + viewport.clientTop;
					const r = el.getBoundingClientRect();
					return { above: r.top - top, below: top + viewport.clientHeight - r.bottom };
				});
				expect(gaps.above, 'the first message sits at the top').toBeLessThan(gaps.below);
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
			});
		});

		test.describe('following', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			test('at the end, a streaming reply and new messages keep the end in view', async ({
				page
			}) => {
				const t = transcript(page, 'streaming');
				await expect(t.root).toHaveAttribute('data-at-end');
				const before = await lastHeight(t);
				const count = await t.all.count();
				await startStream(t);
				await frames(page, 60);
				expect(await lastHeight(t), 'the reply grows').toBeGreaterThan(before);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await t.button('Add message').click();
				await expect(t.all).toHaveCount(count + 1);
				await frames(page, 2);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await stopStream(t);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await expect(t.root).toHaveAttribute('data-at-end');
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
			});

			test('at ten chunks a second the end stays in view', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await choose(t.region, 'Speed', 'Ten chunks per second');
				await startStream(t, { perFrame: false });
				await pass(page, 1500);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await stopStream(t);
			});

			test('at the end, the composer growing keeps the end in view', async ({ page }) => {
				const t = transcript(page, 'narrow');
				const composer = t.region.getByRole('textbox', { name: 'Message' });
				const height = () => t.viewport.evaluate((el) => el.clientHeight);
				const before = await height();
				await composer.click();
				await composer.pressSequentially('one\ntwo\nthree\nfour\nfive');
				await expect.poll(height, 'the viewport shrinks').toBeLessThan(before - 20);
				await frames(page, 2);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await expect(t.root).toHaveAttribute('data-at-end');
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

			for (const key of ['ArrowUp', 'PageUp', 'Shift+Space', 'Home']) {
				test(`${key} on the viewport stops following at once`, async ({ page }) => {
					const t = transcript(page, 'streaming');
					await staysAway(page, t, async () => {
						await t.viewport.focus();
						await page.keyboard.press(key);
					});
				});
			}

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

			test('scrollIntoView on an earlier message stops following', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await staysAway(page, t, () =>
					t.all.nth(5).evaluate((el) => el.scrollIntoView({ block: 'start' }))
				);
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

			test('a selection made while following moves with the text', async ({ page }) => {
				const t = transcript(page, 'streaming');
				const target = await t.viewport.evaluate((el) => {
					const top = el.getBoundingClientRect().top + el.clientTop;
					const words = [...el.querySelectorAll('[data-message] p')].filter((node) => {
						const r = node.getBoundingClientRect();
						return r.top >= top + 60 && r.bottom <= top + el.clientHeight;
					});
					const p = words[0];
					if (!p) throw new Error('no paragraph in view');
					p.setAttribute('data-test-selected', '');
					const r = p.getBoundingClientRect();
					return { x: r.left + 12, y: r.top + 8 };
				});
				await startStream(t);
				await page.mouse.dblclick(target.x, target.y);
				const read = () =>
					page.evaluate(() => {
						const selection = getSelection();
						const p = document.querySelector('[data-test-selected]');
						if (!selection || selection.rangeCount === 0 || !p) return null;
						return {
							text: selection.toString(),
							offset:
								selection.getRangeAt(0).getBoundingClientRect().top - p.getBoundingClientRect().top
						};
					});
				const before = await read();
				expect(before?.text.trim().length, 'a word is selected').toBeGreaterThan(0);
				await frames(page, 40);
				const after = await read();
				await stopStream(t);
				expect(after?.text).toBe(before?.text);
				expect(Math.abs((after?.offset ?? NaN) - (before?.offset ?? NaN))).toBeLessThanOrEqual(1);
			});

			test('5px from the end is away, and growth leaves the reader there', async ({ page }) => {
				const t = transcript(page, 'resizing');
				await fromEndBy(t.viewport, 5);
				await expect(t.root).not.toHaveAttribute('data-at-end');
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await t.button('Grow last message').click();
				await frames(page, 3);
				expect(Math.abs((await fromEnd(t.viewport)) - 305)).toBeLessThanOrEqual(1);
			});

			for (const offset of [0, 1, 2, 3]) {
				test(`${offset}px from the end is ${offset <= 1 ? 'at the end and follows' : 'away and holds'}`, async ({
					page
				}) => {
					const t = transcript(page, 'resizing');
					await fromEndBy(t.viewport, 300);
					await settle(t.viewport);
					await fromEndBy(t.viewport, offset);
					await settle(t.viewport);
					const kept = await t.viewport.evaluate(
						(el) => el.scrollHeight - el.clientHeight - el.scrollTop
					);
					// The engine may keep a fraction of a pixel; the rule applies to the offset it kept.
					expect(Math.abs(kept - offset), 'the offset the engine kept').toBeLessThan(0.5);
					const follows = kept <= 1;
					if (follows) {
						await expect(t.root).toHaveAttribute('data-at-end');
						await expect(t.jump).toHaveAttribute('data-state', 'hidden');
					} else {
						await expect(t.root).not.toHaveAttribute('data-at-end');
						await expect(t.jump).toHaveAttribute('data-state', 'visible');
					}
					await t.button('Grow last message').click();
					await frames(page, 3);
					const after = await fromEnd(t.viewport);
					if (follows) {
						expect(after, 'the growth followed').toBeLessThanOrEqual(kept + 0.5);
					} else {
						expect(Math.abs(after - (kept + 300)), 'the growth stays below').toBeLessThanOrEqual(1);
					}
				});
			}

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

			test('End on the viewport returns to the end and resumes following', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await t.viewport.focus();
				await page.keyboard.press('PageUp');
				await expect(t.root).not.toHaveAttribute('data-at-end');
				await settle(t.viewport);
				await page.keyboard.press('End');
				await expect(t.root).toHaveAttribute('data-at-end');
				await startStream(t);
				await frames(page, 30);
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
				await stopStream(t);
			});

			test('Space and PageDown on the viewport scroll toward the end', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await t.viewport.focus();
				await page.keyboard.press('PageUp');
				await page.keyboard.press('PageUp');
				await settle(t.viewport);
				const up = await scrollTop(t.viewport);
				await page.keyboard.press('Space');
				await settle(t.viewport);
				const space = await scrollTop(t.viewport);
				expect(space).toBeGreaterThan(up);
				await page.keyboard.press('PageDown');
				await settle(t.viewport);
				expect(await scrollTop(t.viewport)).toBeGreaterThan(space);
			});

			test('dragging the thumb to the top reaches the start, and back to the bottom resumes following', async ({
				page
			}) => {
				const t = transcript(page, 'streaming');
				await t.viewport.hover();
				await expect(t.bar).toHaveAttribute('data-state', 'visible');
				const track = await t.bar.evaluate((el) => {
					const s = getComputedStyle(el);
					const r = el.getBoundingClientRect();
					return {
						x: r.left + r.width / 2,
						top: r.top + parseFloat(s.paddingTop),
						bottom: r.bottom - parseFloat(s.paddingBottom)
					};
				});
				const thumb = await visibleBox(t.thumb);
				expect(
					Math.abs(thumb.y + thumb.height - track.bottom),
					'the thumb at the bottom'
				).toBeLessThanOrEqual(1);
				const grab = thumb.y + thumb.height / 2;

				await page.mouse.move(track.x, grab);
				await page.mouse.down();
				await page.mouse.move(track.x, track.top - 20, { steps: 10 });
				await expect
					.poll(() => topIn(t.start), 'the start region in view')
					.toBeGreaterThanOrEqual(-0.5);
				await expect(t.root).not.toHaveAttribute('data-at-end');
				await page.mouse.move(track.x, track.bottom + 20, { steps: 10 });
				await page.mouse.up();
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

			test('a press scrolls at once over an app smooth scroll-behavior', async ({ page }) => {
				await page.addStyleTag({
					content: '[data-slot="scroll-area-viewport"] { scroll-behavior: smooth; }'
				});
				const t = transcript(page, 'large');
				await t.viewport.scrollIntoViewIfNeeded();
				expect(await t.viewport.evaluate((el) => getComputedStyle(el).scrollBehavior)).toBe(
					'smooth'
				);
				await toStart(t.viewport);
				await settle(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await t.jump.click();
				expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
			});

			for (const key of ['Enter', 'Space']) {
				test(`${key} on the focused control scrolls to the end and focuses the viewport`, async ({
					page
				}) => {
					const t = transcript(page, 'streaming');
					await toStart(t.viewport);
					await expect(t.jump).toHaveAttribute('data-state', 'visible');
					await t.jump.focus();
					await page.keyboard.press(key);
					await expect(t.root).toHaveAttribute('data-at-end');
					await expect(t.viewport).toBeFocused();
				});
			}

			test('when it hides while focused, focus moves to the viewport', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await toStart(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				await t.jump.focus();
				await wheelToEnd(page, t);
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
				await expect(t.viewport).toBeFocused();
			});

			test('its label counts the messages added while away', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await toStart(t.viewport);
				await expect(t.jump).toHaveAccessibleName('Jump to latest');
				await t.button('Add message').click();
				await expect(t.jump).toHaveAccessibleName('1 new message');
				await expect(t.jump).toHaveText('1 new message');
				await t.button('Add message').click();
				await expect(t.jump).toHaveAccessibleName('2 new messages');
				await t.jump.click();
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
				await toStart(t.viewport);
				await expect(t.jump).toHaveAccessibleName('Jump to latest');
			});

			test('it is a soft small button: the icon is hidden, and it lies over the bottom center of the viewport', async ({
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

			test('hidden, it lets presses through to the transcript', async ({ page }) => {
				const t = transcript(page, 'streaming');
				await toStart(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				const b = await visibleBox(t.jump);
				await wheelToEnd(page, t);
				await expect(t.jump).toHaveAttribute('data-state', 'hidden');
				await expect
					.poll(() => t.jump.evaluate((el) => getComputedStyle(el).visibility))
					.toBe('hidden');
				const hit = await page.evaluate(
					({ x, y }) =>
						document.elementFromPoint(x, y)?.closest('[data-slot="message-scroller-jump"]') ?? null,
					{ x: b.x + b.width / 2, y: b.y + b.height / 2 }
				);
				expect(hit).toBe(null);
			});

			test('it is in the tab order only while it shows', async ({ page }) => {
				const t = transcript(page, 'streaming');
				const tabbable = () =>
					t.jump.evaluate((el) => {
						const style = getComputedStyle(el);
						return (
							style.visibility !== 'hidden' &&
							style.display !== 'none' &&
							(el as HTMLElement).tabIndex >= 0
						);
					});
				expect(await tabbable()).toBe(false);
				await toStart(t.viewport);
				await expect(t.jump).toHaveAttribute('data-state', 'visible');
				expect(await tabbable()).toBe(true);
			});
		});

		test.describe('older history', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			test('older messages loaded above move nothing in view', async ({ page }) => {
				const t = transcript(page, 'history');
				await choose(t.region, 'Load delay', '600 ms');
				expect(await t.all.count()).toBe(100);
				await t.viewport.evaluate((el) =>
					el.scrollTo({ top: el.clientHeight / 2, behavior: 'instant' })
				);
				await settle(t.viewport);
				const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
				const top = await topIn(watched);
				await expect(t.status).toHaveText('100 older messages loaded', { timeout: 10_000 });
				await frames(page, 3);
				expect(await t.all.count()).toBe(200);
				expect(Math.abs((await topIn(watched)) - top)).toBeLessThanOrEqual(1);
			});

			test('a slow load is requested once, however the reader moves while it loads', async ({
				page
			}) => {
				const t = transcript(page, 'history');
				await choose(t.region, 'Load delay', '600 ms');
				await t.viewport.focus();
				await page.keyboard.press('Home');
				await expect(t.start).toContainText('Loading older messages');
				await page.keyboard.press('PageDown');
				await page.keyboard.press('Home');
				await page.keyboard.press('ArrowDown');
				await expect(t.status).toHaveText('100 older messages loaded', { timeout: 10_000 });
				await pass(page, 1500);
				expect(await t.all.count()).toBe(200);
			});

			test('Home reaches the start region, which loads older messages', async ({ page }) => {
				const t = transcript(page, 'history');
				// Notes whether the start region comes within one viewport height above the top edge. A
				// scroll event cannot tell: the load can land between the frame that brings the start
				// near and the next scroll event.
				await t.viewport.evaluate((el) => {
					const start = el.querySelector('[data-slot="message-scroller-start"]');
					if (!start) throw new Error('no start region');
					const w = window as Window & { startReached?: boolean };
					w.startReached = false;
					new IntersectionObserver(
						(entries) => {
							if (entries.some((entry) => entry.isIntersecting)) w.startReached = true;
						},
						{ root: el, rootMargin: '100% 0px 0px 0px' }
					).observe(start);
				});
				await frames(page, 2);
				await t.viewport.focus();
				await page.keyboard.press('Home');
				await expect(t.status).toHaveText('100 older messages loaded');
				await settle(t.viewport);
				await expect(t.start).not.toContainText('Loading older messages');
				await settle(t.viewport);
				expect(
					await page.evaluate(() => (window as Window & { startReached?: boolean }).startReached),
					'Home reached the start region'
				).toBe(true);
				// A Home animation that goes on to the new start after each prepend brings it near again,
				// and each time loads again.
				const count = await t.all.count();
				expect(count).toBeGreaterThanOrEqual(200);
				expect(count % 100).toBe(0);
			});

			test('the start region is never a scroll anchor: after a retry at the top the messages in view stay', async ({
				page
			}) => {
				const t = transcript(page, 'history');
				expect(await t.start.evaluate((el) => getComputedStyle(el).overflowAnchor)).toBe('none');
				const fail = t.region.getByRole('checkbox', { name: 'Fail next load' });
				await fail.check();
				await t.viewport.focus();
				await page.keyboard.press('Home');
				await expect(t.start).toContainText("Couldn't load older messages");
				await settle(t.viewport);
				await fail.uncheck();
				const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
				const top = await topIn(watched);
				await t.button('Try again').click();
				await expect(t.status).toHaveText('100 older messages loaded');
				await frames(page, 3);
				expect(
					Math.abs((await topIn(watched)) - top),
					'the messages in view stay'
				).toBeLessThanOrEqual(1);
				expect(
					await bottomIn(t.start),
					'the start region is above the viewport'
				).toBeLessThanOrEqual(0);
			});

			test('a failed load says so in the start region and the status region', async ({ page }) => {
				const t = transcript(page, 'history');
				await t.region.getByRole('checkbox', { name: 'Fail next load' }).check();
				await t.viewport.focus();
				await page.keyboard.press('Home');
				await expect(t.start).toContainText("Couldn't load older messages");
				await expect(t.button('Try again')).toBeVisible();
				await expect(t.status).not.toHaveText('');
				await expect(t.status).not.toHaveText('100 older messages loaded');
			});

			test('at the beginning the start region says so', async ({ page }) => {
				const t = transcript(page, 'history');
				await t.viewport.focus();
				for (
					let i = 0;
					i < 25 && !(await t.start.textContent())?.includes('Start of the session');
					i++
				) {
					await page.keyboard.press('Home');
					await settle(t.viewport);
					await expect(t.start).not.toContainText('Loading older messages');
					await settle(t.viewport);
				}
				await expect(t.start).toContainText('Start of the session');
				expect(await t.all.count()).toBe(2000);
			});
		});

		test.describe('size changes', () => {
			test.beforeEach(async ({ page }) => {
				await open(page, '/message-scroller');
			});

			test('away, a message above that grows moves nothing in view', async ({ page }) => {
				const t = transcript(page, 'resizing');
				const watched = t.all.nth(14);
				await readFrom(t, watched);
				await t.button('Grow message 5').click();
				await frames(page, 3);
				expect(Math.abs(await topIn(watched))).toBeLessThanOrEqual(1);
			});

			test('away, the last message growing and shrinking below moves nothing in view', async ({
				page
			}) => {
				const t = transcript(page, 'resizing');
				const watched = t.all.nth(10);
				await readFrom(t, watched);
				await t.button('Grow last message').click();
				await frames(page, 3);
				expect(Math.abs(await topIn(watched))).toBeLessThanOrEqual(1);
				await t.button('Shrink last message').click();
				await frames(page, 3);
				expect(Math.abs(await topIn(watched))).toBeLessThanOrEqual(1);
			});

			test('away, images loading anywhere move nothing in view', async ({ page }) => {
				const t = transcript(page, 'resizing');
				const watched = t.all.nth(Math.floor((await t.all.count()) * 0.4));
				await readFrom(t, watched);
				await t.button('Load images').click();
				await frames(page, 5);
				expect(Math.abs(await topIn(watched))).toBeLessThanOrEqual(1);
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

			test('"Show all lines" in view pushes what follows down and keeps the message above it', async ({
				page
			}) => {
				const t = transcript(page, 'resizing');
				const show = t.viewport.getByRole('button', { name: 'Show all lines' });
				const { holder, watched } = await placeBelowTop(t, show, 0.5);
				const next = holder.locator('xpath=following-sibling::*[@data-message][1]');
				const top = await topIn(watched);
				const nextTop = await topIn(next);
				await show.click();
				await pass(page, 600);
				expect(Math.abs((await topIn(watched)) - top)).toBeLessThanOrEqual(1);
				expect(await topIn(next)).toBeGreaterThan(nextTop + 10);
			});

			test('away, the composer growing keeps the top line in place', async ({ page }) => {
				const t = transcript(page, 'narrow');
				const watched = t.all.nth(20);
				await readFrom(t, watched);
				const top = await topIn(watched);
				const composer = t.region.getByRole('textbox', { name: 'Message' });
				const height = () => t.viewport.evaluate((el) => el.clientHeight);
				const tall = await height();
				await composer.click();
				await composer.pressSequentially('one\ntwo\nthree\nfour\nfive');
				await expect.poll(height).toBeLessThan(tall - 20);
				await frames(page, 3);
				expect(Math.abs((await topIn(watched)) - top), 'the top line stays').toBeLessThanOrEqual(1);
				await expect(t.root).not.toHaveAttribute('data-at-end');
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
		await pointFromEdge(t, 20);
		await frames(page, 2);
		expect(await barShown(t), '20px from the edge').toBe(true);
		await pointFromEdge(t, 30);
		await expect.poll(() => barShown(t), 'after leaving the zone').toBe(false);
		await stopStream(t);
	});

	test('a press 1px inside the content edge clicks the button there, and the scrollbar does not take it', async ({
		page
	}) => {
		const t = transcript(page, 'streaming');
		await t.viewport.scrollIntoViewIfNeeded();
		await toStart(t.viewport);
		await settle(t.viewport);
		const copy = t.all.first().getByRole('button', { name: 'Copy', exact: true });
		await expect(copy).toBeVisible();
		await copy.evaluate((el) =>
			el.addEventListener('click', () => {
				(window as Window & { copied?: number }).copied =
					((window as Window & { copied?: number }).copied ?? 0) + 1;
			})
		);
		const edge = await t.viewport.evaluate((el) => {
			const content = el.querySelector('[data-slot="scroll-area-content"]');
			if (!content) throw new Error('no content wrapper');
			return (
				content.getBoundingClientRect().right - parseFloat(getComputedStyle(content).paddingRight)
			);
		});
		const button = await visibleBox(copy);
		expect(button.x + button.width, 'the button ends at the content edge').toBeCloseTo(edge, 0);
		const top = await scrollTop(t.viewport);
		await page.mouse.click(edge - 1, button.y + button.height / 2);
		expect(await page.evaluate(() => (window as Window & { copied?: number }).copied)).toBe(1);
		await expect(t.area).not.toHaveAttribute('data-dragging');
		expect(await scrollTop(t.viewport)).toBe(top);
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
		'on a touch screen the transcript has no scrollbar zone and no gutter',
		{ tag: '@touch' },
		async ({ page }) => {
			const t = transcript(page, 'narrow');
			await t.viewport.scrollIntoViewIfNeeded();
			expect(
				await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)
			).toBe(false);
			const padding = await t.viewport.evaluate((el) => {
				const content = el.querySelector('[data-slot="scroll-area-content"]');
				if (!content) throw new Error('no content wrapper');
				return parseFloat(getComputedStyle(content).paddingInlineEnd);
			});
			expect(padding, 'the gutter').toBe(0);
			const box = await visibleBox(t.area);
			const hit = await page.evaluate(
				({ x, y }) =>
					document.elementFromPoint(x, y)?.closest('[data-slot="scroll-area-scrollbar"]') !== null,
				{ x: box.x + box.width - 20, y: box.y + box.height / 2 }
			);
			expect(hit, '20px from the edge is the content').toBe(false);
		}
	);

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

	test(
		'on a coarse pointer the jump control takes 44 by 44 pixels of touches and looks the same',
		{ tag: '@touch' },
		async ({ page }) => {
			expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
			const t = transcript(page, 'narrow');
			await t.viewport.scrollIntoViewIfNeeded();
			await toStart(t.viewport);
			await expect(t.jump).toHaveAttribute('data-state', 'visible');
			await expect.poll(() => t.jump.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
			const b = await visibleBox(t.jump);
			expect(b.height).toBeCloseTo(await pixels(page, '--palta-control-sm'), 0);
			const x = b.x + b.width / 2;
			const y = b.y + b.height / 2;
			const misses = await page.evaluate(
				({ x, y }) =>
					[
						[-22, 0],
						[21.5, 0],
						[0, -22],
						[0, 21.5]
					]
						.filter(
							([dx, dy]) =>
								!document
									.elementFromPoint(x + dx, y + dy)
									?.closest('[data-slot="message-scroller-jump"]')
						)
						.map(([dx, dy]) => `${dx},${dy}`),
				{ x, y }
			);
			expect(misses).toEqual([]);
			const finger = await Finger.on(page);
			await finger.down({ x, y: y - 20 });
			await finger.up();
			await expect(t.root).toHaveAttribute('data-at-end');
		}
	);
});

for (const width of [1280, 390]) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 844 } });

		test('the gallery page fits the content column, with nothing to scroll sideways', async ({
			page
		}) => {
			await open(page, '/message-scroller');
			const inset = page.locator('[data-slot="sidebar-inset"]');
			const overflow = await inset.evaluate((el) => el.scrollWidth - el.clientWidth);
			expect(overflow, 'pixels the inset scrolls sideways').toBeLessThanOrEqual(0);
		});
	});
}
