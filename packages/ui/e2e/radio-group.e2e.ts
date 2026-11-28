import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, running, waitForAnimations } from './animation.js';
import { expectFieldRing } from './controls.js';
import { openForced, still } from './forced-colors.js';
import { example, open, pageFits } from './gallery.js';
import { box, boxes, center, rect, sameBox, within } from './geometry.js';
import { hitAt } from './pointer.js';

const group = (page: Page, name: string) => page.getByRole('radiogroup', { name, exact: true });
const radio = (page: Page, section: string, name: string) =>
	example(page, section).getByRole('radio', { name, exact: true });
/** The label around a radio: its segment or its card. */
const labelOf = (control: Locator) => control.locator('xpath=ancestor::label[1]');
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
		await expectFieldRing(page, radio(page, 'Horizontal', '5 min'), 'focus');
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

	test(
		'a tap 13px above a radio whose label is beside it, in the gap above it, checks it',
		{ tag: '@touch' },
		async ({ page }) => {
			const high = radio(page, 'With descriptions', 'High');
			await high.scrollIntoViewIfNeeded();
			const b = await rect(high);
			const p = { x: b.x + b.width / 2, y: b.y - 13 };

			expect(await hitAt(high, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			await expect(high).toBeChecked();
		}
	);
});

test.describe('segmented', () => {
	const iconOf = (control: Locator) => labelOf(control).locator('[data-slot="icon"]');
	const textOf = (control: Locator) => labelOf(control).locator('.palta-segment-label');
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
		expect(sameBox(await box(medium), await box(labelOf(medium)))).toBe(true);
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
		const segment = labelOf(low);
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

	test(
		'in a column, a tap 1px inside the bottom of a segment checks it and not the one below',
		{ tag: '@touch' },
		async ({ page }) => {
			const degraded = radio(page, 'Segmented, vertical', 'Degraded');
			await degraded.scrollIntoViewIfNeeded();
			const b = await rect(labelOf(degraded));
			const p = { x: b.x + b.width / 2, y: b.y + b.height - 1 };

			expect(await hitAt(degraded, p)).toBe(true);
			await page.touchscreen.tap(p.x, p.y);
			expect(await checkedValue(page, 'Health')).toBe('degraded');
		}
	);
});

test.describe('card', () => {
	/** The border box of each card of an example, in page order. */
	const cards = (page: Page, section: string) =>
		example(page, section)
			.getByRole('radio')
			.evaluateAll((nodes) =>
				nodes.map((node) => {
					const card = node.closest('label');
					if (!card) throw new Error(`${(node as HTMLInputElement).value} is not inside a label`);
					const r = card.getBoundingClientRect();
					return { x: r.x, y: r.y, width: r.width, height: r.height };
				})
			);
	/** The color of each side of an element's border, top first. */
	const edge = (el: Locator) =>
		el.evaluate((node) => {
			const s = getComputedStyle(node);
			return [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor];
		});
	const fill = (el: Locator) => el.evaluate((node) => getComputedStyle(node).backgroundColor);
	const outlined = (el: Locator) =>
		el.evaluate((node) => {
			const s = getComputedStyle(node);
			return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0;
		});

	test('a click on the description or the empty padding of a card checks it', async ({ page }) => {
		const cardsExample = example(page, 'Cards');
		const ssd = labelOf(radio(page, 'Cards', 'SSD'));
		await ssd.scrollIntoViewIfNeeded();

		await cardsExample.getByText('Kept for years and restored within hours.').click();
		expect(await checkedValue(page, 'Storage')).toBe('archive');

		const b = await box(ssd);
		const padding = { x: b.x + b.width - 4, y: b.y + b.height / 2 };
		expect(
			await ssd.evaluate((el, p) => document.elementFromPoint(p.x, p.y) === el, padding),
			'the point is on the card itself'
		).toBe(true);
		await page.mouse.click(padding.x, padding.y);
		expect(await checkedValue(page, 'Storage')).toBe('ssd');
	});

	test('at the gallery width the cards fill equal columns, as many as the group asks for, and five in three columns wrap to a second row at the start', async ({
		page
	}) => {
		for (const [section, name, columns, count] of [
			['Cards', 'Storage', 3, 3],
			['Cards in two columns', 'Deploy from', 2, 2],
			['Cards that wrap', 'Chart type', 3, 5]
		] as const) {
			const all = await cards(page, section);
			expect(all, section).toHaveLength(count);
			for (const [i, b] of all.entries()) {
				const column = all[i % columns];
				const row = all[i - (i % columns)];
				const at = `${section}, card ${i + 1}`;
				expect(Math.abs(b.x - column.x), `${at} column`).toBeLessThanOrEqual(0.5);
				expect(Math.abs(b.y - row.y), `${at} row`).toBeLessThanOrEqual(0.5);
				expect(Math.abs(b.height - row.height), `${at} height`).toBeLessThanOrEqual(0.5);
				expect(Math.abs(b.width - all[0].width), `${at} width`).toBeLessThanOrEqual(1);
			}
			for (let i = 1; i < columns; i++) {
				expect(all[i].x, `${section} columns in order`).toBeGreaterThan(
					all[i - 1].x + all[i - 1].width
				);
			}
			const holder = await rect(group(page, name));
			const last = all[columns - 1];
			expect(Math.abs(all[0].x - holder.x), `${section} starts at the group`).toBeLessThanOrEqual(
				0.5
			);
			expect(
				Math.abs(last.x + last.width - (holder.x + holder.width)),
				`${section} ends at the group`
			).toBeLessThanOrEqual(0.5);
			if (count > columns) {
				expect(all[columns].y, `${section} second row`).toBeGreaterThan(all[0].y + all[0].height);
			}
		}
	});

	test('at 390px wide every card group is one column', { tag: '@touch' }, async ({ page }) => {
		for (const [section, count] of [
			['Cards', 3],
			['Cards in two columns', 2],
			['Cards that wrap', 5],
			['Cards, disabled', 3],
			['Cards, invalid', 2]
		] as const) {
			const all = await cards(page, section);
			expect(all, section).toHaveLength(count);
			for (const [i, b] of all.entries()) {
				expect(Math.abs(b.x - all[0].x), `${section}, card ${i + 1} x`).toBeLessThanOrEqual(0.5);
				expect(
					Math.abs(b.width - all[0].width),
					`${section}, card ${i + 1} width`
				).toBeLessThanOrEqual(0.5);
				if (i > 0) {
					expect(b.y, `${section}, card ${i + 1} below the one before`).toBeGreaterThanOrEqual(
						all[i - 1].y + all[i - 1].height
					);
				}
			}
		}
	});

	test('hovering an unchecked card changes its edge and fill, and hovering the checked one changes neither', async ({
		page
	}) => {
		const ssd = labelOf(radio(page, 'Cards', 'SSD'));
		const hdd = labelOf(radio(page, 'Cards', 'HDD'));
		await ssd.scrollIntoViewIfNeeded();
		const lookOf = async (card: Locator, hovered: boolean) => {
			const p = hovered ? center(await box(card)) : { x: 0, y: 0 };
			await page.mouse.move(p.x, p.y);
			await waitForAnimations(card);
			return { edge: await edge(card), fill: await fill(card) };
		};

		const rest = await lookOf(hdd, false);
		const hover = await lookOf(hdd, true);
		expect(hover.edge, 'unchecked edge').not.toEqual(rest.edge);
		expect(hover.fill, 'unchecked fill').not.toBe(rest.fill);
		const checked = await lookOf(ssd, false);
		expect(await lookOf(ssd, true), 'checked').toEqual(checked);
	});

	test('a pointer held down on an unchecked card changes its fill and moves nothing', async ({
		page
	}) => {
		const card = labelOf(radio(page, 'Cards', 'HDD'));
		const storage = group(page, 'Storage');
		await card.scrollIntoViewIfNeeded();
		const layout = async () => [await rect(storage), ...(await boxes(storage.locator('*')))];
		const p = center(await box(card));
		await page.mouse.move(p.x, p.y);
		await waitForAnimations(card);
		const hovered = await fill(card);
		const before = await layout();

		await page.mouse.down();
		await waitForAnimations(card);
		expect(await fill(card), 'fill while pressed').not.toBe(hovered);
		expect(await layout(), 'layout while pressed').toEqual(before);
	});

	test('focus from the keyboard draws the ring on the card, 2px outside its edge, and none on the radio; a click draws none', async ({
		page
	}) => {
		await radio(page, 'Segmented, right to left', 'Low').focus();
		await page.keyboard.press('Tab');
		const ssd = radio(page, 'Cards', 'SSD');
		await expect(ssd).toBeFocused();
		const card = labelOf(ssd);

		await expectFieldRing(page, card, 'focus');
		expect(await outlined(ssd), 'the radio draws a ring').toBe(false);

		await example(page, 'Cards').getByText('HDD', { exact: true }).click();
		expect(await checkedValue(page, 'Storage')).toBe('hdd');
		const hdd = labelOf(radio(page, 'Cards', 'HDD'));
		expect(await outlined(hdd), 'a click draws a ring').toBe(false);
	});

	test('in forced colors a checked card looks different from when it is not checked, and moves nothing', async ({
		page
	}) => {
		await openForced(page, '/radio-group');
		const hdd = radio(page, 'Cards', 'HDD');
		const card = labelOf(hdd);
		await card.scrollIntoViewIfNeeded();
		await expect(hdd).not.toBeChecked();
		const layout = async () => [await rect(card), ...(await boxes(card.locator('*')))];
		const before = await layout();
		// The radio is masked, so only the card itself can tell the two apart.
		const off = await still(card, [hdd]);

		await hdd.click();
		await expect(hdd).toBeChecked();
		expect((await still(card, [hdd])).equals(off), 'checked and not are the same pixels').toBe(
			false
		);
		expect(await layout()).toEqual(before);
	});
});
