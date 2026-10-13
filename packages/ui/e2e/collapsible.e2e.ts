import { expect, test, type Locator, type Page } from '@playwright/test';
import { countChanges } from './dom.js';
import { example, open } from './gallery.js';
import { between, expectFalling, expectRising, record } from './motion.js';
import { tokenDuration } from './tokens.js';

const network = (page: Page) =>
	example(page, 'Section with a header row').getByRole('button', { name: /^Network/ });

async function contentOf(trigger: Locator) {
	const id = await trigger.getAttribute('aria-controls');
	if (!id) throw new Error('the trigger controls nothing');
	return trigger.page().locator(`[id="${id}"]`);
}

/** Closed content stays in the DOM, hidden until found, and takes no space. */
async function expectClosed(content: Locator) {
	await expect(content).toHaveAttribute('hidden', 'until-found');
	await expect.poll(() => content.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);
}

const top = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().top);

async function handleOf(target: Locator) {
	const handle = await target.elementHandle();
	if (!handle) throw new Error('the element is not in the page');
	return handle;
}

/**
 * Clicks the trigger in the page and measures, on every frame with the frame's time, the content's
 * height and the top of `below` when given, until the content has held still, and not animated,
 * for 10 frames. With `reverse`, clicks again on the first frame whose height is above
 * `reverse.above` or below `reverse.below`; `reversedAt` is the index of the first frame after
 * that click, and -1 without one.
 */
async function toggleAndSample(
	trigger: Locator,
	content: Locator,
	{ below, reverse }: { below?: Locator; reverse?: { above: number } | { below: number } } = {}
) {
	const parts = [await handleOf(content), below && (await handleOf(below)), reverse] as const;
	return trigger.evaluate(
		(button, [content, below, reverse]) =>
			new Promise<{
				heights: number[];
				tops: number[];
				times: number[];
				animated: boolean;
				reversedAt: number;
			}>((resolve) => {
				const heights: number[] = [];
				const tops: number[] = [];
				const times: number[] = [];
				let animated = false;
				let reversedAt = -1;
				let still = 0;
				const passed = (h: number) =>
					reverse && ('above' in reverse ? h > reverse.above : h < reverse.below);
				const sample = (time: number) => {
					const h = content.getBoundingClientRect().height;
					const last = heights.at(-1);
					const animating = content.hasAttribute('data-animating');
					animated ||= animating;
					const moved = last !== undefined && Math.abs(h - last) >= 0.01;
					still = animating || moved ? 0 : still + 1;
					heights.push(h);
					times.push(time);
					if (below) tops.push(below.getBoundingClientRect().top);
					if (reversedAt < 0 && passed(h)) {
						(button as HTMLElement).click();
						reversedAt = heights.length;
					}
					if (still >= 10 || heights.length >= 600) {
						resolve({ heights, tops, times, animated, reversedAt });
					} else requestAnimationFrame(sample);
				};
				(button as HTMLElement).click();
				requestAnimationFrame(sample);
			}),
		parts
	);
}

const settled = (values: number[], count = 10) => values.slice(-count);

/**
 * Fails on a frame where the height changed by more than an animation over `ms` can move it in
 * the time since the frame before, at up to six times its average speed: a jump.
 */
function expectNoJump(
	{ heights, times }: { heights: number[]; times: number[] },
	full: number,
	ms: number
) {
	for (let i = 1; i < heights.length; i++) {
		const reach = (full * 6 * (times[i] - times[i - 1])) / ms + 1;
		expect(Math.abs(heights[i] - heights[i - 1]), `frame ${i} steps`).toBeLessThanOrEqual(reach);
	}
}

test.describe('pointer and keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/collapsible');
	});

	test('a click opens and closes the content', async ({ page }) => {
		const trigger = network(page);
		const content = await contentOf(trigger);
		const eth0 = example(page, 'Section with a header row').getByText('eth0');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(content);

		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(eth0).toBeVisible();
		await expect(content).toHaveAttribute('data-state', 'open');

		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(content);
	});

	test('Enter and Space open and close the content', async ({ page }) => {
		const trigger = network(page);
		const content = await contentOf(trigger);
		const eth0 = example(page, 'Section with a header row').getByText('eth0');
		await trigger.focus();
		await page.keyboard.press('Enter');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(eth0).toBeVisible();
		await page.keyboard.press('Space');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(content);
		await page.keyboard.press('Space');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	});

	test('a Button from the child snippet opens and closes the content', async ({ page }) => {
		const region = example(page, 'Button as the trigger');
		const trigger = region.getByRole('button', { name: 'Advanced options' });
		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(region.getByText('Restart policy')).toBeVisible();
		await page.keyboard.press('Enter');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(await contentOf(trigger));
	});

	test('a disabled collapsible keeps its state', async ({ page }) => {
		const region = example(page, 'Disabled');
		const trigger = region.getByRole('button', { name: /^Firewall rules/ });
		await expect(trigger).toBeDisabled();
		await trigger.click({ force: true });
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		const content = region.locator('[data-slot="collapsible-content"]');
		await expect(content).toHaveAttribute('hidden');
		expect(await content.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);
	});
});

test.describe('layout', () => {
	test(
		'opening and closing move the content below by the content height and then hold',
		{ tag: '@motion' },
		async ({ page }) => {
			await open(page, '/collapsible');
			const ms = await tokenDuration(page, '--palta-duration-panel');
			const trigger = network(page);
			const content = await contentOf(trigger);
			const below = page.getByRole('heading', { name: 'Grouped list' });
			const rest = await top(below);

			const opening = await toggleAndSample(trigger, content, { below });
			expect(opening.animated).toBe(true);
			const full = opening.heights.at(-1) ?? 0;
			expect(full).toBeGreaterThan(20);
			// The height grows from near 0 without a frame at full height first, and never passes its end.
			expect(opening.heights[0], 'the first frame after the click').toBeLessThan(full / 4);
			expectRising(opening.heights);
			expect(Math.max(...opening.heights)).toBeLessThanOrEqual(full + 0.5);
			expect(between(opening.heights, 0, full).length, 'frames between').toBeGreaterThan(2);
			expectNoJump(opening, full, ms);
			for (const t of settled(opening.tops)) expect(t).toBeCloseTo(rest + full, 0);

			const closing = await toggleAndSample(trigger, content, { below });
			expect(closing.animated).toBe(true);
			expectFalling(closing.heights, full);
			expect(between(closing.heights, 0, full).length, 'frames between').toBeGreaterThan(2);
			expectNoJump(closing, full, ms);
			expect(closing.heights.at(-1)).toBe(0);
			for (const t of settled(closing.tops)) expect(t).toBe(rest);
			await expectClosed(content);
		}
	);

	test('content open on the first render shows without the animation', async ({ page }) => {
		await page.addInitScript(() => {
			const seen: string[] = [];
			(window as Window & { animating?: string[] }).animating = seen;
			new MutationObserver((records) => {
				for (const record of records) {
					const el = record.target as Element;
					if (el.hasAttribute('data-animating')) seen.push(el.textContent?.slice(0, 40) ?? '');
				}
			}).observe(document, {
				attributes: true,
				attributeFilter: ['data-animating'],
				subtree: true
			});
		});
		await open(page, '/collapsible');
		const region = example(page, 'Grouped list');
		await expect(region.getByRole('button', { name: /src/ })).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		await expect(region.getByText('main.ts')).toBeVisible();
		expect(
			await page.evaluate(() => (window as Window & { animating?: string[] }).animating)
		).toEqual([]);
	});

	test(
		'a click during the animation turns it around from the height it has reached',
		{ tag: '@motion' },
		async ({ page }) => {
			await open(page, '/collapsible');
			const ms = await tokenDuration(page, '--palta-duration-panel');
			const trigger = network(page);
			const content = await contentOf(trigger);
			const full = (await toggleAndSample(trigger, content)).heights.at(-1) ?? 0;
			expect(full).toBeGreaterThan(20);

			// Closing, turned around to open: from the height reached it only grows.
			const reopen = await toggleAndSample(trigger, content, { reverse: { below: full * 0.6 } });
			let r = reopen.reversedAt;
			expect(r, 'the close was turned around').toBeGreaterThan(0);
			let from = reopen.heights[r - 1];
			expect(from, 'turned around mid-close').toBeGreaterThan(1);
			expectRising(reopen.heights.slice(r), from);
			expect(between(reopen.heights.slice(r), from, full).length, 'frames between').toBeGreaterThan(
				0
			);
			expectNoJump(reopen, full, ms);
			expect(reopen.heights.at(-1)).toBeCloseTo(full, 0);
			await expect(trigger).toHaveAttribute('aria-expanded', 'true');

			await toggleAndSample(trigger, content);
			await expectClosed(content);

			// Opening, turned around to close: from the height reached it only shrinks.
			const reclose = await toggleAndSample(trigger, content, { reverse: { above: full * 0.4 } });
			r = reclose.reversedAt;
			expect(r, 'the open was turned around').toBeGreaterThan(0);
			from = reclose.heights[r - 1];
			expect(from, 'turned around mid-open').toBeLessThan(full - 1);
			expectFalling(reclose.heights.slice(r), from);
			expect(between(reclose.heights.slice(r), 0, from).length, 'frames between').toBeGreaterThan(
				0
			);
			expectNoJump(reclose, full, ms);
			expect(reclose.heights.at(-1)).toBe(0);
			await expect(trigger).toHaveAttribute('aria-expanded', 'false');
			await expectClosed(content);
		}
	);

	test('duration sets the length of the height animation', { tag: '@motion' }, async ({ page }) => {
		await open(page, '/collapsible');
		const trigger = example(page, 'Timing').getByRole('button', { name: /^600 ms/ });
		const content = await contentOf(trigger);
		const ms = await trigger.evaluate(
			(button, content) =>
				new Promise<number>((resolve) => {
					let start = 0;
					new MutationObserver(() => {
						if (content.hasAttribute('data-animating')) start ||= performance.now();
						else if (start) resolve(performance.now() - start);
					}).observe(content, { attributes: true, attributeFilter: ['data-animating'] });
					(button as HTMLElement).click();
				}),
			await handleOf(content)
		);
		expect(ms).toBeGreaterThan(500);
		expect(ms).toBeLessThan(800);
	});
});

test.describe('page search', () => {
	/**
	 * Navigates the page to a text fragment with one directive per text. The browser matches each
	 * text as page search does: a match inside `hidden="until-found"` fires `beforematch` on the
	 * hidden element, then the browser shows it and scrolls to the first match.
	 */
	const search = (page: Page, ...texts: string[]) =>
		page.goto(`/collapsible#:~:${texts.map((t) => `text=${encodeURIComponent(t)}`).join('&')}`);

	test('a match opens closed content at once, and skips a disabled collapsible', async ({
		page
	}) => {
		await open(page, '/collapsible');
		const region = example(page, 'Long text that page search can open');
		const trigger = region.getByRole('button', { name: 'Maintenance window' });
		const content = await contentOf(trigger);
		const disabled = example(page, 'Disabled');
		await expectClosed(content);
		const animations = await countChanges(content, 'data-animating', '');

		// Both texts go in one navigation, so the open below shows the disabled text was searched too.
		await search(page, 'ports 22 and 443', 'rolls back to that snapshot');

		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(content).not.toHaveAttribute('hidden');
		await expect(region.getByText(/rolls back to that snapshot/)).toBeVisible();
		expect(await animations()).toBe(0);

		await expect(disabled.getByRole('button', { name: /^Firewall rules/ })).toHaveAttribute(
			'aria-expanded',
			'false'
		);
		await expect(disabled.locator('[data-slot="collapsible-content"]')).toHaveAttribute('hidden');
		await expect(disabled.getByText(/ports 22 and 443/)).toBeHidden();
	});

	test('a match shows the content at its full height on the first frame it shows', async ({
		page
	}) => {
		await open(page, '/collapsible');
		const region = example(page, 'Long text that page search can open');
		const trigger = region.getByRole('button', { name: 'Maintenance window' });
		const content = await contentOf(trigger);
		await expectClosed(content);
		const heights = (
			await record(
				content,
				(el) => el.getBoundingClientRect().height,
				async () => {
					await search(page, 'rolls back to that snapshot');
					await expect(trigger).toHaveAttribute('aria-expanded', 'true');
					await expect(region.getByText(/rolls back to that snapshot/)).toBeVisible();
				},
				200
			)
		).map((frame) => frame.value);
		const shown = heights.filter((h) => h > 0);
		const full = shown.at(-1) ?? 0;
		expect(full).toBeGreaterThan(100);
		expect(shown.filter((h) => Math.abs(h - full) > 0.5)).toEqual([]);
	});
});

test.describe('accessibility', () => {
	test('closed content is out of the accessibility tree and the tab order', async ({
		page,
		browserName
	}) => {
		await open(page, '/collapsible');
		const region = example(page, 'Content with controls');
		const trigger = region.getByRole('button', { name: 'Proxy' });
		const content = await contentOf(trigger);
		const address = region.getByRole('textbox', { name: 'Proxy address' });
		const check = region.getByRole('button', { name: 'Test connection' });
		const next = example(page, 'Button as the trigger').getByRole('button', {
			name: 'Advanced options'
		});
		const controls = region.locator('input, button:not([data-slot="collapsible-trigger"])');

		/** Out of the accessibility tree, and not rendered, so nothing can focus it. */
		async function expectGone() {
			// Role queries in Playwright's WebKit do not see content-visibility: hidden.
			if (browserName !== 'webkit') {
				await expect(address).toHaveCount(0);
				await expect(check).toHaveCount(0);
			}
			expect(await controls.evaluateAll((els) => els.map((el) => el.checkVisibility()))).toEqual([
				false,
				false
			]);
		}

		await expectClosed(content);
		await expectGone();
		await trigger.focus();
		await page.keyboard.press('Tab');
		await expect(next, 'Tab passes the closed content').toBeFocused();

		await trigger.focus();
		await page.keyboard.press('Enter');
		await expect(address).toBeVisible();
		await page.keyboard.press('Tab');
		await expect(address).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(check).toBeFocused();

		await trigger.focus();
		await page.keyboard.press('Enter');
		await expectClosed(content);
		await expectGone();
		await page.keyboard.press('Tab');
		await expect(next, 'Tab passes the content once it closes').toBeFocused();
	});
});

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('the content opens and closes at once', { tag: '@motion' }, async ({ page }) => {
		await open(page, '/collapsible');
		const trigger = network(page);
		const content = await contentOf(trigger);
		const below = page.getByRole('heading', { name: 'Grouped list' });
		const rest = await top(below);

		const opening = await toggleAndSample(trigger, content, { below });
		const height = opening.heights.at(-1) ?? 0;
		expect(height).toBeGreaterThan(20);
		expect(opening.animated).toBe(false);
		for (const t of opening.tops) expect(t).toBeCloseTo(rest + height, 0);

		const closing = await toggleAndSample(trigger, content, { below });
		expect(closing.animated).toBe(false);
		for (const t of closing.tops) expect(t).toBe(rest);
	});
});
