import { expect, test, type Locator, type Page } from '@playwright/test';
import { focusedName, shownAmount } from './dom.js';
import { open } from './gallery.js';
import { boxes, boxesIn, center, rect } from './geometry.js';
import { between, click, expectRising, outerScroll, record, ring } from './motion.js';
import { hitAt } from './pointer.js';
import { pixels, tokenDuration } from './tokens.js';

const tree = (page: Page, name: string) => page.getByRole('tree', { name, exact: true });
const item = (t: Locator, name: string) => t.getByRole('treeitem', { name, exact: true });
const rowOf = (it: Locator) => it.locator(':scope > [data-slot="tree-row"]');
const chevronOf = (it: Locator) => rowOf(it).locator('[data-slot="tree-chevron"]');
const contentOf = (it: Locator) => rowOf(it).locator('[data-slot="tree-content"]');
/** The element that holds a parent's nested rows and animates open and closed. */
const collapseOf = (it: Locator) => it.locator(':scope > [data-slot="collapsible-content"]');

const runs = (page: Page) => tree(page, 'Runs of release 2.4.0');
const teams = (page: Page) => tree(page, 'Teams');
const files = (page: Page) => tree(page, 'Files');
const settings = (page: Page) => tree(page, 'Settings');

/** How visible an element in a row is: its opacity times its ancestors' up to the row. */
const shown = (loc: Locator) => shownAmount(loc, { below: '[role="treeitem"]' });

async function clickRow(page: Page, it: Locator) {
	const c = contentOf(it);
	await c.scrollIntoViewIfNeeded();
	const b = await rect(c);
	// The start of the row text, away from any trailing badge or button.
	await page.mouse.click(b.x + 4, b.y + b.height / 2);
}

test.beforeEach(async ({ page }) => {
	await open(page, '/tree');
});

test.describe('keyboard', () => {
	test('Enter and Space select the focused row', async ({ page }) => {
		const t = runs(page);
		await clickRow(page, item(t, 'Integration tests'));
		const scroll = await outerScroll(t);
		await page.keyboard.press('Home');
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		await expect(item(t, 'Lint')).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(item(t, 'Lint')).toHaveAttribute('aria-selected', 'true');
		await expect(item(t, 'Integration tests')).toHaveAttribute('aria-selected', 'false');
		await page.keyboard.press('ArrowUp');
		await page.keyboard.press('Space');
		await expect(item(t, 'Build')).toHaveAttribute('aria-selected', 'true');
		await expect(item(t, 'Lint')).toHaveAttribute('aria-selected', 'false');
		expect(await outerScroll(t), 'Space does not scroll the page').toEqual(scroll);
	});

	test('Enter selects a settings section and the panel follows', async ({ page }) => {
		const t = settings(page);
		await clickRow(page, item(t, 'Theme'));
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('Enter');
		await expect(item(t, 'Density')).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByRole('heading', { name: 'Density', level: 3 })).toBeVisible();
	});
});

test.describe('typeahead', () => {
	test.beforeEach(async ({ page }) => {
		await item(teams(page), 'Platform').focus();
	});

	test('the same letter again goes on to the next row with it', async ({ page }) => {
		const t = teams(page);
		await page.keyboard.type('s');
		await expect(item(t, 'Sofía Duarte')).toBeFocused();
		await page.keyboard.type('s');
		await expect(item(t, 'Support')).toBeFocused();
	});

	test('rows in a closed parent are not matched', async ({ page }) => {
		const t = teams(page);
		await page.keyboard.type('mei');
		await expect(item(t, 'Platform')).toBeFocused();
		await expect(item(t, 'Support')).toHaveAttribute('aria-expanded', 'false');
	});
});

test.describe('pointer', () => {
	test('row controls show on hover, on focus, and while their menu is open', async ({ page }) => {
		const t = runs(page);
		const build = item(t, 'Build');
		const actions = t.getByRole('button', { name: 'Actions for Build' });
		await page.locator('h1').hover();
		await expect.poll(() => shown(actions), 'at rest').toBe(0);

		await rowOf(build).hover();
		await expect.poll(() => shown(actions), 'row hovered').toBe(1);
		await page.locator('h1').hover();
		await expect.poll(() => shown(actions), 'pointer gone').toBe(0);

		await clickRow(page, item(t, 'Lint'));
		await page.locator('h1').hover();
		await page.keyboard.press('ArrowUp');
		await expect(build).toBeFocused();
		await expect.poll(() => shown(actions), 'row focused').toBe(1);

		await page.keyboard.press('Tab');
		await expect(actions).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(page.getByRole('menu')).toBeVisible();
		await page.locator('h1').hover();
		await expect.poll(() => shown(actions), 'menu open').toBe(1);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('menu')).toBeHidden();
	});

	test('a removed focused row hands focus to its parent', async ({ page }) => {
		const t = runs(page);
		await clickRow(page, item(t, 'Integration tests'));
		await page.keyboard.press('ArrowDown');
		await page.keyboard.press('ArrowDown');
		await expect(item(t, 'Queue suite')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(t.getByRole('button', { name: 'Actions for Queue suite' })).toBeFocused();
		await page.keyboard.press('Enter');
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		await page.keyboard.press('End');
		await expect(menu.getByRole('menuitem', { name: 'Delete' })).toBeFocused();
		await page.keyboard.press('Enter');
		await expect(item(t, 'Queue suite')).toHaveCount(0);
		await expect(page.getByText('Deleted Queue suite.')).toBeVisible();
		await expect.poll(() => focusedName(page)).toBe('Integration tests');
		await expect(item(t, 'Database suite')).toHaveAttribute('aria-setsize', '1');
	});
});

test.describe('loading children', () => {
	test(
		'a loading folder is busy with nothing under it, then its children grow from 0',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = files(page);
			const assets = item(t, 'assets');
			const frames = await record(
				collapseOf(assets),
				(el) => ({
					height: el.getBoundingClientRect().height,
					busy: el.parentElement?.getAttribute('aria-busy') === 'true'
				}),
				async () => {
					await click(chevronOf(assets));
					await expect(item(t, 'logo.svg')).toBeVisible();
				},
				600
			);
			const lastBusy = frames.findLastIndex((f) => f.value.busy);
			expect(frames.filter((f) => f.value.busy).length, 'frames while busy').toBeGreaterThan(5);
			for (const f of frames.slice(0, lastBusy + 1)) {
				expect(f.value.height, `at ${Math.round(f.t)} ms, before the children`).toBeLessThan(1);
			}
			const after = frames.slice(lastBusy + 1).map((f) => f.value.height);
			const end = after.at(-1) ?? 0;
			expect(end).toBeGreaterThan(100);
			expect(after[0], 'the first frame with the children').toBeLessThan(end / 2);
			expectRising(after);
			expect(between(after, 0, end).length, 'frames between closed and open').toBeGreaterThan(2);
		}
	);

	test('closing a folder while it loads leaves it closed when the children arrive', async ({
		page
	}) => {
		const t = files(page);
		const docs = item(t, 'docs');
		await clickRow(page, docs);
		await page.keyboard.press('ArrowRight');
		await expect(docs).toHaveAttribute('aria-busy', 'true');
		await page.keyboard.press('ArrowLeft');
		await expect(docs).toHaveAttribute('aria-expanded', 'false');
		await expect(docs).not.toHaveAttribute('aria-busy', 'true');
		await expect(rowOf(docs).getByRole('status')).toHaveCount(0);
		await expect(chevronOf(docs).locator('svg')).toBeVisible();

		const hidden = t.getByRole('treeitem', { name: 'deployment.md', includeHidden: true });
		const frames = await record(
			collapseOf(docs),
			(el) => el.getBoundingClientRect().height,
			() => expect(hidden).toHaveCount(1),
			300
		);
		expect(
			frames.filter((f) => f.value > 0.5).map((f) => Math.round(f.t)),
			'frames with rows under the closed folder'
		).toEqual([]);
		// Role queries in Playwright's WebKit do not see content-visibility: hidden.
		const rendered = await hidden.evaluateAll(
			(els) => els.filter((el) => el.checkVisibility()).length
		);
		expect(rendered, 'rows that show under the closed folder').toBe(0);
		await expect(docs).toHaveAttribute('aria-expanded', 'false');
		await expect(docs).toBeFocused();

		await page.keyboard.press('ArrowRight');
		await expect(item(t, 'deployment.md')).toBeVisible();
		await expect(docs).not.toHaveAttribute('aria-busy', 'true');
	});

	test('focus stays on a folder while it loads and when its children arrive', async ({ page }) => {
		const t = files(page);
		const assets = item(t, 'assets');
		await clickRow(page, assets);
		await expect(assets).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect(assets).toHaveAttribute('aria-busy', 'true');
		await expect(assets).toBeFocused();
		await expect(item(t, 'logo.svg')).toBeVisible();
		await expect(assets).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(item(t, 'fonts')).toBeFocused();
	});
});

test.describe('look and layout', () => {
	test('each level indents by the same step', async ({ page }) => {
		const t = runs(page);
		const xs: number[] = [];
		for (const name of ['Release 2.4.0', 'Test', 'Integration tests', 'Database suite']) {
			xs.push((await rect(contentOf(item(t, name)))).x);
		}
		const steps = xs.slice(1).map((x, i) => x - xs[i]);
		expect(steps[0]).toBeGreaterThan(0);
		for (const step of steps) expect(step).toBeCloseTo(steps[0], 0);
	});

	test('selected and hovered rows have their own fill; the chevron turns when open', async ({
		page
	}) => {
		const t = runs(page);
		const fill = (it: Locator) => rowOf(it).evaluate((el) => getComputedStyle(el).backgroundColor);
		await page.locator('h1').hover();
		const plain = await fill(item(t, 'Lint'));
		expect(await fill(item(t, 'Integration tests'))).not.toBe(plain);
		await rowOf(item(t, 'Lint')).hover();
		await expect.poll(() => fill(item(t, 'Lint'))).not.toBe(plain);

		const turn = (it: Locator) =>
			chevronOf(it).evaluate((el) => {
				const parts = [el, ...el.querySelectorAll('*')].map((n) => {
					const s = getComputedStyle(n);
					return `${s.transform}|${s.rotate}`;
				});
				return parts.join(';');
			});
		const closed = await turn(item(t, 'Build'));
		const opened = await turn(item(t, 'Test'));
		expect(opened).not.toBe(closed);
		await chevronOf(item(t, 'Build')).click();
		await expect.poll(() => turn(item(t, 'Build'))).toBe(opened);
	});

	test('a row focused from the keyboard shows a focus ring', async ({ page }) => {
		const t = teams(page);
		const platform = item(t, 'Platform');
		const rest = [await ring(platform), await ring(rowOf(platform))];
		await item(runs(page), 'Integration tests').focus();
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect(platform).toBeFocused();
		const focused = [await ring(platform), await ring(rowOf(platform))];
		expect(focused).not.toEqual(rest);
	});

	test('selecting a row moves no row', async ({ page }) => {
		const t = settings(page);
		const section = page.getByRole('region', { name: 'Settings sections' });
		const rows = t.locator('[data-slot="tree-row"]:visible');
		const before = await boxesIn(rows, section);
		await clickRow(page, item(t, 'Density'));
		await expect(item(t, 'Density')).toHaveAttribute('aria-selected', 'true');
		expect(await boxesIn(rows, section)).toEqual(before);
		await rowOf(item(t, 'Notifications')).hover();
		expect(await boxesIn(rows, section)).toEqual(before);
	});

	test(
		'opening animates the height to the full group, and closing puts rows back',
		{ tag: '@motion' },
		async ({ page }) => {
			const t = runs(page);
			const section = page.getByRole('region', { name: 'Runs with status and a row menu' });
			const lint = rowOf(item(t, 'Lint'));
			const [lintBefore] = await boxesIn(lint, section);
			const panel = await tokenDuration(page, '--palta-duration-panel');
			const frames = await record(
				collapseOf(item(t, 'Build')),
				(el) => el.getBoundingClientRect().height,
				() => click(chevronOf(item(t, 'Build'))),
				panel * 2 + 100
			);
			const children = await boxes(item(t, 'Build').getByRole('treeitem'));
			const full = children.reduce((sum, b) => sum + b.height, 0);
			const end = frames.at(-1)!.value;
			expect(end).toBeGreaterThanOrEqual(full - 1);
			const heights = frames.map((f) => f.value);
			expect(between(heights, 0, end).length, 'frames between').toBeGreaterThan(1);
			const [lintOpen] = await boxesIn(lint, section);
			expect(lintOpen.y - lintBefore.y).toBeCloseTo(end, 0);

			await chevronOf(item(t, 'Build')).click();
			await expect.poll(async () => (await boxesIn(lint, section))[0]).toEqual(lintBefore);
		}
	);

	test('under reduced motion rows open and close at once', { tag: '@motion' }, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const t = runs(page);
		for (const action of ['open', 'close']) {
			const frames = await record(
				collapseOf(item(t, 'Build')),
				(el) => el.getBoundingClientRect().height,
				() => click(chevronOf(item(t, 'Build'))),
				300
			);
			const heights = frames.map((f) => f.value);
			const [start, end] = [heights[0], heights.at(-1)!];
			expect(Math.abs(end - start), action).toBeGreaterThan(40);
			expect(
				heights.filter((h) => Math.abs(h - start) > 1 && Math.abs(h - end) > 1),
				action
			).toEqual([]);
		}
	});
});

test.describe('touch', () => {
	test('taps select rows and toggle chevrons', { tag: '@touch' }, async ({ page }) => {
		const t = settings(page);
		const security = item(t, 'Security');
		await contentOf(security).scrollIntoViewIfNeeded();
		let b = await rect(contentOf(security));
		await page.touchscreen.tap(b.x + 4, b.y + b.height / 2);
		await expect(security).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByRole('heading', { name: 'Security', level: 3 })).toBeVisible();

		const general = item(t, 'General');
		b = await rect(chevronOf(general));
		await page.touchscreen.tap(center(b).x, center(b).y);
		await expect(general).toHaveAttribute('aria-expanded', 'true');
		await expect(general).toHaveAttribute('aria-selected', 'false');
	});

	test('row controls show without hover', { tag: '@touch' }, async ({ page }) => {
		const t = runs(page);
		await t.scrollIntoViewIfNeeded();
		await expect.poll(() => shown(t.getByRole('button', { name: 'Actions for Build' }))).toBe(1);
	});

	test(
		"the point 1px inside the bottom of a row, above the next row's button, is the row's",
		{ tag: '@touch' },
		async ({ page }) => {
			const t = runs(page);
			const above = item(t, 'Queue suite');
			const button = t.getByRole('button', { name: 'Actions for Deploy', exact: true });
			await button.scrollIntoViewIfNeeded();
			const row = await rect(rowOf(above));
			const p = { x: center(await rect(button)).x, y: row.y + row.height - 1 };

			expect(await hitAt(above, p), 'the row above').toBe(true);
			expect(await hitAt(button, p), "the next row's button").toBe(false);
		}
	);

	test('compact rows are as tall as comfortable ones', { tag: '@touch' }, async ({ page }) => {
		const rowH = await pixels(page, '--palta-row-h');
		for (const b of await boxes(teams(page).locator('[data-slot="tree-row"]:visible'))) {
			expect(b.height).toBeGreaterThanOrEqual(rowH);
		}
	});
});
