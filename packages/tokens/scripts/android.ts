import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import mobile from '../src/android/mobile.tokens.json' with { type: 'json' };
import { tokensJson } from './json.ts';
import { readSteps } from './resolver.ts';
import type { Color, TokenEntry } from './types.ts';

const root = join(import.meta.dir, '..');
export const output = join(
	root,
	'../../android/palta-ui/src/main/kotlin/io/palta/ui/tokens/PaltaTokens.kt'
);

function argb(...channels: number[]): string {
	return channels
		.map((v) => {
			if (!Number.isFinite(v) || v < 0 || v > 255) throw new Error(`Invalid color channel: ${v}`);
			return Math.round(v).toString(16).padStart(2, '0');
		})
		.join('')
		.toUpperCase();
}

function nativeColor(value: string): string {
	if (/^#[\da-f]{6}$/i.test(value)) return 'FF' + value.slice(1).toUpperCase();
	const match = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(value);
	if (!match) throw new Error(`Invalid mobile color: ${value}`);
	const [, r, g, b, alpha] = match.map(Number);
	return argb(alpha * 255, r, g, b);
}

function srgb({ components: [l, c, h], alpha = 1 }: Color): string {
	const a = c * Math.cos((h * Math.PI) / 180);
	const b = c * Math.sin((h * Math.PI) / 180);
	const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const linear = [
		4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
		-1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
		-0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc
	];
	return argb(
		alpha * 255,
		...linear.map((value) => {
			const x = Math.min(1, Math.max(0, value));
			return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
		})
	);
}

function color(tokens: Record<string, TokenEntry>, path: string) {
	const token = tokens[`color.${path}`];
	if (token?.type !== 'color') throw new Error(`Expected color.${path}`);
	return srgb(token.value);
}

function mapFields<T, U>(record: Record<string, T>, convert: (value: T, key: string) => U) {
	return Object.fromEntries(
		Object.keys(record)
			.sort()
			.map((key) => [key, convert(record[key], key)] as const)
	);
}

const toneNames = ['danger', 'info', 'neutral', 'success', 'warning'];

export async function resolveThemes() {
	const { permutations } = tokensJson(await readSteps(join(root, 'src/palta.resolver.json')));
	return mapFields(mobile.themes, ({ colors, switchTrackOn, elevation }, theme) => {
		const accents = mapFields(switchTrackOn, (track, name) => {
			const entry = permutations.find(
				({ input }) => input.theme === theme && input.accent === name
			);
			if (!entry) throw new Error(`Missing ${theme}/${name}`);
			const { tokens } = entry;
			const warm = theme === 'carbon' && name === 'neutral';
			const role = (key: keyof typeof mobile.carbonNeutral, path: string) =>
				warm ? nativeColor(mobile.carbonNeutral[key]) : color(tokens, path);
			return {
				accent: role('accent', 'accent'),
				accentSoft: role('accentSoft', 'accent-soft'),
				actionPressed: role('actionPressed', 'action-hover'),
				focus: role('focus', 'focus'),
				onAccent: role('onAccent', 'on-accent'),
				switchTrackOn: nativeColor(track)
			};
		});
		const entry = permutations.find(({ input }) => input.theme === theme);
		if (!entry) throw new Error(`Missing theme ${theme}`);
		const tones = Object.fromEntries(
			toneNames.map((name) => {
				const tone = (key: string) => color(entry.tokens, `tone.${name}.${key}`);
				return [
					name,
					{
						edge: tone('edge'),
						fill: tone('fill'),
						fillPress: tone('fill-press'),
						ink: tone('ink'),
						inkMuted: tone('ink-muted'),
						onSolid: name === 'neutral' ? color(entry.tokens, 'surface.base') : tone('on-solid'),
						solid: name === 'neutral' ? color(entry.tokens, 'content.primary') : tone('solid'),
						tint: tone('tint')
					}
				] as const;
			})
		);
		return { accents, colors: mapFields(colors, nativeColor), elevation, tones };
	});
}

function dataClass(name: string, fields: object, type: string) {
	const properties = Object.keys(fields)
		.sort()
		.map((key) => `        val ${key}: ${type},`);
	return `    @Immutable
    data class ${name}(
${properties.join('\n')}
    )`;
}

function construct(name: string, fields: Record<string, string>) {
	const args = Object.entries(fields)
		.map(([key, value]) => `${key} = ${value},`)
		.join('\n');
	return `${name}(\n${args.replace(/^/gm, '    ')}\n)`;
}

const literal = (hex: string) => `Color(0x${hex})`;
const dp = (value: number) => (value < 0 ? `(${value}).dp` : `${value}.dp`);

export async function renderTokens() {
	const themes = await resolveThemes();
	const { colors, accents, tones, elevation } = themes.carbon;
	const { glide, release, sheet, pressRelease } = mobile.motion;
	const spring = (s: typeof glide) => `Spring(${s.damping}f, ${s.stiffness}f)`;
	const values = mapFields(themes, (theme) =>
		construct('Theme', {
			accents: construct(
				'Accents',
				mapFields(theme.accents, (accent) => construct('Accent', mapFields(accent, literal)))
			),
			colors: construct('Colors', mapFields(theme.colors, literal)),
			elevation: construct(
				'Elevation',
				mapFields(theme.elevation, (layers) => {
					if (layers.length === 0) return 'emptyList()';
					const items = layers.map(({ x, y, blur, spread, inset, color }) => {
						const hex = theme.colors[color] ?? nativeColor(color);
						return `    Layer(${dp(x)}, ${dp(y)}, ${dp(blur)}, ${dp(spread)}, ${inset}, ${literal(hex)}),`;
					});
					return `listOf(\n${items.join('\n')}\n)`;
				})
			),
			tones: construct(
				'Tones',
				mapFields(theme.tones, (tone) => construct('Tone', mapFields(tone, literal)))
			)
		})
	);
	return `// Generated by packages/tokens/scripts/android.ts. Do not edit.
package io.palta.ui.tokens

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

internal object PaltaTokens {
    @Immutable
    data class Theme(
        val accents: Accents,
        val colors: Colors,
        val elevation: Elevation,
        val tones: Tones,
    )

${dataClass('Accent', accents.neutral, 'Color')}

${dataClass('Accents', accents, 'Accent')}

${dataClass('Colors', colors, 'Color')}

${dataClass('Elevation', elevation, 'List<Layer>')}

    @Immutable
    data class Layer(
        val x: Dp,
        val y: Dp,
        val blur: Dp,
        val spread: Dp,
        val inset: Boolean,
        val color: Color,
    )

${dataClass('Radii', mobile.radii, 'Dp')}

${dataClass('Tone', tones.neutral, 'Color')}

${dataClass('Tones', tones, 'Tone')}

    @Immutable
    data class Spring(val damping: Float, val stiffness: Float)

    @Immutable
    data class PressRelease(
        val x1: Float,
        val y1: Float,
        val x2: Float,
        val y2: Float,
        val durationMs: Int,
    )

    object Motion {
        val glide = ${spring(glide)}
        val pressRelease = PressRelease(${pressRelease.cubicBezier.map((v) => `${v}f`).join(', ')}, ${pressRelease.durationMs})
        val release = ${spring(release)}
        val sheet = ${spring(sheet)}
    }

    const val smoothing = ${mobile.smoothing}f

${Object.entries({ radii: construct('Radii', mapFields(mobile.radii, dp)), ...values })
	.map(([key, value]) => `val ${key} = ${value}`.replace(/^/gm, '    '))
	.join('\n\n')}
}
`;
}

if (import.meta.main) {
	const text = await renderTokens();
	await mkdir(dirname(output), { recursive: true });
	const temp = `${output}.${process.pid}`;
	try {
		await writeFile(temp, text, { flush: true });
		await rename(temp, output);
	} finally {
		await rm(temp, { force: true });
	}
}
