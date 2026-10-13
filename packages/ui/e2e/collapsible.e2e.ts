import { expect, test, type Locator, type Page } from '@playwright/test';
import { example, open } from './gallery.js';

const network = (page: Page) =>
	example(page, 'Section with a header row').getByRole('button', { name: /^Network/ });

async function contentOf(trigger: Locator) {
	const id = await trigger.getAttribute('aria-controls');
	if (!id) throw new Error('the trigger controls nothing');
	return trigger.page().locator(`[id="${id}"]`);
}

/** Closed content stays in the DOM, hidden until found, and takes no space. */
async function expectClosed(content: Locator) {
	await expect(content).toHaveAttribute('hidden', 'until-found');
	await expect.poll(() => content.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);
}

const top = (target: Locator) => target.evaluate((el) => el.getBoundingClientRect().top);

async function handleOf(target: Locator) {
	const handle = await target.elementHandle();
	if (!handle) throw new Error('the element is not in the page');
	return handle;
}

/**
 * Clicks the trigger in the page and measures the content's height and the top of `below` on
 * every frame until the content has stopped animating for 10 frames.
 */
async function toggleAndSample(trigger: Locator, content: Locator, below: Locator) {
	const parts = [await handleOf(content), await handleOf(below)] as const;
	return trigger.evaluate(
		(button, [content, below]) =>
			new Promise<{ heights: number[]; tops: number[]; animated: boolean }>((resolve) => {
				const heights: number[] = [];
				const tops: number[] = [];
				let animated = false;
				let still = 0;
				const sample = () => {
					heights.push(content.getBoundingClientRect().height);
					tops.push(below.getBoundingClientRect().top);
					if (content.hasAttribute('data-animating')) {
						animated = true;
						still = 0;
					} else {
						still++;
					}
					if (still >= 10 || heights.length >= 600) resolve({ heights, tops, animated });
					else requestAnimationFrame(sample);
				};
				(button as HTMLElement).click();
				requestAnimationFrame(sample);
			}),
		parts
	);
}

const settled = (values: number[], count = 10) => values.slice(-count);

test.describe('pointer and keyboard', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/collapsible');
	});

	test('a click opens and closes the content', async ({ page }) => {
		const trigger = network(page);
		const content = await contentOf(trigger);
		const eth0 = example(page, 'Section with a header row').getByText('eth0');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(content);

		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(eth0).toBeVisible();
		await expect(content).toHaveAttribute('data-state', 'open');

		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(content);
	});

	test('Enter and Space open and close the content', async ({ page }) => {
		const trigger = network(page);
		const content = await contentOf(trigger);
		const eth0 = example(page, 'Section with a header row').getByText('eth0');
		await trigger.focus();
		await page.keyboard.press('Enter');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(eth0).toBeVisible();
		await page.keyboard.press('Space');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(content);
		await page.keyboard.press('Space');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	});

	test('a Button from the child snippet opens and closes the content', async ({ page }) => {
		const region = example(page, 'Button as the trigger');
		const trigger = region.getByRole('button', { name: 'Advanced options' });
		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(region.getByText('Restart policy')).toBeVisible();
		await page.keyboard.press('Enter');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expectClosed(await contentOf(trigger));
	});

	test('a disabled collapsible keeps its state', async ({ page }) => {
		const region = example(page, 'Disabled');
		const trigger = region.getByRole('button', { name: /^Firewall rules/ });
		await expect(trigger).toBeDisabled();
		await trigger.click({ force: true });
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		const content = region.locator('[data-slot="collapsible-content"]');
		await expect(content).toHaveAttribute('hidden');
		expect(await content.evaluate((el) => el.getBoundingClientRect().height)).toBe(0);
	});
});

test.describe('layout', () => {
	test(
		'opening and closing move the content below by the content height and then hold',
		{ tag: '@motion' },
		async ({ page }) => {
			await open(page, '/collapsible');
			const trigger = network(page);
			const content = await contentOf(trigger);
			const below = page.getByRole('heading', { name: 'Grouped list' });
			const rest = await top(below);

			const opening = await toggleAndSample(trigger, content, below);
			expect(opening.animated).toBe(true);
			const height = opening.heights.at(-1) ?? 0;
			expect(height).toBeGreaterThan(20);
			// The height grows from 0 without a frame at full height first, and never passes its end.
			expect(opening.heights[0]).toBeLessThan(height);
			opening.heights.forEach((h, i) => {
				expect(h, `frame ${i}`).toBeGreaterThanOrEqual((opening.heights[i - 1] ?? 0) - 0.5);
				expect(h, `frame ${i}`).toBeLessThanOrEqual(height + 0.5);
			});
			for (const t of settled(opening.tops)) expect(t).toBeCloseTo(rest + height, 0);

			const closing = await toggleAndSample(trigger, content, below);
			expect(closing.animated).toBe(true);
			closing.heights.forEach((h, i) => {
				expect(h, `frame ${i}`).toBeLessThanOrEqual((closing.heights[i - 1] ?? height) + 0.5);
			});
			for (const t of settled(closing.tops)) expect(t).toBe(rest);
		}
	);

	test('content open on the first render shows without the animation', async ({ page }) => {
		await page.addInitScript(() => {
			const seen: string[] = [];
			(window as Window & { animating?: string[] }).animating = seen;
			new MutationObserver((records) => {
				for (const record of records) {
					const el = record.target as Element;
					if (el.hasAttribute('data-animating')) seen.push(el.textContent?.slice(0, 40) ?? '');
				}
			}).observe(document, {
				attributes: true,
				attributeFilter: ['data-animating'],
				subtree: true
			});
		});
		await open(page, '/collapsible');
		const region = example(page, 'Grouped list');
		await expect(region.getByRole('button', { name: /src/ })).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		await expect(region.getByText('main.ts')).toBeVisible();
		expect(
			await page.evaluate(() => (window as Window & { animating?: string[] }).animating)
		).toEqual([]);
	});

	test('duration sets the length of the height animation', { tag: '@motion' }, async ({ page }) => {
		await open(page, '/collapsible');
		const trigger = example(page, 'Timing').getByRole('button', { name: /^600 ms/ });
		const content = await contentOf(trigger);
		const ms = await trigger.evaluate(
			(button, content) =>
				new Promise<number>((resolve) => {
					let start = 0;
					new MutationObserver(() => {
						if (content.hasAttribute('data-animating')) start ||= performance.now();
						else if (start) resolve(performance.now() - start);
					}).observe(content, { attributes: true, attributeFilter: ['data-animating'] });
					(button as HTMLElement).click();
				}),
			await handleOf(content)
		);
		expect(ms).toBeGreaterThan(500);
		expect(ms).toBeLessThan(800);
	});
});

test.describe('page search', () => {
	/**
	 * Navigates the page to a text fragment with one directive per text. The browser matches each
	 * text as page search does: a match inside `hidden="until-found"` fires `beforematch` on the
	 * hidden element, then the browser shows it and scrolls to the first match.
	 */
	const search = (page: Page, ...texts: string[]) =>
		page.goto(`/collapsible#:~:${texts.map((t) => `text=${encodeURIComponent(t)}`).join('&')}`);

	test('a match opens closed content at once, and skips a disabled collapsible', async ({
		page
	}) => {
		await open(page, '/collapsible');
		const region = example(page, 'Long text that page search can open');
		const trigger = region.getByRole('button', { name: 'Maintenance window' });
		const content = await contentOf(trigger);
		const disabled = example(page, 'Disabled');
		await expectClosed(content);
		await content.evaluate((el: HTMLElement & { animated?: boolean }) => {
			el.animated = false;
			new MutationObserver(() => {
				if (el.hasAttribute('data-animating')) el.animated = true;
			}).observe(el, { attributes: true, attributeFilter: ['data-animating'] });
		});

		// Both texts go in one navigation, so the open below shows the disabled text was searched too.
		await search(page, 'ports 22 and 443', 'rolls back to that snapshot');

		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(content).not.toHaveAttribute('hidden');
		await expect(region.getByText(/rolls back to that snapshot/)).toBeVisible();
		expect(await content.evaluate((el: HTMLElement & { animated?: boolean }) => el.animated)).toBe(
			false
		);

		await expect(disabled.getByRole('button', { name: /^Firewall rules/ })).toHaveAttribute(
			'aria-expanded',
			'false'
		);
		await expect(disabled.locator('[data-slot="collapsible-content"]')).toHaveAttribute('hidden');
		await expect(disabled.getByText(/ports 22 and 443/)).toBeHidden();
	});
});

test.describe('reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('the content opens and closes at once', { tag: '@motion' }, async ({ page }) => {
		await open(page, '/collapsible');
		const trigger = network(page);
		const content = await contentOf(trigger);
		const below = page.getByRole('heading', { name: 'Grouped list' });
		const rest = await top(below);

		const opening = await toggleAndSample(trigger, content, below);
		const height = opening.heights.at(-1) ?? 0;
		expect(height).toBeGreaterThan(20);
		expect(opening.animated).toBe(false);
		for (const t of opening.tops) expect(t).toBeCloseTo(rest + height, 0);

		const closing = await toggleAndSample(trigger, content, below);
		expect(closing.animated).toBe(false);
		for (const t of closing.tops) expect(t).toBe(rest);
	});
});
