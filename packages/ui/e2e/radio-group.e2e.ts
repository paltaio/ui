import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, running, waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { openForced, still } from './forced-colors.js';
import { example, open, pageFits } from './gallery.js';
import { box, boxes, center, rect, sameBox, within } from './geometry.js';

const group = (page: Page, name: string) => page.getByRole('radiogroup', { name, exact: true });
const radio = (page: Page, section: string, name: string) =>
	example(page, section).getByRole('radio', { name, exact: true });
const checkedValue = (page: Page, name: string) =>
	group(page, name).evaluate(
		(node) => node.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.value ?? null
	);

test.beforeEach(async ({ page }) => {
	await open(page, '/radio-group');
});

test.describe('wiring', () => {
	test('a click on the field label of a group checks and focuses nothing', async ({ page }) => {
		await page.locator('[data-slot="field-label"]', { hasText: /^Effort/ }).click();
		expect(await checkedValue(page, 'Effort')).toBe('medium');
		await expect(group(page, 'Effort').getByRole('radio').first()).not.toBeFocused();
		await expect(radio(page, 'With descriptions', 'Medium')).not.toBeFocused();
	});
});

test.describe('keyboard', () => {
	test('Tab goes to the checked radio, and the arrows check the next and previous, going round', async ({
		page
	}) => {
		await radio(page, 'With descriptions', 'High').focus();
		await page.keyboard.press('Tab');
		const fiveMin = radio(page, 'Horizontal', '5 min');
		await expect(fiveMin).toBeFocused();
		const steps: [string, string][] = [
			['ArrowRight', '15m'],
			['ArrowDown', '1h'],
			['ArrowRight', '1m'],
			['ArrowLeft', '1h'],
			['ArrowUp', '15m'],
			['ArrowLeft', '5m']
		];
		for (const [key, value] of steps) {
			await page.keyboard.press(key);
			expect(await checkedValue(page, 'Check every'), key).toBe(value);
			await expect(group(page, 'Check every').locator(`input[value="${value}"]`)).toBeFocused();
		}
	});

	test('focus from the keyboard draws the field ring', async ({ page }) => {
		await radio(page, 'With descriptions', 'High').focus();
		await page.keyboard.press('Tab');
		await expectFieldRing(page, radio(page, 'Horizontal', '5 min'), 'accent');
	});
});

test.describe('layout', () => {
	test('a radio is a round 16px box on the first line of its label, and checking moves nothing', async ({
		page
	}) => {
		const control = radio(page, 'Form', 'Weekly');
		const text = example(page, 'Form').locator('label', { hasText: 'Weekly' });
		await control.scrollIntoViewIfNeeded();
		const [r, l] = [await box(control), await box(text)];
		expect([r.width, r.height]).toEqual([16, 16]);
		expect(await control.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).not.toBe(
			'0px'
		);
		const line = await text.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight));
		expect(Math.abs(r.y + r.height / 2 - (l.y + line / 2))).toBeLessThanOrEqual(1);
		await control.click();
		await waitForAnimations(control);
		expect([await box(control), await box(text)]).toEqual([r, l]);
	});
});

test.describe('motion', () => {
	test.describe('reduced motion', () => {
		test.use({ reducedMotion: 'reduce' });

		test('the dot shows at once', async ({ page }) => {
			const control = radio(page, 'Horizontal', '1 hour');
			await control.click();
			expect(await running(control)).toBe(0);
		});
	});
});

test.describe('touch', () => {
	test('tapping a radio or its label checks it', { tag: '@touch' }, async ({ page }) => {
		await radio(page, 'Horizontal', '1 min').tap();
		expect(await checkedValue(page, 'Check every')).toBe('1m');
		await example(page, 'Horizontal').getByText('15 min').tap();
		expect(await checkedValue(page, 'Check every')).toBe('15m');
		await example(page, 'With descriptions').locator('label', { hasText: 'Low' }).tap();
		expect(await checkedValue(page, 'Effort')).toBe('low');
	});
});

test.describe('segmented', () => {
	const segmentOf = (control: Locator) => control.locator('xpath=ancestor::label[1]');
	const iconOf = (control: Locator) => segmentOf(control).locator('[data-slot="icon"]');
	const textOf = (control: Locator) => segmentOf(control).locator('.palta-segment-label');
	/** The radio under a point of the page, by its value, or what else is there. */
	const hit = (page: Page, p: { x: number; y: number }) =>
		page.evaluate(({ x, y }) => {
			const el = document.elementFromPoint(x, y);
			return el instanceof HTMLInputElement && el.type === 'radio'
				? el.value
				: `<${el?.tagName.toLowerCase()} class="${el?.getAttribute('class') ?? ''}">`;
		}, p);

	test('a click on the text or the icon of a segment lands on its radio and checks it', async ({
		page
	}) => {
		const board = radio(page, 'Segmented with icons', 'Board');
		const table = radio(page, 'Segmented with icons', 'Table');
		await board.scrollIntoViewIfNeeded();

		const text = center(await box(textOf(board)));
		expect(await hit(page, text)).toBe('board');
		await page.mouse.click(text.x, text.y);
		expect(await checkedValue(page, 'Layout')).toBe('board');

		const icon = center(await box(iconOf(table)));
		expect(await hit(page, icon)).toBe('table');
		await page.mouse.click(icon.x, icon.y);
		expect(await checkedValue(page, 'Layout')).toBe('table');
	});

	test('Tab to the checked segment draws the ring around the whole segment', async ({ page }) => {
		const medium = radio(page, 'Segmented', 'Medium');
		await example(page, 'Form').getByRole('button', { name: 'Save', exact: true }).focus();
		await page.keyboard.press('Tab');
		await expect(medium).toBeFocused();

		const ring = await medium.evaluate((el) => {
			const s = getComputedStyle(el);
			return {
				visible: el.matches(':focus-visible'),
				style: s.outlineStyle,
				width: parseFloat(s.outlineWidth)
			};
		});
		expect(ring.visible).toBe(true);
		expect(ring.style).not.toBe('none');
		expect(ring.width).toBeGreaterThan(0);
		expect(sameBox(await box(medium), await box(segmentOf(medium)))).toBe(true);
	});

	test('segments share the track width equally, wide and narrow, and checking moves nothing', async ({
		page
	}) => {
		for (const name of ['Reasoning effort', 'Retention']) {
			const track = group(page, name);
			const segments = track.locator('label');
			const widths = (await boxes(segments)).map((b) => b.width);
			expect(widths, name).toHaveLength(3);
			for (const width of widths) expect(Math.abs(width - widths[0]), name).toBeLessThanOrEqual(1);
			const holder = await rect(track.locator('xpath=..'));
			expect(within(await rect(track), holder), `${name} inside its box`).toBe(true);
		}

		const labels = await group(page, 'Retention')
			.locator('.palta-segment-label')
			.evaluateAll((nodes) =>
				nodes.map((node) => ({
					cut: node.scrollWidth > node.clientWidth,
					ellipsis: getComputedStyle(node).textOverflow === 'ellipsis'
				}))
			);
		expect(
			labels.some((label) => label.cut),
			'a label is cut'
		).toBe(true);
		for (const label of labels) if (label.cut) expect(label.ellipsis).toBe(true);
		expect(await pageFits(page)).toBe(true);

		// In view before the first read, so the click does not scroll the page between the reads.
		const effort = group(page, 'Reasoning effort');
		await effort.scrollIntoViewIfNeeded();
		const layout = async () => [await rect(effort), ...(await boxes(effort.locator('label')))];
		const before = await layout();
		await radio(page, 'Segmented', 'Low').click();
		await waitForAnimations(effort);
		expect(await layout()).toEqual(before);
	});

	test('a track is as tall as the Button beside it, 28px at sm and 32px at md', async ({
		page
	}) => {
		for (const [size, px] of [
			['sm', 28],
			['md', 32]
		] as const) {
			const track = group(page, `Density, ${size}`);
			const exportButton = track
				.locator('xpath=..')
				.getByRole('button', { name: 'Export', exact: true });
			expect((await rect(exportButton)).height, `${size} button`).toBe(px);
			expect((await rect(track)).height, `${size} track`).toBe(px);
		}
	});

	test('the pointer on the icon of an icon-only segment opens its tooltip', async ({ page }) => {
		const start = radio(page, 'Segmented icon-only with tooltips', 'Align start');
		await start.scrollIntoViewIfNeeded();
		await frames(page, 3);
		const icon = center(await box(iconOf(start)));
		await page.mouse.move(icon.x, icon.y);
		await expect(page.getByRole('tooltip').filter({ hasText: /^Align start$/ })).toBeVisible();
	});

	test('in forced colors a checked segment looks different from when it is not checked', async ({
		page
	}) => {
		await openForced(page, '/radio-group');
		const low = radio(page, 'Segmented', 'Low');
		const segment = segmentOf(low);
		await segment.scrollIntoViewIfNeeded();
		await expect(low).not.toBeChecked();
		const off = await still(segment);

		await low.click();
		await expect(low).toBeChecked();
		expect((await still(segment)).equals(off), 'checked and not are the same pixels').toBe(false);
	});

	test('tapping the text of a segment checks it', { tag: '@touch' }, async ({ page }) => {
		const high = radio(page, 'Segmented', 'High');
		await high.scrollIntoViewIfNeeded();
		const text = center(await box(textOf(high)));
		await page.touchscreen.tap(text.x, text.y);
		expect(await checkedValue(page, 'Reasoning effort')).toBe('high');
	});
});
