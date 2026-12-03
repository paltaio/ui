import { expect, test, type Locator, type Page } from '@playwright/test';
import { allowClipboard, settledWrite, spyOnClipboard, writeCount } from './clipboard.js';
import { overflows, scrollTop } from './dom.js';
import { example, open, pageFits } from './gallery.js';
import { center, rect } from './geometry.js';
import { click, expectFalling, expectRising, outerScroll, record } from './motion.js';
import { hitAt } from './pointer.js';
import { tokenDuration } from './tokens.js';

/** The block of "A chat answer" with a language whose code scrolls sideways. */
const withLanguage = (page: Page) =>
	example(page, 'A chat answer')
		.locator('[data-slot="code-block"]')
		.filter({ hasText: 'restic -r' });
const withoutLanguage = (page: Page) =>
	example(page, 'CodeBlock without a language, long line').locator('[data-slot="code-block"]');

test.beforeEach(async ({ page, context, browserName }) => {
	await allowClipboard(context, browserName);
	await spyOnClipboard(page);
	await open(page, '/prose');
});

test('Copy copies the code', async ({ page }) => {
	const block = page.locator('[data-slot="code-block"]').filter({ hasText: 'restic -r' });
	const code = (await block.locator('[data-slot="code-block-code"]').textContent()) ?? '';
	expect(code).toContain('pg_ctl');

	await block.getByRole('button', { name: 'Copy' }).click();
	expect((await settledWrite(page)).text).toBe(code);
});

test('code with long lines scrolls in a named region that the keyboard reaches', async ({
	page
}) => {
	const region = page.getByRole('region', { name: 'sh code' });
	await expect(region).toHaveAttribute('tabindex', '0');
	expect(await overflows(region)).toBe(true);
	await region.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	expect(await pageFits(page)).toBe(true);
});

test.describe('narrow screen', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('code blocks never widen the page', async ({ page }) => {
		const blocks = page.locator('[data-slot="code-block"]');
		expect(await blocks.count()).toBeGreaterThan(0);
		for (const block of await blocks.all()) {
			const fits = await block.evaluate((el) => {
				const r = el.getBoundingClientRect();
				const parent = el.parentElement?.getBoundingClientRect();
				return parent ? r.right <= parent.right + 0.5 && el.scrollWidth <= el.clientWidth : false;
			});
			expect(fits).toBe(true);
		}
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('with a language, a tap 1px below the header under the copy button goes to the code', async ({
		page
	}) => {
		const block = withLanguage(page);
		const copy = block.getByRole('button', { name: 'Copy' });
		const pre = block.locator('[data-slot="code-block-pre"]');
		await expect(pre).toHaveAttribute('tabindex', '0');
		await copy.scrollIntoViewIfNeeded();
		const header = await rect(block.locator('[data-slot="code-block-header"]'));
		const p = { x: center(await rect(copy)).x, y: header.y + header.height + 1 };

		expect(await hitAt(pre, p)).toBe(true);
		await page.touchscreen.tap(p.x, p.y);
		await expect(pre).toBeFocused();
		await expect(copy).not.toHaveAttribute('data-state');
		expect(await writeCount(page)).toBe(0);
	});

	test('without a language, the point 1px inside the end of the code beside the copy button is the code', async ({
		page
	}) => {
		const block = withoutLanguage(page);
		const copy = block.getByRole('button', { name: 'Copy' });
		const pre = block.locator('[data-slot="code-block-pre"]');
		await expect(pre).toHaveAttribute('tabindex', '0');
		await copy.scrollIntoViewIfNeeded();
		const code = await rect(pre);
		const p = { x: code.x + code.width - 1, y: center(await rect(copy)).y };

		expect(await hitAt(pre, p)).toBe(true);
	});

	test('the copy button takes a tap 7px above it and 7px before it, with a language and without', async ({
		page
	}) => {
		let taps = 0;
		for (const block of [withLanguage(page), withoutLanguage(page)]) {
			const copy = block.getByRole('button', { name: 'Copy' });
			await copy.scrollIntoViewIfNeeded();
			const b = await rect(copy);
			const c = center(b);
			for (const [side, p] of [
				['above', { x: c.x, y: b.y - 7 }],
				['before', { x: b.x - 7, y: c.y }]
			] as const) {
				expect(await hitAt(copy, p), side).toBe(true);
				await page.touchscreen.tap(p.x, p.y);
				await expect.poll(() => writeCount(page), side).toBe(++taps);
				const write = await settledWrite(page);
				await expect(copy).toHaveAttribute('data-state', write.ok ? 'copied' : 'failed');
			}
		}
	});
});

const collapsedTitle = 'CodeBlock collapsed to 12 lines';
const collapsedBlock = (page: Page) =>
	example(page, collapsedTitle).locator('[data-slot="code-block"]');
const toggleOf = (block: Locator) =>
	block.getByRole('button', { name: /^Show (all \S+ lines|fewer lines)$/ });

/** 10 frames at 60 Hz, in milliseconds. */
const tenFrames = (10 * 1000) / 60;

/** Scrolls the page so the example's heading is at the top of the view. */
const showExample = (page: Page, title: string) =>
	example(page, title).evaluate((el) => el.scrollIntoView({ block: 'start' }));

/** The height of the code block's body and whether its toggle reports it expanded. */
const opening = (el: Element) => ({
	height: el.querySelector('[data-slot="code-block-body"]')?.getBoundingClientRect().height ?? NaN,
	expanded: el.querySelector('[aria-expanded]')?.getAttribute('aria-expanded') === 'true'
});

/**
 * At 60 Hz one frame of the panel duration moves the steepest part of the standard easing by close
 * to a third of the whole change, so the transitions of the code block run this many times slower
 * while their frames are sampled.
 */
const slower = 10;

/**
 * From now on, makes each transition that starts in the block `slower` times longer, before a
 * recording holds it at its start.
 */
const stretchTransitions = (block: Locator) =>
	block.evaluate((el, factor) => {
		const stretched = new WeakSet<Animation>();
		new MutationObserver(() => {
			for (const animation of el.getAnimations({ subtree: true })) {
				if (stretched.has(animation) || !animation.effect) continue;
				stretched.add(animation);
				const duration = Number(animation.effect.getTiming().duration);
				animation.effect.updateTiming({ duration: duration * factor });
			}
		}).observe(el, { attributes: true, childList: true, subtree: true });
	}, slower);

test.describe('collapse', () => {
	test(
		'the header and the toggle hold still in every frame while the code opens and closes, and the next example moves',
		{ tag: '@motion' },
		async ({ page }) => {
			const block = collapsedBlock(page);
			const toggle = toggleOf(block);
			await expect(toggle).toHaveAttribute('aria-expanded', 'false');
			const ms = await tokenDuration(page, '--palta-duration-panel');
			await showExample(page, collapsedTitle);
			const measure = (el: Element) => {
				const top = (node: Element | null | undefined) => node?.getBoundingClientRect().top ?? NaN;
				return {
					header: top(el.querySelector('[data-slot="code-block-header"]')),
					toggle: top(el.querySelector('[aria-expanded]')),
					next: top(el.closest('section')?.nextElementSibling)
				};
			};

			for (const expanded of ['true', 'false']) {
				const frames = await record(block, measure, () => click(toggle), ms + tenFrames, {
					stepped: true
				});
				await expect(toggle).toHaveAttribute('aria-expanded', expanded);
				const [rest] = frames;
				const moved = frames.filter(
					({ value }) =>
						!(Math.abs(value.header - rest.value.header) <= 0.5) ||
						!(Math.abs(value.toggle - rest.value.toggle) <= 0.5)
				);
				expect(moved, `expanded ${expanded}: frames where the header or the toggle moved`).toEqual(
					[]
				);
				expect(frames.length).toBeGreaterThan(10);
				const next = Math.abs((frames.at(-1)?.value.next ?? NaN) - rest.value.next);
				expect(next, `expanded ${expanded}: the next example moves`).toBeGreaterThan(50);
			}
		}
	);

	test(
		'the code height follows the transition in every frame, rising as it opens and falling as it closes',
		{ tag: '@motion' },
		async ({ page }) => {
			const block = collapsedBlock(page);
			const toggle = toggleOf(block);
			await expect(toggle).toHaveAttribute('aria-expanded', 'false');
			const ms = (await tokenDuration(page, '--palta-duration-panel')) * slower;
			await stretchTransitions(block);
			await showExample(page, collapsedTitle);

			for (const expanded of [true, false]) {
				const frames = await record(block, opening, () => click(toggle), ms + tenFrames, {
					stepped: true
				});
				const start = frames[0].value.height;
				const heights = frames
					.filter(({ value }) => value.expanded === expanded)
					.map(({ value }) => value.height);
				const end = heights.at(-1) ?? NaN;
				const total = Math.abs(end - start);
				const label = expanded ? 'opening' : 'closing';
				expect(total, `${label}: the change`).toBeGreaterThan(100);
				expect(Math.abs(heights[0] - start), `${label}: the first frame`).toBeLessThanOrEqual(2);
				if (expanded) expectRising(heights, start);
				else expectFalling(heights, start);
				const arrived = heights.findIndex((height) => Math.abs(height - end) <= 0.5);
				for (let i = 1; i < heights.length; i++) {
					const step = Math.abs(heights[i] - heights[i - 1]);
					expect(step, `${label}: frame ${i} steps`).toBeLessThanOrEqual(total / 3);
					if (i <= arrived) expect(step, `${label}: frame ${i} changes`).toBeGreaterThan(0.01);
				}
			}
		}
	);

	test.describe('with reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('the code is at its full height in the first frame after the press', async ({ page }) => {
			const block = collapsedBlock(page);
			const toggle = toggleOf(block);
			await expect(toggle).toHaveAttribute('aria-expanded', 'false');
			const frames = await record(block, opening, () => click(toggle), 300);
			const after = frames.filter(({ value }) => value.expanded).map(({ value }) => value.height);
			const end = after.at(-1) ?? NaN;

			expect(end).toBeGreaterThan(frames[0].value.height + 100);
			expect(Math.abs(after[0] - end), 'the first frame after the press').toBeLessThanOrEqual(0.5);
		});
	});

	test.describe('on a narrow screen', () => {
		test.use({ viewport: { width: 390, height: 844 } });

		test('Tab skips collapsed code, and the toggle keeps focus as it shows and hides the code', async ({
			page
		}) => {
			const block = collapsedBlock(page);
			const toggle = toggleOf(block);
			const copy = block.getByRole('button', { name: 'Copy' });
			const pre = block.locator('[data-slot="code-block-pre"]');
			await expect(toggle).toHaveAttribute('aria-expanded', 'false');
			expect(await overflows(pre)).toBe(true);

			await example(page, collapsedTitle)
				.getByRole('heading', { name: collapsedTitle, exact: true })
				.click();
			await page.keyboard.press('Tab');
			await expect(toggle).toBeFocused();
			await page.keyboard.press('Tab');
			await expect(copy).toBeFocused();
			await page.keyboard.press('Tab');
			await expect
				.poll(() =>
					example(page, 'CodeBlock with collapse, short code').evaluate((el) =>
						el.contains(document.activeElement)
					)
				)
				.toBe(true);

			await page.keyboard.press('Shift+Tab');
			await page.keyboard.press('Shift+Tab');
			await expect(toggle).toBeFocused();
			await page.keyboard.press('Enter');
			await expect(toggle).toHaveAttribute('aria-expanded', 'true');
			await expect(toggle).toBeFocused();
			await page.keyboard.press('Tab');
			await expect(copy).toBeFocused();
			await page.keyboard.press('Tab');
			const region = block.getByRole('region', { name: 'ts code' });
			await expect(region).toBeFocused();
			await page.keyboard.press('ArrowRight');
			await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

			await page.keyboard.press('Shift+Tab');
			await page.keyboard.press('Shift+Tab');
			await page.keyboard.press('Space');
			await expect(toggle).toHaveAttribute('aria-expanded', 'false');
			await expect(toggle).toBeFocused();
		});
	});

	test('the wheel over collapsed code scrolls the page, not the code', async ({ page }) => {
		const block = collapsedBlock(page);
		const body = block.locator('[data-slot="code-block-body"]');
		await expect(toggleOf(block)).toHaveAttribute('aria-expanded', 'false');
		await showExample(page, collapsedTitle);
		const scrolled = async () => (await outerScroll(body)).reduce((sum, offset) => sum + offset, 0);
		const before = await scrolled();

		const c = center(await rect(body));
		await page.mouse.move(c.x, c.y);
		await page.mouse.wheel(0, 120);
		await expect.poll(scrolled).toBeGreaterThan(before);
		expect(await scrollTop(body)).toBe(0);
	});
});

test.describe('collapsed on a touch screen', { tag: '@touch' }, () => {
	const touchBlock = (page: Page) =>
		example(page, 'CodeBlock collapsed, without a language').locator('[data-slot="code-block"]');

	test('without a language, the toggle takes a tap above it, and its area stops at its end edge', async ({
		page
	}) => {
		const block = touchBlock(page);
		const toggle = toggleOf(block);
		const header = block.locator('[data-slot="code-block-header"]');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await toggle.scrollIntoViewIfNeeded();
		const b = await rect(toggle);
		const c = center(b);
		const end = b.x + b.width;

		expect(await hitAt(toggle, { x: end - 0.5, y: c.y }), 'before the end edge').toBe(true);
		expect(await hitAt(toggle, { x: end + 0.5, y: c.y }), 'past the end edge').toBe(false);
		expect(await hitAt(header, { x: end + 0.5, y: c.y }), 'past the end edge').toBe(true);

		const above = { x: c.x, y: b.y - 7 };
		expect(await hitAt(toggle, above), '7px above').toBe(true);
		await page.touchscreen.tap(above.x, above.y);
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	});

	test('in forced colors, without a language, the areas of the toggle and the copy button stay off the code', async ({
		page
	}) => {
		await page.emulateMedia({ forcedColors: 'active' });
		expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
		const block = touchBlock(page);
		const toggle = toggleOf(block);
		const copy = block.getByRole('button', { name: 'Copy' });
		const header = block.locator('[data-slot="code-block-header"]');
		const pre = block.locator('[data-slot="code-block-pre"]');
		await expect(toggle).toHaveAttribute('aria-expanded', 'false');
		await toggle.scrollIntoViewIfNeeded();
		const row = await rect(header);
		const below = row.y + row.height + 1;
		const t = { x: center(await rect(toggle)).x, y: below };
		const k = { x: center(await rect(copy)).x, y: below };

		expect(await hitAt(pre, t), 'below the toggle').toBe(true);
		expect(await hitAt(pre, k), 'below the copy button').toBe(true);
	});
});
