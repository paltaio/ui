import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, pass, waitForStillPage } from './animation.js';
import { countChanges } from './dom.js';
import { openForced, probe } from './forced-colors.js';
import { open } from './gallery.js';
import { center, line, visibleBox } from './geometry.js';
import { expectInViewport, expectPlaced } from './overlay.js';
import { Finger, mouseThrough } from './pointer.js';

const term = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const card = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });

/** Moves the mouse onto the page heading, away from every term and card. */
async function away(page: Page) {
	const heading = await visibleBox(page.getByRole('heading', { name: 'HoverCard', level: 1 }));
	await page.mouse.move(heading.x + 4, heading.y + heading.height / 2);
}

/** Opens a term's card with a click and waits for it to stand still. */
async function pin(page: Page, name: string, title: string) {
	await term(page, name).click();
	const shown = card(page, title);
	await expect(shown).toBeVisible();
	await waitForStillPage(page);
	return shown;
}

/** Closes the open card with Escape. */
async function dismiss(shown: Locator) {
	await shown.page().keyboard.press('Escape');
	await expect(shown).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/hover-card');
});

test('a mouse resting on a term opens its card 6px below it, start-aligned, inside the viewport', async ({
	page
}) => {
	const trigger = term(page, 'retention window');
	await trigger.hover();
	const shown = card(page, 'Retention window');
	await expect(shown).toBeVisible();
	await expect(shown).toHaveAttribute('data-side', 'bottom');
	await expect(shown).toHaveAttribute('data-align', 'start');
	await waitForStillPage(page);
	const box = await visibleBox(shown);
	expectPlaced(box, await visibleBox(trigger), 'bottom', 6, 'start');
	await expectInViewport(page, box, 8);
});

test('the pointer crosses from the term onto the card without a close, and leaving both closes it', async ({
	page
}) => {
	const trigger = term(page, 'retention window');
	await trigger.hover();
	const shown = card(page, 'Retention window');
	await expect(shown).toBeVisible();
	await waitForStillPage(page);
	const closes = await countChanges(trigger, 'data-state', 'closed');
	const from = center(await visibleBox(trigger));
	await mouseThrough(page, line(from, center(await visibleBox(shown)), 8));
	await frames(page, 10);
	expect(await closes(), 'closes while the pointer crosses').toBe(0);
	await expect(trigger).toHaveAttribute('data-state', 'open');
	await expect(shown).toBeVisible();

	await away(page);
	await expect(shown).toHaveCount(0);
});

test(
	'touch: a held finger opens nothing, a tap opens the card and a second tap closes it',
	{ tag: '@touch' },
	async ({ page }) => {
		const trigger = term(page, 'cold storage');
		await trigger.scrollIntoViewIfNeeded();
		const shown = card(page, 'Cold storage');
		const finger = await Finger.on(page);
		await finger.down(center(await visibleBox(trigger)));
		await pass(page, 400);
		await expect(shown).toHaveCount(0);

		await finger.up();
		await expect(shown).toBeVisible();
		await trigger.tap();
		await expect(trigger).toHaveAttribute('data-state', 'closed');
		await expect(shown).toHaveCount(0);
	}
);

test("Tab opens a term's card at once with focus left on it, and Tab and Shift+Tab move through the card", async ({
	page
}) => {
	await term(page, 'estimated').focus();
	const trigger = term(page, 'backup.json');
	const shown = card(page, 'backup.json');
	await page.keyboard.press('Tab');
	await expect(trigger).toBeFocused();
	await expect(shown).toBeVisible();

	await page.keyboard.press('Tab');
	await expect(shown.getByRole('link', { name: 'Field reference' })).toBeFocused();
	await page.keyboard.press('Shift+Tab');
	await expect(trigger).toBeFocused();
	await expect(shown).toBeVisible();

	for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
	await expect(shown.getByRole('link', { name: 'Full docs' })).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(term(page, '4 snapshots')).toBeFocused();
	await expect(shown).toHaveCount(0);
});

/**
 * For each term inside `container`, or the term itself: its box height, its parent's line height,
 * and its parent's content height in lines.
 */
const lineFit = (container: Locator) =>
	container.evaluate((root) => {
		const terms = root.matches('[data-slot="hover-card-trigger"]')
			? [root]
			: [...root.querySelectorAll('[data-slot="hover-card-trigger"]')];
		return terms.map((trigger) => {
			const parent = trigger.parentElement!;
			const style = getComputedStyle(parent);
			const px = (value: string) => parseFloat(value);
			const lineHeight = px(style.lineHeight);
			const content =
				parent.getBoundingClientRect().height -
				px(style.borderTopWidth) -
				px(style.borderBottomWidth) -
				px(style.paddingTop) -
				px(style.paddingBottom);
			return {
				term: trigger.textContent?.trim(),
				cell: parent.localName === 'td',
				lineHeight,
				height: trigger.getBoundingClientRect().height,
				lines: content / lineHeight
			};
		});
	});

test('a term keeps the line height of the text and cell it sits in, at 1280 and 390 wide', async ({
	page
}) => {
	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 800 });
		await frames(page, 2);
		const containers = [
			page.getByTestId('terms-text'),
			page.getByTestId('code-text'),
			page.getByTestId('check-text'),
			term(page, '3 of 5')
		];
		for (const container of containers) {
			const fits = await lineFit(container);
			expect(fits.length, `terms at ${width}px`).toBeGreaterThan(0);
			for (const fit of fits) {
				const what = `"${fit.term}" at ${width}px`;
				expect(Math.abs(fit.height - fit.lineHeight), `${what}: term height`).toBeLessThan(0.5);
				// A table row sets its own height, so only the text's parent is measured in lines.
				if (fit.cell) continue;
				expect(
					Math.abs(fit.lines - Math.round(fit.lines)),
					`${what}: parent height in lines`
				).toBeLessThan(0.02);
			}
		}
	}
});

test('cards wrap at their width and stay 8px inside the viewport at 1280 and 390 wide; at 320 the wide card narrows to the viewport less 16px', async ({
	page
}) => {
	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 800 });
		await open(page, '/hover-card');

		const grace = await pin(page, 'grace period', 'Grace period');
		const graceBox = await visibleBox(grace);
		expect(graceBox.width, `Grace period at ${width}px`).toBeLessThanOrEqual(256.5);
		expect(graceBox.width, `Grace period at ${width}px`).toBeGreaterThanOrEqual(240);
		await expectInViewport(page, graceBox, 8);
		await dismiss(grace);

		const code = await pin(page, 'backup.json', 'backup.json');
		const codeBox = await visibleBox(code);
		expect(codeBox.width, `backup.json at ${width}px`).toBeLessThanOrEqual(320.5);
		await expectInViewport(page, codeBox, 8);
		await dismiss(code);

		const retries = await pin(page, 'Retries', 'Retries');
		await expectInViewport(page, await visibleBox(retries), 8);
		await dismiss(retries);

		const key = await pin(page, 'full key', 'Full key');
		expect(
			await key.evaluate((el) => el.scrollWidth <= el.clientWidth),
			`Full key fits its width at ${width}px`
		).toBe(true);
		expect((await visibleBox(key)).width, `Full key at ${width}px`).toBeLessThanOrEqual(256.5);
		await dismiss(key);
	}

	await page.setViewportSize({ width: 320, height: 800 });
	await open(page, '/hover-card');
	const code = await pin(page, 'backup.json', 'backup.json');
	expect((await visibleBox(code)).width).toBeLessThanOrEqual(304.5);
});

test('forced colors: a term keeps its dotted underline, which turns solid while open, and the card has a 1px CanvasText outline inside its box', async ({
	page
}) => {
	await openForced(page, '/hover-card');
	const trigger = term(page, 'retention window');
	const decoration = () => trigger.evaluate((el) => getComputedStyle(el).textDecorationStyle);
	expect(await decoration()).toBe('dotted');

	await trigger.click();
	const shown = card(page, 'Retention window');
	await expect(shown).toBeVisible();
	// Off the term, so the solid line comes from the open state and not from the hover.
	await away(page);
	await expect.poll(decoration).toBe('solid');
	const edge = await shown.evaluate((el) => {
		const style = getComputedStyle(el);
		return [style.outlineWidth, style.outlineStyle, style.outlineOffset, style.outlineColor];
	});
	const { color: canvasText } = await probe(page, 'color: CanvasText');
	expect(edge).toEqual(['1px', 'solid', '-1px', canvasText]);
});
