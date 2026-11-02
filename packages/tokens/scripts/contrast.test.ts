import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { mix } from './color.ts';
import { tokensJson } from './json.ts';
import { readSteps, type Input } from './resolver.ts';
import type { Color, TokenEntry } from './types.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const json = tokensJson(steps);

type Rgb = [number, number, number];

const RAD = Math.PI / 180;

/** Gamma-encoded sRGB channels, clipped to the sRGB gamut. Alpha is ignored. */
function srgb({ components: [l, c, h] }: Color): Rgb {
	const a = c * Math.cos(h * RAD);
	const b = c * Math.sin(h * RAD);
	const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const linear = [
		4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
		-1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
		-0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc
	];
	return linear.map((value) => {
		const x = Math.min(1, Math.max(0, value));
		return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
	}) as Rgb;
}

/** Paints `color` over an opaque backdrop. Browsers blend in gamma-encoded sRGB. */
function over(color: Color, backdrop: Rgb): Rgb {
	const alpha = color.alpha ?? 1;
	const top = srgb(color);
	return top.map((value, i) => value * alpha + backdrop[i] * (1 - alpha)) as Rgb;
}

/** WCAG 2.x relative luminance. */
function luminance(rgb: Rgb): number {
	const [r, g, b] = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio of two opaque colors. */
function ratio(a: Rgb, b: Rgb): number {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
}

/** WCAG 2.x contrast ratio of `color` painted over `backdrop`. */
const contrast = (color: Color, backdrop: Rgb) => ratio(over(color, backdrop), backdrop);

const SURFACES = ['base', 'canvas', 'card', 'overlay'];

interface Pair {
	label: string;
	ratio: number;
}

/**
 * The pairs below `min`, in every permutation of `tokens.json`. Theme and accent set these colors;
 * density and font set none.
 */
function below(
	min: number,
	pairs: (color: (path: string) => Color, input: Input) => Pair[]
): string[] {
	const failures = new Set<string>();
	for (const { input, tokens } of json.permutations) {
		const color = (path: string) => {
			const token: TokenEntry | undefined = tokens[path];
			if (token?.type !== 'color') throw new Error(`${path} is not a color`);
			return token.value;
		};
		for (const { label, ratio: value } of pairs(color, input)) {
			if (value < min) {
				failures.add(`${input.theme} ${input.accent}: ${label} is ${value.toFixed(2)}:1`);
			}
		}
	}
	return [...failures];
}

const surface = (color: (path: string) => Color, name: string) =>
	srgb(color(`color.surface.${name}`));

/** The four surfaces, and the card fill over the canvas. */
const fills = (color: (path: string) => Color) => [
	...SURFACES.map((name) => ({ name: `surface.${name}`, backdrop: surface(color, name) })),
	{ name: 'card-fill', backdrop: over(color('color.card-fill'), surface(color, 'canvas')) }
];

describe('contrast', () => {
	test('syntax colors pass 4.5:1 on the base, canvas and card surfaces', () => {
		const paths = Object.keys(json.permutations[0].tokens).filter((p) => p.startsWith('code.'));
		expect(paths.length).toBeGreaterThan(0);
		const failures = below(4.5, (color) =>
			paths.flatMap((path) =>
				['base', 'canvas', 'card'].map((name) => ({
					label: `${path} on surface.${name}`,
					ratio: contrast(color(path), surface(color, name))
				}))
			)
		);
		expect(failures).toEqual([]);
	});

	test('text is at least 4.5:1 on every surface and the card fill, bare and under the hover and selected fills', () => {
		const failures = below(4.5, (color) =>
			['primary', 'secondary', 'tertiary'].flatMap((tier) => {
				const text = color(`color.content.${tier}`);
				return fills(color).flatMap(({ name, backdrop }) => [
					{ label: `content.${tier} on ${name}`, ratio: contrast(text, backdrop) },
					{
						label: `content.${tier} on ${name} under state.hover`,
						ratio: contrast(text, over(color('color.state.hover'), backdrop))
					},
					{
						label: `content.${tier} on ${name} under state.selected`,
						ratio: contrast(text, over(color('color.state.selected'), backdrop))
					}
				]);
			})
		);
		expect(failures).toEqual([]);
	});

	// Link text, the action fill, the progress bar and the Tabs line are all the accent color.
	test('the accent is at least 4.5:1 on every surface and the card fill', () => {
		const failures = below(4.5, (color) =>
			fills(color).map(({ name, backdrop }) => ({
				label: `color.accent on ${name}`,
				ratio: contrast(color('color.accent'), backdrop)
			}))
		);
		expect(failures).toEqual([]);
	});

	// A Danger button's hover fill is the danger color mixed 88% with the primary text color.
	test('on-action, on-danger and on-find-current are at least 4.5:1 on their fills', () => {
		const failures = below(4.5, (color) => {
			const danger = color('color.status.danger');
			const onDanger = color('color.on-danger');
			return [
				{
					label: 'color.on-action on color.action',
					ratio: contrast(color('color.on-action'), srgb(color('color.action')))
				},
				{
					label: 'color.on-action on color.action-hover',
					ratio: contrast(color('color.on-action'), srgb(color('color.action-hover')))
				},
				{
					label: 'color.on-danger on color.status.danger',
					ratio: contrast(onDanger, srgb(danger))
				},
				{
					label: 'color.on-danger on the danger hover',
					ratio: contrast(
						onDanger,
						srgb(mix(danger, color('color.content.primary'), 0.88, 'oklab'))
					)
				},
				{
					label: 'color.on-find-current on color.find-current',
					ratio: contrast(color('color.on-find-current'), srgb(color('color.find-current')))
				}
			];
		});
		expect(failures).toEqual([]);
	});

	test('primary text is at least 4.5:1 on the selection over every surface', () => {
		const failures = below(4.5, (color) =>
			SURFACES.map((name) => ({
				label: `content.primary on color.selection over surface.${name}`,
				ratio: contrast(
					color('color.content.primary'),
					over(color('color.selection'), surface(color, name))
				)
			}))
		);
		expect(failures).toEqual([]);
	});

	test('status text is at least 4.5:1 and the neutral and disabled icons 3:1 on every surface', () => {
		const tones = (paths: string[], color: (path: string) => Color) =>
			paths.flatMap((tone) =>
				SURFACES.map((name) => ({
					label: `status.${tone} on surface.${name}`,
					ratio: contrast(color(`color.status.${tone}`), surface(color, name))
				}))
			);
		const failures = [
			...below(4.5, (color) => tones(['success', 'info', 'progress', 'warning', 'danger'], color)),
			...below(3, (color) => tones(['neutral', 'disabled'], color))
		];
		expect(failures).toEqual([]);
	});

	test('terminal text and terminal errors are at least 4.5:1 on the base surface', () => {
		const failures = below(4.5, (color) =>
			['color.content.terminal', 'color.terminal-error'].map((path) => ({
				label: `${path} on surface.base`,
				ratio: contrast(color(path), surface(color, 'base'))
			}))
		);
		expect(failures).toEqual([]);
	});

	// The scroll area has no background, so its thumb sits on whatever surface the scroll area is on.
	test('the scroll area thumb is at least 3.4:1 against every surface', () => {
		const failures = below(3.4, (color) =>
			SURFACES.map((name) => ({
				label: `color.scroll-thumb on surface.${name}`,
				ratio: contrast(color('color.scroll-thumb'), surface(color, name))
			}))
		);
		expect(failures).toEqual([]);
	});

	// The ring is drawn inside the row, over its fill.
	test('the row focus ring is at least 3:1 on every surface, bare and under the hover and selected fills', () => {
		const failures = below(3, (color) =>
			SURFACES.flatMap((name) => {
				const ring = color('focus-line');
				const plain = surface(color, name);
				return [
					{ label: `focus-line on surface.${name}`, ratio: contrast(ring, plain) },
					{
						label: `focus-line on surface.${name} under state.hover`,
						ratio: contrast(ring, over(color('color.state.hover'), plain))
					},
					{
						label: `focus-line on surface.${name} under state.selected`,
						ratio: contrast(ring, over(color('color.state.selected'), plain))
					}
				];
			})
		);
		expect(failures).toEqual([]);
	});

	/*
	 * A control's ring is drawn on its edge, over the surface, where it touches the fill of a
	 * Primary or Danger button. In the neutral accent the action fill is close to the ring color, so
	 * the ring must stand apart from it too; a colored fill is measured against the surface only.
	 * The checked segment and the segmented Tabs pill draw their ring inside the pill:
	 * `control-fill-on` over the `control-fill` track.
	 */
	test('the focus ring is at least 3:1 against every surface, inside the checked pill and, in the neutral accent, against the action fill', () => {
		const failures = [
			...below(3, (color, { accent }) =>
				SURFACES.flatMap((name) => {
					const plain = surface(color, name);
					const focus = over(color('color.focus'), plain);
					const pairs = [{ label: `color.focus on surface.${name}`, ratio: ratio(focus, plain) }];
					if (accent === 'neutral') {
						pairs.push({
							label: `color.focus over surface.${name} against color.action`,
							ratio: ratio(focus, over(color('color.action'), plain))
						});
					}
					return pairs;
				})
			),
			...below(3, (color) =>
				SURFACES.map((name) => {
					const track = over(color('color.control-fill'), surface(color, name));
					return {
						label: `color.focus on the checked pill over surface.${name}`,
						ratio: contrast(color('color.focus'), over(color('color.control-fill-on'), track))
					};
				})
			),
			...below(3, (color) =>
				SURFACES.map((name) => ({
					label: `color.focus-danger on surface.${name}`,
					ratio: contrast(color('color.focus-danger'), surface(color, name))
				}))
			)
		];
		expect(failures).toEqual([]);
	});

	test('status count text over an icon is at least 4.5:1 on its fill', () => {
		const failures = below(4.5, (color) => {
			const overlay = color('color.surface.overlay');
			return ['info', 'warning', 'danger'].map((tone) => {
				const text = color(`color.status.${tone}`);
				return {
					label: `status.${tone} on its 16% mix over surface.overlay`,
					ratio: contrast(text, srgb(mix(text, overlay, 0.16, 'oklab')))
				};
			});
		});
		expect(failures).toEqual([]);
	});

	/*
	 * Tab text is `content.secondary` and selected tab text `content.primary`. The line variant
	 * has no background, so its tabs sit on the surface. The segmented list and the glide track
	 * are `control-fill` over the surface. The selected tab's pill is `control-fill-on` over that
	 * in the segmented list, and `control-fill-hover` in the glide track.
	 */
	describe('tabs', () => {
		const backdrops = (color: (path: string) => Color) =>
			SURFACES.map((name) => {
				const plain = surface(color, name);
				const track = over(color('color.control-fill'), plain);
				const pill = over(color('color.control-fill-on'), track);
				const glide = over(color('color.control-fill-hover'), track);
				return { name, plain, track, pill, glide };
			});

		test('tab text is at least 8.0:1', () => {
			const failures = below(8, (color) =>
				backdrops(color).flatMap(({ name, plain, track }) => [
					{
						label: `content.secondary on surface.${name}`,
						ratio: contrast(color('color.content.secondary'), plain)
					},
					{
						label: `content.secondary on the track over surface.${name}`,
						ratio: contrast(color('color.content.secondary'), track)
					}
				])
			);
			expect(failures).toEqual([]);
		});

		test('selected tab text is at least 10.7:1, and 8.1:1 on the segmented pill', () => {
			const failures = [
				...below(10.7, (color) =>
					backdrops(color).flatMap(({ name, plain, glide }) => [
						{
							label: `content.primary on surface.${name}`,
							ratio: contrast(color('color.content.primary'), plain)
						},
						{
							label: `content.primary on the glide pill over surface.${name}`,
							ratio: contrast(color('color.content.primary'), glide)
						}
					])
				),
				...below(8.1, (color) =>
					backdrops(color).map(({ name, pill }) => ({
						label: `content.primary on the segmented pill over surface.${name}`,
						ratio: contrast(color('color.content.primary'), pill)
					}))
				)
			];
			expect(failures).toEqual([]);
		});
	});
});
