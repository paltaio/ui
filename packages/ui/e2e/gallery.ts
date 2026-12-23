import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/** The gallery pages, read from the route list the gallery's navigation is built from. */
export const pages = [
	...readFileSync(new URL('../src/routes/pages.ts', import.meta.url), 'utf8').matchAll(
		/^\t'(\/[\w-]*)': \{ label: '([^']+)'/gm
	)
].map(([, path, label]) => ({ path, label }));

/**
 * Opens a gallery page once it is hydrated, its fonts are in, and initial observers have run. A
 * `theme` is saved as the gallery's appearance before the page loads, so the page paints in it
 * from the start, and the page must open in it.
 */
export async function open(page: Page, path: string, { theme }: { theme?: string } = {}) {
	if (theme) {
		await page.addInitScript(
			(theme) => localStorage.setItem('palta-ui.gallery.appearance', JSON.stringify({ theme })),
			theme
		);
	}
	await page.goto(path, { waitUntil: 'networkidle' });
	await expect(page.locator('html')).toHaveAttribute('data-hydrated', { timeout: 15_000 });
	await page.evaluate(() => document.fonts.ready.then(() => undefined));
	// Runs after mount ResizeObservers and IntersectionObservers in the same rendering pass without
	// using requestAnimationFrame, which a paused page.clock freezes.
	await page.evaluate(
		() =>
			new Promise<void>((resolve) => {
				const observer = new IntersectionObserver(() => {
					observer.disconnect();
					resolve();
				});
				observer.observe(document.documentElement);
			})
	);
	if (theme) await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

/**
 * The page as the server rendered it, before it hydrates: the app's scripts are held until
 * `release` is called, or for good.
 */
export async function serverRendered(page: Page, path: string) {
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	let scripts = 0;
	await page.route('**/_app/**/*.js', async (route) => {
		scripts++;
		await held;
		await route.continue();
	});
	await page.goto(path, { waitUntil: 'domcontentloaded' });
	// WebKit can hold `document.fonts.ready` and animation frames until the load event, which the
	// held scripts keep back, so this polls on a timer.
	await page.waitForFunction(
		() =>
			[...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].every(
				(link) => link.sheet
			) && [...document.fonts].every((font) => font.status !== 'loading'),
		undefined,
		{ polling: 100 }
	);
	expect(scripts).toBeGreaterThan(0);
	return release;
}

/** The example section of a gallery page with this title. */
export const example = (page: Page, title: string) =>
	page.getByRole('region', { name: title, exact: true });

/** The root of the gallery's own Sidebar, which holds every page. */
export const galleryRoot = (page: Page) => page.locator('[data-slot="sidebar-root"]').first();

/** Moves focus out of the examples with a click on the page heading. */
export async function blur(page: Page) {
	await page.locator('h1').click();
}

/**
 * Whether the page fits the window's width, with nothing to scroll sideways: neither the document
 * nor any box around `main` that scrolls, such as the Sidebar inset.
 */
export const pageFits = (page: Page) =>
	page.evaluate(() => {
		if (document.documentElement.scrollWidth > innerWidth) return false;
		for (let el = document.querySelector('main')?.parentElement; el; el = el.parentElement) {
			const scrolls = ['auto', 'scroll'].includes(getComputedStyle(el).overflowX);
			if (scrolls && el.scrollWidth > el.clientWidth) return false;
		}
		return true;
	});
