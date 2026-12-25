import { test, expect, type JSHandle, type Page } from '@playwright/test';
import { open, pages } from './gallery.js';
import { contrast } from './paint.js';

const start = new Date('2026-06-01T12:00:00Z');
/** Before `start`, so the clock never runs past the pause between installing and pausing. */
const installed = new Date('2026-06-01T11:59:00Z');
/** Past this many stops a page is cut short, so a focus trap fails instead of timing out. */
const cap = 300;

/** The width of every focus ring, in pixels. */
const ringWidth = 2;

/**
 * The items that sit flush in a container, where a ring outside would meet it, so their ring is
 * drawn 2px inside their edge. Every other ring stands `--palta-focus-offset` outside, and one
 * drawn inside fails, so an item missing from these lists shows up.
 * - items of a track or bar: ToggleGroup items and segmented radios (`.palta-segments`), tabs of
 *   every variant (`[role="tab"]` in a tab list, `child` tabs included), NavTabs links and the
 *   cells of its bar, the Tabs bar's end buttons, buttons of a ButtonGroup, the button at the end of
 *   an Input;
 * - rows: Sidebar buttons and group triggers, ListRow targets, Tree items, Card link rows;
 * - cells: the day buttons of a calendar grid;
 * - header rows and buttons inside a box: Reasoning and ToolCall triggers, the Label menu button;
 * - container rings: ScrollArea viewports, CodeBlock and Prose `pre` blocks, tab panels, Question.
 */
const flush = [
	'.palta-segments > .palta-segment',
	'.palta-segments .palta-segment-input',
	'.palta-tabs-list [role="tab"]',
	'.palta-nav-tabs-link',
	'.palta-nav-tabs-cell',
	'.palta-tabs-end .palta-button',
	'.palta-button-group > .palta-button',
	'.palta-input-end > .palta-button',
	'.palta-sidebar-button',
	'.palta-sidebar-group-trigger',
	'.palta-list-row-target',
	'.palta-tree-item',
	'.palta-card-row[data-kind="link"]',
	'.palta-calendar-day',
	'.palta-reasoning-trigger',
	'.palta-tool-call-trigger',
	'.palta-label-more',
	'.palta-scroll-area-viewport',
	'.palta-code-block-pre',
	'.palta-prose pre',
	'[role="tabpanel"]',
	'.palta-question',
	// The gallery's own rows and the buttons on the clipping edges of its example panels.
	'.examples .row',
	'.files button',
	'.panel-header > .palta-button',
	'.palta-resizable-content > .bar > .palta-button',
	'.details-header > .palta-button'
].join(', ');

/** Flush only on a coarse pointer, where the SortableList handle fills its row. */
const coarseFlush = '.palta-sortable-list-handle';

/** Fills a ring inside a control must reach 3:1 against. */
const fills = [
	'--palta-color-action',
	'--palta-color-action-hover',
	'--palta-color-tone-danger-solid',
	'--palta-color-tone-danger-solid-hover'
];

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
test.describe.configure({ mode: 'parallel' });

/** An outline that changed when focus arrived, with the values the ring must have. */
interface Ring {
	path: string;
	style: string;
	width: string;
	offset: string;
	color: string;
	/** `--palta-focus-offset` outside, or minus the ring width on a flush item. */
	wantOffset: string;
	/**
	 * `--palta-color-focus`, or `--palta-color-focus-danger` for an invalid control. In forced colors,
	 * `HighlightText` on a Highlight background and `CanvasText` on any other. A ring inside an
	 * accent or danger fill is held to its contrast instead.
	 */
	wantColor: string;
	/** The nearest ancestor that cuts the ring off, with how far the ring runs past its padding box. */
	clipped: string | null;
	/** A ring drawn inside the edge of an item that is not listed as flush. */
	strayInside: boolean;
	/** For a ring inside an accent or danger fill: the fill, and the pixels of the ring and the fill. */
	onFill: { fill: string; ring: number[]; under: number[] } | null;
}

interface Stop {
	/**
	 * The focused element, or null on the body, on an earlier stop or across `main`'s edge. Focus
	 * in an open hover card counts as inside `main` when its trigger is.
	 */
	focused: string | null;
	rings: Ring[];
}

/**
 * Opens a page as the themes test does: carbon with the neutral accent, the clock paused at its
 * first frame, and forced colors on when asked.
 */
async function openPage(page: Page, path: string, forced: boolean) {
	await page.clock.install({ time: installed });
	await page.clock.pauseAt(start);
	await page.addInitScript(() =>
		localStorage.setItem(
			'palta-ui.gallery.appearance',
			JSON.stringify({ theme: 'carbon', accent: 'neutral' })
		)
	);
	if (forced) await page.emulateMedia({ forcedColors: 'active' });
	await open(page, path);
	if (forced) {
		expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true);
	}
}

/** Every element's outline as it paints, or `none`, to tell a focus ring from an outline at rest. */
const outlines = (page: Page) =>
	page.evaluateHandle(() => {
		const map = new WeakMap<Element, string>();
		for (const el of document.querySelectorAll('*')) {
			const style = getComputedStyle(el);
			const paints = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
			map.set(
				el,
				paints
					? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset} ${style.outlineColor}`
					: 'none'
			);
		}
		return map;
	});

/**
 * The focused element and every outline that differs from `rest`: on the element, on an ancestor
 * that draws the ring for it, as a field does for its input, or on a part inside it, as a tree item
 * does on its row. An element added after `rest` was taken counts only when it holds the focused
 * element or sits inside it, which leaves out a tooltip that opens on focus.
 */
const stop = (
	page: Page,
	rest: JSHandle<WeakMap<Element, string>>,
	seen: JSHandle<WeakSet<Element>>,
	probe: JSHandle<HTMLElement>,
	inMain: boolean,
	forced: boolean
) =>
	page.evaluate(
		([rest, seen, probe, inMain, forced, flush, coarseFlush, fills, ringWidth]): Stop => {
			const segment = (el: Element) => {
				const slot = el.getAttribute('data-slot');
				const name = [...el.classList].find((name) => !name.startsWith('svelte-'));
				return `${el.localName}${slot ? `[${slot}]` : ''}${name ? `.${name}` : ''}`;
			};
			const pathOf = (el: Element) => {
				const path: string[] = [];
				for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
					path.unshift(segment(n));
				}
				const title = el
					.closest('section[aria-labelledby]')
					?.querySelector(':scope > h2')
					?.textContent?.trim();
				return `${title ? `"${title}" ` : ''}${path.slice(-4).join(' > ')}`;
			};

			const focused = document.activeElement;
			const card = focused?.closest('[data-slot="hover-card-content"]');
			const anchor = card
				? document.querySelector(`[aria-controls="${CSS.escape(card.id)}"]`)
				: focused;
			if (
				!focused ||
				focused === document.body ||
				seen.has(focused) ||
				(anchor?.closest('main') != null) !== inMain
			) {
				return { focused: null, rings: [] };
			}
			seen.add(focused);
			// An invalid field, or a radio of an invalid group, takes the danger ring.
			const token = focused.closest('[aria-invalid="true"]')
				? '--palta-color-focus-danger'
				: '--palta-color-focus';
			const flushItem =
				focused.matches(flush) ||
				(matchMedia('(pointer: coarse)').matches && focused.matches(coarseFlush));

			/** A color value as the browser computes it. */
			const resolve = (value: string) => {
				probe.style.color = value;
				return getComputedStyle(probe).color;
			};
			const fillColors = new Set(fills.map((name) => resolve(`var(${name})`)));
			const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
			if (!canvas) throw new Error('no 2d context');
			/** The sRGB pixel, alpha last, that `colors` paint one over another. */
			const paint = (...colors: string[]) => {
				canvas.clearRect(0, 0, 1, 1);
				for (const color of colors) {
					canvas.fillStyle = color;
					canvas.fillRect(0, 0, 1, 1);
				}
				return [...canvas.getImageData(0, 0, 1, 1).data];
			};
			/** The first background color that paints, from `el` out. */
			const backdrop = (el: Element) => {
				for (let n: Element | null = el; n; n = n.parentElement) {
					const color = getComputedStyle(n).backgroundColor;
					if (paint(color)[3] > 0) return color;
				}
				return null;
			};
			/**
			 * What a ring `band` px outside `box` lies on: the first background that paints under the
			 * middle of each side of the ring, past `el` and its parts, where the four sides agree;
			 * else the first background from `el`'s parent out. A ring can lie on a fill that is not
			 * an ancestor's, as an action Button's does on a ListRow's target.
			 */
			const backdropAround = (el: Element, box: DOMRect, band: number) => {
				const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
				const found = new Set(
					[
						[box.left - band, middle.y],
						[box.right + band, middle.y],
						[middle.x, box.top - band],
						[middle.x, box.bottom + band]
					].map(([x, y]) => {
						for (const n of document.elementsFromPoint(x, y)) {
							if (el.contains(n)) continue;
							const color = getComputedStyle(n).backgroundColor;
							if (paint(color)[3] > 0) return color;
						}
						return null;
					})
				);
				const [color] = found;
				return found.size === 1 && color !== null ? color : backdrop(el.parentElement ?? el);
			};

			/** The rings to measure: outlines that changed, and one on the focused element's pseudo. */
			const drawn: {
				el: Element;
				path: string;
				style: CSSStyleDeclaration;
				/** The border box the outline is drawn around. */
				box: () => DOMRect;
				/** A ring on the focused element's `::before` or `::after`. */
				onPseudo?: true;
			}[] = [];
			const paints = (style: CSSStyleDeclaration) =>
				style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
			// In forced colors a hovered part draws a 1px Highlight line inside its box. The pointer
			// rests on the heading, and as the walk scrolls, other parts pass under it. That line, on a
			// hovered element other than the focused one, is not a focus ring.
			const hoverLine = `solid 1px -1px ${resolve('Highlight')}`;
			// In forced colors a list panel draws a 1px CanvasText edge inside its box. A hover card
			// opens when its trigger takes focus, so its edge has no rest state; on a panel other than
			// the focused element, that edge is not a focus ring.
			const panelEdge = `solid 1px -1px ${resolve('CanvasText')}`;
			for (const el of document.querySelectorAll('*')) {
				const before =
					rest.get(el) ?? (el.contains(focused) || focused.contains(el) ? 'none' : undefined);
				if (before === undefined) continue;
				const style = getComputedStyle(el);
				if (!paints(style)) continue;
				const now = `${style.outlineStyle} ${style.outlineWidth} ${style.outlineOffset} ${style.outlineColor}`;
				if (now === before) continue;
				if (forced && el !== focused && now === hoverLine && el.matches(':hover')) continue;
				if (forced && el !== focused && now === panelEdge && el.matches('.palta-list')) continue;
				drawn.push({ el, path: pathOf(el), style, box: () => el.getBoundingClientRect() });
			}
			// A line tab draws its ring on `::before`, a box placed inside the tab by its insets.
			for (const pseudo of ['::before', '::after']) {
				const style = getComputedStyle(focused, pseudo);
				if (!paints(style)) continue;
				const inset = (side: string) => parseFloat(style.getPropertyValue(side)) || 0;
				const box = () => {
					const tab = focused.getBoundingClientRect();
					if (style.position !== 'absolute') return tab;
					return new DOMRect(
						tab.left + focused.clientLeft + inset('left'),
						tab.top + focused.clientTop + inset('top'),
						focused.clientWidth - inset('left') - inset('right'),
						focused.clientHeight - inset('top') - inset('bottom')
					);
				};
				drawn.push({
					el: focused,
					path: `${pathOf(focused)}${pseudo}`,
					style,
					box,
					onPseudo: true
				});
			}

			const rings: Ring[] = [];
			for (const { el, path, style, box: measure, onPseudo } of drawn) {
				const offset = parseFloat(style.outlineOffset);
				const inside = offset < 0;
				const out = offset + parseFloat(style.outlineWidth);
				// Focus scrolls the element only just into view, so the ring is centered first: what
				// is cut off then stays cut off however far the ancestors scroll.
				el.scrollIntoView({ block: 'center', inline: 'center' });
				const box = measure();
				// In forced colors a ring is CanvasText, or HighlightText where it lies on Highlight.
				const band = offset + parseFloat(style.outlineWidth) / 2;
				let under: string | null = null;
				if (forced && inside) under = backdrop(el);
				else if (forced && onPseudo) under = backdrop(el.parentElement ?? el);
				else if (forced) under = backdropAround(el, box, band);
				const onHighlight = under !== null && under === resolve('Highlight');
				probe.style.color = forced
					? onHighlight
						? 'HighlightText'
						: 'CanvasText'
					: style.getPropertyValue(token);
				probe.style.outlineOffset = flushItem
					? `${-ringWidth}px`
					: style.getPropertyValue('--palta-focus-offset');
				const want = getComputedStyle(probe);
				const wantColor = want.color;
				const wantOffset = want.outlineOffset;
				let onFill: Ring['onFill'] = null;
				const fill = flushItem && !forced ? backdrop(el) : null;
				if (fill && fillColors.has(fill)) {
					onFill = { fill, ring: paint(fill, style.outlineColor), under: paint(fill) };
				}
				const ring = {
					left: box.left - out,
					top: box.top - out,
					right: box.right + out,
					bottom: box.bottom + out
				};
				let clipped: string | null = null;
				for (
					let n = el.parentElement;
					n && n !== document.documentElement && !clipped;
					n = n.parentElement
				) {
					const clip = getComputedStyle(n);
					// A ring longer than a scrollport cannot show whole on that axis, however it scrolls.
					const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
					const clipsX =
						clip.overflowX !== 'visible' &&
						!(scrolls(clip.overflowX) && ring.right - ring.left > n.clientWidth);
					const clipsY =
						clip.overflowY !== 'visible' &&
						!(scrolls(clip.overflowY) && ring.bottom - ring.top > n.clientHeight);
					if (!clipsX && !clipsY) continue;
					const outer = n.getBoundingClientRect();
					const left = outer.left + n.clientLeft;
					const top = outer.top + n.clientTop;
					const past = {
						left: clipsX ? left - ring.left : 0,
						right: clipsX ? ring.right - (left + n.clientWidth) : 0,
						top: clipsY ? top - ring.top : 0,
						bottom: clipsY ? ring.bottom - (top + n.clientHeight) : 0
					};
					const sides = Object.entries(past)
						.filter(([, by]) => by > 0.5)
						.map(([side, by]) => `${Math.round(by * 10) / 10}px ${side}`);
					if (sides.length > 0) clipped = `${pathOf(n)} (${sides.join(', ')})`;
				}
				rings.push({
					path,
					style: style.outlineStyle,
					width: style.outlineWidth,
					offset: style.outlineOffset,
					color: style.outlineColor,
					wantOffset,
					wantColor,
					clipped,
					strayInside: !flushItem && offset < 0,
					onFill
				});
			}
			return { focused: pathOf(focused), rings };
		},
		[rest, seen, probe, inMain, forced, flush, coarseFlush, fills, ringWidth] as const
	);

/**
 * Tabs through every element inside `main`, or every one outside it, and lists each focus ring
 * that is not a solid 2px outline in `--palta-color-focus`, `--palta-color-focus-danger` on an
 * invalid control, or in forced colors `HighlightText` on Highlight and `CanvasText` elsewhere;
 * that does not stand `--palta-focus-offset` outside, or 2px inside a listed flush item; that is
 * drawn inside an item that is not listed; that reaches less than 3:1 against the accent or
 * danger fill it sits inside; or that an ancestor's overflow cuts off with the ring scrolled into
 * view. Several elements with the same difference share a line and a count.
 */
async function tabThrough(page: Page, inMain: boolean, forced: boolean) {
	// Resolves the tokens each ring is held to. It stays in the page for the whole walk: adding and
	// removing an element on every stop restyles a long page each time.
	const probe = await page.evaluateHandle(() =>
		document.body.appendChild(document.createElement('span'))
	);
	const rest = await outlines(page);
	const seen = await page.evaluateHandle(() => new WeakSet<Element>());
	const lines: string[] = [];
	let stops = 0;
	for (; stops < cap; stops++) {
		await page.keyboard.press('Tab');
		const { focused, rings } = await stop(page, rest, seen, probe, inMain, forced);
		if (focused === null) break;
		if (rings.length === 0) lines.push(`${focused}: no focus ring`);
		for (const ring of rings) {
			const on = ring.path === focused ? '' : ` (ring on ${ring.path})`;
			if (ring.clipped) lines.push(`${focused}${on}: ring cut off by ${ring.clipped}`);
			if (ring.strayInside) {
				lines.push(`${focused}${on}: rings ${ring.offset} inside but is not a listed flush item`);
				continue;
			}
			const wrong =
				ring.style !== 'solid' ||
				ring.width !== `${ringWidth}px` ||
				ring.offset !== ring.wantOffset ||
				// A ring on an accent or danger fill takes a color that stands out on it instead.
				(!ring.onFill && ring.color !== ring.wantColor);
			if (!forced && ring.onFill) {
				const ratio = Math.round(contrast(ring.onFill.ring, ring.onFill.under) * 100) / 100;
				if (ratio < 3) {
					lines.push(
						`${focused}${on}: ring ${ring.color} reaches ${ratio}:1 on ${ring.onFill.fill}`
					);
				}
			}
			if (!wrong) continue;
			lines.push(
				`${focused}${on}: ${ring.style} ${ring.width} offset ${ring.offset} ${ring.color}` +
					`, want solid ${ringWidth}px offset ${ring.wantOffset} ${ring.wantColor}`
			);
		}
	}
	await probe.evaluate((el) => el.remove());
	expect(stops, `focus still moving after ${cap} stops`).toBeLessThan(cap);
	const counts = Map.groupBy(lines, (line) => line);
	return [...counts].map(([line, { length }]) => (length > 1 ? `${line} (${length}x)` : line));
}

for (const forced of [false, true]) {
	const mode = forced ? ' in forced colors' : '';

	test(`the gallery shell draws one focus ring${mode}`, async ({ page, browserName }) => {
		test.skip(forced && browserName !== 'chromium', 'forced colors are emulated in Chromium only');
		await openPage(page, '/', forced);
		const wrong = await tabThrough(page, false, forced);
		expect(wrong, `the gallery shell: focus rings off the one style${mode}`).toEqual([]);
	});

	for (const { path, label } of pages) {
		test(`${label} draws one focus ring${mode}`, async ({ page, browserName }) => {
			test.skip(
				forced && browserName !== 'chromium',
				'forced colors are emulated in Chromium only'
			);
			await openPage(page, path, forced);
			await page.locator('main h1').click();
			const wrong = await tabThrough(page, true, forced);
			expect(wrong, `${label} (${path}): focus rings off the one style${mode}`).toEqual([]);
		});
	}
}
