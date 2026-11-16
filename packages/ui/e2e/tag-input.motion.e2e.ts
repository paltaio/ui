import { expect, test, type Page } from '@playwright/test';
import { pass, stretchDurations, waitForAnimations } from './animation.js';
import {
	baselineFrame,
	chipFrame,
	chipIn,
	chipMotionMs,
	chipSettleMs,
	expectClipped,
	expectMovesOnPaths,
	expectOnPath,
	expectHandover,
	expectPageFollows,
	expectPlaceholderWaits,
	handoverFrame,
	markLeft,
	parkMouse,
	placeholderFrame,
	present,
	staying,
	watchHandover
} from './chips.js';
import { example, open } from './gallery.js';
import { center, visibleBox, type Point } from './geometry.js';
import { between, expectFalling, expectRising, press, record } from './motion.js';

function fieldOf(page: Page, section: string, name: string) {
	const region = example(page, section);
	const input = region.getByRole('textbox', { name, exact: true });
	return {
		region,
		input,
		box: region.locator('[data-slot="tag-input"]'),
		remove: (word: string) => region.getByRole('button', { name: `Remove ${word}`, exact: true })
	};
}

const labels = (page: Page) => fieldOf(page, 'In a field', 'Labels');
const labelsValue = (page: Page) =>
	example(page, 'In a field').getByRole('status', { name: 'Labels value', exact: true });

/** Fails unless each value is within half a pixel of the first or of the last: no frame between. */
function expectAtOnce(values: number[], label: string) {
	const from = values[0];
	const to = values[values.length - 1];
	expect(
		values.filter((v) => Math.abs(v - from) > 0.5 && Math.abs(v - to) > 0.5),
		`${label}: frames between ${from} and ${to}`
	).toEqual([]);
}

/** Fails on a point 1px or more from the first. */
function expectStill(points: Point[], label: string) {
	const [first] = points;
	expect(
		points.filter((p) => Math.hypot(p.x - first.x, p.y - first.y) >= 1),
		`${label}: frames off its place`
	).toEqual([]);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/tag-input');
});

test.describe('motion', () => {
	test.beforeEach(async ({ page }) => {
		await stretchDurations(page, chipMotionMs(page));
	});

	test(
		'a word added while the field still moves after the last one sends the field on from where it shows',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			await t.input.focus();
			await parkMouse(page);
			await page.keyboard.type('design');

			const frames = await record(
				t.box,
				chipFrame,
				async () => {
					await press(page, 'Enter');
					await pass(page, 100);
					await t.input.evaluate((el) => {
						(el as HTMLInputElement).value = 'qa';
					});
					await press(page, 'Enter');
				},
				chipSettleMs(page)
			);
			await expect(labelsValue(page)).toHaveText('["frontend","backend","design","qa"]');

			const x = frames.map((f) => f.value.fieldX);
			expect(x.at(-1)! - x[0], 'the field moved on past both words').toBeGreaterThan(50);
			// Pixels per millisecond between frames. A frame drawn late shows as a longer step, not
			// a faster one; a jump to a place the field never showed is several times the eased peak.
			const speeds = frames
				.slice(1)
				.map((f, i) => Math.abs(f.value.fieldX - x[i]) / Math.max(f.t - frames[i].t, 16));
			expect(Math.max(...speeds), 'the fastest step of the field, in px/ms').toBeLessThan(1);
			expectOnPath(
				frames.map((f) => ({ x: f.value.fieldX, y: f.value.fieldY })),
				'the field'
			);
		}
	);

	test(
		'a word that starts a line of its own grows the box over several frames, clipping what reaches past it, with the page under it on its edge, and its removal shrinks the box the same way',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			await t.input.focus();
			await parkMouse(page);
			// Too long to follow the two words on their line.
			await page.keyboard.type('continuous-integration-and-delivery');

			const grow = await record(t.box, chipFrame, () => press(page, 'Enter'), chipSettleMs(page));
			await expect(labelsValue(page)).toHaveText(
				'["frontend","backend","continuous-integration-and-delivery"]'
			);
			const grown = grow.map((f) => f.value.height);
			expect(grown.at(-1)! - grown[0], 'the box grew by two lines').toBeGreaterThan(40);
			expectRising(grown);
			expect(between(grown, grown[0], grown.at(-1)!).length, 'frames growing').toBeGreaterThan(2);
			expect(
				grow.some((f) => f.value.overflowing),
				'the new line reached past the box while it grew'
			).toBe(true);
			expectClipped(grow);
			expectPageFollows(grow);
			expectMovesOnPaths(grow);

			const shrink = await record(
				t.box,
				chipFrame,
				() => press(page, 'Backspace'),
				chipSettleMs(page)
			);
			await expect(labelsValue(page)).toHaveText('["frontend","backend"]');
			const shrunk = shrink.map((f) => f.value.height);
			expect(shrunk[0] - shrunk.at(-1)!, 'the box shrank by two lines').toBeGreaterThan(40);
			expectFalling(shrunk);
			expect(between(shrunk, shrunk[0], shrunk.at(-1)!).length, 'frames shrinking').toBeGreaterThan(
				2
			);
			expectClipped(shrink);
			expectPageFollows(shrink);
			expectMovesOnPaths(shrink);
		}
	);

	test(
		'a removed word fades out where it showed while the words after it slide into its space, and then leaves the page',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = fieldOf(page, 'Many', 'Keywords to watch');
			await t.box.scrollIntoViewIfNeeded();
			await t.remove('search').focus();
			await parkMouse(page);

			const frames = await record(
				t.box,
				chipFrame,
				() => press(page, 'Delete'),
				chipSettleMs(page)
			);
			await expect(t.remove('performance')).toBeFocused();

			const search = chipIn(frames, 'search');
			const before = search[0];
			if (!before) throw new Error('no chip shows search before the removal');
			const leaving = present(search).filter((chip) => chip.leaving !== null);
			expect(leaving.length, 'frames it shows while it leaves').toBeGreaterThan(2);
			for (const chip of leaving) {
				expect(Math.abs(chip.x - before.x), 'left where it showed').toBeLessThan(1);
				expect(Math.abs(chip.y - before.y), 'left where it showed').toBeLessThan(1);
			}
			const opacity = leaving.map((chip) => chip.shown);
			expectFalling(opacity, 100);
			expect(between(opacity, 0, 100).length, 'frames fading out').toBeGreaterThan(2);
			expect(search.at(-1), 'out of the page at the end').toBeNull();

			const next = chipIn(frames, 'performance');
			const from = next[0]!;
			const to = next.at(-1)!;
			expect(Math.hypot(to.x - from.x, to.y - from.y), 'the next word moved').toBeGreaterThan(10);
			const sliding = frames.filter((_, i) => {
				const gone = search[i];
				const chip = next[i];
				return (
					gone !== null &&
					gone.leaving !== null &&
					gone.shown > 5 &&
					gone.shown < 95 &&
					chip !== null &&
					Math.hypot(chip.x - from.x, chip.y - from.y) > 1 &&
					Math.hypot(chip.x - to.x, chip.y - to.y) > 1
				);
			});
			expect(
				sliding.length,
				'frames where the next word slides while the removed one fades'
			).toBeGreaterThan(1);
			expectMovesOnPaths(frames);
		}
	);

	test(
		'when the last word leaves, the field moves to where its text starts in an empty box along its path and holds still there, and the list is no list while the word fades',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = fieldOf(page, 'Filter bar', 'Keywords');
			const value = example(page, 'Filter bar').getByRole('status', {
				name: 'Keywords value',
				exact: true
			});
			await t.input.focus();
			await parkMouse(page);
			await page.keyboard.press('Backspace');
			await expect(value).toHaveText('["timeout"]');
			await waitForAnimations(t.box);

			const frames = await record(
				t.box,
				chipFrame,
				() => press(page, 'Backspace'),
				2 * chipSettleMs(page)
			);
			await expect(value).toHaveText('[]');

			const timeout = chipIn(frames, 'timeout');
			const change = timeout.findIndex((chip) => chip === null || chip.leaving !== null);
			expect(change, 'the word left').toBeGreaterThan(0);
			expect(
				frames.slice(change).filter((f) => f.value.listRole === 'list').length,
				'frames with a list of no words'
			).toBe(0);
			expect(frames.at(-1)!.value.listRole, 'no list at the end').toBeNull();

			const points = frames.map((f) => ({ x: f.value.fieldX, y: f.value.fieldY }));
			const from = points[0];
			const to = points[points.length - 1];
			expect(Math.abs(to.x - from.x), 'the field text moved').toBeGreaterThan(10);
			expectOnPath(points, 'the field');
			expect(
				between(
					points.map((p) => p.x),
					from.x,
					to.x
				).length,
				'frames on its way'
			).toBeGreaterThan(2);
			// Past four fifths of its time the eased move has about a pixel left, so a step of 2px
			// there is a jump, as when an emptied list leaves the page.
			const tail = frames.filter((f) => f.t >= frames[change].t + chipMotionMs(page) * 0.8);
			const steps = tail.slice(1).map((f, i) => Math.abs(f.value.fieldX - tail[i].value.fieldX));
			expect(Math.max(0, ...steps), 'the largest step of the field at the end').toBeLessThan(2);
		}
	);

	test(
		'a word removed under the pointer fades where it is and keeps its space until the pointer leaves the chips, then the words after it close the space over several frames',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			const at = center(await visibleBox(t.remove('frontend')));
			await page.mouse.move(at.x, at.y);

			const frames = await record(
				t.box,
				chipFrame,
				async () => {
					await page.mouse.down();
					await page.mouse.up();
					await expect(labelsValue(page)).toHaveText('["backend"]');
					await pass(page, chipMotionMs(page) + 300);
					await markLeft(page);
					await parkMouse(page);
				},
				chipSettleMs(page)
			);

			const held = frames.filter((f) => !f.value.left);
			const released = frames.filter((f) => f.value.left);
			const frontend = chipIn(held, 'frontend');
			const start = frontend[0];
			if (!start) throw new Error('no chip shows frontend before the click');

			expectStill(staying(held, 'backend'), 'backend under the pointer');
			expectStill(
				held.map((f) => ({ x: f.value.fieldX, y: f.value.fieldY })),
				'the field under the pointer'
			);
			expectStill(
				held.map((f) => ({ x: 0, y: f.value.height })),
				'the box height under the pointer'
			);
			const leaving = present(frontend).filter((chip) => chip.leaving !== null);
			expect(leaving.length, 'frames frontend shows while it leaves').toBeGreaterThan(2);
			for (const chip of leaving) {
				expect(Math.abs(chip.x - start.x), 'faded where it was').toBeLessThan(1);
				expect(Math.abs(chip.y - start.y), 'faded where it was').toBeLessThan(1);
			}
			const opacity = leaving.map((chip) => chip.shown);
			expectFalling(opacity, 100);
			expect(between(opacity, 0, 100).length, 'frames fading out').toBeGreaterThan(2);

			// From the last frame under the pointer, so a release that skips to the end in the first
			// frame after it still shows as a step.
			expectMovesOnPaths([held[held.length - 1], ...released]);
			const backend = staying(released, 'backend');
			expect(Math.abs(backend.at(-1)!.x - start.x), 'backend in the space at the end').toBeLessThan(
				1
			);
		}
	);

	test(
		'a word removed under the pointer that leaves the chips before the fade ends goes on fading out of flow from where it shows, at the opacity its fade had, while the words after it close its space',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			const at = center(await visibleBox(t.remove('frontend')));
			await page.mouse.move(at.x, at.y);

			const frames = await record(
				t.box,
				chipFrame,
				async () => {
					await page.mouse.down();
					await page.mouse.up();
					await expect(labelsValue(page)).toHaveText('["backend"]');
					await pass(page, chipMotionMs(page) / 4);
					await parkMouse(page);
				},
				chipSettleMs(page)
			);

			const start = chipIn(frames, 'frontend')[0];
			const from = chipIn(frames, 'backend')[0];
			if (!start || !from) throw new Error('no chips before the click');
			// The frames after the space started to close: backend has left its place.
			const closing = frames.filter((f) => {
				const backend = f.value.chips.find((chip) => chip.text === 'backend');
				return backend !== undefined && Math.abs(backend.x - from.x) > 1;
			});
			expect(closing.length, 'frames with the space closing').toBeGreaterThan(2);
			const fading = present(chipIn(closing, 'frontend')).filter((chip) => chip.shown > 1);
			expect(fading.length, 'frames frontend still shows while the space closes').toBeGreaterThan(
				2
			);
			for (const chip of fading) {
				expect(Math.abs(chip.x - start.x), 'it fades where it showed').toBeLessThan(1);
				expect(Math.abs(chip.y - start.y), 'it fades where it showed').toBeLessThan(1);
			}
			expectFalling(present(chipIn(frames, 'frontend')).map((chip) => chip.shown));
			expect(chipIn(frames, 'frontend').at(-1), 'out of the page at the end').toBeNull();

			// The release goes on with the fade: the opacity falls no faster from the last held
			// frame to the first out-of-flow one than over the held frame before.
			const states = frames.flatMap((f) => {
				const chip = f.value.chips.find((c) => c.text === 'frontend');
				return chip && chip.leaving !== null ? [{ t: f.t, chip }] : [];
			});
			const out = states.findIndex((s) => s.chip.leaving === 'out');
			expect(out, 'frontend held, then out of flow').toBeGreaterThan(1);
			const rate = (i: number) =>
				(states[i - 1].chip.shown - states[i].chip.shown) /
				Math.max(states[i].t - states[i - 1].t, 1000 / 60);
			expect(rate(out), 'the fall at the release, in points per ms').toBeLessThanOrEqual(
				2 * rate(out - 1)
			);
		}
	);

	test(
		'with the mouse resting on the field, a word removed by Backspace leaves out of flow and the field moves into its space over several frames',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			const at = center(await visibleBox(t.input));
			await page.mouse.move(at.x, at.y);
			await t.input.focus();

			const frames = await record(
				t.box,
				chipFrame,
				() => press(page, 'Backspace'),
				chipSettleMs(page)
			);
			await expect(labelsValue(page)).toHaveText('["frontend"]');

			const x = frames.map((f) => f.value.fieldX);
			expect(x[0] - x[x.length - 1], 'the field moved into the space').toBeGreaterThan(10);
			expectMovesOnPaths(frames);
		}
	);

	test(
		'with the page scrolled to its end, a removal that takes a line away moves nothing on screen by 3px or more in a frame',
		{ tag: '@motion' },
		async ({ page }) => {
			// Long enough that the eased move of the page, as it follows the shrinking box, stays
			// well under 2px a frame.
			await stretchDurations(page, 2000);
			const t = fieldOf(page, 'Many', 'Keywords to watch');
			await t
				.remove('customer-feedback-from-the-quarterly-survey-and-the-support-ticket-backlog')
				.focus();
			await parkMouse(page);
			await t.box.evaluate((el) => {
				for (let n = el.parentElement; n; n = n.parentElement) n.scrollTop = n.scrollHeight;
				window.scrollTo(0, document.documentElement.scrollHeight);
			});

			const frames = await record(
				t.box,
				(el) => {
					const top = (node: Element | null | undefined) =>
						node ? node.getBoundingClientRect().top : NaN;
					return {
						height: el.getBoundingClientRect().height,
						box: top(el),
						heading: top(el.closest('section')?.querySelector('h2, h3')),
						title: top(document.querySelector('h1'))
					};
				},
				() => press(page, 'Delete'),
				2500
			);
			const first = frames[0].value;
			const last = frames[frames.length - 1].value;
			expect(first.height - last.height, 'the box lost a line').toBeGreaterThan(20);
			expect(last.box - first.box, 'the page at its end followed the box').toBeGreaterThan(20);
			// Three pixels in a frame at 60 frames a second, in pixels per millisecond: the page
			// scrolls in whole pixels, so its eased move steps by up to 2px and a fraction. A frame
			// drawn late shows as a longer step, not a faster one.
			const limit = 3 / (1000 / 60);
			for (const key of ['box', 'heading', 'title'] as const) {
				const speeds = frames
					.slice(1)
					.map(
						(f, i) =>
							Math.abs(f.value[key] - frames[i].value[key]) / Math.max(f.t - frames[i].t, 1000 / 60)
					);
				expect(Math.max(...speeds), `the fastest step of the ${key}, in px/ms`).toBeLessThan(limit);
			}
		}
	);

	test(
		'typed text hands over to its chip with no frame that shows neither, on Enter, on a comma and on leaving the field',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			const commits = [
				{ word: 'design', how: 'Enter', commit: () => press(page, 'Enter') },
				{
					word: 'qa',
					how: 'a comma',
					commit: () =>
						t.input.evaluate((el) => {
							const input = el as HTMLInputElement;
							input.value += ',';
							input.dispatchEvent(
								new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ',' })
							);
						})
				},
				{
					word: 'docs',
					how: 'leaving the field',
					commit: () => t.input.evaluate((el) => (el as HTMLElement).blur())
				}
			];
			for (const { word, how, commit } of commits) {
				await t.input.focus();
				await parkMouse(page);
				await page.keyboard.type(word);
				await waitForAnimations(t.box);
				// Headless WebKit holds back frames after typed keys.
				await pass(page, 500);
				await watchHandover(page, word, word);
				const frames = await record(t.box, handoverFrame, commit, chipSettleMs(page));
				expectHandover(frames, how);
			}
		}
	);

	test(
		'the text of a field that scrolled hands over faster: its hint is gone within the fast duration while the chip still arrives, and the two never both fade away',
		{ tag: '@motion' },
		async ({ page }) => {
			// The hint's time and the chip's told apart: the chip arrives over twice the fast time.
			const fast = chipMotionMs(page);
			await page.addStyleTag({ content: `:root { --palta-duration-quick: ${2 * fast}ms; }` });
			const t = fieldOf(page, 'Filter bar', 'Keywords');
			const word = 'continuous-integration-pipeline-for-the-release';
			await t.input.focus();
			await parkMouse(page);
			await page.keyboard.type(word);
			expect(
				await t.input.evaluate((el) => el.scrollLeft),
				'the field scrolled its text'
			).toBeGreaterThan(0);
			await waitForAnimations(t.box);
			await pass(page, 500);
			await watchHandover(page, word, word);

			const frames = await record(
				t.box,
				handoverFrame,
				() =>
					t.input.evaluate((el) => {
						const input = el as HTMLInputElement;
						input.value += ',';
						input.dispatchEvent(
							new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ',' })
						);
					}),
				2 * fast + 700
			);

			const commit = frames.findIndex((f) => f.value.field === 0);
			expect(commit, 'the field gave up the text').toBeGreaterThan(0);
			const late = frames.filter((f) => f.t >= frames[commit].t + fast * 1.25);
			expect(late.length, 'frames after the fast duration').toBeGreaterThan(0);
			expect(
				late.filter((f) => f.value.hint > 0.002).map((f) => Math.round(f.t - frames[commit].t)),
				'ms after the commit with the hint still showing'
			).toEqual([]);
			expect(late[0].value.chip, 'the chip still arriving then').toBeLessThan(0.99);
			expect(
				frames
					.slice(commit)
					.filter((f) => Math.max(f.value.field, f.value.hint) + f.value.chip < 0.7)
					.map((f) => Math.round(f.t - frames[commit].t)),
				'ms after the commit that show little of either'
			).toEqual([]);
		}
	);

	test(
		'a word committed with Enter lands its hint on the chip text baseline by the end of the arrival',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = labels(page);
			await t.input.focus();
			await parkMouse(page);
			await page.keyboard.type('design');
			await waitForAnimations(t.box);
			await pass(page, 500);
			await watchHandover(page, 'design', 'design');

			const frames = await record(
				t.box,
				baselineFrame,
				() => press(page, 'Enter'),
				chipSettleMs(page)
			);
			const start = frames.findIndex((f) => f.value.hint !== null);
			expect(start, 'the hint showed').toBeGreaterThan(0);
			const end = frames[start].t + chipMotionMs(page) * 0.75;
			const last = frames.filter(
				(f) => f.t >= end && f.value.hint !== null && f.value.chip !== null
			);
			expect(last.length, 'frames late in the arrival with the hint and the chip').toBeGreaterThan(
				0
			);
			expect(
				last.map((f) => Math.abs(f.value.hint! - f.value.chip!)).filter((d) => d > 0.5),
				'late frames with the hint off the chip text baseline, in px'
			).toEqual([]);
		}
	);

	test(
		'a word whose chip lands on the line above the field leaves its hint where the field showed it',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = fieldOf(page, 'Filter bar', 'Keywords');
			const word = 'qa';
			// A box width at which the field takes a line of its own while the line of chips above
			// still has room for the chip of the word.
			const room = await t.box.evaluate((box, word) => {
				const input = box.querySelector('input')!;
				const list = box.querySelector('.palta-chips')!;
				const chips = box.querySelectorAll('li');
				const last = chips[chips.length - 1];
				const text = last.querySelector('[data-slot$="-text"]')!;
				const font = getComputedStyle(text);
				const context = document.createElement('canvas').getContext('2d')!;
				context.font = `${font.fontStyle} ${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
				const measure = (s: string) => context.measureText(s).width;
				const style = getComputedStyle(box);
				const px = (value: string) => parseFloat(value) || 0;
				const left =
					box.getBoundingClientRect().left + px(style.borderLeftWidth) + px(style.paddingLeft);
				const end = last.getBoundingClientRect().right - left;
				const chip =
					last.getBoundingClientRect().width - measure(text.textContent!.trim()) + measure(word);
				const fits = end + px(getComputedStyle(list).columnGap) + chip;
				const follows = end + px(style.columnGap) + px(getComputedStyle(input).minInlineSize);
				const content = box.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
				const target = (fits + follows) / 2;
				(box as HTMLElement).style.inlineSize =
					`${box.getBoundingClientRect().width - content + target}px`;
				return follows - fits;
			}, word);
			expect(room, 'px between the chip fitting and the field following the chips').toBeGreaterThan(
				8
			);
			await t.input.focus();
			await parkMouse(page);
			await page.keyboard.type(word);
			await waitForAnimations(t.box);
			await pass(page, 500);
			const [field, chip] = await Promise.all([
				t.input.boundingBox(),
				t.box.locator('li').last().boundingBox()
			]);
			expect(field!.y, 'the field on a line of its own').toBeGreaterThanOrEqual(
				chip!.y + chip!.height
			);
			await watchHandover(page, word, word);

			const frames = await record(
				t.box,
				baselineFrame,
				() => press(page, 'Enter'),
				chipSettleMs(page)
			);
			const shown = frames.filter((f) => f.value.hint !== null);
			expect(shown.length, 'frames with the hint').toBeGreaterThan(0);
			const from = shown[0];
			expect(shown[shown.length - 1].t - from.t, 'ms the hint shows').toBeGreaterThan(
				chipMotionMs(page) * 0.25
			);
			const landed = frames[frames.length - 1].value.chip;
			expect(landed, 'the chip in the page').not.toBeNull();
			expect(
				Math.abs(landed! - from.value.hint!),
				'px between the chip text baseline and the hint, the chip on another line'
			).toBeGreaterThan(8);
			expect(
				shown
					.filter((f) => Math.abs(f.value.hint! - from.value.hint!) > 0.5)
					.map(
						(f) =>
							`${Math.round(f.t - from.t)}ms: ${(f.value.hint! - from.value.hint!).toFixed(1)}px`
					),
				'frames with the hint moved up or down'
			).toEqual([]);
		}
	);

	test(
		'the placeholder stays clear while the last word fades, and fades in once it is gone',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = fieldOf(page, 'Filter bar', 'Keywords');
			await t.input.focus();
			await parkMouse(page);
			await page.keyboard.press('Backspace');
			await waitForAnimations(t.box);

			const frames = await record(
				t.box,
				placeholderFrame,
				() => press(page, 'Backspace'),
				2 * chipSettleMs(page)
			);
			expectPlaceholderWaits(frames, 'Filter bar');
		}
	);
});

for (const via of ['the media query', 'data-rm'] as const) {
	test(
		`under reduced motion from ${via}, words show and go in the frame of the change and the box takes its new height at once`,
		{ tag: '@motion' },
		async ({ page }) => {
			if (via === 'data-rm')
				await page.evaluate(() => document.documentElement.setAttribute('data-rm', ''));
			else await page.emulateMedia({ reducedMotion: 'reduce' });
			const t = labels(page);
			await t.input.focus();
			await parkMouse(page);

			await page.keyboard.type('design');
			const added = await record(t.box, chipFrame, () => press(page, 'Enter'), 300);
			await expect(labelsValue(page)).toHaveText('["frontend","backend","design"]');
			const design = present(chipIn(added, 'design'));
			const end = design[design.length - 1];
			for (const chip of design) {
				expect(chip.shown, 'design shown in full').toBeGreaterThan(99);
				expect(Math.abs(chip.y - end.y), 'design in its place').toBeLessThan(0.5);
			}
			expectAtOnce(
				added.map((f) => f.value.fieldX),
				'the field'
			);

			await page.keyboard.type('infrastructure');
			const grow = await record(t.box, chipFrame, () => press(page, 'Enter'), 300);
			const grown = grow.map((f) => f.value.height);
			expect(grown.at(-1)! - grown[0], 'the box grew by a line').toBeGreaterThan(20);
			expectAtOnce(grown, 'the box height');
			expectAtOnce(
				grow.map((f) => f.value.fieldY),
				'the field'
			);

			const shrink = await record(t.box, chipFrame, () => press(page, 'Backspace'), 300);
			await expect(labelsValue(page)).toHaveText('["frontend","backend","design"]');
			const gone = chipIn(shrink, 'infrastructure');
			const change = gone.findIndex((chip) => chip === null || chip.leaving !== null);
			expect(change, 'the word left').toBeGreaterThan(0);
			expect(
				present(gone.slice(change))
					.map((chip) => chip.shown)
					.filter((shown) => shown > 1),
				'frames infrastructure shows after its removal'
			).toEqual([]);
			expectAtOnce(
				shrink.map((f) => f.value.height),
				'the box height'
			);
			expectAtOnce(
				shrink.map((f) => f.value.fieldY),
				'the field'
			);
		}
	);
}
