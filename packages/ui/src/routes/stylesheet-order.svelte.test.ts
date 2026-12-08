import type { Component } from 'svelte';
import { beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { commands, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { Breadcrumb, TimeField } from '#lib';
import { at } from '#lib/components/shared.test.utils.js';
import { control, forcedColors } from '#lib/components/style.test.utils.js';
import ListRowSelectedHarness from '#lib/components/list-row/ListRowSelectedHarness.test.svelte';
import { expectSameInReverse, rewriteLibrarySheets } from './order.test.utils.js';
import GalleryHarness, { type GalleryPageProps } from './GalleryHarness.test.svelte';
import { pages } from './pages.js';

const appPage = vi.hoisted(() => ({ url: new URL('http://localhost/') }));
vi.mock('$app/state', () => ({ page: appPage }));

// Every gallery page, imported up front, so the stylesheets of every component are in the page
// whichever page renders.
const modules = import.meta.glob<{ default: Component<GalleryPageProps> }>(
	['./+page.svelte', './*/+page.svelte'],
	{ eager: true }
);

/** Renders the gallery page at `path` in the gallery's layout. */
async function renderPage(path: string) {
	const module = modules[path === '/' ? './+page.svelte' : `.${path}/+page.svelte`];
	if (!module) throw new Error(`no gallery page at ${path}`);
	appPage.url = new URL(path, 'http://localhost/');
	await render(GalleryHarness, { page: module.default });
	// The /tree page loads its open folder after a delay; wait for it so the state does not change mid-comparison.
	if (path === '/tree') {
		await expect
			.poll(() => document.querySelectorAll('[role="treeitem"][aria-busy="true"]').length, {
				timeout: 5000
			})
			.toBe(0);
	}
}

/** The layout's own elements, around the page it shows. */
const layoutChrome = (el: Element) =>
	document.querySelector('[data-slot="sidebar-root"]')?.contains(el) === true &&
	document.querySelector('main')?.contains(el) !== true;

const expectPageSame = (what: string) => expectSameInReverse(what, { skip: layoutChrome });

const timeout = 60_000;

beforeEach(async () => {
	await page.viewport(1280, 800);
});

const paths = pages.map(({ id }) => id);

test.each(paths)(
	'the %s page renders the same with the stylesheets in either order',
	async (path) => {
		await renderPage(path);
		await expectPageSame(path);
	},
	timeout
);

// WebKit matches the query without forcing the page's colors, so there the pass compares the
// cascade of the forced-colors rules alone.
test.each(paths)(
	'the %s page renders the same in forced colors with the stylesheets in either order',
	async (path) => {
		onTestFinished(() => commands.emulateForcedColors(false));
		await commands.emulateForcedColors(true);
		expect(matchMedia('(forced-colors: active)').matches).toBe(true);
		await renderPage(path);
		await expectPageSame(`${path} in forced colors`);
	},
	timeout
);

test(
	'an open Popover panel renders the same with the stylesheets in either order',
	async () => {
		await renderPage('/popover');
		await page.getByRole('button', { name: 'Filters', exact: true }).click();
		await expect.element(page.getByRole('dialog', { name: 'Filter hosts' })).toBeVisible();
		await expectPageSame('the open popover');
	},
	timeout
);

test(
	'the open Composer suggestions render the same with the stylesheets in either order',
	async () => {
		await renderPage('/composer');
		await page
			.getByRole('region', { name: 'Composer', exact: true })
			.getByRole('textbox', { name: 'Message' })
			.click();
		await userEvent.keyboard('@an');
		await expect.element(page.getByRole('listbox', { name: 'Suggestions' })).toBeVisible();
		await expectPageSame('the composer suggestions');
	},
	timeout
);

test(
	'the Breadcrumb menu with a highlighted item and a disabled one renders the same with the stylesheets in either order',
	async () => {
		await render(Breadcrumb, {
			maxItems: 2,
			items: [
				{ id: 'workspace', label: 'Workspace', href: '#workspace' },
				{ id: 'run', label: 'Run 41', href: '#run', status: 'progress', statusLabel: 'Running' },
				{ id: 'review', label: 'Review', status: 'warning', statusLabel: 'Waiting for you' },
				{ id: 'deploy', label: 'Deploy', href: '#deploy', status: 'danger', statusLabel: 'Failed' },
				{ id: 'fix', label: 'Fix the tooltip gap' }
			]
		});
		await page.getByRole('button', { name: /^Show \d+ more$/ }).click();
		const menu = page.getByRole('menu');
		await expect
			.element(menu.getByRole('menuitem', { name: 'Review, Waiting for you' }))
			.toHaveAttribute('aria-disabled', 'true');
		const run = menu.getByRole('menuitem', { name: 'Run 41, Running' });
		await run.hover();
		await expect.element(run).toHaveFocus();
		await expectSameInReverse('the breadcrumb menu');
	},
	timeout
);

test(
	'a shown Toast renders the same with the stylesheets in either order',
	async () => {
		await renderPage('/toast');
		await page.getByRole('button', { name: 'Show with description' }).click();
		await expect.element(page.getByRole('button', { name: 'Dismiss' })).toBeVisible();
		await expectPageSame('the toast');
		// The toast queue outlives the page, and the held countdown keeps the toast open.
		await page.getByRole('button', { name: 'Dismiss' }).click();
		await expect.element(page.getByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
	},
	timeout
);

test(
	'pressed Toggles render the same hovered and held down with the stylesheets in either order',
	async () => {
		onTestFinished(() => commands.mouse({ button: 'up' }));
		await renderPage('/toggle');
		for (const variant of ['ghost', 'soft']) {
			const toggle = page.elementLocator(
				document.querySelector(`.palta-toggle[aria-pressed='true'][data-variant='${variant}']`)!
			);
			await toggle.hover();
			await expectPageSame(`a hovered pressed ${variant} toggle`);
			await commands.mouse({ to: at(toggle), button: 'down' });
			await expectPageSame(`a held pressed ${variant} toggle`);
			// Released away from the toggle, so it stays pressed.
			await commands.mouse({ to: at(page.getByRole('heading', { level: 1 })), button: 'up' });
		}
	},
	timeout
);

test(
	'in forced colors a hovered pressed Toggle keeps its CanvasText edge with the stylesheets in either order',
	async (context) => {
		const system = await forcedColors(context);
		if (!matchMedia('(hover: hover)').matches) context.skip('the pointer cannot hover');
		await renderPage('/toggle');
		const node = document.querySelector(".palta-toggle[aria-pressed='true'][data-variant='soft']")!;
		await page.elementLocator(node).hover();
		expect(node.matches(':hover')).toBe(true);
		expect(getComputedStyle(node).outlineColor).toBe(system('CanvasText'));
		await expectPageSame('a hovered pressed toggle in forced colors');
	},
	timeout
);

// Toggle's disabled pressed rule ties ListRow's Button face rule, so the order of the two files
// decides between them unless the face rule leaves pressed Toggles out.
test(
	"in forced colors a disabled pressed Toggle in a selected ListRow's end keeps its GrayText fill and Canvas text with the stylesheets in either order",
	async (context) => {
		const system = await forcedColors(context);
		await render(ListRowSelectedHarness);
		const lock = control('button', 'Lock');
		const style = getComputedStyle(lock);
		expect.soft(style.backgroundColor, 'fill').toBe(system('GrayText'));
		expect.soft(style.color, 'text').toBe(system('Canvas'));
		await expectSameInReverse('the disabled pressed toggle', { skip: (el) => !lock.contains(el) });
	},
	timeout
);

test(
	'the open Resizable sheet on a narrow screen renders the same with the stylesheets in either order',
	async () => {
		await page.viewport(390, 844);
		await renderPage('/resizable');
		await page.getByRole('button', { name: 'Toggle details' }).click();
		await expect.element(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
		await expectPageSame('the open sheet');
	},
	timeout
);

// Inside a flex or grid parent, as on the gallery page, inline-flex computes to flex, so only a
// field in a block shows its own display and width.
test(
	'a TimeField on a line of its own renders the same with the stylesheets in either order',
	async () => {
		await render(TimeField, { 'aria-label': 'Starts at', value: '09:30' });
		await expectSameInReverse('the time field');
	},
	timeout
);

// No script can make a field match :autofill, so the test turns the selector into an attribute of
// the same specificity and sets it on every field.
test(
	'autofilled fields on the TagInput page render the same with the stylesheets in either order',
	async () => {
		onTestFinished(rewriteLibrarySheets(':autofill', '[data-autofilled]'));
		await renderPage('/tag-input');
		for (const field of document.querySelectorAll('input, textarea')) {
			field.setAttribute('data-autofilled', '');
		}
		await expectPageSame('autofilled fields on /tag-input');
	},
	timeout
);
