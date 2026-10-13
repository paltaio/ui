import { expect, test, type Locator, type Page } from '@playwright/test';
import { overflows } from './dom.js';
import { example, open, pageFits } from './gallery.js';

const answer = (page: Page) => example(page, 'A chat answer').locator('[data-slot="prose"]');

/** Whether every element in the root lies within the root's width, apart from those that scroll. */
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

	test('long URLs and words break instead of widening the column', async ({ page }) => {
		await open(page, '/prose');
		const prose = answer(page);
		// A paragraph as a markdown renderer would add it to the answer.
		await prose.evaluate((root) => {
			const p = document.createElement('p');
			const url = `https://backups.example.com/nightly/${'db-primary/2026-10-09/'.repeat(8)}manifest.json`;
			p.append(`See ${url} and ${'x'.repeat(120)} for details.`);
			root.append(p);
		});
		const added = prose.locator('p').last();
		expect(await overflows(added)).toBe(false);
		expect(await staysInColumn(prose)).toEqual([]);
		expect(await pageFits(page)).toBe(true);
	});
});

test.describe('scrolling blocks', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/prose');
	});

	test('a table that fits stays out of the tab order and joins it when it overflows', async ({
		page
	}) => {
		const table = answer(page).getByRole('table');
		expect(await overflows(table)).toBe(false);
		await expect(table).not.toHaveAttribute('tabindex', '0');

		await page.setViewportSize({ width: 390, height: 844 });
		await expect(table).toHaveAttribute('tabindex', '0');
		await page.setViewportSize({ width: 1280, height: 720 });
		await expect(table).not.toHaveAttribute('tabindex', '0');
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

test('links are underlined and show a focus ring from the keyboard', async ({ page }) => {
	await open(page, '/prose');
	const link = answer(page).getByRole('link', { name: 'nightly backup job' });
	const style = () =>
		link.evaluate((el) => {
			const s = getComputedStyle(el);
			return { line: s.textDecorationLine, outline: s.outlineStyle, offset: s.outlineOffset };
		});
	expect((await style()).line).toContain('underline');
	expect((await style()).outline).toBe('none');

	await answer(page)
		.getByText(/^The schedule and the timeout/)
		.click({ position: { x: 4, y: 4 } });
	await page.keyboard.press('Tab');
	await expect(link).toBeFocused();
	const focused = await style();
	expect(focused.outline).not.toBe('none');
	expect(focused.offset).toBe('1px');
});
