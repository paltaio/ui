import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, waitForStillPage } from './animation.js';
import { expectHeading, film, retime, type Look } from './dialog.js';
import { scrollTop } from './dom.js';
import { openForced } from './forced-colors.js';
import { open } from './gallery.js';
import { center, visibleBox } from './geometry.js';
import { button, expectInViewport, expectStill, inset, openDialog, viewport } from './overlay.js';
import { pixels } from './tokens.js';

/** What the page's focus is on: nothing, an element inside an open dialog, or a page element. */
const focusPlace = (page: Page) =>
	page.evaluate(() => {
		const active = document.activeElement;
		if (!active || active === document.body || active === document.documentElement) return 'none';
		if (active.closest('dialog[open]')) return 'dialog';
		return `page: ${active.outerHTML.slice(0, 80)}`;
	});

/**
 * The alpha the backdrop is drawn with: its color's alpha times its opacity. It is read in an
 * animation frame: WebKit reports a transition finished before the frame that drops it, and
 * until that frame the computed style keeps the value of the last one.
 */
const backdropAlpha = (dialog: Locator) =>
	dialog.evaluate(
		(el) =>
			new Promise<number>((resolve) =>
				requestAnimationFrame(() => {
					const style = getComputedStyle(el, '::backdrop');
					const color = style.backgroundColor;
					let alpha = 1;
					const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)$/);
					const rgba = color.match(/^rgba\(([^)]+)\)$/);
					if (color === 'transparent') alpha = 0;
					else if (slash) alpha = parseFloat(slash[1]) / (slash[2] ? 100 : 1);
					else if (rgba) alpha = parseFloat(rgba[1].split(',')[3]);
					resolve(alpha * Number(style.opacity));
				})
			)
	);

/**
 * Fails on a step between two frames larger than a linear motion over all of `span` in `ms`
 * covers in the time between them, with room for one dropped frame: a jump.
 */
function expectNoJump(looks: Look[], value: (look: Look) => number, span: number, ms: number) {
	for (let i = 1; i < looks.length; i++) {
		const [a, b] = [looks[i - 1], looks[i]];
		if (!a.shown || !b.shown) continue;
		const reach = (Math.abs(span) * 1.5 * (b.t - a.t)) / ms + Math.abs(span) * 0.03;
		expect(Math.abs(value(b) - value(a)), `frame ${i} steps`).toBeLessThanOrEqual(reach);
	}
}

/** One value of each look: its opacity, its backdrop's alpha, or its top. */
const series = (looks: Look[], key: 'opacity' | 'backdrop' | 'y') =>
	looks.map((look) => (key === 'y' ? look.box.y : look[key]));

/**
 * Takes out the `@starting-style` rules and `transition-behavior` declarations of the page's
 * style sheets, and any `transition` that names `allow-discrete`, as a browser without them
 * drops them.
 */
const dropNewTransitions = (page: Page) =>
	page.evaluate(() => {
		const walk = (owner: CSSStyleSheet | CSSGroupingRule | CSSStyleRule) => {
			for (let i = owner.cssRules.length - 1; i >= 0; i--) {
				const rule = owner.cssRules[i];
				if (rule.constructor.name === 'CSSStartingStyleRule') {
					owner.deleteRule(i);
					continue;
				}
				if (rule instanceof CSSStyleRule) {
					if (rule.style.getPropertyValue('transition').includes('allow-discrete'))
						rule.style.removeProperty('transition');
					rule.style.removeProperty('transition-behavior');
				}
				if ('cssRules' in rule) walk(rule as CSSGroupingRule);
			}
		};
		for (const sheet of document.styleSheets) walk(sheet);
	});

test.beforeEach(async ({ page }) => {
	await open(page, '/dialog');
});

test.describe('dialog', () => {
	test('Tab and Shift+Tab keep focus out of the page and come back to the dialog', async ({
		page
	}) => {
		const dialog = await openDialog(page, 'Group settings');
		const name = dialog.getByRole('textbox', { name: 'Name' });
		await expect(name).toBeFocused();
		for (const key of ['Tab', 'Shift+Tab']) {
			let returned = false;
			for (let i = 0; i < 8; i++) {
				await page.keyboard.press(key);
				expect(await focusPlace(page), `${key} ${i + 1}`).not.toMatch(/^page/);
				if (await name.evaluate((el) => el === document.activeElement)) returned = true;
			}
			expect(returned, `${key} comes back to the first field`).toBe(true);
		}
		await expect(dialog).toBeVisible();
	});

	test('in forced colors the dialog has a 1px border', async ({ page }) => {
		await openForced(page, '/dialog');
		const dialog = await openDialog(page, 'Group settings');
		await expect(dialog).toHaveCSS('border-top-width', '1px');
	});

	test('the page behind does not scroll or move while it is open', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const scroller = inset(page);
		const trigger = button(page, 'Snapshot schedules');
		await trigger.scrollIntoViewIfNeeded();
		await page.mouse.move(700, 200);
		const top = await scrollTop(scroller);
		await page.mouse.wheel(0, 120);
		await expect.poll(() => scrollTop(scroller), 'the page scrolls while closed').not.toBe(top);

		await trigger.scrollIntoViewIfNeeded();
		const before = await visibleBox(trigger);
		const dialog = await openDialog(page, 'Snapshot schedules');
		await waitForStillPage(page);
		const opened = await scrollTop(scroller);
		expect(await visibleBox(trigger), 'the page does not move on open').toEqual(before);

		const box = await visibleBox(dialog);
		for (const p of [{ x: box.x / 2, y: 200 }, center(box)]) {
			await page.mouse.move(p.x, p.y);
			await page.mouse.wheel(0, 300);
			await page.mouse.wheel(0, -100);
		}
		await frames(page, 30);
		expect(await scrollTop(scroller)).toBe(opened);
		expect(await visibleBox(trigger)).toEqual(before);
		await expect(dialog).toBeVisible();
	});

	test(
		'at rest it stays still, centered, at the dialog width',
		{ tag: '@motion' },
		async ({ page }) => {
			const dialog = await openDialog(page, 'Group settings');
			await waitForStillPage(page);
			await expectStill(dialog);
			const box = await visibleBox(dialog);
			const vp = await viewport(page);
			expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
			expect(box.width).toBeCloseTo(await pixels(page, '--palta-measure-dialog'), 0);
		}
	);

	test('content taller than the viewport scrolls inside a dialog that fits it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 400 });
		const dialog = await openDialog(page, 'Update policy');
		await waitForStillPage(page);
		const margin = await pixels(page, '--palta-space-8');
		await expectInViewport(page, await visibleBox(dialog), margin);
		await expectInViewport(
			page,
			await visibleBox(dialog.getByRole('heading', { name: 'Update policy' }))
		);
		await expectInViewport(page, await visibleBox(dialog.getByRole('button', { name: 'Done' })));

		const last = dialog.getByRole('heading', { name: 'Kernel updates' });
		await expect(last).not.toBeInViewport();
		const policy = await visibleBox(dialog.getByLabel('Policy'));
		await page.mouse.move(policy.x + policy.width / 2, policy.y + policy.height / 2);
		await expect(async () => {
			await page.mouse.wheel(0, 400);
			await expect(last).toBeInViewport({ timeout: 500 });
		}).toPass();
		await expect(dialog).toBeVisible();
	});

	test(
		'it fades and lifts in while the backdrop fades in, over several frames',
		{ tag: '@motion' },
		async ({ page }) => {
			const { looks } = await film(page, '600 ms, linear', [{ press: '600 ms, linear' }]);
			const shown = looks.filter((look) => look.shown);
			const rest = shown.at(-1)!;
			expect(rest.opacity).toBe(1);
			expect(rest.backdrop).toBeGreaterThan(0);
			expect(rest.focus, 'focus moves into the dialog').toBe('dialog');

			const first = shown[0];
			expect(first.opacity, 'the first frame').toBeLessThan(0.2);
			expect(first.backdrop, 'the first frame').toBeLessThan(rest.backdrop * 0.2);
			expect(first.box.y - rest.box.y, 'the first frame sits lower').toBeGreaterThan(3);

			expectHeading(series(shown, 'opacity'), 1, 0.005, 'opacity');
			expectHeading(series(shown, 'backdrop'), 1, 0.005, 'backdrop');
			expectHeading(series(shown, 'y'), -1, 0.25, 'top');
			const between = shown.filter((look) => look.opacity > 0.05 && look.opacity < 0.95);
			expect(between.length, 'frames between').toBeGreaterThan(5);
			for (const look of between) {
				expect(look.backdrop).toBeGreaterThan(0);
				expect(look.backdrop).toBeLessThan(rest.backdrop);
				expect(look.box.y).toBeGreaterThan(rest.box.y);
			}
		}
	);

	test(
		'closing fades it out over several frames, and it stays modal, with focus off the page, until the exit ends',
		{ tag: '@motion' },
		async ({ page }) => {
			await openDialog(page, '600 ms, linear');
			await waitForStillPage(page);
			const { looks } = await film(page, '600 ms, linear', [{ press: 'Close' }]);
			const shown = looks.filter((look) => look.shown);

			expectHeading(series(shown, 'opacity'), -1, 0.005, 'opacity');
			expectHeading(series(shown, 'backdrop'), -1, 0.005, 'backdrop');
			expect(
				shown.filter((look) => look.opacity > 0.05 && look.opacity < 0.95).length,
				'frames between'
			).toBeGreaterThan(5);
			expect(shown.at(-1)!.opacity, 'the last frame shown').toBeLessThan(0.2);
			shown.forEach((look, i) => {
				expect(look.modal, `frame ${i} is modal`).toBe(true);
				expect(look.focus, `frame ${i}: focus`).not.toBe('page');
			});
			expect(looks.at(-1)!.shown).toBe(false);
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(button(page, '600 ms, linear')).toBeFocused();
		}
	);

	test(
		'while it closes, a press on the page behind and keys do nothing',
		{ tag: '@motion' },
		async ({ page }) => {
			const behind = button(page, 'Default');
			await behind.scrollIntoViewIfNeeded();
			const point = center(await visibleBox(behind));
			const dialog = await openDialog(page, '600 ms, linear');
			await retime(dialog, 3000, 'linear');
			await dialog.getByRole('button', { name: 'Close' }).click();
			await expect(dialog).toHaveAttribute('data-state', 'closed');

			await page.mouse.click(point.x, point.y);
			for (const key of ['Tab', 'Enter', 'Space']) {
				await page.keyboard.press(key);
				expect(await focusPlace(page), key).not.toMatch(/^page/);
			}
			expect(await dialog.count(), 'the input came while it closed').toBe(1);
			await expect(dialog).toHaveCount(0, { timeout: 8000 });
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(button(page, '600 ms, linear')).toBeFocused();

			// Once it has closed, the same press reaches the page.
			await page.mouse.click(point.x, point.y);
			await expect(page.getByRole('dialog', { name: 'Default' })).toBeVisible();
		}
	);

	test(
		'closing while it opens, and opening while it closes, turn around from where it is',
		{ tag: '@motion' },
		async ({ page }) => {
			const trigger = '600 ms, linear';
			const { looks, cuedAt } = await film(page, trigger, [
				{ press: trigger },
				{ press: 'Close', when: { key: 'opacity', above: 0.5 } },
				{ press: trigger, when: { key: 'opacity', below: 0.25 } }
			]);
			expect(cuedAt, 'both turns happened').toHaveLength(3);
			const [, closing, reopening] = cuedAt;
			expect(looks.slice(0, reopening).every((look) => look.shown)).toBe(true);
			const rest = looks.at(-1)!;
			expect(rest.opacity).toBe(1);
			const lift = looks[0].box.y - rest.box.y;
			expect(lift).toBeGreaterThan(3);

			// Each part heads one way from where the one before it stopped, with no step larger than
			// the motion makes in the time between frames.
			const parts = [
				looks.slice(0, closing),
				looks.slice(closing - 1, reopening),
				looks.slice(reopening - 1)
			];
			parts.forEach((part, i) => {
				const way = i === 1 ? -1 : 1;
				expectHeading(series(part, 'opacity'), way, 0.005, `part ${i + 1} opacity`);
				expectHeading(series(part, 'backdrop'), way, 0.005, `part ${i + 1} backdrop`);
				expectHeading(series(part, 'y'), -way as 1 | -1, 0.25, `part ${i + 1} top`);
			});
			expectNoJump(looks, (look) => look.opacity, 1, 600);
			expectNoJump(looks, (look) => look.backdrop, rest.backdrop, 600);
			expectNoJump(looks, (look) => look.box.y, lift, 600);

			expect(rest.modal).toBe(true);
			expect(rest.focus, 'focus is back in the dialog').toBe('dialog');
			await page.keyboard.press('Escape');
			await expect(page.getByRole('dialog')).toHaveCount(0);
			await expect(button(page, trigger)).toBeFocused();
		}
	);

	test('without @starting-style or discrete transitions it opens at rest, and closes and gives focus back', async ({
		page
	}) => {
		await dropNewTransitions(page);
		const dialog = await openDialog(page, 'Group settings');
		await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
		await waitForStillPage(page);
		expect(await dialog.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
		const box = await visibleBox(dialog);
		const vp = await viewport(page);
		expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
		await page.keyboard.press('Escape');
		await expect(dialog).toHaveCount(0);
		await expect(button(page, 'Group settings')).toBeFocused();

		const sheet = await openDialog(page, 'Right', 'Navigation');
		await waitForStillPage(page);
		const edge = await visibleBox(sheet);
		expect(edge.x + edge.width).toBeCloseTo(vp.width, 0);
		await sheet.getByRole('button', { name: 'Close' }).click();
		await expect(sheet).toHaveCount(0);
		await expect(button(page, 'Right')).toBeFocused();
	});
});

test.describe('nested dialogs', () => {
	async function openBoth(page: Page) {
		const outer = await openDialog(page, 'Snapshot schedules');
		await outer.getByRole('button', { name: 'Add schedule' }).click();
		const inner = page.getByRole('dialog', { name: 'Add schedule' });
		await expect(inner).toBeVisible();
		await expect(inner.getByRole('textbox', { name: 'Name' })).toBeFocused();
		return { outer, inner };
	}

	test('a press on the backdrop closes only the topmost', async ({ page }) => {
		const { outer, inner } = await openBoth(page);
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(inner).toHaveCount(0);
		await expect(outer).toBeVisible();
		await waitForStillPage(page);
		await page.mouse.click(10, 10);
		await expect(outer).toHaveCount(0);
	});

	test('the nested dialog has a backdrop at 40% of the outer one', async ({ page }) => {
		const outer = await openDialog(page, 'Snapshot schedules');
		await waitForStillPage(page);
		const outerAlpha = await backdropAlpha(outer);
		expect(outerAlpha).toBeGreaterThan(0);
		await outer.getByRole('button', { name: 'Add schedule' }).click();
		const inner = page.getByRole('dialog', { name: 'Add schedule' });
		await expect(inner).toBeVisible();
		await waitForStillPage(page);
		expect(await backdropAlpha(inner)).toBeCloseTo(outerAlpha * 0.4, 2);
	});
});
