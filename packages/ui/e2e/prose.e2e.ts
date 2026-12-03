import { expect, test, type Locator, type Page } from '@playwright/test';
import { overflows } from './dom.js';
import { example, open, pageFits } from './gallery.js';
import { rect } from './geometry.js';

const answer = (page: Page) => example(page, 'A chat answer').locator('[data-slot="prose"]');

/**
 * The elements in the root that reach past its width, as `tag left..right`. The content of tables
 * and pres, which scroll, is left out.
 */
const staysInColumn = (root: Locator) =>
	root.evaluate((root) => {
		const box = root.getBoundingClientRect();
		const out: string[] = [];
		for (const el of root.querySelectorAll('*')) {
			if (el.closest('table, pre') && !el.matches('table, pre')) continue;
			const r = el.getBoundingClientRect();
			if (r.width === 0 && r.height === 0) continue;
			if (r.left < box.left - 0.5 || r.right > box.right + 0.5) {
				out.push(`${el.tagName.toLowerCase()} ${Math.round(r.left)}..${Math.round(r.right)}`);
			}
		}
		return out;
	});

test.describe('narrow column', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('a table wider than the column scrolls inside its own box, from the keyboard too', async ({
		page
	}) => {
		await open(page, '/prose');
		const prose = answer(page);
		const table = prose.getByRole('table');
		expect(await overflows(table)).toBe(true);
		expect(await staysInColumn(prose)).toEqual([]);
		expect(await pageFits(page)).toBe(true);

		await expect(table).toHaveAttribute('tabindex', '0');
		await table.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	});

	test('squeezed cells keep 6em and header text stays on one line', async ({ page }) => {
		await open(page, '/prose');
		const cells = await answer(page)
			.getByRole('table')
			.evaluate((table) =>
				[...table.querySelectorAll('th, td')].map((cell) => {
					const style = getComputedStyle(cell);
					const range = document.createRange();
					range.selectNodeContents(cell);
					return {
						head: cell.tagName === 'TH',
						width: cell.getBoundingClientRect().width,
						em: parseFloat(style.fontSize),
						lines: range.getClientRects().length
					};
				})
			);
		for (const cell of cells) {
			expect(cell.width).toBeGreaterThanOrEqual(cell.em * 6 - 0.5);
			if (cell.head) expect(cell.lines).toBe(1);
		}
	});

	test('nothing in the answers widens the page', async ({ page }) => {
		await open(page, '/prose');
		expect(await staysInColumn(answer(page))).toEqual([]);
		expect(await staysInColumn(example(page, 'Small').locator('[data-slot="prose"]'))).toEqual([]);
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('scrolling blocks', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/prose');
	});

	test('a wide table that streams into the answer joins the tab order', async ({ page }) => {
		const prose = answer(page);
		await prose.evaluate((root) => {
			const table = document.createElement('table');
			const row = (cell: string) =>
				`<tr>${Array.from({ length: 14 }, (_, i) => `<${cell}>Column ${i + 1}</${cell}>`).join('')}</tr>`;
			table.innerHTML = `<thead>${row('th')}</thead><tbody>${row('td')}</tbody>`;
			table.dataset.streamed = '';
			root.append(table);
		});
		const table = prose.locator('table[data-streamed]');
		expect(await overflows(table)).toBe(true);
		await expect(table).toHaveAttribute('tabindex', '0');
		expect(await pageFits(page)).toBe(true);
	});

	test('a bare pre looks like a CodeBlock and scrolls its long line from the keyboard', async ({
		page
	}) => {
		const pre = example(page, 'Small').locator('[data-slot="prose"] pre');
		expect(await overflows(pre)).toBe(true);
		await expect(pre).toHaveAttribute('tabindex', '0');
		await pre.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => pre.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

		const look = (target: Locator) =>
			target.evaluate((el) => {
				const style = getComputedStyle(el);
				const code = el.querySelector('code') ?? el;
				return {
					background: style.backgroundColor,
					radius: style.borderTopLeftRadius,
					font: getComputedStyle(code).fontFamily,
					color: getComputedStyle(code).color
				};
			});
		const codeBlock = page.locator('[data-slot="code-block"]').first();
		const bare = await look(pre);
		const styled = await look(codeBlock);
		expect(bare.background).toBe(styled.background);
		expect(bare.radius).toBe(styled.radius);
		expect(bare.font).toBe(
			await codeBlock
				.locator('[data-slot="code-block-code"]')
				.evaluate((el) => getComputedStyle(el).fontFamily)
		);
	});
});

/**
 * Makes `chunks` changes in the page, waits two frames after each, and resolves to what `report`
 * returns after each change. `change` and `report` run in the page, so they can only use their
 * arguments and browser globals.
 */
const stream = (
	root: Locator,
	chunks: number,
	change: (root: Element, index: number) => void,
	report: (root: Element) => unknown = () => null
) =>
	root.evaluate(
		async (root, { chunks, change, report }) => {
			const changeFn = new Function(`return (${change})`)() as (
				root: Element,
				index: number
			) => void;
			const reportFn = new Function(`return (${report})`)() as (root: Element) => unknown;
			const frame = () => new Promise(requestAnimationFrame);
			const out = [];
			for (let index = 0; index < chunks; index++) {
				changeFn(root, index);
				await frame();
				await frame();
				out.push(reportFn(root));
			}
			return out;
		},
		{ chunks, change: change.toString(), report: report.toString() }
	) as Promise<unknown[]>;

test.describe('streaming', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test.beforeEach(async ({ page }) => {
		await open(page, '/prose');
	});

	test('focus on a table or a code block stays while the answer streams on after it', async ({
		page
	}) => {
		const prose = answer(page);
		const table = prose.getByRole('table');
		const code = prose.getByRole('region', { name: 'sh code' });
		await prose.evaluate((root) => root.append(document.createElement('p')));
		const more = (root: Element, index: number) => {
			const last = root.lastElementChild as HTMLElement;
			if (index % 2 === 0) last.append(' and on');
			else (last.lastChild as Text).data += ' and on';
		};

		await prose.getByRole('heading', { name: 'Recent runs' }).click();
		await page.keyboard.press('Tab');
		await expect(table).toBeFocused();
		await stream(prose, 4, more);
		await expect(table).toBeFocused();
		await expect(table).toHaveAttribute('tabindex', '0');
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

		await prose.getByText(/^Check that the snapshot/).click({ position: { x: 4, y: 4 } });
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect(code).toBeFocused();
		await stream(prose, 4, more);
		await expect(code).toBeFocused();
		await expect(code).toHaveAttribute('tabindex', '0');
		await page.keyboard.press('ArrowRight');
		await expect.poll(() => code.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
	});
});

test.describe('document size', () => {
	test('a documentation page is 544px wide and lines up with its example title, and at 390 wide fills the column without widening the page', async ({
		page
	}) => {
		const title = 'A documentation page';
		const prose = example(page, title).locator('[data-slot="prose"]');
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/prose');
		await expect(prose).toBeVisible();
		const heading = await rect(
			example(page, title).getByRole('heading', { name: title, exact: true })
		);
		const root = await rect(prose);
		expect(root.width).toBeCloseTo(544, 1);
		expect(Math.abs(root.x - heading.x)).toBeLessThanOrEqual(0.5);
		expect((await rect(prose.getByRole('table'))).width).toBeLessThanOrEqual(root.width + 0.5);
		expect(await pageFits(page)).toBe(true);

		await page.setViewportSize({ width: 390, height: 844 });
		const [width, column] = await prose.evaluate((el) => [
			el.getBoundingClientRect().width,
			el.parentElement?.getBoundingClientRect().width ?? 0
		]);
		expect(width).toBeLessThan(544);
		expect(Math.abs(width - column)).toBeLessThanOrEqual(0.5);
		expect(await staysInColumn(prose)).toEqual([]);
		expect(await pageFits(page)).toBe(true);
	});
});
