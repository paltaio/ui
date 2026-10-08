import { createRawSnippet } from 'svelte';
import { expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Layout from './+layout.svelte';
import { pages } from './pages.js';

vi.mock('$app/state', () => ({ page: { url: new URL('http://localhost/button') } }));

const children = createRawSnippet(() => ({ render: () => '<h1>Button</h1>' }));
const nav = () => page.getByRole('navigation', { name: 'Pages' });

test('lists every page with the current one marked, and is a sheet on a narrow screen', async () => {
	const { width, height } = { width: innerWidth, height: innerHeight };
	onTestFinished(() => page.viewport(width, height));

	await page.viewport(1024, 768);
	await render(Layout, { children, data: {}, params: {} });
	await expect.element(nav()).toBeVisible();
	const links = nav().getByRole('link');
	await expect.element(links.nth(pages.length - 1)).toBeVisible();
	expect(links.all()).toHaveLength(pages.length);
	await expect
		.element(nav().getByRole('link', { name: 'Button' }))
		.toHaveAttribute('aria-current', 'page');
	expect(nav().element().querySelectorAll('[aria-current]')).toHaveLength(1);

	await page.viewport(390, 844);
	await expect.element(nav()).not.toBeInTheDocument();
	await page.getByRole('button', { name: 'Toggle sidebar' }).click();
	const sheet = page.getByRole('dialog', { name: 'Pages' });
	await expect.element(sheet).toBeVisible();
	await expect
		.element(sheet.getByRole('link', { name: 'Button' }))
		.toHaveAttribute('aria-current', 'page');
});
