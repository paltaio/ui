import { expect, test, type Page } from '@playwright/test';
import { example, open } from './gallery.js';
import { rect } from './geometry.js';
import { outerScroll } from './motion.js';
import { countMarkOf, labeled, tab, tablist, viewportOf } from './tabs.js';

const narrowList = 'Selected tab in a narrow list';

type SignalsWindow = Window & {
	/** One entry per run, whether Signals was inside the viewport in each frame. */
	__signals?: boolean[][];
};

/**
 * Records whether the Signals tab of the narrow list example lies inside the list's viewport, one
 * value a frame, in a run in `__signals`: 60 frames from the first frame in which the list exists,
 * and 60 more from each change of the Counts switch. Each frame is read at its resize observer
 * step, after layout and the list's own observer, just before paint. An observer created in an
 * animation frame callback reports in that same frame, after the observers created before it.
 */
const recordSignals = (page: Page) =>
	page.addInitScript((title) => {
		const runs: boolean[][] = [];
		(window as SignalsWindow).__signals = runs;
		const section = () =>
			[...document.querySelectorAll('section')].find(
				(node) => node.querySelector('h2')?.textContent?.trim() === title
			);
		const sample = (run: boolean[]) =>
			requestAnimationFrame(() => {
				const list = section()?.querySelector('[role="tablist"]');
				const viewport = list?.closest('[data-slot="scroll-area-viewport"]');
				const signals = [...(list?.querySelectorAll('[role="tab"]') ?? [])].find((node) =>
					node.textContent?.trim().startsWith('Signals')
				);
				if (!viewport || !signals) {
					sample(run);
					return;
				}
				const observer = new ResizeObserver(() => {
					observer.disconnect();
					const v = viewport.getBoundingClientRect();
					const t = signals.getBoundingClientRect();
					run.push(t.left >= v.left - 0.5 && t.right <= v.right + 0.5);
					if (run.length < 60) sample(run);
				});
				observer.observe(signals);
			});
		const start = () => {
			const run: boolean[] = [];
			runs.push(run);
			sample(run);
		};
		start();
		document.addEventListener(
			'change',
			(event) => {
				const target = event.target;
				if (
					target instanceof Element &&
					target.closest('section') === section() &&
					target.closest('label')?.textContent?.trim() === 'Counts'
				) {
					start();
				}
			},
			true
		);
	}, narrowList);

test.describe('scrolling line list', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/tabs');
	});

	test('keys and clicks scroll the reached tab into view; the page stays put', async ({ page }) => {
		const hosts = tablist(page, 'Hosts');
		const viewport = viewportOf(hosts);
		await tab(hosts, 'web-01').click();
		const pageScroll = () => outerScroll(hosts, 1);
		const scroll = await pageScroll();
		const inView = async (name: string) => {
			const v = await rect(viewport);
			const t = await rect(tab(hosts, name));
			return t.x >= v.x - 0.5 && t.x + t.width <= v.x + v.width + 0.5;
		};

		await page.keyboard.press('End');
		await expect(tab(hosts, 'edge-02')).toHaveAttribute('aria-selected', 'true');
		await expect.poll(() => inView('edge-02')).toBe(true);
		await page.keyboard.press('Home');
		await expect.poll(() => inView('web-01')).toBe(true);
		expect(await pageScroll()).toEqual(scroll);

		// api-02 is cut by the edge: click its visible part, where the pointer sees it.
		const v = await rect(viewport);
		const api = await rect(tab(hosts, 'api-02'));
		expect(api.x + api.width).toBeGreaterThan(v.x + v.width);
		await page.mouse.click((api.x + v.x + v.width) / 2, api.y + api.height / 2);
		await expect(tab(hosts, 'api-02')).toHaveAttribute('aria-selected', 'true');
		await expect.poll(() => inView('api-02')).toBe(true);
		expect(await pageScroll()).toEqual(scroll);
	});

	test('the scrollbar is 8px tall and below the labels', async ({ page }) => {
		const hosts = tablist(page, 'Hosts');
		const bar = page
			.locator('[data-slot="scroll-area"]')
			.filter({ has: hosts })
			.locator('[data-slot="scroll-area-scrollbar"]');
		const b = await rect(bar);
		expect(b.height).toBe(8);
		const thumb = await rect(bar.locator('[data-slot="scroll-area-thumb"]'));
		const textBottom = await tab(hosts, 'web-01').evaluate((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			return range.getBoundingClientRect().bottom;
		});
		expect(thumb.y).toBeGreaterThanOrEqual(textBottom - 0.5);
	});
});

test('no frame shows the selected tab cut, as the client renders the page and as counts arrive, 390px wide', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await recordSignals(page);
	// A page rendered on the server paints the list at its start until it hydrates, so the page
	// is opened from the gallery's index, where the client renders it.
	await open(page, '/');
	await page.locator('main').getByRole('link', { name: 'Tabs', exact: true }).click();
	const region = example(page, narrowList);
	await expect(region).toBeVisible();
	const list = region.getByRole('tablist');
	const signals = labeled(list, 'Signals');
	await expect(signals).toHaveAttribute('aria-selected', 'true');
	expect(await viewportOf(list).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
	const run = async (index: number) =>
		(await page.evaluate(() => (window as SignalsWindow).__signals ?? []))[index] ?? [];

	await expect.poll(async () => (await run(0)).length).toBe(60);
	expect(await run(0), 'as the page renders').toEqual(Array(60).fill(true));

	await region.getByRole('switch', { name: 'Counts', exact: true }).click();
	await expect(countMarkOf(signals, 'count-badge')).toBeVisible();
	await expect.poll(async () => (await run(1)).length).toBe(60);
	expect(await run(1), 'as counts arrive').toEqual(Array(60).fill(true));
});
