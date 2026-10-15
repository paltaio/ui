import { expect, test, type Page } from '@playwright/test';
import { frames, pass, stretchDurations } from './animation.js';
import { countChanges, scrollTop } from './dom.js';
import { open } from './gallery.js';
import {
	choose,
	clickInFrame,
	endFrame,
	expectStill,
	fromEnd,
	lastHeight,
	modes,
	placeBelowTop,
	pointFromEdge,
	barShown,
	readFrom,
	recordedFrames,
	recordPainted,
	scrollUpInFrame,
	settle,
	startStream,
	stopStream,
	toolCall,
	topIn,
	topInFrame,
	topmostVisible,
	toStart,
	transcript,
	type Transcript,
	watchScrollWrites,
	withoutScrollAnchoring
} from './message-scroller.js';
import { between, click, expectFadeOut, record, shown } from './motion.js';
import { tokenDuration } from './tokens.js';

/**
 * Scrolls away from the end so the scrollbar shows, moves the mouse off the transcript, and
 * reaches the end again from a task, as a reader's input does. Fails unless the bar still shows
 * 500ms after the end is reached and is gone from `goneFrom` ms on.
 */
async function expectHiddenAfterEnd(page: Page, t: Transcript, goneFrom: number) {
	await t.viewport.scrollIntoViewIfNeeded();
	await scrollUpInFrame(t.viewport, 300);
	await expect.poll(() => barShown(t), { message: 'shown away from the end' }).toBe(true);
	const box = await t.region.boundingBox();
	await page.mouse.move(2, Math.max(2, (box?.y ?? 40) - 20));
	const reached = await t.viewport.evaluate(
		(el) =>
			new Promise<number>((resolve) =>
				setTimeout(() => {
					el.scrollTo({ top: el.scrollHeight, behavior: 'instant' });
					resolve(performance.now());
				})
			)
	);
	await expect(t.root).toHaveAttribute('data-at-end');
	const at = (ms: number) => page.waitForFunction((end) => performance.now() >= end, reached + ms);
	await at(500);
	expect(await barShown(t), '500ms after reaching the end').toBe(true);
	await at(goneFrom);
	expect(await barShown(t), `${goneFrom}ms after reaching the end`).toBe(false);
	await at(goneFrom + 300);
	expect(await barShown(t), `${goneFrom + 300}ms after reaching the end`).toBe(false);
}

test.describe('motion', () => {
	for (const mode of modes) {
		test.describe(mode.name, () => {
			test.beforeEach(async ({ page }) => {
				if (!mode.native) await withoutScrollAnchoring(page);
				await open(page, '/message-scroller');
			});

			test(
				'following: 600 chunks at the end keep the end in view in every frame, with the jump control and the scrollbar hidden and no scroll write',
				{ tag: '@motion' },
				async ({ page }) => {
					test.setTimeout(180_000);
					const t = transcript(page, 'large');
					await t.viewport.scrollIntoViewIfNeeded();
					// A mouse resting over the transcript, away from the scrollbar's zone.
					await pointFromEdge(t, 120);
					const fade = await tokenDuration(page, '--palta-duration-moderate');
					const shows = await countChanges(t.jump, 'data-state', 'visible');
					const writes = await watchScrollWrites(t.viewport);
					const before = await lastHeight(t);
					const values = await recordPainted(
						t.viewport,
						endFrame,
						async () => {
							await startStream(t);
							await recordedFrames(page, 610);
							await stopStream(t);
						},
						100
					);
					expect(values.length).toBeGreaterThanOrEqual(600);
					expect(await lastHeight(t), 'the reply grew').toBeGreaterThan(before + 200);
					expect(
						values.filter((v) => Math.abs(v.fromEnd) >= 1).map((v) => v.fromEnd),
						'frames away from the end'
					).toEqual([]);
					expect(
						values.filter((v) => v.jump !== 'hidden').length,
						'frames with the jump control shown'
					).toBe(0);
					expect(await shows(), 'the jump control shown').toBe(0);
					const hidden = values[0].now + 600 + fade + 100;
					expect(
						values.filter((v) => v.now >= hidden && v.bar).length,
						'frames with the scrollbar shown after the hide delay and the fade'
					).toBe(0);
					if (mode.native) {
						expect(await writes(), 'scroll writes').toBe(0);
					} else {
						const perFrame = values.map((v, i) => (i === 0 ? 0 : v.writes - values[i - 1].writes));
						expect(Math.max(...perFrame), 'scroll writes in one frame').toBeLessThanOrEqual(1);
					}
				}
			);

			test(
				'away at message 1,000, 600 chunks move the message in view by at most 1px in any frame',
				{ tag: '@motion' },
				async ({ page }) => {
					test.setTimeout(180_000);
					const t = transcript(page, 'large');
					const watched = t.all.nth(999);
					await readFrom(t, watched);
					const arrivals = await countChanges(t.root, 'data-at-end', '');
					const top = await topIn(watched);
					const values = await recordPainted(
						watched,
						topInFrame,
						async () => {
							await startStream(t);
							await recordedFrames(page, 610);
							await stopStream(t);
						},
						100
					);
					expect(values.length).toBeGreaterThanOrEqual(600);
					expectStill(values, top);
					expect(await arrivals(), 'back at the end').toBe(0);
				}
			);

			test(
				'away, the last message growing and shrinking below moves the message in view in no frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'resizing');
					const watched = t.all.nth(10);
					await readFrom(t, watched);
					const top = await topIn(watched);
					const values = await recordPainted(
						watched,
						topInFrame,
						async () => {
							await clickInFrame(t.button('Grow last message'));
							await frames(page, 10);
							await clickInFrame(t.button('Shrink last message'));
						},
						300
					);
					expectStill(values, top);
				}
			);

			test(
				'away, a message added at the end moves the message in view in no frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					const watched = t.all.nth(20);
					await readFrom(t, watched);
					const count = await t.all.count();
					const top = await topIn(watched);
					const values = await recordPainted(
						watched,
						topInFrame,
						() => clickInFrame(t.button('Add message')),
						300
					);
					await expect(t.all).toHaveCount(count + 1);
					expectStill(values, top);
				}
			);

			test(
				'older messages loaded above move the message in view in no frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'history');
					await choose(t.region, 'Load delay', '600 ms');
					await t.viewport.evaluate((el) =>
						el.scrollTo({ top: el.clientHeight / 2, behavior: 'instant' })
					);
					await settle(t.viewport);
					const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
					const top = await topIn(watched);
					const values = await recordPainted(
						watched,
						topInFrame,
						() => expect(t.status).toHaveText('100 older messages loaded', { timeout: 10_000 }),
						300
					);
					expect(await t.all.count()).toBe(200);
					expectStill(values, top);
				}
			);

			test(
				'older messages loaded at the very top move the message in view in no frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'history');
					await choose(t.region, 'Load delay', '600 ms');
					await toStart(t.viewport);
					await settle(t.viewport);
					expect(await scrollTop(t.viewport), 'at offset 0').toBe(0);
					expect(await t.all.count(), 'the load has not landed yet').toBe(100);
					const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
					const top = await topIn(watched);
					const values = await recordPainted(
						watched,
						topInFrame,
						() => expect(t.status).toHaveText('100 older messages loaded', { timeout: 10_000 }),
						300
					);
					expect(await t.all.count()).toBeGreaterThanOrEqual(200);
					expectStill(values, top);
				}
			);

			test(
				'a tool call expanding in view moves the message above it in no frame',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'resizing');
					const trigger = await toolCall(t);
					const { watched } = await placeBelowTop(t, trigger, 0.5);
					const top = await topIn(watched);
					const values = await recordPainted(watched, topInFrame, () => clickInFrame(trigger), 800);
					await expect(trigger).toHaveAttribute('aria-expanded', 'true');
					expectStill(values, top);
				}
			);

			test(
				'the jump from the top is at the end in the first frame after the press, while the reply grows',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'large');
					await startStream(t);
					await toStart(t.viewport);
					await settle(t.viewport);
					await expect(t.jump).toHaveAttribute('data-state', 'visible');
					await t.jump.evaluate((el) =>
						el.addEventListener('click', () => {
							(window as Window & { pressedAt?: number }).pressedAt = performance.now();
						})
					);
					const values = await recordPainted(t.viewport, endFrame, () => click(t.jump), 500);
					await stopStream(t);
					const at = await page.evaluate(
						() => (window as Window & { pressedAt?: number }).pressedAt
					);
					if (at === undefined) throw new Error('the press did not land');
					const after = values.filter((v) => v.now > at);
					expect(after.length).toBeGreaterThan(5);
					expect(
						after.map((v) => Math.round(v.fromEnd)),
						'distance from the end in each frame after the press'
					).toEqual(after.map(() => 0));
				}
			);

			test(
				'data-at-end and the example text change within 2 frames of leaving and reaching the end',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					await expect(t.region.getByText('Following', { exact: true })).toBeVisible();
					const values = await recordPainted(
						t.viewport,
						endFrame,
						async () => {
							await frames(page, 5);
							await scrollUpInFrame(t.viewport, 80);
							await frames(page, 10);
							await scrollUpInFrame(t.viewport, -80);
							await frames(page, 10);
						},
						100
					);
					const left = values.findIndex((v) => v.fromEnd > 1);
					const back = values.findIndex((v, i) => i > left && Math.abs(v.fromEnd) < 1);
					expect(left, 'the scroll left the end').toBeGreaterThan(0);
					expect(back, 'the scroll came back').toBeGreaterThan(left);
					const away = values.findIndex((v, i) => i >= left && !v.atEnd);
					const reading = values.findIndex((v, i) => i >= left && v.reading);
					const atEnd = values.findIndex((v, i) => i >= back && v.atEnd);
					const following = values.findIndex((v, i) => i >= back && !v.reading);
					expect(away, 'data-at-end removed').toBeGreaterThanOrEqual(0);
					expect(atEnd, 'data-at-end set').toBeGreaterThanOrEqual(0);
					expect(away - left, 'frames to leave').toBeLessThanOrEqual(2);
					expect(reading - left, 'frames to say so').toBeLessThanOrEqual(2);
					expect(atEnd - back, 'frames to arrive').toBeLessThanOrEqual(2);
					expect(following - back, 'frames to say so').toBeLessThanOrEqual(2);
				}
			);

			test(
				'a transcript that outgrows its viewport stays at the end in every frame, and its first message never moves down',
				{ tag: '@motion' },
				async ({ page }) => {
					test.setTimeout(120_000);
					const t = transcript(page, 'empty');
					const send = t.button('Send a message');
					await click(send);
					await expect(t.all.first()).toBeVisible();
					const values = await recordPainted(
						t.viewport,
						(el: Element) => {
							const end = el.querySelector('[data-slot="message-scroller-end"]');
							const first = el.querySelector('[data-message]');
							const top = el.getBoundingClientRect().top + el.clientTop;
							return {
								fromEnd: end ? end.getBoundingClientRect().bottom - (top + el.clientHeight) : NaN,
								first: first ? first.getBoundingClientRect().top - top : NaN,
								overflows: el.scrollHeight > el.clientHeight
							};
						},
						async () => {
							for (let i = 0; i < 3; i++) {
								await pass(page, 2500);
								await click(send);
							}
							await pass(page, 2500);
						},
						100
					);
					expect(values.at(-1)?.overflows, 'the transcript outgrew its viewport').toBe(true);
					expect(
						values.filter((v) => Math.abs(v.fromEnd) >= 1).map((v) => v.fromEnd),
						'frames away from the end'
					).toEqual([]);
					const downs = values
						.map((v, i) => (i > 0 ? v.first - values[i - 1].first : 0))
						.filter((move) => move > 0.5);
					expect(downs, 'frames that moved the first message down').toEqual([]);
				}
			);

			test(
				'a wheel turned up from the end shows the scrollbar within 2 frames of the scroll',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					await t.viewport.scrollIntoViewIfNeeded();
					await expect(t.root).toHaveAttribute('data-at-end');
					await pointFromEdge(t, 120);
					await pass(page, 1200);
					expect(await barShown(t), 'hidden while following').toBe(false);
					const values = await recordPainted(
						t.viewport,
						endFrame,
						() => page.mouse.wheel(0, -300),
						400
					);
					const left = values.findIndex((v) => v.fromEnd > 1);
					expect(left, 'the wheel left the end').toBeGreaterThan(0);
					const shownAt = values.findIndex((v, i) => i >= left && v.bar);
					expect(shownAt, 'the scrollbar shows').toBeGreaterThanOrEqual(0);
					expect(shownAt - left, 'frames from the scroll to the scrollbar').toBeLessThanOrEqual(2);
				}
			);

			test(
				'back at the end, the scrollbar still shows at 500ms and is gone from 950ms',
				{ tag: '@motion' },
				async ({ page }) => {
					await expectHiddenAfterEnd(page, transcript(page, 'streaming'), 950);
				}
			);

			test(
				'the jump pressed during an app smooth scroll is at the end from the second frame on, following again with at most one more write',
				{ tag: '@motion' },
				async ({ page }) => {
					const t = transcript(page, 'streaming');
					await t.viewport.scrollIntoViewIfNeeded();
					await page.addStyleTag({
						content: '[data-slot="scroll-area-viewport"] { scroll-behavior: smooth; }'
					});
					await startStream(t);
					const writes = await watchScrollWrites(t.viewport);
					const values = await recordPainted(
						t.viewport,
						endFrame,
						async () => {
							// The press lands 3 frames into the app's smooth scroll to the top.
							const running = await t.viewport.evaluate(async (el) => {
								const frame = () => new Promise(requestAnimationFrame);
								el.scrollTo({ top: 0, behavior: 'smooth' });
								for (let i = 0; i < 3; i++) await frame();
								const jump = el
									.closest('[data-slot="message-scroller"]')
									?.querySelector<HTMLElement>('[data-slot="message-scroller-jump"]');
								const top = el.scrollTop;
								(window as Window & { pressedAt?: number }).pressedAt = performance.now();
								jump?.click();
								return top;
							});
							expect(running, 'the smooth scroll still runs at the press').toBeGreaterThan(0);
							await frames(page, 60);
						},
						100
					);
					await stopStream(t);
					const at = await page.evaluate(
						() => (window as Window & { pressedAt?: number }).pressedAt
					);
					if (at === undefined) throw new Error('the press did not land');
					const after = values.filter((v) => v.now > at);
					expect(after.length).toBeGreaterThan(30);
					expect(
						after
							.slice(1)
							.filter((v) => Math.abs(v.fromEnd) >= 1)
							.map((v) => v.fromEnd),
						'frames away from the end from the second frame after the press'
					).toEqual([]);
					if (mode.native) {
						expect(
							await writes(),
							'the jump, and at most one write to follow again'
						).toBeLessThanOrEqual(2);
					}
				}
			);
		});
	}

	test(
		'the jump control fades in, and fades out at the end',
		{ tag: '@motion' },
		async ({ page }) => {
			await open(page, '/message-scroller');
			// A long fade leaves frames mid-fade even when a loaded machine drops some.
			await stretchDurations(page, 600);
			const t = transcript(page, 'streaming');
			const showing = (
				await record(t.jump, shown, () => scrollUpInFrame(t.viewport, 400), 1000)
			).map(({ value }) => value);
			expect(showing[0], 'hidden before').toBe(0);
			expect(showing.at(-1), 'shown after').toBeGreaterThan(99);
			expect(between(showing, 0, 100).length, 'frames mid-fade').toBeGreaterThan(2);

			const hiding = (
				await record(t.jump, shown, () => scrollUpInFrame(t.viewport, -400), 1000)
			).map(({ value }) => value);
			expectFadeOut(hiding);
		}
	);

	test.describe('under reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test(
			'back at the end, the scrollbar still shows at 500ms and is gone from 730ms',
			{ tag: '@motion' },
			async ({ page }) => {
				await open(page, '/message-scroller');
				await expectHiddenAfterEnd(page, transcript(page, 'streaming'), 730);
			}
		);

		test(
			'the jump control shows and hides at once, and the jump is instant',
			{ tag: '@motion' },
			async ({ page }) => {
				await open(page, '/message-scroller');
				const t = transcript(page, 'streaming');
				const showing = (
					await record(t.jump, shown, () => scrollUpInFrame(t.viewport, 400), 400)
				).map(({ value }) => value);
				expect(between(showing, 0, 100), 'frames mid-fade').toEqual([]);
				expect(showing.at(-1)).toBeGreaterThan(99);
				const hiding = (
					await record(
						t.jump,
						shown,
						async () => {
							await click(t.jump);
							expect(Math.abs(await fromEnd(t.viewport))).toBeLessThan(1);
						},
						400
					)
				).map(({ value }) => value);
				expect(between(hiding, 0, 100), 'frames mid-fade').toEqual([]);
				expect(hiding.at(-1)).toBe(0);
			}
		);
	});
});

test(
	'no long task while 600 chunks stream at the end',
	{ tag: '@motion' },
	async ({ page, browserName }) => {
		test.skip(browserName !== 'chromium', 'long tasks are reported in Chromium only');
		test.setTimeout(180_000);
		await page.addInitScript(() => {
			const w = window as Window & { longTasks?: number[] };
			const tasks: number[] = (w.longTasks = []);
			new PerformanceObserver((list) => {
				for (const entry of list.getEntries()) tasks.push(entry.duration);
			}).observe({ type: 'longtask', buffered: false });
		});
		await open(page, '/message-scroller');
		const t = transcript(page, 'large');
		await page.evaluate(() =>
			((window as Window & { longTasks?: number[] }).longTasks ?? []).splice(0)
		);
		await startStream(t);
		await frames(page, 600);
		await stopStream(t);
		expect(
			await page.evaluate(() => (window as Window & { longTasks?: number[] }).longTasks)
		).toEqual([]);
	}
);

test.describe('with scroll anchoring, the scrollbar shown in its zone and its thumb moving', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/message-scroller');
	});

	/**
	 * Starts or stops the example's stream from page script, so the mouse stays in the scrollbar's
	 * zone in every engine.
	 */
	async function toggleStream(t: Transcript, running: boolean) {
		const name = running ? 'Start stream' : 'Stop stream';
		await t.button(name).evaluate((el) => (el as HTMLElement).click());
		await expect(t.button(running ? 'Stop stream' : 'Start stream')).toHaveAttribute(
			'aria-pressed',
			running ? 'true' : 'false'
		);
	}

	/** The thumb's top and height. */
	const thumbBox = (t: Transcript) =>
		t.thumb.evaluate((el) => {
			const r = el.getBoundingClientRect();
			return { top: r.top, height: r.height };
		});

	test(
		'600 chunks at the end keep the end in view in every frame, and the jump control never shows',
		{ tag: '@motion' },
		async ({ page }) => {
			test.setTimeout(180_000);
			const t = transcript(page, 'streaming');
			await t.viewport.scrollIntoViewIfNeeded();
			await pointFromEdge(t, 8);
			await expect
				.poll(() => barShown(t), { message: 'the scrollbar shows in its zone' })
				.toBe(true);
			const shows = await countChanges(t.jump, 'data-state', 'visible');
			const writes = await watchScrollWrites(t.viewport);
			const values = await recordPainted(
				t.viewport,
				endFrame,
				async () => {
					await choose(t.region, 'Speed', 'One chunk per frame');
					await toggleStream(t, true);
					await recordedFrames(page, 610);
					await toggleStream(t, false);
				},
				100
			);
			expect(values.filter((v) => !v.bar).length, 'frames with the scrollbar hidden').toBe(0);
			const thumbs = values.map((v) => v.thumb);
			expect(Math.max(...thumbs) - Math.min(...thumbs), 'the thumb moved').toBeGreaterThan(1);
			expect(
				values.filter((v) => Math.abs(v.fromEnd) >= 1).map((v) => v.fromEnd),
				'frames away from the end'
			).toEqual([]);
			expect(values.filter((v) => v.jump !== 'hidden').length, 'frames with the jump').toBe(0);
			expect(await shows(), 'the jump control shown').toBe(0);
			expect(await writes(), 'scroll writes').toBe(0);
		}
	);

	test(
		'away, 600 chunks move the message in view in no frame',
		{ tag: '@motion' },
		async ({ page }) => {
			test.setTimeout(180_000);
			const t = transcript(page, 'streaming');
			const watched = t.all.nth(20);
			await readFrom(t, watched);
			await pointFromEdge(t, 8);
			await expect
				.poll(() => barShown(t), { message: 'the scrollbar shows in its zone' })
				.toBe(true);
			const thumb = await thumbBox(t);
			const top = await topIn(watched);
			const values = await recordPainted(
				watched,
				topInFrame,
				async () => {
					await choose(t.region, 'Speed', 'One chunk per frame');
					await toggleStream(t, true);
					await recordedFrames(page, 610);
					await toggleStream(t, false);
				},
				100
			);
			expectStill(values, top);
			const after = await thumbBox(t);
			expect(
				Math.abs(after.top - thumb.top) + Math.abs(after.height - thumb.height),
				'the thumb moved as the reply grew'
			).toBeGreaterThan(1);
		}
	);

	for (const where of ['half a viewport down', 'the very top'] as const) {
		test(
			`older messages loaded with the reader ${where} move the message in view in no frame`,
			{ tag: '@motion' },
			async ({ page }) => {
				const t = transcript(page, 'history');
				await t.viewport.scrollIntoViewIfNeeded();
				await choose(t.region, 'Load delay', '600 ms');
				await t.viewport.evaluate(
					(el, top) => el.scrollTo({ top: top ? 0 : el.clientHeight / 2, behavior: 'instant' }),
					where === 'the very top'
				);
				await settle(t.viewport);
				await pointFromEdge(t, 8);
				await expect
					.poll(() => barShown(t), { message: 'the scrollbar shows in its zone' })
					.toBe(true);
				expect(await t.all.count(), 'the load has not landed yet').toBe(100);
				const thumb = await thumbBox(t);
				const watched = t.root.locator(`[data-message="${await topmostVisible(t.viewport)}"]`);
				const top = await topIn(watched);
				const values = await recordPainted(
					watched,
					topInFrame,
					() => expect(t.status).toHaveText('100 older messages loaded', { timeout: 10_000 }),
					300
				);
				expectStill(values, top);
				expect((await thumbBox(t)).top, 'the thumb moved down with the load').toBeGreaterThan(
					thumb.top + 1
				);
			}
		);
	}
});
