import { expect, test, type Locator, type Page } from '@playwright/test';
import { focusedName, shownAmount } from './dom.js';
import { example, open, serverRendered } from './gallery.js';
import { boxes, boxesIn, center, rect } from './geometry.js';
import { click, record, ring } from './motion.js';
import { pixels, tokenDuration } from './tokens.js';

const shell = (page: Page) => example(page, 'App shell');
const collapsed = (page: Page) => example(page, 'Collapsed to icons');
const sheetExample = (page: Page) => example(page, 'Sheet on a narrow screen');
const rootOf = (scope: Locator) => scope.locator('[data-slot="sidebar-root"]');
const navOf = (scope: Locator) => scope.getByRole('navigation', { name: 'Deployments' });
const insetOf = (scope: Locator) => scope.locator('[data-slot="sidebar-inset"]');
const triggerOf = (scope: Locator) => scope.getByRole('button', { name: 'Toggle sidebar' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Deployments' });
/** A row link's name starts with its label; a badge may follow. */
const linkName = (label: string) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
const row = (scope: Locator, label: string) => scope.getByRole('link', { name: linkName(label) });
const itemOf = (scope: Locator, label: string) =>
	scope
		.locator('[data-slot="sidebar-item"]')
		.filter({ has: scope.page().getByRole('link', { name: linkName(label) }) });

const R1 = 'Deploy 4f2a1c to production';
const R2 = 'Roll back the checkout service on web-03';
const R4 = 'Rotate TLS certificates on the public load balancers';
const R5 = 'Migrate the invoices table to the new storage pool';

/** How visible an element in a row is: its opacity times its ancestors' up to the row item. */
const shown = (loc: Locator) => shownAmount(loc, { through: '[data-slot="sidebar-item"]' });

/**
 * How many square pixels of an element show: its box cut by every ancestor that clips, zero when
 * it or an ancestor is transparent, hidden, or clipped away whole.
 */
const visibleArea = (loc: Locator) =>
	loc.evaluate((el) => {
		let r = el.getBoundingClientRect();
		let [left, top, right, bottom] = [r.left, r.top, r.right, r.bottom];
		for (let n: Element | null = el; n; n = n.parentElement) {
			const s = getComputedStyle(n);
			if (s.visibility === 'hidden' || s.display === 'none' || parseFloat(s.opacity) === 0)
				return 0;
			if (/^inset\(50%/.test(s.clipPath)) return 0;
			if (n !== el && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) {
				r = n.getBoundingClientRect();
				left = Math.max(left, r.left);
				top = Math.max(top, r.top);
				right = Math.min(right, r.right);
				bottom = Math.min(bottom, r.bottom);
			}
		}
		return Math.max(0, right - left) * Math.max(0, bottom - top);
	});

/** The box of the mark before a row's label: its icon, or the element from its `icon` snippet. */
const iconBox = (link: Locator) =>
	link.evaluate((el) => {
		const r = el.firstElementChild!.getBoundingClientRect();
		return { x: r.x, y: r.y, width: r.width, height: r.height };
	});

const width = async (loc: Locator) => (await rect(loc)).width;

/** Waits until the panel stops changing width and has `px`. */
const panelWidth = (scope: Locator, px: number) =>
	expect.poll(() => width(navOf(scope)), `panel ${px}px wide`).toBe(px);

const insideSheet = (page: Page) =>
	page.evaluate(() => !!document.activeElement?.closest('[role="dialog"], dialog'));

/** The page has no text field, so tests add one of each kind under its heading. */
const addFields = (page: Page) =>
	page.evaluate(() => {
		const box = document.createElement('div');
		box.innerHTML = `<input aria-label="Probe input"><input type="search" aria-label="Probe search">
			<textarea aria-label="Probe textarea"></textarea>
			<div contenteditable="true" role="textbox" aria-label="Probe editable"></div>
			<div contenteditable="plaintext-only" role="textbox" aria-label="Probe plain editable"></div>`;
		document.querySelector('h1')!.after(box);
	});

type SeenWindow = Window & { seen?: boolean[] };

/** Records whether each B keydown that reaches the window was prevented, and returns a reader. */
const recordPrevented = async (page: Page) => {
	await page.evaluate(() => {
		const seen: boolean[] = [];
		(window as SeenWindow).seen = seen;
		addEventListener('keydown', (event) => {
			if (event.key.toLowerCase() === 'b') seen.push(event.defaultPrevented);
		});
	});
	return () => page.evaluate(() => (window as SeenWindow).seen ?? []);
};

/** Makes the page report this `navigator.platform` from its next load on. */
const emulatePlatform = (page: Page, platform: string) =>
	page.addInitScript((platform) => {
		Object.defineProperty(navigator, 'platform', { get: () => platform });
	}, platform);

test.describe('beside the page', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/sidebar');
	});

	test('the panel is a named navigation of links in lists', async ({ page }) => {
		const nav = navOf(shell(page));
		await expect(nav).toBeVisible();
		await expect(row(nav, R1)).toHaveAttribute('aria-current', 'page');
		await expect(row(nav, R1)).toHaveAttribute('data-active', /.*/);
		await expect(row(nav, R2)).not.toHaveAttribute('aria-current', /.*/);
		await expect(nav.getByRole('link', { name: `${R5} Failed`, exact: true })).toHaveCount(1);
		await expect(nav.getByRole('group', { name: 'storefront' })).toHaveCount(1);
		await expect(nav.getByRole('button', { name: 'storefront', exact: true })).toHaveAttribute(
			'aria-expanded',
			'true'
		);
		await expect(nav.getByRole('group', { name: 'Pinned' })).toHaveCount(1);
		await expect(nav.getByRole('button', { name: 'Pinned', exact: true })).toHaveCount(0);
		await expect(row(nav, R1).locator('xpath=ancestor::ul[1]')).toHaveCount(1);
	});

	test('the trigger names, controls and announces the panel', async ({ page }) => {
		const trigger = triggerOf(shell(page));
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(trigger).toHaveAttribute(
			'aria-controls',
			(await navOf(shell(page)).getAttribute('id'))!
		);
		const keys = (await trigger.getAttribute('aria-keyshortcuts')) ?? '';
		expect(keys.split(' ').sort()).toEqual(['Control+B', 'Meta+B']);
	});

	test('a click on a row makes it current and moves no row', async ({ page }) => {
		const scope = shell(page);
		const nav = navOf(scope);
		const links = nav.getByRole('link');
		const before = await boxesIn(links, scope);
		await row(nav, R5).click();
		await expect(row(nav, R5)).toHaveAttribute('aria-current', 'page');
		await expect(row(nav, R1)).not.toHaveAttribute('aria-current', /.*/);
		await expect(scope.getByRole('heading', { name: R5, level: 3 })).toBeVisible();
		expect(await boxesIn(links, scope)).toEqual(before);
	});

	test('rows are --palta-control-md tall; the panel is 256px, or 48px collapsed', async ({
		page
	}) => {
		const rowH = await pixels(page, '--palta-control-md');
		for (const b of await boxesIn(navOf(shell(page)).getByRole('link'), shell(page))) {
			expect(b.height).toBe(rowH);
		}
		expect(await width(navOf(shell(page)))).toBe(await pixels(page, '--palta-measure-sidebar'));
		expect(await width(navOf(collapsed(page)))).toBe(
			await pixels(page, '--palta-measure-sidebar-collapsed')
		);
	});

	test(
		'the trigger collapses and expands; the width animates and the page follows each frame',
		{ tag: '@motion' },
		async ({ page }) => {
			const scope = shell(page);
			const trigger = triggerOf(scope);
			const panel = await tokenDuration(page, '--palta-duration-panel');
			const measure = (root: Element) => {
				const nav = root.querySelector('[data-slot="sidebar-panel"]')!.getBoundingClientRect();
				const inset = root.querySelector('[data-slot="sidebar-inset"]')!.getBoundingClientRect();
				return { width: nav.width, gap: inset.left - nav.right };
			};
			for (const [from, to, state] of [
				[256, 48, 'collapsed'],
				[48, 256, 'expanded']
			] as const) {
				const frames = await record(rootOf(scope), measure, () => click(trigger), panel * 2 + 100);
				await expect(rootOf(scope)).toHaveAttribute('data-state', state);
				await expect(trigger).toHaveAttribute('aria-expanded', String(state === 'expanded'));
				const widths = frames.map((f) => f.value.width);
				expect(widths.at(-1), `${state}: end width`).toBe(to);
				expect(
					widths.filter((w) => Math.abs(w - from) > 1 && Math.abs(w - to) > 1).length,
					`${state}: frames between`
				).toBeGreaterThan(1);
				const gaps = frames.map((f) => Math.round(f.value.gap));
				expect(new Set(gaps).size, `${state}: the page edge follows the panel on every frame`).toBe(
					1
				);
				const moving = frames.filter((f) => Math.abs(f.value.width - from) > 0.5);
				const arrived = frames.find((f) => Math.abs(f.value.width - to) <= 0.5)!;
				expect(arrived.t - moving[0].t, `${state}: duration`).toBeLessThanOrEqual(panel + 100);
			}
		}
	);

	test('under reduced motion the panel collapses at once', { tag: '@motion' }, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const scope = shell(page);
		const frames = await record(
			navOf(scope),
			(el) => el.getBoundingClientRect().width,
			() => click(triggerOf(scope)),
			400
		);
		expect(frames.at(-1)!.value).toBe(48);
		expect(frames.filter((f) => f.value !== 256 && f.value !== 48)).toEqual([]);
	});

	test('collapsed, icons stay on their line; labels name the rows; the rest gives way', async ({
		page
	}) => {
		const scope = shell(page);
		const nav = navOf(scope);
		const labels = ['Harbor ops', 'Needs attention', R1, R5, 'Ada Park'];
		const marks = (scope: Locator) =>
			Promise.all(
				labels.map((label) =>
					iconBox(
						label === 'Needs attention'
							? scope.getByRole('button', { name: /^Needs attention/ })
							: row(scope, label)
					)
				)
			);
		const before = await marks(nav);
		const centers = before.map((b) => center(b).x);
		for (const x of centers) expect(x, 'icons share one center line').toBeCloseTo(centers[0], 0);

		await triggerOf(scope).click();
		await panelWidth(scope, 48);
		const after = await marks(nav);
		const navBox = await rect(nav);
		for (let i = 0; i < labels.length; i++) {
			expect(center(after[i]).y, `${labels[i]} on the same line`).toBeCloseTo(
				center(before[i]).y,
				0
			);
			expect(center(after[i]).x, `${labels[i]} on the center line`).toBeCloseTo(centers[0], 0);
			expect(after[i].x + after[i].width).toBeLessThanOrEqual(navBox.x + navBox.width);
		}

		await expect(row(nav, R1), 'the label stays the name').toHaveCount(1);
		await expect(nav.getByRole('button', { name: /^Pin / })).toHaveCount(0);
		await expect(nav.getByRole('button', { name: 'storefront', exact: true })).toHaveCount(0);
		await expect(nav.getByRole('button', { name: /^New deployment/ })).toHaveCount(0);
		await expect
			.poll(() => visibleArea(nav.getByText('No deployments yet')), 'empty state')
			.toBe(0);
		await expect.poll(() => visibleArea(itemOf(nav, R1).getByText('Running')), 'badge').toBe(0);
		await expect
			.poll(() => visibleArea(itemOf(nav, R1).locator('.palta-sidebar-label')), 'label text')
			.toBe(0);
	});

	test('collapsed, Tab reaches only the rows', async ({ page }) => {
		const scope = collapsed(page);
		const nav = navOf(scope);
		await row(nav, 'Harbor ops').focus();
		const reached: string[] = [];
		for (let i = 0; i < 20; i++) {
			const inside = await nav.evaluate((el) => el.contains(document.activeElement));
			if (!inside) break;
			reached.push(await focusedName(page));
			await page.keyboard.press('Tab');
		}
		expect(reached.length).toBeGreaterThan(5);
		for (const name of reached) {
			expect(name, 'no action, group label or group button').not.toMatch(
				/^(Pin |Unpin |New deployment|storefront$|billing-api$|edge-cache$)/
			);
		}
	});

	test('collapsed, a row shows its label in a tooltip on hover and on keyboard focus', async ({
		page
	}) => {
		const scope = collapsed(page);
		const nav = navOf(scope);
		await row(nav, R5).hover();
		await expect(page.getByRole('tooltip').filter({ hasText: R5 })).toBeVisible();
		await page.locator('h1').hover();
		await expect(page.getByRole('tooltip').filter({ hasText: R5 })).toHaveCount(0);

		await row(nav, 'Harbor ops').focus();
		await page.keyboard.press('Tab');
		await expect.poll(() => focusedName(page)).toMatch(/^Needs attention/);
		await expect(page.getByRole('tooltip').filter({ hasText: 'Needs attention' })).toBeVisible();

		await row(navOf(shell(page)), R5).hover();
		await expect(
			page.getByRole('tooltip').filter({ hasText: R5 }),
			'no tooltip while expanded'
		).toHaveCount(0);
	});

	test('the shortcut toggles the panel, with Control or Meta, once per press', async ({ page }) => {
		const root = rootOf(shell(page));
		await page.locator('h1').click();
		await page.keyboard.press('Control+b');
		await expect(root).toHaveAttribute('data-state', 'collapsed');
		await expect(rootOf(collapsed(page)), 'shortcut={false} ignores it').toHaveAttribute(
			'data-state',
			'collapsed'
		);
		await page.keyboard.press('Meta+b');
		await expect(root).toHaveAttribute('data-state', 'expanded');
		await expect(rootOf(collapsed(page))).toHaveAttribute('data-state', 'collapsed');

		await page.keyboard.down('Control');
		await page.keyboard.down('b');
		await page.keyboard.down('b');
		await page.keyboard.down('b');
		await page.keyboard.up('b');
		await page.keyboard.up('Control');
		await expect(root, 'held keys toggle once').toHaveAttribute('data-state', 'collapsed');
		await panelWidth(shell(page), 48);
	});

	test('off Apple platforms, Control+B in a text input or a textarea toggles the panel; the field keeps its focus and value', async ({
		page
	}) => {
		await emulatePlatform(page, 'Win32');
		await open(page, '/sidebar');
		const root = rootOf(shell(page));
		await addFields(page);
		const fields = [
			['textbox', 'Probe input'],
			['searchbox', 'Probe search'],
			['textbox', 'Probe textarea']
		] as const;
		for (const [role, name] of fields) {
			const field = page.getByRole(role, { name });
			await field.fill('deploy');
			for (const state of ['collapsed', 'expanded']) {
				await page.keyboard.press('Control+b');
				await expect(root, name).toHaveAttribute('data-state', state);
				await expect(field).toBeFocused();
				await expect(field).toHaveValue('deploy');
			}
		}
	});

	test('on Apple platforms, Command+B in a text field toggles the panel and Control+B is left to the field', async ({
		page
	}) => {
		await emulatePlatform(page, 'MacIntel');
		await open(page, '/sidebar');
		const root = rootOf(shell(page));
		await addFields(page);
		const seen = await recordPrevented(page);
		const field = page.getByRole('textbox', { name: 'Probe textarea' });
		await field.fill('deploy');

		await page.keyboard.press('Control+b');
		await expect(root).toHaveAttribute('data-state', 'expanded');
		await page.keyboard.press('Meta+b');
		await expect(root).toHaveAttribute('data-state', 'collapsed');
		await expect(field).toBeFocused();
		await expect(field).toHaveValue('deploy');
		expect(await seen(), 'Control+B is not prevented; Command+B is').toEqual([false, true]);

		// Outside a text field either key works.
		await page.locator('h1').click();
		await page.keyboard.press('Control+b');
		await expect(root).toHaveAttribute('data-state', 'expanded');
	});

	test('in a contenteditable editor the shortcut is left to the editor', async ({ page }) => {
		const root = rootOf(shell(page));
		await addFields(page);
		const seen = await recordPrevented(page);
		for (const name of ['Probe editable', 'Probe plain editable']) {
			const editor = page.getByRole('textbox', { name });
			expect(await editor.evaluate((el) => (el as HTMLElement).isContentEditable), name).toBe(true);
			await editor.click();
			for (const keys of ['Control+b', 'Meta+b']) {
				await page.keyboard.press(keys);
				await expect(root, `${name}, ${keys}`).toHaveAttribute('data-state', 'expanded');
				await expect(editor).toBeFocused();
			}
		}
		expect(await seen(), 'no B keydown is prevented').toEqual([false, false, false, false]);

		await page.locator('h1').click();
		await page.keyboard.press('Control+b');
		await expect(root).toHaveAttribute('data-state', 'collapsed');
	});

	test('a collapsible group closes and opens its rows, which stay in the DOM', async ({ page }) => {
		const nav = navOf(shell(page));
		const label = nav.getByRole('button', { name: 'storefront', exact: true });
		const group = nav.getByRole('group', { name: 'storefront' });
		await label.click();
		await expect(label).toHaveAttribute('aria-expanded', 'false');
		const content = group.locator('[data-slot="collapsible-content"]');
		await expect.poll(async () => (await rect(content)).height, 'rows closed').toBe(0);
		await expect(group.locator('a')).toHaveCount(3);
		await label.click();
		await expect(label).toHaveAttribute('aria-expanded', 'true');
		await expect(row(group, R1)).toBeVisible();
	});

	test('the action shows on hover and focus over the row end; the badge fades; nothing moves', async ({
		page
	}) => {
		const scope = shell(page);
		const nav = navOf(scope);
		const item = itemOf(nav, R2);
		const link = row(nav, R2);
		const action = item.locator('[data-slot="sidebar-action"]');
		const badge = item.locator('[data-slot="sidebar-badge"]');
		const label = item.locator('.palta-sidebar-label');
		await page.locator('h1').hover();
		await expect.poll(() => shown(action), 'at rest').toBe(0);
		await expect.poll(() => shown(badge), 'badge at rest').toBe(1);
		const [linkRest, labelRest] = [await boxesIn(link, scope), await boxesIn(label, scope)];

		await link.hover();
		await expect.poll(() => shown(action), 'row hovered').toBe(1);
		await expect.poll(() => shown(badge), 'badge under the action').toBe(0);
		expect(await boxesIn(link, scope)).toEqual(linkRest);
		expect(await boxesIn(label, scope), 'the label keeps its width').toEqual(labelRest);
		const a = await rect(action);
		const l = await rect(link);
		expect(Math.abs(a.x + a.width - (l.x + l.width)), 'at the end of the row').toBeLessThanOrEqual(
			3
		);
		expect(a.y).toBeGreaterThanOrEqual(l.y - 0.5);
		expect(a.y + a.height).toBeLessThanOrEqual(l.y + l.height + 0.5);

		await page.locator('h1').hover();
		await expect.poll(() => shown(action), 'pointer gone').toBe(0);
		await row(nav, R1).focus();
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect.poll(() => focusedName(page)).toMatch(new RegExp(`^${R2}`));
		await expect.poll(() => shown(action), 'row focused').toBe(1);
		await page.keyboard.press('Tab');
		await expect.poll(() => focusedName(page)).toBe(`Pin ${R2}`);
		await expect.poll(() => shown(action), 'action focused').toBe(1);
	});

	test('Tab moves through the rows in page order; arrow keys do nothing', async ({ page }) => {
		const nav = navOf(shell(page));
		await row(nav, 'Harbor ops').focus();
		await page.keyboard.press('Tab');
		await expect.poll(() => focusedName(page)).toMatch(/^Needs attention/);
		await page.keyboard.press('ArrowDown');
		await expect.poll(() => focusedName(page)).toMatch(/^Needs attention/);
		await page.keyboard.press('Tab');
		await expect.poll(() => focusedName(page)).toMatch(/^Restore snapshot nightly-0612/);
		await page.keyboard.press('ArrowUp');
		await expect.poll(() => focusedName(page)).toMatch(/^Restore snapshot nightly-0612/);
	});

	test('a row focused from the keyboard shows a focus ring', async ({ page }) => {
		const nav = navOf(shell(page));
		const link = nav.getByRole('button', { name: /^Needs attention/ });
		const rest = await ring(link);
		await row(nav, 'Harbor ops').focus();
		await page.keyboard.press('Tab');
		await expect(link).toBeFocused();
		const focused = await ring(link);
		expect(focused.outline !== 'none' || focused.shadow !== 'none').toBe(true);
		expect(focused).not.toEqual(rest);
	});

	test('attributes pass through to the row, such as aria-pressed', async ({ page }) => {
		const nav = navOf(shell(page));
		const filter = nav.getByRole('button', { name: /^Needs attention/ });
		await expect(filter).toHaveAttribute('aria-pressed', 'false');
		await filter.click();
		await expect(filter).toHaveAttribute('aria-pressed', 'true');
		await expect(filter).toHaveAttribute('data-active', /.*/);
		await expect(row(nav, R1)).toHaveCount(0);
	});
});

test.describe('sheet', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/sidebar');
	});

	test('below the breakpoint nothing renders until the sheet opens; the page fills the root', async ({
		page
	}) => {
		const scope = sheetExample(page);
		await expect(rootOf(scope)).toHaveAttribute('data-sheet', /.*/);
		await expect(navOf(scope)).toHaveCount(0);
		const trigger = triggerOf(scope);
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expect(trigger).not.toHaveAttribute('aria-controls', /.*/);
		expect(await rect(insetOf(scope))).toEqual(await rect(rootOf(scope)));
	});

	test('the trigger opens the full panel from the start edge, with focus inside', async ({
		page
	}) => {
		const trigger = triggerOf(sheetExample(page));
		await trigger.click();
		const dialog = sheet(page);
		await expect(dialog).toBeVisible();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		const nav = navOf(dialog);
		await expect(nav).toHaveAttribute('data-sheet', /.*/);
		await expect(nav.getByRole('button', { name: 'storefront', exact: true })).toBeVisible();
		await expect(row(nav, R2)).toHaveAttribute('aria-current', 'page');
		await expect.poll(() => insideSheet(page), 'focus moves into the sheet').toBe(true);
		await expect.poll(async () => (await rect(dialog)).x, 'at the start edge').toBe(0);
		for (let i = 0; i < 25; i++) {
			await page.keyboard.press('Tab');
			expect(await insideSheet(page), `Tab ${i + 1} stays in the sheet`).toBe(true);
		}
	});

	test('Escape closes the sheet and focus goes back to the trigger', async ({ page }) => {
		const trigger = triggerOf(sheetExample(page));
		await trigger.click();
		await expect(sheet(page)).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(sheet(page)).toHaveCount(0);
		await expect(trigger).toBeFocused();
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	test('a press on the backdrop closes the sheet', async ({ page }) => {
		const trigger = triggerOf(sheetExample(page));
		await trigger.click();
		const b = await rect(sheet(page));
		const viewport = page.viewportSize()!;
		await page.mouse.click((b.x + b.width + viewport.width) / 2, viewport.height / 2);
		await expect(sheet(page)).toHaveCount(0);
		await expect(trigger).toBeFocused();
	});

	test('following a link inside closes the sheet and makes the row current', async ({ page }) => {
		const scope = sheetExample(page);
		const trigger = triggerOf(scope);
		await trigger.click();
		await row(navOf(sheet(page)), R4).click();
		await expect(sheet(page)).toHaveCount(0);
		await expect(scope.getByRole('heading', { name: R4, level: 3 })).toBeVisible();
		await expect(trigger).toBeFocused();
	});

	test('a link opened in a new tab leaves the sheet open', async ({ page, context }) => {
		await triggerOf(sheetExample(page)).click();
		const popup = context.waitForEvent('page', { timeout: 5000 }).catch(() => null);
		await row(navOf(sheet(page)), R4).click({ modifiers: ['ControlOrMeta'] });
		await (await popup)?.close();
		await expect(sheet(page)).toBeVisible();
	});

	test('the shortcut opens and closes the sheet; growing past the breakpoint closes it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 700, height: 720 });
		await open(page, '/sidebar');
		const scope = shell(page);
		await expect(rootOf(scope)).toHaveAttribute('data-sheet', /.*/);
		await page.locator('h1').click();
		await page.keyboard.press('Control+b');
		await expect(sheet(page)).toBeVisible();
		await page.keyboard.press('Control+b');
		await expect(sheet(page)).toHaveCount(0);

		await triggerOf(scope).click();
		await expect(sheet(page)).toBeVisible();
		await page.setViewportSize({ width: 1280, height: 720 });
		await expect(sheet(page)).toHaveCount(0);
		await expect(rootOf(scope)).not.toHaveAttribute('data-sheet', /.*/);
		await expect(navOf(scope)).toBeVisible();
		await panelWidth(scope, 256);
	});

	test('the shortcut opens and closes the sheet from a text field, which keeps its value', async ({
		page
	}) => {
		await page.setViewportSize({ width: 700, height: 720 });
		await emulatePlatform(page, 'Win32');
		await open(page, '/sidebar');
		await expect(rootOf(shell(page))).toHaveAttribute('data-sheet', /.*/);
		await addFields(page);
		const field = page.getByRole('textbox', { name: 'Probe textarea' });
		await field.fill('deploy');
		await page.keyboard.press('Control+b');
		await expect(sheet(page)).toBeVisible();
		await page.keyboard.press('Control+b');
		await expect(sheet(page)).toHaveCount(0);
		await expect(field).toBeFocused();
		await expect(field).toHaveValue('deploy');
	});
});

test.describe('breakpoint', () => {
	/**
	 * The viewport width below which the panel is a sheet, from the token. The import runs in the
	 * test, after the web server has built the tokens.
	 */
	async function breakpoint() {
		const { breakpoints } = await import('@palta/tokens/breakpoints');
		return parseFloat(breakpoints.sidebar);
	}

	async function expectSheet(page: Page) {
		const scope = shell(page);
		await expect(rootOf(scope)).toHaveAttribute('data-sheet', /.*/);
		await expect(navOf(scope)).toHaveCount(0);
		expect(await rect(insetOf(scope))).toEqual(await rect(rootOf(scope)));
	}

	async function expectPanel(page: Page) {
		const scope = shell(page);
		await expect(rootOf(scope)).not.toHaveAttribute('data-sheet', /.*/);
		await expect(navOf(scope)).toBeVisible();
		await panelWidth(scope, 256);
	}

	test('one pixel below the token width the panel is a sheet; from the token width it is beside the page', async ({
		page
	}) => {
		const px = await breakpoint();
		await page.setViewportSize({ width: px - 1, height: 720 });
		await open(page, '/sidebar');
		await expectSheet(page);
		await triggerOf(shell(page)).click();
		await expect(sheet(page)).toBeVisible();

		for (const width of [px, px + 1]) {
			await page.setViewportSize({ width, height: 720 });
			await open(page, '/sidebar');
			await expectPanel(page);
		}
	});

	test('resizing across the token width switches between the panel and the sheet', async ({
		page
	}) => {
		const px = await breakpoint();
		await page.setViewportSize({ width: px + 1, height: 720 });
		await open(page, '/sidebar');
		await expectPanel(page);
		await page.setViewportSize({ width: px - 1, height: 720 });
		await expectSheet(page);
		await page.setViewportSize({ width: px, height: 720 });
		await expectPanel(page);
	});
});

test.describe('server render', () => {
	// The gallery's own sidebar. Its bar, with a trigger for the sheet, shows through a rule in the
	// `palta-sidebar-narrow` container query.
	const galleryRoot = (page: Page) => page.locator('[data-slot="sidebar-root"]').first();
	const galleryInset = (page: Page) => page.locator('[data-slot="sidebar-inset"]').first();
	const pages = (page: Page) => page.getByRole('navigation', { name: 'Pages' });
	const barTrigger = (page: Page) =>
		page.getByRole('banner').getByRole('button', { name: 'Toggle sidebar' });

	for (const hydrated of [false, true]) {
		const when = hydrated ? 'once the page hydrates' : 'before the page hydrates';

		test(`${when}, below the breakpoint the page fills the window and the bar shows its trigger`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 390, height: 844 });
			if (hydrated) {
				await open(page, '/sidebar');
				await expect(galleryRoot(page)).toHaveAttribute('data-sheet', /.*/);
			} else {
				await serverRendered(page, '/sidebar');
				await expect(galleryRoot(page)).not.toHaveAttribute('data-sheet', /.*/);
			}
			await expect(pages(page)).toBeHidden();
			expect(await rect(galleryInset(page))).toEqual(await rect(galleryRoot(page)));
			await expect(barTrigger(page)).toBeVisible();
			const scope = shell(page);
			await expect(navOf(scope)).toBeHidden();
			expect(await rect(insetOf(scope))).toEqual(await rect(rootOf(scope)));
		});

		test(`${when}, above the breakpoint the panel is beside the page and the bar is hidden`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 1280, height: 844 });
			if (hydrated) await open(page, '/sidebar');
			else await serverRendered(page, '/sidebar');
			await expect(pages(page)).toBeVisible();
			await expect(barTrigger(page)).toBeHidden();
			const panel = await rect(pages(page));
			expect((await rect(galleryInset(page))).x).toBe(panel.x + panel.width);
			await expect(navOf(shell(page))).toBeVisible();
			await panelWidth(shell(page), 256);
		});
	}

	test('before the page hydrates, the breakpoint prop decides the layout', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 844 });
		await serverRendered(page, '/sidebar');
		const scope = sheetExample(page);
		await expect(navOf(scope)).toBeHidden();
		expect(await rect(insetOf(scope))).toEqual(await rect(rootOf(scope)));
	});

	test('hydrating below the breakpoint moves nothing on screen', async ({ page, browserName }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const release = await serverRendered(page, '/sidebar');
		const parts = galleryInset(page).locator('header, main, h1, h2, section');
		const layout = await boxes(parts);
		// A screenshot waits for an animation frame, which WebKit holds until the load event here.
		const screenshots = browserName !== 'webkit';
		const before = screenshots ? await page.screenshot() : null;
		release();
		await expect(galleryRoot(page)).toHaveAttribute('data-sheet', /.*/);
		await page.waitForLoadState('networkidle');
		await page.evaluate(() => document.fonts.ready.then(() => undefined));
		expect(await boxes(parts)).toEqual(layout);
		if (before) {
			const after = await page.screenshot();
			expect(after.equals(before), 'the screenshots before and after hydration match').toBe(true);
		}
	});
});

test.describe('touch', () => {
	test.beforeEach(async ({ page }) => {
		await open(page, '/sidebar');
	});

	const tap = async (page: Page, target: Locator) => {
		await target.scrollIntoViewIfNeeded();
		const c = center(await rect(target));
		await page.touchscreen.tap(c.x, c.y);
	};

	test(
		'on a phone a tap opens the sheet; a tap on a row closes it',
		{ tag: '@touch' },
		async ({ page }) => {
			const scope = shell(page);
			await expect(rootOf(scope)).toHaveAttribute('data-sheet', /.*/);
			await tap(page, triggerOf(scope));
			await expect(sheet(page)).toBeVisible();
			await expect.poll(async () => (await rect(sheet(page))).x).toBe(0);
			await tap(page, row(navOf(sheet(page)), R5));
			await expect(sheet(page)).toHaveCount(0);
			await expect(scope.getByRole('heading', { name: R5, level: 3 })).toBeVisible();
		}
	);

	test('a tap on the backdrop closes the sheet', { tag: '@touch' }, async ({ page }) => {
		await tap(page, triggerOf(shell(page)));
		await expect.poll(async () => (await rect(sheet(page))).x).toBe(0);
		const b = await rect(sheet(page));
		const viewport = page.viewportSize()!;
		expect(b.x + b.width, 'backdrop to tap beside the sheet').toBeLessThan(viewport.width - 10);
		await page.touchscreen.tap((b.x + b.width + viewport.width) / 2, viewport.height / 2);
		await expect(sheet(page)).toHaveCount(0);
	});

	test('the sheet shows the full panel, whatever open is', { tag: '@touch' }, async ({ page }) => {
		await tap(page, triggerOf(collapsed(page)));
		const nav = navOf(sheet(page));
		await expect(nav.getByRole('button', { name: 'storefront', exact: true })).toBeVisible();
		await expect.poll(() => width(nav)).toBeGreaterThan(200);
		await expect.poll(() => shown(itemOf(nav, R5).locator('.palta-sidebar-label'))).toBe(1);
	});

	test(
		'without hover, the active row shows its action; rows are --palta-row-h tall',
		{ tag: '@touch' },
		async ({ page }) => {
			await tap(page, triggerOf(shell(page)));
			const nav = navOf(sheet(page));
			await expect
				.poll(() => shown(itemOf(nav, R1).locator('[data-slot="sidebar-action"]')))
				.toBe(1);
			await expect
				.poll(() => shown(itemOf(nav, R2).locator('[data-slot="sidebar-action"]')))
				.toBe(0);
			const rowH = await pixels(page, '--palta-row-h');
			expect((await rect(row(nav, R2))).height).toBe(rowH);
		}
	);
});
