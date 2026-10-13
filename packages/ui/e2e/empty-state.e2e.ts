import { expect, test, type Locator } from '@playwright/test';
import { example, open, pageFits } from './gallery.js';

const stateWith = (scope: Locator, title: string) =>
	scope.locator('[data-slot="empty-state"]').filter({
		has: scope.page().locator('[data-slot="empty-state-title"]', { hasText: title })
	});

test.beforeEach(async ({ page }) => {
	await open(page, '/empty-state');
});

test('a main area shows the title, the body, and the action, centered, with no heading or role', async ({
	page
}) => {
	const region = example(page, 'Main area');
	const state = stateWith(region, 'No sessions yet');
	await expect(state).toBeVisible();
	await expect(state.getByText('Start one from a project, or press New session.')).toBeVisible();
	await expect(state.getByRole('button', { name: 'New session' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'No sessions yet' })).toHaveCount(0);
	await expect(state).not.toHaveAttribute('role');
	await expect(state).not.toHaveAttribute('aria-live');
	await expect(state.locator(':scope > [data-slot="icon"]')).toHaveAttribute('aria-hidden', 'true');

	const offset = await state.evaluate((el) => {
		const area = el.parentElement?.getBoundingClientRect();
		const r = el.getBoundingClientRect();
		return area ? Math.abs(r.left + r.width / 2 - (area.left + area.width / 2)) : Infinity;
	});
	expect(offset).toBeLessThanOrEqual(1);
});

test('a filter with no match repeats the query, and Clear search brings the rows back', async ({
	page
}) => {
	const region = example(page, 'No match in a table');
	const table = region.getByRole('table', { name: 'Hosts' });
	const status = region.getByRole('status');
	const state = stateWith(table, 'No hosts match "gpu"');
	await expect(state).toBeVisible();
	await expect(status).toHaveText('0 hosts');
	await expect(
		table.getByRole('cell').filter({ has: page.locator('[data-slot="empty-state"]') })
	).toHaveAttribute('colspan', '3');

	await state.getByRole('button', { name: 'Clear search' }).click();
	await expect(table.locator('tbody tr')).toHaveCount(4);
	await expect(status).toHaveText('4 hosts');
	await expect(table.locator('[data-slot="empty-state"]')).toHaveCount(0);

	await region.getByRole('searchbox', { name: 'Search hosts' }).fill('web');
	await expect(status).toHaveText('2 hosts');
});

test.describe('narrow screen', () => {
	test.use({ viewport: { width: 390, height: 844 } });

	test('a long query with no spaces wraps inside the table', async ({ page }) => {
		const region = example(page, 'No match in a table');
		const query = 'nothing-matches-this-very-long-host-name-without-any-spaces-0123456789';
		await region.getByRole('searchbox', { name: 'Search hosts' }).fill(query);
		const state = stateWith(region, query);
		await expect(state).toBeVisible();
		const title = state.locator('[data-slot="empty-state-title"]');
		expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		const container = region
			.getByRole('table', { name: 'Hosts' })
			.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');
		expect(await container.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
		expect(await pageFits(page)).toBe(true);
	});

	test('every example fits the screen', async ({ page }) => {
		const states = page.locator('main [data-slot="empty-state"]');
		for (const state of await states.all()) {
			if (!(await state.isVisible())) continue;
			const inside = await state.evaluate((el) => {
				const r = el.getBoundingClientRect();
				return r.left >= -0.5 && r.right <= innerWidth + 0.5;
			});
			expect(inside).toBe(true);
		}
		expect(await pageFits(page)).toBe(true);
	});
});

test('in a sidebar group the small state lines up with the row labels and fades with the sidebar', async ({
	page
}) => {
	const region = example(page, 'Small, in a sidebar group');
	const waiting = region.getByRole('group', { name: 'Waiting' });
	const state = stateWith(waiting, 'Nothing waits on you');
	await expect(state).toHaveAttribute('data-size', 'sm');

	const textStart = (target: Locator) =>
		target.evaluate((el) => {
			const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
				acceptNode: (node) =>
					node.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
			});
			const text = walker.nextNode();
			if (!text) throw new Error('no text');
			const range = document.createRange();
			range.selectNodeContents(text);
			return range.getBoundingClientRect().left;
		});
	const title = state.locator('[data-slot="empty-state-title"]');
	const row = region.getByRole('link', { name: 'Fix the flaky login test' });
	expect(Math.abs((await textStart(title)) - (await textStart(row)))).toBeLessThanOrEqual(1);

	const sizes = await page.evaluate(() => {
		const size = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).fontSize) : 0);
		const [sm, md] = ['sm', 'md'].map((s) =>
			document.querySelector(
				`[data-slot="empty-state"][data-size="${s}"] [data-slot="empty-state-title"]`
			)
		);
		return { sm: size(sm), md: size(md) };
	});
	expect(sizes.sm).toBeLessThan(sizes.md);

	await region.getByRole('button', { name: 'Toggle sidebar' }).first().click();
	await expect.poll(() => state.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
});

test('in a tree the empty folder offers an upload', async ({ page }) => {
	const region = example(page, 'Small, in a tree and a panel');
	const folder = region.getByRole('treeitem', { name: 'assets' });
	await expect(folder).toHaveAttribute('aria-expanded', 'true');
	const state = stateWith(region, 'Empty folder');
	await expect(state).toBeVisible();
	await expect(state.getByRole('button', { name: 'Upload' })).toBeVisible();
	await expect(state).toHaveAttribute('data-size', 'sm');
});

test('a failure says what did not load and offers to try again', async ({ page }) => {
	const state = stateWith(example(page, 'Load failure'), 'This list did not load');
	await expect(state.getByText('Check the connection, then try again.')).toBeVisible();
	await expect(state.getByRole('button', { name: 'Try again' })).toBeVisible();
	await expect(
		stateWith(example(page, 'Nothing waiting'), 'Nothing waits on you').getByRole('button')
	).toHaveCount(0);
});
