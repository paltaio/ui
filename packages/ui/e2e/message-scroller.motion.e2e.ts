import { expect, test } from '@playwright/test';
import { frames, pass, stretchDurations } from './animation.js';
import { countChanges } from './dom.js';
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

test.describe('motion', () => {
	for (const mode of modes) {
		test.describe(mode.name, () => {
			test.beforeEach(async ({ page }) => {
				if (!mode.native) await withoutScrollAnchoring(page);
				await open(page, '/message-scroller');
			});

			test(
				'following: 150 chunks at the end keep the end in view in every frame, with the jump control and the scrollbar hidden and no scroll write',
				{ tag: '@motion' },
				async ({ page }) => {
					test.setTimeout(60_000);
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
							await recordedFrames(page, 160);
							await stopStream(t);
						},
						100
					);
					expect(values.length).toBeGreaterThanOrEqual(150);
					expect(await lastHeight(t), 'the reply grew').toBeGreaterThan(before + 100);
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
							// The app scrolls smoothly halfway up, off the end, and 3 frames later starts a smooth
							// scroll to the top in the task of the press, so that scroll runs at the press. A
							// frame can come after the whole of the first one. Writes count from the press.
							const left = await t.viewport.evaluate(async (el) => {
								const frame = () => new Promise(requestAnimationFrame);
								el.scrollTo({ top: el.scrollTop / 2, behavior: 'smooth' });
								for (let i = 0; i < 3; i++) await frame();
								el.scrollTo({ top: 0, behavior: 'smooth' });
								const jump = el
									.closest('[data-slot="message-scroller"]')
									?.querySelector<HTMLElement>('[data-slot="message-scroller-jump"]');
								const left = el.scrollHeight - el.clientHeight - el.scrollTop;
								const w = window as Window & { pressedAt?: number; viewportWrites?: number };
								w.pressedAt = performance.now();
								w.viewportWrites = 0;
								jump?.click();
								return left;
							});
							expect(left, 'the app scroll left the end before the press').toBeGreaterThan(1);
							await frames(page, 35);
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

			// With scroll anchoring only: these do not depend on anchoring.
			if (mode.native) {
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
						expect(shownAt - left, 'frames from the scroll to the scrollbar').toBeLessThanOrEqual(
							2
						);
					}
				);
			}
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

interface TraceEvent {
	name: string;
	ph: string;
	args?: { elementCount?: number };
}

test(
	'while 150 chunks stream at the end, no style pass covers a tenth of the transcript',
	{ tag: '@motion' },
	async ({ page, browser, browserName }) => {
		test.skip(browserName !== 'chromium', 'the trace is read in Chromium only');
		test.setTimeout(60_000);
		await open(page, '/message-scroller');
		const t = transcript(page, 'large');
		const elements = await t.viewport.evaluate((el) => el.querySelectorAll('*').length);
		await browser.startTracing(page, { categories: ['devtools.timeline'] });
		await startStream(t);
		await frames(page, 150);
		await stopStream(t);
		const { traceEvents } = JSON.parse((await browser.stopTracing()).toString()) as {
			traceEvents: TraceEvent[];
		};
		// Each style pass in the page's renderer, with the number of elements it styled.
		const styled = traceEvents
			.filter((e) => e.ph === 'X' && e.name === 'UpdateLayoutTree')
			.map((e) => e.args?.elementCount ?? 0);
		expect(
			styled.some((count) => count > 0),
			'style passes that report how many elements they styled'
		).toBe(true);
		expect(
			styled.filter((count) => count >= elements / 10),
			'style passes over a tenth of the transcript'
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

	test(
		'150 chunks at the end keep the end in view in every frame, and the jump control never shows',
		{ tag: '@motion' },
		async ({ page }) => {
			test.setTimeout(60_000);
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
					await recordedFrames(page, 160);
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
});
