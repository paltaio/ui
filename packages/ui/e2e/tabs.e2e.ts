import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames } from './animation.js';
import { open } from './gallery.js';
import { boxes, boxesIn, center, rect, sameBox, type Box } from './geometry.js';
import { click, outerScroll, press, record, ring, type Frame } from './motion.js';
import { Finger } from './pointer.js';
import { tokenColor, tokenDuration } from './tokens.js';

const tablist = (page: Page, name: string) => page.getByRole('tablist', { name, exact: true });
const tab = (list: Locator, name: string) => list.getByRole('tab', { name, exact: true });
const indicatorOf = (list: Locator) => list.locator('[data-slot="tabs-indicator"]');
const viewportOf = (list: Locator) =>
	list.locator('xpath=ancestor::*[@data-slot="scroll-area-viewport"][1]');

/**
 * The box the indicator draws, in viewport pixels. The glide pill is clipped out of a wider
 * element, so its box comes from the clip; the line and the segmented pill draw their whole box.
 */
function drawn(el: Element) {
	const r = el.getBoundingClientRect();
	const clip = getComputedStyle(el).clipPath;
	if (!clip.startsWith('inset(')) return { x: r.x, y: r.y, width: r.width, height: r.height };
	const args = clip.slice(6, clip.lastIndexOf(')')).split(' round ')[0];
	const parts: string[] = [];
	let depth = 0;
	let current = '';
	for (const ch of args) {
		if (ch === '(') depth++;
		if (ch === ')') depth--;
		if (ch === ' ' && depth === 0) {
			if (current) parts.push(current);
			current = '';
		} else current += ch;
	}
	if (current) parts.push(current);
	const [top, right = top, bottom = top, left = right] = parts;
	const length = (value: string, total: number) =>
		value
			.replace(/^calc\(|\)$/g, '')
			.replace(/\s-\s/g, ' + -')
			.split(/\s\+\s/)
			.reduce(
				(sum, term) =>
					sum + (term.endsWith('%') ? (total * parseFloat(term)) / 100 : parseFloat(term)),
				0
			);
	const w = (el as HTMLElement).offsetWidth;
	const h = (el as HTMLElement).offsetHeight;
	const t = length(top, h);
	const l = length(left, w);
	return {
		x: r.x + l,
		y: r.y + t,
		width: w - l - length(right, w),
		height: h - t - length(bottom, h)
	};
}

const indicatorBox = (list: Locator): Promise<Box> => indicatorOf(list).evaluate(drawn);

/** Waits until the indicator stops moving and matches `target` as `check` says. */
async function settled(
	list: Locator,
	check: (indicator: Box, tab: Box) => boolean,
	target: Locator
) {
	await expect
		.poll(async () => {
			const a = await indicatorBox(list);
			await frames(list.page(), 2);
			const b = await indicatorBox(list);
			return sameBox(a, b, 0.25) && check(b, await rect(target));
		})
		.toBe(true);
}

/** A line under the tab: 2px tall, as wide as the tab, on its bottom edge. */
const lineUnder = (line: Box, t: Box) =>
	Math.abs(line.height - 2) <= 0.5 &&
	Math.abs(line.x - t.x) <= 1 &&
	Math.abs(line.width - t.width) <= 1 &&
	Math.abs(line.y + line.height - (t.y + t.height)) <= 1;

/** A line beside the tab at its inline start: 2px wide, as tall as the tab. */
const lineBeside = (line: Box, t: Box) =>
	Math.abs(line.width - 2) <= 0.5 &&
	Math.abs(line.x - t.x) <= 1 &&
	Math.abs(line.y - t.y) <= 1 &&
	Math.abs(line.height - t.height) <= 1;

const covers = (pill: Box, t: Box) => sameBox(pill, t, 1);

interface GlideFrame {
	start: number;
	end: number;
	row: number;
}

/**
 * Fails unless the row and the pill's leading edge start moving together, are both under way when
 * the edge is halfway, and come to rest together.
 */
function expectInStep(frames: Frame<GlideFrame>[], lead: 'start' | 'end', label: string) {
	// The row's offset is written in an animation frame callback that runs after the recorder's, so
	// each frame reads the row where the frame before drew it. Pairing that with the pill read in the
	// frame before compares what was on screen together, even after a long frame.
	const recorded = frames
		.slice(0, -1)
		.map((f, i) => ({ t: f.t, value: { ...f.value, row: frames[i + 1].value.row } }));
	const first = recorded[0].value;
	const last = recorded.at(-1)!.value;
	const edge = (f: GlideFrame) => f[lead];
	const row = (f: GlideFrame) => f.row;
	expect(Math.abs(last.row - first.row), `${label}: the row slides`).toBeGreaterThan(50);
	expect(Math.abs(edge(last) - edge(first)), `${label}: the pill moves`).toBeGreaterThan(50);
	// The index of the first frame that has moved, so a long frame counts as one.
	const starts = (pick: (f: GlideFrame) => number) =>
		recorded.findIndex((f) => Math.abs(pick(f.value) - pick(first)) > 0.5);
	// The first frame from which the value stays within a pixel of where it ends.
	const arrives = (pick: (f: GlideFrame) => number) => {
		let i = recorded.length - 1;
		while (i > 0 && Math.abs(pick(recorded[i - 1].value) - pick(last)) <= 1) i--;
		return recorded[i].t;
	};
	const edgeStarts = starts(edge);
	const rowStarts = starts(row);
	const edgeArrives = arrives(edge);
	const rowArrives = arrives(row);
	const halfway = recorded.find(
		(f) => Math.abs(edge(f.value) - edge(first)) >= Math.abs(edge(last) - edge(first)) / 2
	)!;
	const progress = (halfway.value.row - first.row) / (last.row - first.row);
	const span = edgeArrives - recorded[edgeStarts].t;
	expect(
		Math.abs(rowStarts - edgeStarts),
		`${label}: they start within a frame of each other`
	).toBeLessThanOrEqual(1);
	expect(progress, `${label}: the row is under way when the edge is halfway`).toBeGreaterThan(0.1);
	expect(progress, `${label}: the row is not there yet`).toBeLessThan(0.9);
	expect(
		rowArrives - edgeArrives,
		`${label}: the row arrives with the edge`
	).toBeGreaterThanOrEqual(-0.1 * span);
	expect(rowArrives - edgeArrives, `${label}: the row arrives with the edge`).toBeLessThanOrEqual(
		0.35 * span
	);
}

async function keyboardFocus(page: Page, target: Locator) {
	await target.focus();
	await expect(target).toBeFocused();
}

test.beforeEach(async ({ page }) => {
	await open(page, '/tabs');
});

test.describe('structure', () => {
	test('lists, tabs and panels carry the tabs roles and links', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await expect(panel.getByRole('tab')).toHaveCount(3);
		await expect(panel).not.toHaveAttribute('aria-orientation', 'vertical');
		const files = tab(panel, 'Files');
		await expect(files).toHaveAttribute('aria-selected', 'true');
		await expect(tab(panel, 'Terminal running')).toHaveAttribute('aria-selected', 'false');
		await expect(tab(panel, 'Inspector 3 events')).toHaveAttribute('aria-selected', 'false');

		const filesPanel = page.getByRole('tabpanel', { name: 'Files' });
		await expect(files).toHaveAttribute('aria-controls', (await filesPanel.getAttribute('id'))!);
		await expect(filesPanel).toHaveAttribute('aria-labelledby', (await files.getAttribute('id'))!);

		const settings = tablist(page, 'Settings');
		await expect(settings).toHaveAttribute('aria-orientation', 'vertical');
		const settingsRoot = page.locator('[data-slot="tabs"]').filter({ has: settings });
		await expect(settingsRoot.locator('[role="tabpanel"]')).toHaveCount(1);
		for (const name of ['Deployments', 'Snapshots', 'Logs', 'Access']) {
			await expect(tab(settings, name), `${name} has no panel in the DOM`).not.toHaveAttribute(
				'aria-controls',
				/.+/
			);
		}
	});

	test('disabled tabs are marked disabled and keep their place', async ({ page }) => {
		const host = tablist(page, 'Host');
		const metrics = tab(host, 'Metrics');
		await expect(metrics).toBeDisabled();
		await expect(host.getByRole('tab')).toHaveCount(3);
		await expect
			.poll(() => metrics.evaluate((el) => getComputedStyle(el).color))
			.toBe(await tokenColor(page, '--palta-color-content-disabled'));
	});

	test('tab text is secondary, the selected tab primary, the line the accent color', async ({
		page
	}) => {
		const panel = tablist(page, 'Panel');
		const color = (l: Locator) => l.evaluate((el) => getComputedStyle(el).color);
		expect(await color(tab(panel, 'Files'))).toBe(
			await tokenColor(page, '--palta-color-content-primary')
		);
		expect(await color(tab(panel, 'Terminal running'))).toBe(
			await tokenColor(page, '--palta-color-content-secondary')
		);
		const background = await indicatorOf(panel).evaluate(
			(el) => getComputedStyle(el).backgroundColor
		);
		expect(background).toBe(await tokenColor(page, '--palta-color-accent'));
	});
});

test.describe('pointer', () => {
	test('a click selects the tab and shows only its panel', async ({ page }) => {
		const settings = tablist(page, 'Settings');
		await tab(settings, 'Snapshots').click();
		await expect(tab(settings, 'Snapshots')).toHaveAttribute('aria-selected', 'true');
		await expect(tab(settings, 'General')).toHaveAttribute('aria-selected', 'false');
		await expect(page.getByRole('tabpanel', { name: 'Snapshots' })).toBeVisible();
		await expect(page.getByRole('tabpanel', { name: 'Snapshots' }).getByRole('heading')).toHaveText(
			'Snapshots'
		);
		await expect(page.getByRole('heading', { name: 'General', level: 3 })).toHaveCount(0);
	});

	test('a click on a disabled tab selects nothing', async ({ page }) => {
		const host = tablist(page, 'Host');
		await tab(host, 'Metrics').click({ force: true });
		await expect(tab(host, 'Overview')).toHaveAttribute('aria-selected', 'true');
		await expect(tab(host, 'Metrics')).toHaveAttribute('aria-selected', 'false');
		await expect(page.getByText('Metrics need the monitoring agent on this host.')).toBeVisible();
	});

	test('a kept panel stays in the DOM, hidden, with its state', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		const terminal = tab(panel, 'Terminal running');
		await terminal.click();
		const command = page.getByRole('textbox', { name: 'Command' });
		await command.fill('uptime');
		const id = (await terminal.getAttribute('aria-controls'))!;

		await tab(panel, 'Files').click();
		const kept = page.locator(`[id="${id}"]`);
		await expect(kept).toHaveCount(1);
		await expect(kept).toBeHidden();
		await expect(kept).toHaveAttribute('hidden', /.*/);
		await expect(terminal).toHaveAttribute('aria-controls', id);

		await terminal.click();
		await expect(command).toHaveValue('uptime');
	});
});

test.describe('keyboard', () => {
	test('arrow keys move and select, wrap at the ends, Home and End', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await tab(panel, 'Files').click();
		const steps: [string, string][] = [
			['ArrowRight', 'Terminal running'],
			['ArrowRight', 'Inspector 3 events'],
			['ArrowRight', 'Files'],
			['ArrowLeft', 'Inspector 3 events'],
			['Home', 'Files'],
			['End', 'Inspector 3 events']
		];
		for (const [key, name] of steps) {
			await page.keyboard.press(key);
			await expect(tab(panel, name), key).toBeFocused();
			await expect(tab(panel, name), key).toHaveAttribute('aria-selected', 'true');
		}
		await expect(page.getByRole('tabpanel', { name: 'Inspector 3 events' })).toBeVisible();
	});

	test('a vertical list moves with Up and Down only', async ({ page }) => {
		const settings = tablist(page, 'Settings');
		await tab(settings, 'General').click();
		const steps: [string, string][] = [
			['ArrowDown', 'Deployments'],
			['ArrowUp', 'General'],
			['ArrowUp', 'Access'],
			['ArrowDown', 'General'],
			['ArrowRight', 'General'],
			['ArrowLeft', 'General'],
			['End', 'Access'],
			['Home', 'General']
		];
		for (const [key, name] of steps) {
			await page.keyboard.press(key);
			await expect(tab(settings, name), key).toBeFocused();
			await expect(tab(settings, name), key).toHaveAttribute('aria-selected', 'true');
		}
	});

	test('arrow keys, Home and End skip a disabled tab', async ({ page }) => {
		const host = tablist(page, 'Host');
		await tab(host, 'Overview').click();
		const steps: [string, string][] = [
			['ArrowRight', 'Logs'],
			['ArrowLeft', 'Overview'],
			['ArrowLeft', 'Logs'],
			['Home', 'Overview'],
			['End', 'Logs']
		];
		for (const [key, name] of steps) {
			await page.keyboard.press(key);
			await expect(tab(host, name), key).toBeFocused();
		}
		await expect(tab(host, 'Metrics')).toHaveAttribute('aria-selected', 'false');
	});

	test('with Alt, Control or Meta held the arrow keys do nothing to the tabs', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await tab(panel, 'Files').click();
		for (const key of ['Alt+ArrowRight', 'Control+ArrowRight', 'Meta+ArrowRight', 'Control+End']) {
			await page.keyboard.press(key);
			await expect(tab(panel, 'Files'), key).toBeFocused();
			await expect(tab(panel, 'Files'), key).toHaveAttribute('aria-selected', 'true');
		}
	});

	test('Enter and Space select the focused tab', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await tab(panel, 'Terminal running').focus();
		await page.keyboard.press('Enter');
		await expect(tab(panel, 'Terminal running')).toHaveAttribute('aria-selected', 'true');
		await tab(panel, 'Inspector 3 events').focus();
		await page.keyboard.press('Space');
		await expect(tab(panel, 'Inspector 3 events')).toHaveAttribute('aria-selected', 'true');
	});

	test('the list is one Tab stop, and Tab then goes into the panel', async ({ page }) => {
		const settings = tablist(page, 'Settings');
		await tab(settings, 'Logs').click();
		await page.getByRole('button', { name: 'README.md' }).focus();
		await page.keyboard.press('Tab');
		await expect(tab(settings, 'Logs')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.getByRole('tabpanel', { name: 'Logs' })).toBeFocused();
		await page.keyboard.press('Shift+Tab');
		await expect(tab(settings, 'Logs')).toBeFocused();
	});

	test('a panel with nothing to tab to takes focus; one with buttons passes it on', async ({
		page
	}) => {
		const panel = tablist(page, 'Panel');
		await tab(panel, 'Files').click();
		await expect(page.getByRole('tabpanel', { name: 'Files' })).not.toHaveAttribute(
			'tabindex',
			/.*/
		);
		await page.keyboard.press('Tab');
		await expect(page.getByRole('button', { name: 'Close panel' })).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.getByRole('button', { name: 'deploy.ts' })).toBeFocused();

		await tab(panel, 'Inspector 3 events').click();
		const inspector = page.getByRole('tabpanel', { name: 'Inspector 3 events' });
		await expect(inspector).toHaveAttribute('tabindex', '0');
		await page.keyboard.press('Tab');
		await page.keyboard.press('Tab');
		await expect(inspector).toBeFocused();
	});

	test('the scroll viewport of a long list is not a Tab stop', async ({ page }) => {
		await keyboardFocus(page, tab(tablist(page, 'Panel, md'), 'Files'));
		await page.keyboard.press('Tab');
		await expect(tab(tablist(page, 'Hosts'), 'web-01')).toBeFocused();
		await page.keyboard.press('Tab');
		await expect(page.getByRole('tabpanel', { name: 'web-01' })).toBeFocused();
	});

	test('a tab focused from the keyboard shows a focus ring', async ({ page }) => {
		const settings = tablist(page, 'Settings');
		const general = tab(settings, 'General');
		const rest = await ring(general);
		await page.getByRole('button', { name: 'README.md' }).focus();
		await page.keyboard.press('Tab');
		await expect(general).toBeFocused();
		const focused = await ring(general);
		expect(focused.outline !== 'none' || focused.shadow !== 'none').toBe(true);
		expect(focused).not.toEqual(rest);
	});
});

test.describe('right to left', () => {
	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			const set = () => document.documentElement?.setAttribute('dir', 'rtl');
			set();
			new MutationObserver(set).observe(document, { childList: true });
		});
		await open(page, '/tabs');
	});

	test('Arrow Left moves to the next tab, laid out to the left', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await tab(panel, 'Files').click();
		const files = await rect(tab(panel, 'Files'));
		const terminal = await rect(tab(panel, 'Terminal running'));
		expect(terminal.x).toBeLessThan(files.x);
		await page.keyboard.press('ArrowLeft');
		await expect(tab(panel, 'Terminal running')).toBeFocused();
		await expect(tab(panel, 'Terminal running')).toHaveAttribute('aria-selected', 'true');
		await settled(panel, lineUnder, tab(panel, 'Terminal running'));
		await page.keyboard.press('ArrowRight');
		await expect(tab(panel, 'Files')).toBeFocused();
	});

	test('in a glide row the arrows move the pill the way they point; the row brings the tab to the middle', async ({
		page
	}) => {
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		const track = await rect(viewportOf(deployment));
		const overview = tab(deployment, 'Overview');
		await keyboardFocus(page, overview);
		await settled(deployment, covers, overview);
		const atStart = async () => {
			const list = await rect(deployment);
			return Math.abs(list.x + list.width - (track.x + track.width));
		};
		expect(await atStart(), 'the row starts at the right').toBeLessThanOrEqual(1);
		expect((await rect(tab(deployment, 'Deployments'))).x).toBeLessThan((await rect(overview)).x);

		const steps: [string, string][] = [
			['ArrowLeft', 'Deployments'],
			['ArrowRight', 'Overview'],
			['ArrowLeft', 'Deployments'],
			['ArrowLeft', 'Logs'],
			['ArrowLeft', 'Snapshots']
		];
		for (const [key, name] of steps) {
			await page.keyboard.press(key);
			await expect(tab(deployment, name), key).toBeFocused();
			await expect(tab(deployment, name), key).toHaveAttribute('aria-selected', 'true');
			await settled(deployment, covers, tab(deployment, name));
		}
		const snapshots = await rect(tab(deployment, 'Snapshots'));
		expect(
			Math.abs(center(snapshots).x - center(track).x),
			'Snapshots in the middle'
		).toBeLessThanOrEqual(2);

		await page.keyboard.press('End');
		await settled(deployment, covers, tab(deployment, 'Usage'));
		const end = await rect(deployment);
		expect(Math.abs(end.x - track.x), 'held at the left end').toBeLessThanOrEqual(1);
		await page.keyboard.press('Home');
		await settled(deployment, covers, overview);
		expect(await atStart(), 'back at the right end').toBeLessThanOrEqual(1);
	});

	test('in a glide column Up and Down keep their way and the column brings the tab to the middle', async ({
		page
	}) => {
		const column = tablist(page, 'Project settings');
		await keyboardFocus(page, tab(column, 'General'));
		await settled(column, covers, tab(column, 'General'));
		const track = await rect(viewportOf(column));
		for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
		const snapshots = tab(column, 'Snapshots');
		await expect(snapshots).toBeFocused();
		await expect(snapshots).toHaveAttribute('aria-selected', 'true');
		await settled(column, covers, snapshots);
		expect(Math.abs(center(await rect(snapshots)).y - center(track).y)).toBeLessThanOrEqual(2);

		await page.keyboard.press('End');
		await settled(column, covers, tab(column, 'Billing'));
		const list = await rect(column);
		expect(Math.abs(list.y + list.height - (track.y + track.height))).toBeLessThanOrEqual(1);
		await page.keyboard.press('ArrowUp');
		await expect(tab(column, 'Access')).toHaveAttribute('aria-selected', 'true');
	});
});

test.describe('indicator', () => {
	test('the line sits under the selected tab and ends under the next one', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await settled(panel, lineUnder, tab(panel, 'Files'));
		await tab(panel, 'Inspector 3 events').click();
		await settled(panel, lineUnder, tab(panel, 'Inspector 3 events'));
	});

	test('in a vertical list the line sits beside the tab at its start', async ({ page }) => {
		const settings = tablist(page, 'Settings');
		await settled(settings, lineBeside, tab(settings, 'General'));
		await tab(settings, 'Logs').click();
		await settled(settings, lineBeside, tab(settings, 'Logs'));
	});

	test('the segmented pill covers the selected tab', async ({ page }) => {
		const range = tablist(page, 'Range');
		await settled(range, covers, tab(range, 'Week'));
		await tab(range, 'Month').click();
		await settled(range, covers, tab(range, 'Month'));
		await tab(range, 'Day').click();
		await settled(range, covers, tab(range, 'Day'));
	});

	test(
		'the line slides by translate and scale over the quick duration',
		{ tag: '@motion' },
		async ({ page }) => {
			const panel = tablist(page, 'Panel');
			const quick = await tokenDuration(page, '--palta-duration-quick');
			const start = await indicatorBox(panel);
			const frames = await record(
				indicatorOf(panel),
				(el) => {
					const r = el.getBoundingClientRect();
					const h = el as HTMLElement;
					return {
						x: r.x,
						width: r.width,
						layout: [h.offsetLeft, h.offsetTop, h.offsetWidth, h.offsetHeight].join(',')
					};
				},
				() => click(tab(panel, 'Inspector 3 events')),
				quick * 3
			);
			const end = await rect(tab(panel, 'Inspector 3 events'));
			const layouts = new Set(frames.map((f) => f.value.layout));
			expect(layouts.size, 'the layout box never changes').toBe(1);
			const between = frames.filter(
				(f) => Math.abs(f.value.x - start.x) > 1 && Math.abs(f.value.x - end.x) > 1
			);
			expect(between.length, 'frames between the two tabs').toBeGreaterThan(1);
			const moved = frames.filter((f) => Math.abs(f.value.x - start.x) > 0.5);
			const arrived = frames.find((f) => Math.abs(f.value.x - end.x) <= 0.5);
			expect(arrived, 'the line arrives').toBeDefined();
			expect(arrived!.t - moved[0].t).toBeLessThanOrEqual(quick + 100);
		}
	);

	test(
		'the segmented pill slides by translate and keeps its corners',
		{ tag: '@motion' },
		async ({ page }) => {
			const range = tablist(page, 'Range');
			const month = tab(range, 'Month');
			const frames = await record(
				indicatorOf(range),
				(el) => {
					const s = getComputedStyle(el);
					return { scale: s.scale, transform: s.transform, x: el.getBoundingClientRect().x };
				},
				() => click(month),
				500
			);
			for (const { value } of frames) {
				expect(['none', '1'], 'no scale').toContain(value.scale);
				expect(value.transform).toBe('none');
			}
			expect(new Set(frames.map((f) => Math.round(f.value.x))).size).toBeGreaterThan(2);
		}
	);

	test(
		'a change during the slide carries on from where the line is',
		{ tag: '@motion' },
		async ({ page }) => {
			const panel = tablist(page, 'Panel');
			const files = await rect(tab(panel, 'Files'));
			const terminal = await rect(tab(panel, 'Terminal running'));
			const frames = await record(
				indicatorOf(panel),
				(el) => {
					const r = el.getBoundingClientRect();
					return r.x + r.width / 2;
				},
				async () => {
					await click(tab(panel, 'Terminal running'));
					const quarter = files.x + files.width / 2 + (terminal.x - files.x) / 4;
					await expect
						.poll(async () => {
							const b = await indicatorBox(panel);
							return b.x + b.width / 2;
						})
						.toBeGreaterThan(quarter);
					await click(tab(panel, 'Inspector 3 events'));
				},
				500
			);
			for (let i = 1; i < frames.length; i++) {
				expect(frames[i].value, `frame ${i} does not move back`).toBeGreaterThanOrEqual(
					frames[i - 1].value - 0.5
				);
			}
			await settled(panel, lineUnder, tab(panel, 'Inspector 3 events'));
		}
	);

	test('the indicator is out of the flow: selecting moves no tab and no panel', async ({
		page
	}) => {
		const settings = tablist(page, 'Settings');
		const section = page.getByRole('region', { name: 'Settings sections' });
		const tabs = settings.getByRole('tab');
		const before = await boxesIn(tabs, section);
		const [listBefore] = await boxesIn(settings, section);
		const [panelBefore] = await boxesIn(page.getByRole('tabpanel', { name: 'General' }), section);
		for (const name of ['Snapshots', 'Access', 'General']) {
			await tab(settings, name).click();
			await settled(settings, lineBeside, tab(settings, name));
			expect(await boxesIn(tabs, section), name).toEqual(before);
			expect((await boxesIn(settings, section))[0], name).toEqual(listBefore);
			const [panelBox] = await boxesIn(page.getByRole('tabpanel', { name }), section);
			expect(panelBox.y, name).toBe(panelBefore.y);
		}

		const panel = tablist(page, 'Panel');
		const panelSection = page.getByRole('region', { name: 'Panel', exact: true });
		const panelTabs = await boxesIn(panel.getByRole('tab'), panelSection);
		await tab(panel, 'Inspector 3 events').click();
		await settled(panel, lineUnder, tab(panel, 'Inspector 3 events'));
		expect(await boxesIn(panel.getByRole('tab'), panelSection)).toEqual(panelTabs);
	});

	test(
		'when a tab changes size the indicator moves with it at once',
		{ tag: '@motion' },
		async ({ page }) => {
			const panel = tablist(page, 'Panel');
			await settled(panel, lineUnder, tab(panel, 'Files'));
			const before = await rect(tab(panel, 'Inspector 3 events'));
			// Stands in for a label or a font that changes the width of the selected tab.
			await tab(panel, 'Files').evaluate((el) => {
				(el as HTMLElement).style.letterSpacing = '4px';
			});
			await frames(page, 2);
			const files = await rect(tab(panel, 'Files'));
			expect(files.width).toBeGreaterThan(0);
			expect((await rect(tab(panel, 'Inspector 3 events'))).x).not.toBe(before.x);
			expect(lineUnder(await indicatorBox(panel), files)).toBe(true);
		}
	);

	test('under reduced motion the indicator moves at once', { tag: '@motion' }, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		for (const [listName, from, to] of [
			['Panel', 'Files', 'Inspector 3 events'],
			['Range', 'Week', 'Month']
		] as const) {
			const list = tablist(page, listName);
			const start = await indicatorBox(list);
			const frames = await record(
				indicatorOf(list),
				(el) => el.getBoundingClientRect().x,
				() => click(tab(list, to)),
				300
			);
			const end = await indicatorBox(list);
			expect(end.x).not.toBeCloseTo(start.x, 0);
			const between = frames.filter(
				(f) => Math.abs(f.value - start.x) > 0.5 && Math.abs(f.value - end.x) > 0.5
			);
			expect(between, `${listName}: ${from} to ${to}`).toEqual([]);
		}
	});
});

test.describe('scrolling line list', () => {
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

test.describe('sizes', () => {
	test('tabs are 28px and 32px tall, as tall as Buttons of the same size', async ({ page }) => {
		for (const [size, px] of [
			['sm', 28],
			['md', 32]
		] as const) {
			const segmented = tablist(page, `Range, ${size}`);
			const line = tablist(page, `Panel, ${size}`);
			const exportButton = page
				.locator('.row')
				.filter({ has: segmented })
				.getByRole('button', { name: 'Export' });
			expect((await rect(exportButton)).height, `${size} button`).toBe(px);
			expect((await rect(segmented)).height, `${size} segmented list`).toBe(px);
			for (const t of await boxes(line.getByRole('tab'))) expect(t.height, `${size} tab`).toBe(px);
		}
	});
});

test.describe('glide', () => {
	const centred = async (list: Locator, name: string) => {
		const track = await rect(viewportOf(list));
		const t = await rect(tab(list, name));
		return Math.abs(center(t).x - center(track).x);
	};

	test('the pill settles on the selected tab, which slides to the middle of the track', async ({
		page
	}) => {
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		await settled(deployment, covers, tab(deployment, 'Overview'));
		const track = await rect(viewportOf(deployment));
		const snapshots = await rect(tab(deployment, 'Snapshots'));
		// Snapshots runs past the end of the track: click its visible part.
		await page.mouse.click((snapshots.x + track.x + track.width) / 2, center(snapshots).y);
		await expect(tab(deployment, 'Snapshots')).toHaveAttribute('aria-selected', 'true');
		await settled(deployment, covers, tab(deployment, 'Snapshots'));
		expect(await centred(deployment, 'Snapshots')).toBeLessThanOrEqual(2);

		await page.keyboard.press('End');
		await expect(tab(deployment, 'Usage')).toHaveAttribute('aria-selected', 'true');
		await settled(deployment, covers, tab(deployment, 'Usage'));
		const end = await rect(deployment);
		expect(
			Math.abs(end.x + end.width - (track.x + track.width)),
			'held at the end'
		).toBeLessThanOrEqual(1);
	});

	test(
		'the facing edge leads and passes the tab, the other follows',
		{ tag: '@motion' },
		async ({ page }) => {
			const deployment = tablist(page, 'Deployment');
			await deployment.scrollIntoViewIfNeeded();
			await settled(deployment, covers, tab(deployment, 'Overview'));
			await page.evaluate((src) => {
				(window as Window & { __drawn?: typeof drawn }).__drawn = new Function(`return (${src})`)();
			}, drawn.toString());
			const frames = await record(
				deployment,
				(el) => {
					const draw = (window as Window & { __drawn?: (el: Element) => Box }).__drawn!;
					const pill = draw(el.querySelector('[data-slot="tabs-indicator"]')!);
					const target = el.querySelectorAll('[role="tab"]')[2].getBoundingClientRect();
					return {
						left: pill.x,
						right: pill.x + pill.width,
						target: [target.left, target.right]
					};
				},
				() => click(tab(deployment, 'Logs')),
				900
			);
			const parsed = frames.map((f) => f.value);
			const first = parsed[0];
			const moving = parsed.find(
				(p) => Math.abs(p.left - first.left) > 2 || Math.abs(p.right - first.right) > 2
			);
			expect(moving, 'the pill moves').toBeDefined();
			const target = parsed.at(-1)!.target;
			expect(
				parsed.filter((p) => p.left > first.left + 1 && p.left < target[0] - 1).length,
				'frames between the two tabs'
			).toBeGreaterThan(1);
			expect(moving!.right - first.right, 'the right edge leads').toBeGreaterThan(
				moving!.left - first.left
			);
			expect(
				parsed.some((p) => p.right > p.target[1] + 0.5),
				'the right edge passes the tab'
			).toBe(true);
			expect(
				parsed.some((p) => p.right - p.left > p.target[1] - p.target[0] + 2),
				'the pill stretches across the gap'
			).toBe(true);
			const last = parsed.at(-1)!;
			expect(Math.abs(last.left - last.target[0])).toBeLessThanOrEqual(1);
			expect(Math.abs(last.right - last.target[1])).toBeLessThanOrEqual(1);
		}
	);

	test('a longer duration slows the pill and the slide alike', async ({ page }) => {
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		// The durations a selection starts on the indicator: the pill's two edges and the slide.
		const durations = async (name: string) => {
			const target = tab(deployment, name);
			const timing = await target.evaluate(async (t) => {
				(t as HTMLElement).click();
				// Svelte runs the selection's effects in a microtask, and they start the indicator's motion.
				await new Promise((resolve) => setTimeout(resolve));
				const indicator = t.parentElement!.querySelector('[data-slot="tabs-indicator"]')!;
				const animations = indicator.getAnimations();
				const timing: Record<string, number> = {};
				for (const animation of animations) {
					const key = animation instanceof CSSTransition ? animation.transitionProperty : 'slide';
					timing[key] = Number(animation.effect!.getComputedTiming().duration);
				}
				await Promise.allSettled(animations.map((animation) => animation.finished));
				return timing;
			});
			await settled(deployment, covers, target);
			const atEnd = () =>
				viewportOf(deployment).evaluate((v) => {
					const max = v.scrollWidth - v.clientWidth;
					return v.scrollLeft <= 1 || v.scrollLeft >= max - 1;
				});
			await expect
				.poll(
					async () => (await centred(deployment, name)) <= 2 || (await atEnd()),
					`${name} in the middle of the track, or the row at an end`
				)
				.toBe(true);
			return timing;
		};
		const normal = await durations('Logs');
		await page.getByRole('checkbox', { name: 'Slow motion' }).check();
		// Both selections move forward, so each edge keeps its role as the lead or the trail.
		const slow = await durations('Snapshots');
		// The example sets five times the moderate duration while slow motion is on.
		for (const motion of ['--palta-tabs-pill-start', '--palta-tabs-pill-end', 'slide']) {
			expect(normal[motion], `${motion} runs`).toBeGreaterThan(0);
			expect(slow[motion] / normal[motion], motion).toBeCloseTo(5, 2);
		}
	});

	test('pressing a tab reaches the pill toward it; release selects, Escape takes it back', async ({
		page
	}) => {
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		await settled(deployment, covers, tab(deployment, 'Overview'));
		const rest = await indicatorBox(deployment);
		const logs = center(await rect(tab(deployment, 'Logs')));

		await page.mouse.move(logs.x, logs.y);
		await page.mouse.down();
		await expect
			.poll(
				async () =>
					(await indicatorBox(deployment)).x +
					(await indicatorBox(deployment)).width -
					(rest.x + rest.width)
			)
			.toBeGreaterThan(0.5);
		const reach = await indicatorBox(deployment);
		expect(reach.x + reach.width - (rest.x + rest.width), 'a few pixels').toBeLessThanOrEqual(12);
		await expect(tab(deployment, 'Overview')).toHaveAttribute('aria-selected', 'true');
		await page.mouse.up();
		await expect(tab(deployment, 'Logs')).toHaveAttribute('aria-selected', 'true');
		await settled(deployment, covers, tab(deployment, 'Logs'));

		const logsRest = await indicatorBox(deployment);
		const deployments = center(await rect(tab(deployment, 'Deployments')));
		await page.mouse.move(deployments.x, deployments.y);
		await page.mouse.down();
		await expect
			.poll(async () => logsRest.x - (await indicatorBox(deployment)).x)
			.toBeGreaterThan(0.5);
		await page.keyboard.press('Escape');
		await settled(deployment, covers, tab(deployment, 'Logs'));
		await page.mouse.move(deployments.x, deployments.y + 200);
		await page.mouse.up();
		await expect(tab(deployment, 'Logs')).toHaveAttribute('aria-selected', 'true');

		await page.mouse.move(deployments.x, deployments.y);
		await page.mouse.down();
		await expect
			.poll(async () => logsRest.x - (await indicatorBox(deployment)).x)
			.toBeGreaterThan(0.5);
		await page.mouse.move(deployments.x, deployments.y + 200);
		await page.mouse.up();
		await settled(deployment, covers, tab(deployment, 'Logs'));
		await expect(tab(deployment, 'Logs')).toHaveAttribute('aria-selected', 'true');
	});

	test('a press reaches the pill 5% of the way to the tab, at most 6px', async ({ page }) => {
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		const overview = tab(deployment, 'Overview');
		await settled(deployment, covers, overview);
		const rest = await indicatorBox(deployment);
		const from = center(await rect(overview)).x;
		// The reach once the pill holds still, or NaN while it moves.
		const reach = async () => {
			const a = await indicatorBox(deployment);
			await frames(page, 2);
			const b = await indicatorBox(deployment);
			return sameBox(a, b, 0.1) ? b.x + b.width - (rest.x + rest.width) : NaN;
		};
		for (const [name, capped] of [
			['Deployments', false],
			['Logs', true]
		] as const) {
			const pressed = center(await rect(tab(deployment, name)));
			const share = (pressed.x - from) * 0.05;
			expect(share > 6.5, `${name} is ${capped ? 'past' : 'within'} the limit`).toBe(capped);
			expect(share).toBeGreaterThan(2);
			await page.mouse.move(pressed.x, pressed.y);
			await page.mouse.down();
			await expect.poll(reach, name).toBeCloseTo(Math.min(share, 6), 0);
			expect(
				Math.abs((await indicatorBox(deployment)).x - rest.x),
				'the far edge holds'
			).toBeLessThanOrEqual(0.5);
			await page.mouse.move(pressed.x, pressed.y + 200);
			await page.mouse.up();
			await settled(deployment, covers, overview);
			await expect(overview).toHaveAttribute('aria-selected', 'true');
		}
	});

	test('after Escape the pill stays back while the press holds, and a release on the tab selects it', async ({
		page
	}) => {
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		const overview = tab(deployment, 'Overview');
		await settled(deployment, covers, overview);
		const rest = await indicatorBox(deployment);
		const logs = center(await rect(tab(deployment, 'Logs')));

		await page.mouse.move(logs.x, logs.y);
		await page.mouse.down();
		await expect
			.poll(async () => {
				const b = await indicatorBox(deployment);
				return b.x + b.width - (rest.x + rest.width);
			})
			.toBeGreaterThan(0.5);
		await page.keyboard.press('Escape');
		await settled(deployment, covers, overview);
		await frames(page, 4);
		expect(sameBox(await indicatorBox(deployment), rest, 0.5), 'still back').toBe(true);
		await expect(overview).toHaveAttribute('aria-selected', 'true');

		await page.mouse.up();
		await expect(tab(deployment, 'Logs')).toHaveAttribute('aria-selected', 'true');
		await settled(deployment, covers, tab(deployment, 'Logs'));
	});

	test('with manual activation the keys move focus and the row; Enter and Space select', async ({
		page
	}) => {
		await page.getByRole('checkbox', { name: 'Manual activation' }).check();
		const deployment = tablist(page, 'Deployment');
		await deployment.scrollIntoViewIfNeeded();
		const track = await rect(viewportOf(deployment));
		const overview = tab(deployment, 'Overview');
		const usage = tab(deployment, 'Usage');
		await keyboardFocus(page, overview);
		await settled(deployment, covers, overview);

		await page.keyboard.press('ArrowRight');
		await expect(tab(deployment, 'Deployments')).toBeFocused();
		await page.keyboard.press('End');
		await expect(usage).toBeFocused();
		await expect(overview).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByText('Overview for storefront')).toBeVisible();
		await expect
			.poll(async () => {
				const list = await rect(deployment);
				return Math.abs(list.x + list.width - (track.x + track.width));
			}, 'the row slides the focused tab into view')
			.toBeLessThanOrEqual(1);
		await settled(deployment, covers, overview);

		await page.keyboard.press('Enter');
		await expect(usage).toHaveAttribute('aria-selected', 'true');
		await settled(deployment, covers, usage);
		await page.keyboard.press('Home');
		await expect(overview).toBeFocused();
		await expect(usage).toHaveAttribute('aria-selected', 'true');
		await page.keyboard.press('Space');
		await expect(overview).toHaveAttribute('aria-selected', 'true');
		await settled(deployment, covers, overview);
		await expect(page.getByText('Overview for storefront')).toBeVisible();
	});

	test(
		'the row slides in step with the pill: they start together and arrive together',
		{ tag: '@motion' },
		async ({ page }) => {
			const deployment = tablist(page, 'Deployment');
			// Slow motion stretches the glide, so a frame is a small share of it.
			await page.getByRole('checkbox', { name: 'Slow motion' }).check();
			await deployment.scrollIntoViewIfNeeded();
			const overview = tab(deployment, 'Overview');
			await keyboardFocus(page, overview);
			await settled(deployment, covers, overview);
			await page.evaluate((src) => {
				(window as Window & { __drawn?: typeof drawn }).__drawn = new Function(`return (${src})`)();
			}, drawn.toString());

			for (const [key, lead, name] of [
				['End', 'end', 'Usage'],
				['Home', 'start', 'Overview']
			] as const) {
				// The pill's edges and the row's scroll offset, in pixels from the start of the list.
				const recorded = await record(
					deployment,
					(el) => {
						const draw = (window as Window & { __drawn?: (el: Element) => Box }).__drawn!;
						const list = el.getBoundingClientRect();
						const track = el.closest('[data-slot="scroll-area-viewport"]')!.getBoundingClientRect();
						const pill = draw(el.querySelector('[data-slot="tabs-indicator"]')!);
						return {
							start: pill.x - list.x,
							end: pill.x + pill.width - list.x,
							row: track.x - list.x
						};
					},
					() => press(page, key),
					2600
				);
				await expect(tab(deployment, name)).toHaveAttribute('aria-selected', 'true');
				expectInStep(recorded, lead, key);
				await settled(deployment, covers, tab(deployment, name));
			}
		}
	);

	test('keys select without the reach and slide the tab to the middle', async ({ page }) => {
		const column = tablist(page, 'Project settings');
		await keyboardFocus(page, tab(column, 'General'));
		await settled(column, covers, tab(column, 'General'));
		for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
		const environment = tab(column, 'Environment');
		await expect(environment).toBeFocused();
		await expect(environment).toHaveAttribute('aria-selected', 'true');
		await settled(column, covers, environment);
		const track = await rect(viewportOf(column));
		expect(Math.abs(center(await rect(environment)).y - center(track).y)).toBeLessThanOrEqual(2);

		await page.keyboard.press('End');
		await settled(column, covers, tab(column, 'Billing'));
		const list = await rect(column);
		expect(Math.abs(list.y + list.height - (track.y + track.height))).toBeLessThanOrEqual(1);
	});

	test('the track shows no scrollbar; the wheel and a trackpad scroll it', async ({ page }) => {
		const deployment = tablist(page, 'Deployment');
		const column = tablist(page, 'Project settings');
		for (const list of [deployment, column]) {
			const gap = await viewportOf(list).evaluate((el) => {
				const v = el as HTMLElement;
				return [v.offsetHeight - v.clientHeight, v.offsetWidth - v.clientWidth];
			});
			expect(gap).toEqual([0, 0]);
			const bar = page
				.locator('[data-slot="scroll-area"]')
				.filter({ has: list })
				.locator('[data-slot="scroll-area-scrollbar"]');
			const b = await bar.boundingBox();
			expect(b === null || b.width === 0 || b.height === 0).toBe(true);
		}

		await page.getByRole('checkbox', { name: 'Slow motion' }).scrollIntoViewIfNeeded();
		const general = tab(column, 'General');
		const y0 = (await rect(general)).y;
		await page.mouse.move(center(await rect(general)).x, center(await rect(general)).y);
		await page.mouse.wheel(0, 80);
		await expect.poll(async () => (await rect(general)).y).toBeLessThan(y0 - 10);
		await expect(general).toHaveAttribute('aria-selected', 'true');

		const overview = tab(deployment, 'Overview');
		const x0 = (await rect(overview)).x;
		await page.mouse.move(center(await rect(overview)).x, center(await rect(overview)).y);
		await page.mouse.wheel(80, 0);
		await expect.poll(async () => (await rect(overview)).x, 'trackpad').toBeLessThan(x0 - 10);
	});

	test('Shift and the wheel scroll the track', async ({ page, browserName }) => {
		test.skip(
			browserName === 'webkit',
			'Linux WebKit (WPE) does not turn Shift and a vertical wheel into a horizontal scroll'
		);
		await page.getByRole('checkbox', { name: 'Slow motion' }).scrollIntoViewIfNeeded();
		const overview = tab(tablist(page, 'Deployment'), 'Overview');
		const x0 = (await rect(overview)).x;
		await page.mouse.move(center(await rect(overview)).x, center(await rect(overview)).y);
		await page.keyboard.down('Shift');
		await page.mouse.wheel(0, 80);
		await page.keyboard.up('Shift');
		await expect.poll(async () => (await rect(overview)).x).toBeLessThan(x0 - 10);
	});

	test(
		'under reduced motion the pill and the row move at once and a press does not reach',
		{ tag: '@motion' },
		async ({ page }) => {
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const deployment = tablist(page, 'Deployment');
			await deployment.scrollIntoViewIfNeeded();
			await settled(deployment, covers, tab(deployment, 'Overview'));
			const rest = await indicatorBox(deployment);
			const logs = center(await rect(tab(deployment, 'Logs')));
			await page.mouse.move(logs.x, logs.y);
			await page.mouse.down();
			await frames(page, 2);
			await frames(page, 2);
			expect(sameBox(await indicatorBox(deployment), rest, 0.5), 'no reach').toBe(true);
			await page.mouse.up();
			await settled(deployment, covers, tab(deployment, 'Logs'));

			const states = await record(
				deployment,
				(el) => {
					const ind = el.querySelector('[data-slot="tabs-indicator"]')!;
					return `${getComputedStyle(ind).clipPath}|${Math.round(el.getBoundingClientRect().x)}`;
				},
				() => press(page, 'End'),
				400
			);
			expect(
				new Set(states.map((f) => f.value)).size,
				'one jump, no frames between'
			).toBeLessThanOrEqual(2);
			await settled(deployment, covers, tab(deployment, 'Usage'));
		}
	);
});

test.describe('touch', () => {
	test('a tap selects a tab', { tag: '@touch' }, async ({ page }) => {
		const settings = tablist(page, 'Settings');
		const logs = tab(settings, 'Logs');
		await logs.scrollIntoViewIfNeeded();
		const c = center(await rect(logs));
		await page.touchscreen.tap(c.x, c.y);
		await expect(logs).toHaveAttribute('aria-selected', 'true');
		await expect(page.getByRole('tabpanel', { name: 'Logs' })).toBeVisible();
	});

	test('a swipe scrolls a long list and not the page', { tag: '@touch' }, async ({ page }) => {
		const hosts = tablist(page, 'Hosts');
		await hosts.scrollIntoViewIfNeeded();
		const web01 = tab(hosts, 'web-01');
		const start = await rect(web01);
		const scroll = await outerScroll(hosts, 1);
		const v = await rect(viewportOf(hosts));
		const finger = await Finger.on(page);
		await finger.drag(
			{ x: v.x + v.width - 20, y: center(v).y },
			{ x: v.x + 20, y: center(v).y },
			{ pace: 0 }
		);
		await expect.poll(async () => (await rect(web01)).x).toBeLessThan(start.x - 20);
		expect(await outerScroll(hosts, 1)).toEqual(scroll);
		await expect(web01).toHaveAttribute('aria-selected', 'true');
	});

	test(
		'a tap on a glide tab selects it and slides it to the middle',
		{ tag: '@touch' },
		async ({ page }) => {
			const deployment = tablist(page, 'Deployment');
			await deployment.scrollIntoViewIfNeeded();
			const logs = tab(deployment, 'Logs');
			const c = center(await rect(logs));
			await page.touchscreen.tap(c.x, c.y);
			await expect(logs).toHaveAttribute('aria-selected', 'true');
			await settled(deployment, covers, logs);
			const track = await rect(viewportOf(deployment));
			expect(Math.abs(center(await rect(logs)).x - center(track).x)).toBeLessThanOrEqual(2);
		}
	);
});
