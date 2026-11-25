import { expect, test, type Locator } from '@playwright/test';
import { waitForAnimations } from './animation.js';
import { example, open } from './gallery.js';
import { center, rect } from './geometry.js';
import { brightnessAlong } from './paint.js';
import { countClicks, hitAt } from './pointer.js';

test('a press eases the shadow of a primary button into its pressed shadow', async ({ page }) => {
	await open(page, '/button');
	const primary = example(page, 'Variants').getByRole('button', { name: 'Primary', exact: true });
	const shadow = () => primary.evaluate((el) => getComputedStyle(el).boxShadow);
	const rest = await shadow();
	const c = center(await rect(primary));
	await page.mouse.move(c.x, c.y);
	await page.mouse.down();
	// Halfway through the transition the shadow lies between the two. Shadows that cannot be
	// interpolated start no transition and switch at once.
	const halfway = await primary.evaluate((el) => {
		const transition = el
			.getAnimations()
			.find((a) => a instanceof CSSTransition && a.transitionProperty === 'box-shadow');
		if (!transition) return null;
		transition.pause();
		transition.currentTime = Number(transition.effect?.getComputedTiming().duration) / 2;
		return getComputedStyle(el).boxShadow;
	});
	expect(halfway, 'the shadow transitions on press').not.toBeNull();
	await primary.evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
	const pressed = await shadow();
	await page.mouse.up();
	expect(pressed, 'the pressed shadow differs from the one at rest').not.toBe(rest);
	expect(halfway).not.toBe(rest);
	expect(halfway).not.toBe(pressed);
});

/**
 * The brightness of a column of device pixels through the middle of `target`, from 2px above the
 * top of `container` to 6px inside it, above the label, once the transitions in `container` end.
 */
async function edgeColumn(container: Locator, target: Locator) {
	const top = (await rect(container)).y;
	const x = center(await rect(target)).x;
	await waitForAnimations(container);
	return brightnessAlong(container.page(), { x, y: top - 2 }, { x, y: top + 6 });
}

/** The index of the first pixel of `strip` that differs from the same pixel of `rest`. */
const firstChange = (rest: number[], strip: number[]) =>
	strip.findIndex((value, i) => Math.abs(value - rest[i]) > 3);

/**
 * Where the hover fill of `target` starts on its edge column: `start` is the index of the first
 * pixel hovering changes, `inset` how far that pixel lies inside the top of `container` in CSS
 * pixels. Leaves the pointer away from `container`, which is at rest again.
 */
async function hoverFill(container: Locator, target: Locator) {
	const page = container.page();
	await container.evaluate((el) => el.scrollIntoView({ block: 'center' }));
	await page.mouse.move(0, 0);
	const { values: rest } = await edgeColumn(container, target);
	await target.hover();
	const { values: hovered, scale } = await edgeColumn(container, target);
	await page.mouse.move(0, 0);
	const start = firstChange(rest, hovered);
	expect(start, `hovering changes nothing on the column: ${hovered.join(' ')}`).toBeGreaterThan(-1);
	const top = (await rect(container)).y;
	return { rest, start, inset: Math.floor(top - 2) + start / scale - top, scale };
}

test.describe('at 3x', () => {
	test.use({ deviceScaleFactor: 3 });

	test('a ButtonGroup tints a hovered segment as far inside its edge as a ToggleGroup fills a hovered item', async ({
		page
	}) => {
		await open(page, '/toggle-group');
		const track = page.getByRole('toolbar', { name: 'Event types, md', exact: true });
		const segments = await hoverFill(track, track.getByRole('button', { name: /^Tool calls/ }));

		await open(page, '/button');
		const group = page.getByRole('group', { name: 'History', exact: true });
		const { inset, scale } = await hoverFill(
			group,
			group.getByRole('button', { name: 'Today', exact: true })
		);
		expect(
			Math.abs(inset - segments.inset) * scale,
			`device pixels between ${inset}px and ${segments.inset}px`
		).toBeLessThanOrEqual(1);
	});

	for (const [variant, name, label] of [
		['primary', 'Deploy', 'Deploy'],
		['ghost', 'File', 'Download']
	] as const) {
		test(`a held segment of a ${variant} ButtonGroup keeps its box and the group edge, and shows the tint where hover does`, async ({
			page
		}) => {
			await open(page, '/button');
			const group = page.getByRole('group', { name, exact: true });
			const segment = group.getByRole('button', { name: label, exact: true });
			const { rest, start } = await hoverFill(group, segment);
			await waitForAnimations(group);
			const restBox = await rect(segment);

			const c = center(restBox);
			await page.mouse.move(c.x, c.y);
			await page.mouse.down();
			const { values: held } = await edgeColumn(group, segment);
			const heldBox = await rect(segment);
			await page.mouse.up();

			expect.soft(heldBox, 'the held segment keeps its box').toEqual(restBox);
			const heldStart = firstChange(rest, held);
			expect(
				Math.abs(heldStart - start),
				`the press first changes device pixel ${heldStart} of the column, hover ${start}: ${held.join(' ')}`
			).toBeLessThanOrEqual(1);
		});
	}

	test('the menu button of an open split button shows the tint where hover does and keeps the group edge', async ({
		page
	}) => {
		await open(page, '/button');
		const group = page.getByRole('group', { name: 'Deploy', exact: true });
		const trigger = group.getByRole('button', { name: 'More deploy options', exact: true });
		const { rest, start } = await hoverFill(group, trigger);

		await trigger.click();
		await expect(page.getByRole('menu'), 'the split button opens a menu').toBeVisible();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await page.mouse.move(0, 0);
		const { values: opened } = await edgeColumn(group, trigger);

		const openStart = firstChange(rest, opened);
		expect(
			Math.abs(openStart - start),
			`the open menu first changes device pixel ${openStart} of the column, hover ${start}: ${opened.join(' ')}`
		).toBeLessThanOrEqual(1);
	});
});

test.describe('on a touch screen', { tag: '@touch' }, () => {
	test('a tap 7px above a small icon-only button lands on it, and 9px above is outside it', async ({
		page
	}) => {
		await open(page, '/button');
		const edit = example(page, 'Dense rows')
			.getByRole('button', { name: 'Edit', exact: true })
			.first();
		await expect(edit).toHaveAttribute('data-size', 'sm');
		await edit.scrollIntoViewIfNeeded();
		const clicks = await countClicks(edit);
		const b = await rect(edit);
		const x = b.x + b.width / 2;

		expect(await hitAt(edit, { x, y: b.y - 9 }), '9px above').toBe(false);
		expect(await hitAt(edit, { x, y: b.y - 7 }), '7px above').toBe(true);
		await page.touchscreen.tap(x, b.y - 7);
		await expect.poll(clicks).toBe(1);
	});

	test('in a ButtonGroup, a tap 1px inside the end of a text segment, before an icon-only one, lands on the text segment', async ({
		page
	}) => {
		await open(page, '/button');
		const group = page.getByRole('group', { name: 'History', exact: true });
		const today = group.getByRole('button', { name: 'Today', exact: true });
		const forward = group.getByRole('button', { name: 'Forward', exact: true });
		await group.scrollIntoViewIfNeeded();
		const b = await rect(today);
		const p = { x: b.x + b.width - 1, y: b.y + b.height / 2 };
		const todayClicks = await countClicks(today);
		const forwardClicks = await countClicks(forward);

		expect(await hitAt(today, p)).toBe(true);
		await page.touchscreen.tap(p.x, p.y);
		await expect.poll(todayClicks).toBe(1);
		expect(await forwardClicks()).toBe(0);
	});
});
