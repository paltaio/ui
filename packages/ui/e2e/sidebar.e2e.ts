import { expect, test, type Locator, type Page } from '@playwright/test';
import { pass, waitForStillPage } from './animation.js';
import { literal, scrollTop, shownAmount } from './dom.js';
import { example, galleryRoot, open, serverRendered } from './gallery.js';
import {
	boxesIn,
	center,
	line,
	rect,
	visibleBox,
	within,
	type Box,
	type Point
} from './geometry.js';
import { click, Drag, record } from './motion.js';
import { inset as galleryInset } from './overlay.js';
import { Finger, hitAt } from './pointer.js';
import { pixels, tokenDuration } from './tokens.js';

const shell = (page: Page) => example(page, 'App shell');
const collapsed = (page: Page) => example(page, 'Collapsed to icons');
const sheetExample = (page: Page) => example(page, 'Sheet on a narrow screen');
const consoleShell = (page: Page) => example(page, 'Console shell');
const userRow = (scope: Locator) => scope.getByRole('button', { name: /^Ada Park/ });
const rootOf = (scope: Locator) => scope.locator('[data-slot="sidebar-root"]');
const navOf = (scope: Locator) => scope.getByRole('navigation', { name: 'Deployments' });
const insetOf = (scope: Locator) => scope.locator('[data-slot="sidebar-inset"]');
const triggerOf = (scope: Locator) => scope.getByRole('button', { name: 'Toggle sidebar' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Deployments' });
/** A row link's name starts with its label; a badge may follow. */
const linkName = (label: string) => new RegExp(`^${literal(label)}`);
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
				const frames = await record(rootOf(scope), measure, () => click(trigger), panel * 2 + 100, {
					stepped: true
				});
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

	test('icons, marks and the avatar start at one inset; collapsed, they stay on their line; labels name the rows; the rest gives way', async ({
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
		const starts = before.map((b) => b.x);
		for (let i = 0; i < labels.length; i++)
			expect(starts[i], `${labels[i]} at the icons' start inset`).toBeCloseTo(starts[0], 0);

		await triggerOf(scope).click();
		await panelWidth(scope, 48);
		const after = await marks(nav);
		const navBox = await rect(nav);
		for (let i = 0; i < labels.length; i++) {
			expect(center(after[i]).y, `${labels[i]} on the same line`).toBeCloseTo(
				center(before[i]).y,
				0
			);
			expect(after[i].x, `${labels[i]} at the start inset`).toBeCloseTo(starts[0], 0);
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
});

test.describe('swipe to close the sheet on a phone', () => {
	/** Opens the App shell's sheet in a 390px wide window. */
	async function openSheet(page: Page, height = 844) {
		await page.setViewportSize({ width: 390, height });
		await open(page, '/sidebar');
		const scope = shell(page);
		await triggerOf(scope).click();
		const dialog = sheet(page);
		await expect(dialog).toBeVisible();
		await waitForStillPage(page);
		return { scope, dialog, rest: await visibleBox(dialog) };
	}

	/** How far the sheet moved left from rest toward the start edge. */
	const moved = async (dialog: Locator, rest: Box) => rest.x - (await visibleBox(dialog)).x;

	/** A point on the R2 row's link, past its label's middle and clear of its action. */
	async function onLink(dialog: Locator, rest: Box): Promise<Point> {
		const link = row(navOf(dialog), R2);
		const b = await visibleBox(link);
		const p = { x: rest.x + rest.width * 0.6, y: b.y + b.height / 2 };
		expect(await hitAt(link, p), 'the point is on the link').toBe(true);
		return p;
	}

	/** The middle of the dimmed strip beside the sheet. */
	async function onBackdrop(page: Page, rest: Box): Promise<Point> {
		const width = page.viewportSize()!.width;
		expect(width - (rest.x + rest.width), 'backdrop beside the sheet').toBeGreaterThan(20);
		return { x: (rest.x + rest.width + width) / 2, y: rest.y + rest.height / 2 };
	}

	/** The row's click did not run: the shell still shows R1 and the URL has no hash. */
	async function expectNotFollowed(page: Page, scope: Locator) {
		await expect(scope.getByRole('heading', { name: R1, level: 3 })).toHaveCount(1);
		expect(new URL(page.url()).hash, 'the link was not followed').toBe('');
	}

	/**
	 * Presses `target` at `from` with the mouse, drags `distance` left, holds, and releases.
	 * Returns how far the sheet followed before the release.
	 */
	async function mouseDrag(
		target: Locator,
		from: Point,
		distance: number,
		{ dialog, rest }: { dialog: Locator; rest: Box }
	) {
		const drag = new Drag(target);
		await drag.down(from);
		await drag.through(line(from, { x: from.x - distance, y: from.y }, 20));
		const followed = await moved(dialog, rest);
		await pass(target.page(), 150);
		await drag.up();
		return followed;
	}

	test('a drag left from a link moves the sheet with the pointer; short of a quarter it springs back, past it it closes and returns focus; the link is not followed', async ({
		page
	}) => {
		const { scope, dialog, rest } = await openSheet(page);
		const from = await onLink(dialog, rest);
		const link = row(navOf(dialog), R2);

		const short = Math.round(rest.width / 8) + 10;
		expect(
			await mouseDrag(link, from, short, { dialog, rest }),
			'the sheet follows a short drag'
		).toBeGreaterThan(short - 16);
		await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
		await waitForStillPage(page);
		await expect(dialog).toHaveAttribute('data-state', 'open');
		await expectNotFollowed(page, scope);

		const long = rest.width / 4 + 40;
		const followed = await mouseDrag(link, from, long, { dialog, rest });
		expect(followed, 'the sheet follows the pointer').toBeGreaterThan(long - 16);
		expect(followed).toBeLessThanOrEqual(long + 1);
		await expect(dialog).toHaveCount(0);
		await expect(triggerOf(scope)).toBeFocused();
		await expectNotFollowed(page, scope);
	});

	test('a drag left from the backdrop moves the sheet; short of a quarter it springs back open, past it it closes', async ({
		page
	}) => {
		const { scope, dialog, rest } = await openSheet(page);
		const from = await onBackdrop(page, rest);
		const short = Math.round(rest.width / 8) + 10;
		expect(
			await mouseDrag(dialog, from, short, { dialog, rest }),
			'the sheet follows a short drag'
		).toBeGreaterThan(short - 16);
		await expect.poll(async () => (await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
		await waitForStillPage(page);
		await expect(dialog, 'the release is no click on the backdrop').toHaveAttribute(
			'data-state',
			'open'
		);

		const long = rest.width / 4 + 40;
		expect(
			await mouseDrag(dialog, from, long, { dialog, rest }),
			'the sheet follows the pointer'
		).toBeGreaterThan(long - 16);
		await expect(dialog).toHaveCount(0);
		await expect(triggerOf(scope)).toBeFocused();
	});

	test(
		'a swipe left from a link moves the sheet with the finger and closes it; the link is not followed',
		{ tag: '@touch' },
		async ({ page }) => {
			const { scope, dialog, rest } = await openSheet(page);
			const from = await onLink(dialog, rest);
			const distance = rest.width / 4 + 40;
			const finger = await Finger.on(page);
			await finger.down(from);
			await finger.through(line(from, { x: from.x - distance, y: from.y }, 30));
			expect(await moved(dialog, rest), 'the sheet follows the finger').toBeGreaterThan(
				distance - 16
			);
			await finger.up();
			await expect(dialog).toHaveCount(0);
			await expect(triggerOf(scope)).toBeFocused();
			await expectNotFollowed(page, scope);
		}
	);

	test(
		'a swipe up from a link scrolls the rows and leaves the sheet in place',
		{ tag: '@touch' },
		async ({ page }) => {
			const { scope, dialog, rest } = await openSheet(page, 480);
			const scroller = dialog.locator('[data-slot="scroll-area-viewport"]');
			expect(await scroller.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(
				80
			);
			const from = await onLink(dialog, rest);
			const finger = await Finger.on(page);
			await finger.down(from);
			await finger.through(line(from, { x: from.x - 10, y: from.y - 150 }, 20));
			expect((await visibleBox(dialog)).x, 'the sheet stays').toBeCloseTo(rest.x, 0);
			await finger.up();
			await expect.poll(() => scrollTop(scroller)).toBeGreaterThan(40);
			expect((await visibleBox(dialog)).x).toBeCloseTo(rest.x, 0);
			await expect(dialog).toHaveAttribute('data-state', 'open');
			await expectNotFollowed(page, scope);
		}
	);
});

test.describe('breakpoint', () => {
	/**
	 * The viewport width below which the panel is a sheet, from the token. The import runs in the
	 * test, after the web server has built the tokens.
	 */
	async function breakpoint() {
		const { breakpoints } = await import('@paltaio/ui-tokens/breakpoints');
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

		await page.setViewportSize({ width: px, height: 720 });
		await open(page, '/sidebar');
		await expectPanel(page);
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
	// The bar of the gallery's own sidebar, with a trigger for the sheet, shows through a rule in
	// the `palta-sidebar-narrow` container query.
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
});

test.describe('console shell', () => {
	test("at 390px, Tab from the start of the shell reaches the skip link first, shown in view; Enter, then Tab, goes into the page's main", async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 900 });
		await open(page, '/sidebar');
		const scope = consoleShell(page);
		const root = rootOf(scope);
		const skip = scope.getByRole('link', { name: 'Skip to content' });

		await scope.getByRole('heading', { name: 'Console shell' }).click();
		await page.keyboard.press('Tab');
		await expect(skip).toBeFocused();
		const link = await rect(skip);
		const edges = await rect(root);
		const viewport = page.viewportSize()!;
		expect(within(link, { x: 0, y: 0, ...viewport }), 'inside the window').toBe(true);
		expect(within(link, edges), 'inside the shell').toBe(true);
		const middle = center(link);
		expect(
			await skip.evaluate((el, p) => el.contains(document.elementFromPoint(p.x, p.y)), middle),
			'nothing covers it'
		).toBe(true);
		const inset = await pixels(page, '--palta-space-2');
		expect(Math.abs(link.y - edges.y - inset), 'at the top of the page').toBeLessThanOrEqual(1);

		await page.keyboard.press('Enter');
		await page.keyboard.press('Tab');
		await expect(scope.locator('main').getByRole('link').first()).toBeFocused();
	});

	test('a click on the user row opens its menu above it, and a click on an item closes it; collapsed, hover names the user and a press opens the menu', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/sidebar');
		const scope = consoleShell(page);
		const nav = scope.getByRole('navigation');
		const user = userRow(nav);
		const menu = page.getByRole('menu');

		await user.click();
		await expect(menu).toBeVisible();
		await expect(menu.getByRole('menuitem')).toHaveText(['Account', 'API keys', 'Sign out']);
		const panel = await rect(menu);
		expect(panel.y + panel.height, 'the menu opens above the row').toBeLessThanOrEqual(
			(await rect(user)).y + 0.5
		);
		await menu.getByRole('menuitem', { name: 'Account' }).click();
		await expect(menu).toHaveCount(0);

		await triggerOf(scope).click();
		await expect.poll(() => width(nav), 'collapsed').toBe(48);
		await user.hover();
		const tip = page.getByRole('tooltip');
		await expect(tip).toHaveText('Ada Park');
		await page.mouse.down();
		await page.mouse.up();
		await expect(menu).toBeVisible();
		await expect(tip).toHaveCount(0);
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

	test.describe('on a tablet', { tag: '@touch' }, () => {
		test.use({ viewport: { width: 820, height: 1180 } });

		test("the point 1px inside the bottom of a group's label row, above its first row's action, is the label row's", async ({
			page
		}) => {
			const group = shell(page).getByRole('group', { name: 'storefront', exact: true });
			const label = group.locator('[data-slot="sidebar-group-label"]');
			const action = group.locator('[data-slot="sidebar-action"]').first().getByRole('button');
			await label.scrollIntoViewIfNeeded();
			const b = await rect(label);
			const p = { x: center(await rect(action)).x, y: b.y + b.height - 1 };

			expect(await hitAt(label, p), 'the label row').toBe(true);
			expect(await hitAt(action, p), "the first row's action").toBe(false);
		});
	});
});
