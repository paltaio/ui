import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, waitForAnimations } from './animation.js';
import { openForced } from './forced-colors.js';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';
import { brightnessAlong, colorAt, lines } from './paint.js';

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

/**
 * The lines that stand out from the page's Canvas on a row of pixels at `y`, from `from` to `to`,
 * whether the forced palette is light or dark.
 */
async function inkLines(page: Page, y: number, from: number, to: number) {
	const { values } = await brightnessAlong(page, { x: from, y }, { x: to, y });
	return lines(values[0] > 127 ? values.map((v) => 255 - v) : values);
}

test('in forced colors the focus ring of a link row is apart from the card edge', async ({
	page
}) => {
	await openForced(page, '/card');
	const states = example(page, 'States');
	const kit = states.getByRole('link', { name: /^Kit\b/ });
	const card = states
		.locator('[data-slot="card"]')
		.filter({ has: page.getByRole('link', { name: /^Kit\b/ }) });
	await kit.scrollIntoViewIfNeeded();
	await page.mouse.move(0, 0);
	await kit.focus();
	await page.keyboard.press('Shift+Tab');
	await page.keyboard.press('Tab');
	await expect(kit).toBeFocused();
	const box = await rect(card);
	const row = await rect(kit);

	expect(
		await inkLines(page, row.y + row.height / 2, Math.floor(box.x) - 3, Math.ceil(box.x) + 6)
	).toHaveLength(2);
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
