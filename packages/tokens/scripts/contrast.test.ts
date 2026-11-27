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

/** Reads the colors of one permutation of `tokens.json` by path. */
const colors =
	(tokens: Record<string, TokenEntry>) =>
	(path: string): Color => {
		const token: TokenEntry | undefined = tokens[path];
		if (token?.type !== 'color') throw new Error(`${path} is not a color`);
		return token.value;
	};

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
		const color = colors(tokens);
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

/** The four surfaces, and the panel over the canvas. */
const fills = (color: (path: string) => Color) => [
	...SURFACES.map((name) => ({ name: `surface.${name}`, backdrop: surface(color, name) })),
	{
		name: 'surface.panel',
		backdrop: over(color('color.surface.panel'), surface(color, 'canvas'))
	}
];

/**
 * A soft Callout's fill over a surface: its tone's tint at the top, `tint-faded` at the bottom, and
 * the two mixed in Oklab halfway down, as a CSS gradient between them interpolates.
 */
const gradient = (color: (path: string) => Color, tone: string, name: string) => {
	const [tint, faded] = [color(`color.tone.${tone}.tint`), color(`color.tone.${tone}.tint-faded`)];
	return [
		{ where: `tone.${tone}.tint`, fill: tint },
		{
			where: `the midpoint of tone.${tone}.tint and tint-faded`,
			fill: mix(tint, faded, 0.5, 'oklab')
		},
		{ where: `tone.${tone}.tint-faded`, fill: faded }
	].map(({ where, fill }) => ({
		where: `${where} over surface.${name}`,
		rgb: over(fill, surface(color, name))
	}));
};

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

	test('text is at least 4.5:1 on every surface and the panel, bare and under the hover and selected fills', () => {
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

	// A danger-soft Button's text on its fill, at rest and hovered, in a row or a selected row.
	test('danger-soft text is at least 4.5:1 on the control fill and its hover over every surface and the panel, bare and under the selected fill', () => {
		const failures = below(4.5, (color) => {
			const text = color('color.tone.danger.ink-muted');
			return fills(color).flatMap(({ name, backdrop: rgb }) =>
				[
					{ where: name, backdrop: rgb },
					{
						where: `${name} under state.selected`,
						backdrop: over(color('color.state.selected'), rgb)
					}
				].flatMap(({ where, backdrop }) =>
					['control-fill', 'control-fill-hover'].map((fill) => ({
						label: `tone.danger.ink-muted on ${fill} over ${where}`,
						ratio: contrast(text, over(color(`color.${fill}`), backdrop))
					}))
				)
			);
		});
		expect(failures).toEqual([]);
	});

	// Link text, the action fill, the progress bar and the Tabs line are all the accent color.
	test('the accent is at least 4.5:1 on every surface and the panel', () => {
		const failures = below(4.5, (color) =>
			fills(color).map(({ name, backdrop }) => ({
				label: `color.accent on ${name}`,
				ratio: contrast(color('color.accent'), backdrop)
			}))
		);
		expect(failures).toEqual([]);
	});

	/*
	 * Each tone's solid fills a Danger button and a Callout's main action, under the sheen, and
	 * solid-hover is the Callout's main action under the pointer.
	 */
	test("on-action, on-find-current and each tone's on-solid are at least 4.5:1 on their fills", () => {
		const failures = below(4.5, (color) => [
			{
				label: 'color.on-action on color.action',
				ratio: contrast(color('color.on-action'), srgb(color('color.action')))
			},
			{
				label: 'color.on-action on color.action-hover',
				ratio: contrast(color('color.on-action'), srgb(color('color.action-hover')))
			},
			{
				label: 'color.on-find-current on color.find-current',
				ratio: contrast(color('color.on-find-current'), srgb(color('color.find-current')))
			},
			...['info', 'success', 'warning', 'danger'].flatMap((tone) => {
				const text = color(`color.tone.${tone}.on-solid`);
				const solid = color(`color.tone.${tone}.solid`);
				const fills = [
					{ name: 'solid', fill: srgb(solid) },
					...['top', 'bottom'].map((edge) => ({
						name: `solid under sheen.${edge}`,
						fill: over(color(`color.sheen.${edge}`), srgb(solid))
					})),
					{ name: 'solid-hover', fill: srgb(color(`color.tone.${tone}.solid-hover`)) }
				];
				return fills.map(({ name, fill }) => ({
					label: `tone.${tone}.on-solid on the ${name}`,
					ratio: contrast(text, fill)
				}));
			})
		]);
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

	// A handle has no track, so it sits on whatever surface is under it, as a scroll area thumb does.
	test('the handle is at least 3.4:1 against every surface', () => {
		const failures = below(3.4, (color) =>
			SURFACES.map((name) => ({
				label: `color.handle on surface.${name}`,
				ratio: contrast(color('color.handle'), surface(color, name))
			}))
		);
		expect(failures).toEqual([]);
	});

	// A field's border paints over the field's own fill; the edge reads against the surface outside.
	const fieldEdge = (color: (path: string) => Color, edge: string, backdrop: Rgb) =>
		ratio(over(color(edge), over(color('color.control-fill'), backdrop)), backdrop);

	// An unchecked Checkbox or radio is marked by its edge alone.
	test('the rest edge of an unchecked Checkbox or radio is at least 3:1 against every surface and the panel', () => {
		const failures = below(3, (color) =>
			fills(color).map(({ name, backdrop }) => ({
				label: `color.choice-edge over color.control-fill on ${name}`,
				ratio: fieldEdge(color, 'color.choice-edge', backdrop)
			}))
		);
		expect(failures).toEqual([]);
	});

	test('the hover edge of a field and of a Checkbox or radio is stronger than its rest edge on every surface and the panel', () => {
		const weaker: string[] = [];
		for (const { input, tokens } of json.permutations) {
			const color = colors(tokens);
			for (const edge of ['color.control-edge', 'color.choice-edge']) {
				for (const { name, backdrop } of fills(color)) {
					const rest = fieldEdge(color, edge, backdrop);
					const hover = fieldEdge(color, `${edge}-hover`, backdrop);
					if (hover <= rest) {
						weaker.push(
							`${input.theme} ${input.accent}: ${edge} on ${name} is ${hover.toFixed(2)}:1 on hover, ${rest.toFixed(2)}:1 at rest`
						);
					}
				}
			}
		}
		expect(weaker).toEqual([]);
	});

	// A field is marked by its fill, its label and its value; its edge is a hairline.
	test('the rest and hover edges of a field are under 2:1 against every surface and the panel', () => {
		const strong: string[] = [];
		for (const { input, tokens } of json.permutations) {
			const color = colors(tokens);
			for (const edge of ['color.control-edge', 'color.control-edge-hover']) {
				for (const { name, backdrop } of fills(color)) {
					const value = fieldEdge(color, edge, backdrop);
					if (value >= 2) {
						strong.push(
							`${input.theme} ${input.accent}: ${edge} over color.control-fill on ${name} is ${value.toFixed(2)}:1`
						);
					}
				}
			}
		}
		expect(strong).toEqual([]);
	});

	// A row draws the ring inside itself, over its fill.
	test('the focus ring is at least 3:1 under the hover and selected fills on every surface', () => {
		const failures = below(3, (color) =>
			SURFACES.flatMap((name) =>
				['hover', 'selected'].map((state) => ({
					label: `color.focus on surface.${name} under state.${state}`,
					ratio: contrast(
						color('color.focus'),
						over(color(`color.state.${state}`), surface(color, name))
					)
				}))
			)
		);
		expect(failures).toEqual([]);
	});

	/*
	 * A control's ring is drawn on its edge, over the surface, where it touches the fill of a
	 * Primary or Danger button. In the neutral accent the action fill is close to the ring color, so
	 * the ring must stand apart from it too; a colored fill is measured against the surface only.
	 * The checked segment and the selected Tabs tab draw their ring inside their `raised` pill, over
	 * the `well`.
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
					const well = over(color('color.well'), surface(color, name));
					return {
						label: `color.focus on color.raised over the well over surface.${name}`,
						ratio: contrast(color('color.focus'), over(color('color.raised'), well))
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
	 * A soft Callout fades from its tone's tint at the top to `tint-faded` at the bottom, over a
	 * canvas, a card or an overlay, with the words in the tone's ink, the body in its ink-muted and
	 * the icon in the tone's status color. Its soft actions are the tone's fill, fill-hover under the
	 * pointer and fill-press while pressed, over that gradient, with the label in the ink. A soft
	 * Badge is the tint over the surface, and a link badge the fill under the pointer.
	 */
	test('callout and badge words are at least 4.5:1 and the callout icon 3:1 on their fills, from the top of the soft gradient to its bottom', () => {
		const tones = ['neutral', 'info', 'success', 'warning', 'danger'];
		const failures = [
			...below(4.5, (color) =>
				tones.flatMap((tone) =>
					['canvas', 'card', 'overlay'].flatMap((name) => {
						const ink = color(`color.tone.${tone}.ink`);
						const muted = color(`color.tone.${tone}.ink-muted`);
						const backdrops = [
							{ where: `surface.${name}`, rgb: surface(color, name) },
							...gradient(color, tone, name)
						];
						return [
							...gradient(color, tone, name).flatMap(({ where, rgb }) => [
								{ label: `tone.${tone}.ink on ${where}`, ratio: contrast(ink, rgb) },
								{ label: `tone.${tone}.ink-muted on ${where}`, ratio: contrast(muted, rgb) }
							]),
							...['fill', 'fill-hover', 'fill-press'].flatMap((fill) =>
								backdrops.map(({ where, rgb }) => ({
									label: `tone.${tone}.ink on tone.${tone}.${fill} over ${where}`,
									ratio: contrast(ink, over(color(`color.tone.${tone}.${fill}`), rgb))
								}))
							)
						];
					})
				)
			),
			...below(3, (color) =>
				tones.flatMap((tone) =>
					['canvas', 'card', 'overlay'].flatMap((name) =>
						gradient(color, tone, name).map(({ where, rgb }) => ({
							label: `status.${tone} on ${where}`,
							ratio: contrast(color(`color.status.${tone}`), rgb)
						}))
					)
				)
			)
		];
		expect(failures).toEqual([]);
	});

	/*
	 * A soft button in a soft callout draws a 1px ring in the tone's `edge` inside its box, over its
	 * `fill`, against the callout's tint at the top and `tint-faded` at the bottom.
	 */
	test("a soft button's edge in a soft callout is at least 1.3:1 against the callout's fill", () => {
		const failures = below(1.3, (color) =>
			['neutral', 'info', 'success', 'warning', 'danger'].flatMap((tone) =>
				['canvas', 'card', 'overlay'].flatMap((name) =>
					['tint', 'tint-faded'].map((fill) => {
						const behind = over(color(`color.tone.${tone}.${fill}`), surface(color, name));
						const button = over(color(`color.tone.${tone}.fill`), behind);
						return {
							label: `tone.${tone}.edge against tone.${tone}.${fill} over surface.${name}`,
							ratio: ratio(over(color(`color.tone.${tone}.edge`), button), behind)
						};
					})
				)
			)
		);
		expect(failures).toEqual([]);
	});

	// A soft Callout's buttons draw the focus ring outside themselves, on the callout's gradient.
	test('the focus ring is at least 3:1 from the top of the soft gradient to its bottom, on every tone', () => {
		const failures = below(3, (color) =>
			['neutral', 'info', 'success', 'warning', 'danger'].flatMap((tone) =>
				['canvas', 'card', 'overlay'].flatMap((name) =>
					gradient(color, tone, name).map(({ where, rgb }) => ({
						label: `color.focus on ${where}`,
						ratio: contrast(color('color.focus'), rgb)
					}))
				)
			)
		);
		expect(failures).toEqual([]);
	});

	/*
	 * Segmented and glide Tabs and a ToggleGroup are a well over the surface: idle labels are
	 * `content.secondary` on the well, and the selected label `content.primary` on the raised pill.
	 */
	test('tab and segment labels are at least 4.5:1, idle on the well and selected on the raised pill', () => {
		const failures = below(4.5, (color) =>
			SURFACES.flatMap((name) => {
				const well = over(color('color.well'), surface(color, name));
				return [
					{
						label: `content.secondary on the well over surface.${name}`,
						ratio: contrast(color('color.content.secondary'), well)
					},
					{
						label: `content.primary on the raised pill over surface.${name}`,
						ratio: contrast(color('color.content.primary'), over(color('color.raised'), well))
					}
				];
			})
		);
		expect(failures).toEqual([]);
	});
});
