import { expect, test, type Locator } from '@playwright/test';
import { frames, waitForAnimations } from './animation.js';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';
import { colorAt } from './paint.js';

test.describe('a card over a full-bleed block at z-index 1', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/harness/card');
		await page.mouse.move(0, 0);
	});

	test('the top edge paints over the block', async ({ page }) => {
		const card = await rect(page.getByTestId('card'));
		const block = await rect(page.getByTestId('block'));
		const x = block.x + block.width / 2;
		const y = Math.ceil(card.y);

		expect(await colorAt(page, { x, y })).not.toEqual(await colorAt(page, { x, y: y + 2 }));
	});

	test('the block is cut at the rounded corner', async ({ page }) => {
		const card = await rect(page.getByTestId('card'));
		const corner = await colorAt(page, { x: Math.ceil(card.x), y: Math.ceil(card.y) });

		expect(
			Math.max(...corner) - Math.min(...corner),
			`corner ${corner.join(', ')}`
		).toBeLessThanOrEqual(10);
	});
});

test.describe('on a touch screen', () => {
	test.use({
		hasTouch: true,
		// Firefox has no mobile emulation.
		isMobile: async ({ browserName }, use) => use(browserName !== 'firefox'),
		viewport: { width: 390, height: 844 }
	});

	test('a tap on a link row value follows the link, and leaves no fill on the row and the rules beside it', async ({
		page
	}) => {
		await open(page, '/card');
		const touch = await page.evaluate(() => matchMedia('(hover: none)').matches);
		test.skip(!touch, 'the engine does not match (hover: none) here');
		const scope = example(page, 'Settings page');
		const daemons = scope.getByRole('link', { name: /^Daemons/ });
		const keys = scope.getByRole('link', { name: /^API keys/ });
		const fill = (row: Locator) => row.evaluate((el) => getComputedStyle(el).backgroundColor);
		const rule = (row: Locator) => row.evaluate((el) => getComputedStyle(el, '::before').opacity);

		await daemons.locator('[data-slot="card-row-value"]').tap();
		await expect(page).toHaveURL(/#daemons$/);
		await frames(page, 2);
		await waitForAnimations(daemons);

		expect(await fill(daemons)).toBe(await fill(keys));
		expect([await rule(daemons), await rule(keys)]).toEqual(['1', '1']);
	});
});
