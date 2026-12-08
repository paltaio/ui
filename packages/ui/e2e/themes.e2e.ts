import { test as base, expect, type Page } from '@playwright/test';
import { open, pages } from './gallery.js';

const [reference, ...others] = ['carbon', 'graphite', 'paper'] as const;
type Theme = typeof reference | (typeof others)[number];
const start = new Date('2026-06-01T12:00:00Z');

/** One page per theme, kept open for every route a worker compares. */
const test = base.extend<object, { themed: Record<Theme, Page> }>({
	themed: [
		async ({ browser }, use, { project }) => {
			const openTheme = async (theme: Theme) => {
				const context = await browser.newContext({
					baseURL: project.use.baseURL,
					viewport: { width: 1440, height: 900 },
					reducedMotion: 'reduce'
				});
				// Demos that run on timers, such as simulated uploads and streams, are held at their
				// first frame, so each theme measures the same state. The paused clock also holds
				// requestAnimationFrame callbacks.
				await context.clock.install({ time: start });
				await context.clock.pauseAt(start);
				await context.addInitScript(
					(theme) =>
						localStorage.setItem(
							'palta-ui.gallery.appearance',
							JSON.stringify({ theme, accent: 'neutral' })
						),
					theme
				);
				return context.newPage();
			};
			const [carbon, graphite, paper] = await Promise.all([
				openTheme('carbon'),
				openTheme('graphite'),
				openTheme('paper')
			]);
			await use({ carbon, graphite, paper });
			await Promise.all([carbon, graphite, paper].map((page) => page.context().close()));
		},
		{ scope: 'worker' }
	]
});

test.describe.configure({ mode: 'parallel' });
test.skip(({ browserName }) => browserName !== 'chromium', 'layout is compared in one engine');

interface Measured {
	label: string;
	box: string;
	style: Record<string, string>;
}

/**
 * Every element on the page, keyed by its place in the tree: its border box rounded to half a
 * pixel, the computed values a theme must leave alone, and which of its edges paint at all (a
 * border side, outline or shadow layer whose color is fully transparent paints nothing).
 */
const measure = (page: Page) =>
	page.evaluate(() => {
		const properties = [
			'font-weight',
			'outline-offset',
			...['top', 'right', 'bottom', 'left'].map((side) => `border-${side}-width`),
			...['top-left', 'top-right', 'bottom-right', 'bottom-left'].map(
				(corner) => `border-${corner}-radius`
			),
			...['top', 'right', 'bottom', 'left'].map((side) => `padding-${side}`)
		];
		const half = (value: number) => Math.round(value * 2) / 2;
		const alpha = (color: string) => {
			const match = /(?:,|\/)\s*([\d.e-]+)(%?)\s*\)$/.exec(color);
			if (color === 'transparent') return 0;
			if (!match || (color.startsWith('rgb(') && !color.includes('/'))) return 1;
			return Number(match[1]) / (match[2] ? 100 : 1);
		};
		/** Splits a comma-separated list, leaving commas inside parentheses alone. */
		const layers = (list: string) => {
			const out: string[] = [];
			let depth = 0;
			let start = 0;
			for (let i = 0; i < list.length; i++) {
				if (list[i] === '(') depth++;
				else if (list[i] === ')') depth--;
				else if (list[i] === ',' && depth === 0) {
					out.push(list.slice(start, i).trim());
					start = i + 1;
				}
			}
			out.push(list.slice(start).trim());
			return out;
		};
		const edges = (style: CSSStyleDeclaration) => {
			const sides = ['top', 'right', 'bottom', 'left'].map((side) => {
				const width = parseFloat(style.getPropertyValue(`border-${side}-width`));
				const paints =
					width > 0 &&
					!['none', 'hidden'].includes(style.getPropertyValue(`border-${side}-style`)) &&
					alpha(style.getPropertyValue(`border-${side}-color`)) > 0;
				return paints ? side[0] : '-';
			});
			const outline =
				style.outlineStyle !== 'none' &&
				parseFloat(style.outlineWidth) > 0 &&
				alpha(style.outlineColor) > 0;
			const shadows =
				style.boxShadow === 'none'
					? []
					: layers(style.boxShadow).map((layer) => {
							const color = /^(\w+\([^)]*\)|[a-z]+)/.exec(layer)?.[1] ?? '';
							return alpha(color) > 0 ? 'on' : 'off';
						});
			return `border ${sides.join('')}, outline ${outline ? 'on' : 'off'}, shadow [${shadows.join(' ')}]`;
		};
		const segment = (el: Element) => {
			const slot = el.getAttribute('data-slot');
			const name = [...el.classList].find((name) => !name.startsWith('svelte-'));
			return `${el.localName}${slot ? `[${slot}]` : ''}${name ? `.${name}` : ''}`;
		};
		const labelOf = (el: Element, path: string[]) => {
			const title = el
				.closest('section[aria-labelledby]')
				?.querySelector(':scope > h2')?.textContent;
			return `${title ? `"${title.trim()}" ` : ''}${path.slice(-4).join(' > ')}`;
		};

		const out: Record<string, Measured> = {};
		const visit = (el: Element, key: string, path: string[]) => {
			const style = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			const values: Record<string, string> = { edges: edges(style) };
			for (const property of properties) values[property] = style.getPropertyValue(property);
			out[key] = {
				label: labelOf(el, path),
				box: [r.x, r.y, r.width, r.height].map(half).join(', '),
				style: values
			};
			// Children of hidden="until-found" are display-locked (content-visibility: hidden), so
			// Chromium can report either 0 or their uncollapsed box for them.
			if (el.getAttribute('hidden') === 'until-found') return;
			[...el.children].forEach((child, i) =>
				visit(child, `${key}/${i}`, [...path, segment(child)])
			);
		};
		visit(document.body, 'body', ['body']);
		return out;
	});

/**
 * The outlines around each of the first few elements Tab reaches from the page heading: on the
 * element, and on any ancestor that draws one, as a wrapper does for its input.
 */
async function focusRings(page: Page) {
	await page.locator('main h1').click();
	const rings: string[] = [];
	for (let i = 0; i < 4; i++) {
		await page.keyboard.press('Tab');
		rings.push(
			await page.evaluate(() => {
				const focused = document.activeElement;
				if (!focused || focused === document.body) return 'nothing focused';
				const name =
					focused.getAttribute('aria-label') ?? focused.textContent?.trim().slice(0, 30) ?? '';
				const outlines: string[] = [];
				for (let el: Element | null = focused; el && el !== document.body; el = el.parentElement) {
					const style = getComputedStyle(el);
					if (el !== focused && style.outlineStyle === 'none') continue;
					outlines.push(
						`${el.localName} outline ${style.outlineStyle} ${style.outlineWidth} offset ${style.outlineOffset}`
					);
				}
				return `${focused.localName} "${name}": ${outlines.join('; ')}`;
			})
		);
	}
	return rings;
}

/** The measured properties that a child inherits from its parent. */
const inherited = new Set(['font-weight']);

/**
 * The differences between two measurements, one line each, with a count when many elements share
 * it. A difference shows only where it starts: an inherited value on an element whose parent
 * differs the same way came from the parent, and a box whose parent's box moved was moved with it.
 */
function compare(
	theme: Theme,
	expected: Record<string, Measured>,
	actual: Record<string, Measured>
) {
	const lines: string[] = [];
	for (const key of Object.keys(expected)) {
		if (!(key in actual)) lines.push(`${expected[key].label}: missing in ${theme}`);
	}
	for (const [key, found] of Object.entries(actual)) {
		const want = expected[key];
		if (!want) {
			lines.push(`${found.label}: only in ${theme}`);
			continue;
		}
		const cut = key.lastIndexOf('/');
		const parent = cut === -1 ? undefined : key.slice(0, cut);
		const wantParent = parent === undefined ? undefined : expected[parent];
		const foundParent = parent === undefined ? undefined : actual[parent];
		for (const [property, value] of Object.entries(want.style)) {
			const changed = found.style[property];
			if (changed === value) continue;
			const fromParent =
				inherited.has(property) &&
				wantParent?.style[property] === value &&
				foundParent?.style[property] === changed;
			if (!fromParent) {
				lines.push(`${want.label}: ${property} ${value} in ${reference}, ${changed} in ${theme}`);
			}
		}
		if (found.box !== want.box && wantParent?.box === foundParent?.box) {
			lines.push(`${want.label}: box ${want.box} in ${reference}, ${found.box} in ${theme}`);
		}
	}
	const counts = Map.groupBy(lines, (line) => line);
	return [...counts].map(([line, { length }]) =>
		length > 1 ? `${line} (${length} elements)` : line
	);
}

for (const { path, label } of pages) {
	test(`${label} has one layout and one focus ring in every theme`, async ({ themed }) => {
		const all = [reference, ...others];
		await Promise.all(
			all.map(async (theme) => {
				await open(themed[theme], path);
				await expect(themed[theme].locator('html')).toHaveAttribute('data-theme', theme);
			})
		);
		const [expected, ...rest] = await Promise.all(all.map((theme) => measure(themed[theme])));
		const layout = others.flatMap((theme, i) => compare(theme, expected, rest[i]));
		expect.soft(layout, `${label}: elements that differ from ${reference}`).toEqual([]);

		const [rings, ...otherRings] = await Promise.all(all.map((theme) => focusRings(themed[theme])));
		const focus = others.flatMap((theme, i) =>
			otherRings[i].flatMap((ring, n) =>
				ring === rings[n] ? [] : [`Tab ${n + 1}: ${rings[n]} in ${reference}, ${ring} in ${theme}`]
			)
		);
		expect.soft(focus, `${label}: focus rings that differ from ${reference}`).toEqual([]);
	});
}
