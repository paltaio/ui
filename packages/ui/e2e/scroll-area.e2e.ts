import { expect, test, type Locator, type Page } from '@playwright/test';
import { scrollTop } from './dom.js';
import { example, open } from './gallery.js';
import { visibleBox } from './geometry.js';
import { Finger } from './pointer.js';

const scrollLeft = (viewport: Locator) => viewport.evaluate((el) => el.scrollLeft);
const maxTop = (viewport: Locator) => viewport.evaluate((el) => el.scrollHeight - el.clientHeight);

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
		await page.keyboard.press('PageDown');
		await expect(bar).toHaveAttribute('data-state', 'visible');
		await expect(bar).toHaveAttribute('data-state', 'hidden');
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

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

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
