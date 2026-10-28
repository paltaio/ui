import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { open, pageFits, serverRendered } from './gallery.js';

/** The gallery pages, read from the route list the gallery's navigation is built from. */
const pages = [
	...readFileSync(new URL('../src/routes/pages.ts', import.meta.url), 'utf8').matchAll(
		/^\t'(\/[\w-]*)': \{ label: '([^']+)'/gm
	)
].map(([, path, label]) => ({ path, label }));

/** Collects console errors, uncaught exceptions, and requests that fail or answer with an error. */
function watch(page: Page) {
	const problems: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') problems.push(`console: ${message.text()}`);
	});
	page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
	page.on('requestfailed', (request) =>
		problems.push(`failed: ${request.url()} ${request.failure()?.errorText ?? ''}`)
	);
	page.on('response', (response) => {
		if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
	});
	return problems;
}

test('the route list parses into pages, the home page among them', () => {
	expect(pages.length).toBeGreaterThan(0);
	expect(pages.map(({ path }) => path)).toContain('/');
});

const simple = ['/button', '/badge', '/kbd', '/separator', '/spinner', '/icons', '/format'];

for (const width of [1280, 390]) {
	test.describe(`at ${width}px`, () => {
		test.use({ viewport: { width, height: 844 } });

		for (const { path, label } of pages) {
			const errors = width === 1280 ? 'renders without errors and ' : '';
			test(`${label} ${errors}fits the window's width`, async ({ page }) => {
				const problems = width === 1280 ? watch(page) : null;
				await open(page, path);
				if (problems) {
					await expect(page.locator('main h1')).toBeVisible();
					await expect(page.getByRole('link', { name: label, exact: true })).toHaveAttribute(
						'aria-current',
						'page'
					);
					expect(problems).toEqual([]);
				}
				expect(await pageFits(page)).toBe(true);
			});

			test(`${label} fits the window's width before it hydrates`, async ({ page }) => {
				await serverRendered(page, path);
				expect(await pageFits(page)).toBe(true);
			});
		}

		for (const path of simple) {
			test(`${path} shows its examples without overflow`, async ({ page }) => {
				await open(page, path);
				const main = page.locator('main');
				const sections = main.locator('section');
				const count = await sections.count();
				if (path === '/icons') {
					expect(await main.locator('li').count()).toBeGreaterThan(20);
				} else {
					expect(count).toBeGreaterThan(2);
				}

				for (let i = 0; i < count; i++) {
					const section = sections.nth(i);
					await expect(section.getByRole('heading', { level: 2 })).toBeVisible();
					const shown = await section.evaluate((el) => {
						const stage = el.querySelector(':scope > h2 + *');
						if (!stage) return 0;
						return [...stage.children].filter((child) => {
							const r = child.getBoundingClientRect();
							return r.width > 0 && r.height > 0;
						}).length;
					});
					expect(shown, `example ${i + 1}`).toBeGreaterThan(0);
				}

				const outside = await main.evaluate((main) => {
					const area = main.getBoundingClientRect();
					const style = getComputedStyle(main);
					const left = area.left + parseFloat(style.paddingLeft);
					const right = area.right - parseFloat(style.paddingRight);
					const out: string[] = [];
					/** The part of the element's box that its clipping ancestors in main leave visible. */
					const visible = (el: Element) => {
						const r = el.getBoundingClientRect();
						let [l, t, rt, b] = [r.left, r.top, r.right, r.bottom];
						for (let a = el.parentElement; a && a !== main; a = a.parentElement) {
							if (getComputedStyle(a).overflowX === 'visible') continue;
							const c = a.getBoundingClientRect();
							[l, t, rt, b] = [
								Math.max(l, c.left),
								Math.max(t, c.top),
								Math.min(rt, c.right),
								Math.min(b, c.bottom)
							];
						}
						return { left: l, right: rt, width: rt - l, height: b - t };
					};
					for (const el of main.querySelectorAll('*')) {
						if (!el.checkVisibility()) continue;
						const r = visible(el);
						if (r.width <= 0 || r.height <= 0) continue;
						const stage = el.closest('section > h2 + *');
						const s = stage?.getBoundingClientRect();
						const inside = s
							? r.left >= s.left - 0.5 && r.right <= s.right + 0.5
							: r.left >= left - 0.5 && r.right <= right + 0.5;
						if (!inside) {
							const name = `${el.tagName.toLowerCase()}.${el.getAttribute('class')?.split(' ')[0] ?? ''}`;
							const bound = s ? [s.left, s.right] : [left, right];
							out.push(
								`${name} "${(el.textContent ?? '').trim().slice(0, 20)}" at ${Math.round(r.left)}..${Math.round(r.right)}, inside ${bound.map(Math.round).join('..')}`
							);
						}
					}
					return out;
				});
				expect(outside).toEqual([]);
				expect(await pageFits(page)).toBe(true);
			});
		}
	});
}
