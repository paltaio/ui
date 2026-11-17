import { expect, test, type Locator, type Page } from '@playwright/test';
import { frames, waitForStillPage } from './animation.js';
import { openForced, probe, still } from './forced-colors.js';
import { example, open } from './gallery.js';
import { boxes, center, rect, sameBox, within, type Box, type Point } from './geometry.js';
import { click, outerScroll, press, record, type Frame } from './motion.js';
import { Finger } from './pointer.js';
import { pixels, tokenColor, tokenDuration } from './tokens.js';

const tablist = (page: Page, name: string) => page.getByRole('tablist', { name, exact: true });
const tab = (list: Locator, name: string) => list.getByRole('tab', { name, exact: true });
const indicatorOf = (list: Locator) => list.locator('[data-slot="tabs-indicator"]');
/** The tab whose name starts with `label`, as a tab with a count or a dot is named. */
const labeled = (list: Locator, label: string) =>
	list.getByRole('tab', { name: new RegExp(`^${label}\\b`) });
/** The count or the dot after the label of a tab. */
const countMarkOf = (target: Locator, part: 'count-badge' | 'count-dot') =>
	target.locator(`[data-slot="tabs-mark"] [data-slot="${part}"]`);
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

test.describe('keyboard', () => {
	test('with Alt, Control or Meta held the arrow keys do nothing to the tabs', async ({ page }) => {
		const panel = tablist(page, 'Panel');
		await tab(panel, 'Files').click();
		for (const key of ['Alt+ArrowRight', 'Control+ArrowRight', 'Meta+ArrowRight', 'Control+End']) {
			await page.keyboard.press(key);
			await expect(tab(panel, 'Files'), key).toBeFocused();
			await expect(tab(panel, 'Files'), key).toHaveAttribute('aria-selected', 'true');
		}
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
});

test.describe('indicator', () => {
	test('in a vertical list the line sits beside the tab at its start', async ({ page }) => {
		const settings = tablist(page, 'Settings');
		await settled(settings, lineBeside, tab(settings, 'General'));
		await tab(settings, 'Logs').click();
		await settled(settings, lineBeside, tab(settings, 'Logs'));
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

test.describe('layout', () => {
	test('a segmented list in a row takes the width of its tabs; the button beside it keeps its own', async ({
		page
	}) => {
		const region = example(page, 'Segmented');
		const list = await rect(tablist(page, 'Range'));
		const exportButton = region.getByRole('button', { name: 'Export', exact: true });
		const button = await rect(exportButton);
		// The toolbar puts space-3 between its items.
		const gap = button.x - (list.x + list.width);
		expect(gap, 'the button follows the list').toBeCloseTo(
			await pixels(page, '--palta-space-3'),
			0
		);
		const content = await exportButton.evaluate((el) => {
			const range = document.createRange();
			range.selectNodeContents(el);
			const r = range.getBoundingClientRect();
			return { x: r.x, y: r.y, width: r.width, height: r.height };
		});
		expect(within(content, button), 'the button holds its icon and label').toBe(true);
		expect(within(button, await rect(region)), 'the button is inside the example').toBe(true);
	});
});

test.describe('forced colors', () => {
	test('a selected segmented or glide tab looks different from when it is not selected', async ({
		page
	}) => {
		await openForced(page, '/tabs');
		for (const [list, name] of [
			['Range', 'Day'],
			['Deployment', 'Logs']
		]) {
			const target = tab(tablist(page, list), name);
			await target.scrollIntoViewIfNeeded();
			await expect(target).toHaveAttribute('aria-selected', 'false');
			const off = await still(target);

			await target.click();
			await expect(target).toHaveAttribute('aria-selected', 'true');
			expect(
				(await still(target)).equals(off),
				`${list}: selected and not are the same pixels`
			).toBe(false);
		}
	});

	test('a count on a selected segmented tab and a dot on a selected glide tab are HighlightText', async ({
		page
	}) => {
		await openForced(page, '/tabs');
		const region = example(page, 'Counts');
		const highlightText = (await probe(page, 'forced-color-adjust: none; color: HighlightText'))
			.color;

		const issues = region.getByRole('tablist', { name: 'Issues', exact: true });
		const openIssues = labeled(issues, 'Open');
		await openIssues.click();
		await expect(openIssues).toHaveAttribute('aria-selected', 'true');
		const count = countMarkOf(openIssues, 'count-badge');
		await expect(count).toBeVisible();
		// The selected tab's color transitions; the colors are read once it rests.
		await waitForStillPage(page);
		expect(await count.evaluate((el) => getComputedStyle(el).color)).toBe(highlightText);

		const glide = region.getByRole('tablist', { name: 'Run history, glide', exact: true });
		const logs = labeled(glide, 'Logs');
		await logs.click();
		await expect(logs).toHaveAttribute('aria-selected', 'true');
		await region.getByRole('button', { name: 'New output', exact: true }).click();
		const dot = countMarkOf(logs, 'count-dot');
		await expect(dot).toBeVisible();
		await waitForStillPage(page);
		expect(await dot.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(highlightText);
	});

	test('a dot on a line tab, idle or selected, in a column and on an idle glide tab is ButtonText', async ({
		page
	}) => {
		await openForced(page, '/tabs');
		const buttonText = (await probe(page, 'forced-color-adjust: none; color: ButtonText')).color;
		const region = example(page, 'Counts');
		const dotOf = (list: Locator, name: string) => countMarkOf(labeled(list, name), 'count-dot');
		const line = region.getByRole('tablist', { name: 'Run history', exact: true }).first();
		const glide = region.getByRole('tablist', { name: 'Run history, glide', exact: true });
		const column = tablist(page, 'People');
		/** The dot's fill once nothing on the page moves and the pointer is off the tabs. */
		const fill = async (dot: Locator) => {
			await expect(dot).toBeVisible();
			await page.mouse.move(0, 0);
			await waitForStillPage(page);
			return dot.evaluate((el) => getComputedStyle(el).backgroundColor);
		};

		expect(await fill(dotOf(line, 'Logs')), 'idle line tab').toBe(buttonText);
		expect(await fill(dotOf(glide, 'Logs')), 'idle glide tab').toBe(buttonText);
		expect(await fill(dotOf(column, 'Requests')), 'idle tab in a column').toBe(buttonText);

		const logs = labeled(line, 'Logs');
		await logs.click();
		await expect(logs).toHaveAttribute('aria-selected', 'true');
		await region.getByRole('button', { name: 'New output', exact: true }).click();
		expect(await fill(dotOf(line, 'Logs')), 'selected line tab').toBe(buttonText);
	});
});

test.describe('glide', () => {
	const centred = async (list: Locator, name: string) => {
		const track = await rect(viewportOf(list));
		const t = await rect(tab(list, name));
		return Math.abs(center(t).x - center(track).x);
	};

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

test.describe('closable tabs', () => {
	/** The Terminals example: its tab list, its closable tabs and its add button. */
	async function terminals(page: Page) {
		const region = example(page, 'Terminals');
		await expect(region).toBeVisible();
		const list = region.getByRole('tablist', { name: 'Terminals', exact: true });
		await list.scrollIntoViewIfNeeded();
		return {
			region,
			list,
			closable: list.locator('[role="tab"][data-closable]'),
			add: region.getByRole('button', { name: 'New terminal', exact: true }),
			bar: region.locator('[data-slot="tabs-bar"]')
		};
	}

	const markOf = (t: Locator) => t.locator('[data-slot="tabs-close"]');
	const opacity = (l: Locator) => l.evaluate((el) => getComputedStyle(el).opacity);

	/** Presses the middle button at `from` and releases it at `to`. */
	async function middle(page: Page, from: Point, to: Point) {
		await page.mouse.move(from.x, from.y);
		await page.mouse.down({ button: 'middle' });
		await page.mouse.move(to.x, to.y, { steps: 4 });
		await page.mouse.up({ button: 'middle' });
		await frames(page, 2);
	}

	test('hovering an unselected terminal tab shows its mark', async ({ page }) => {
		const { list } = await terminals(page);
		const target = tab(list, 'Terminal 2');
		await expect(target).toHaveAttribute('aria-selected', 'false');
		await page.mouse.move(0, 0);
		await expect.poll(() => opacity(markOf(target))).toBe('0');
		await target.hover();
		await expect.poll(() => opacity(markOf(target))).toBe('1');
	});

	test('the middle button closes the tab it is pressed and released on, and only that', async ({
		page
	}) => {
		const { region, list } = await terminals(page);
		const tabs = list.getByRole('tab');

		const second = center(await rect(tab(list, 'Terminal 2')));
		await middle(page, second, second);
		await expect(tab(list, 'Terminal 2')).toHaveCount(0);
		const count = await tabs.count();

		// Pressed on one tab and released on another.
		const first = tab(list, 'Terminal 1');
		await middle(page, center(await rect(first)), center(await rect(tab(list, 'Events'))));
		await expect(tabs).toHaveCount(count);

		// Released outside the list, then pressed outside it and released on the tab.
		const outside = center(await rect(region.getByRole('heading', { name: 'Terminals' })));
		await middle(page, center(await rect(first)), outside);
		await middle(page, outside, center(await rect(first)));
		await expect(tabs).toHaveCount(count);
		await expect(first).toBeVisible();
	});

	test('each press of the add button selects a new tab in view, 390px wide', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		const { list, add, bar } = await terminals(page);
		const tabs = list.getByRole('tab');
		const track = viewportOf(list);
		await add.scrollIntoViewIfNeeded();
		for (let press = 1; press <= 8; press++) {
			const count = await tabs.count();
			await add.click();
			await expect(tabs).toHaveCount(count + 1);
			// The new tab goes before Events, the last tab.
			const added = tabs.nth(count - 1);
			await expect(added, `press ${press}`).toHaveAttribute('aria-selected', 'true');
			await expect(tabs.last()).toHaveAccessibleName('Events');
			await expect
				.poll(async () => within(await rect(added), await rect(track)), `press ${press}`)
				.toBe(true);
			expect(within(await rect(add), await rect(bar)), `press ${press}`).toBe(true);
		}
	});

	test('with two tabs left the add button follows the last tab', async ({ page }) => {
		const { list, add, closable } = await terminals(page);
		await tab(list, 'Terminal 1').click();
		for (let i = 0; i < 3; i++) await page.keyboard.press('Delete');
		await expect(closable).toHaveCount(0);
		await expect(list.getByRole('tab')).toHaveCount(2);
		const last = await rect(list.getByRole('tab').last());
		const gap = (await rect(add)).x - (last.x + last.width);
		expect(gap).toBeGreaterThanOrEqual(-0.5);
		expect(gap).toBeLessThanOrEqual((await pixels(page, '--palta-space-1')) + 1);
	});

	test('in a glide sm list a click 3px above the mark closes the tab', async ({ page }) => {
		const { region, list } = await terminals(page);
		await region.getByRole('switch', { name: 'Glide', exact: true }).check();
		await region.getByRole('switch', { name: 'Small', exact: true }).check();
		await expect(list).toHaveAttribute('data-variant', 'glide');
		await expect(list).toHaveAttribute('data-size', 'sm');
		const target = tab(list, 'Terminal 1');
		await settled(list, covers, tab(list, 'Files'));
		const t = await rect(target);
		const m = await rect(markOf(target));
		const point = { x: m.x + m.width / 2, y: m.y - 3 };
		expect(point.y, 'the point is on the tab').toBeGreaterThan(t.y);
		await page.mouse.click(point.x, point.y);
		await expect(target).toHaveCount(0);
	});

	test(
		'on touch every closable tab shows its mark and tabs are row height',
		{ tag: '@touch' },
		async ({ page }) => {
			const { list, add, closable } = await terminals(page);
			const marks = closable.locator('[data-slot="tabs-close"]');
			await expect(marks).toHaveCount(3);
			for (const m of await marks.all()) await expect.poll(() => opacity(m)).toBe('1');

			const row = await pixels(page, '--palta-row-h');
			expect((await rect(tab(list, 'Terminal 1'))).height).toBe(row);
			expect((await rect(add)).height).toBe(row);
		}
	);
});
