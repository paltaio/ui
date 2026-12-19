import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { output, renderTokens, resolveThemes } from './android.ts';
import { emitCss } from './css.ts';
import { readSteps } from './resolver.ts';

test('two Kotlin renders reproduce the checked-in bytes', async () => {
	const first = await renderTokens();
	expect(await renderTokens()).toBe(first);
	expect(new TextEncoder().encode(first)).toEqual(await Bun.file(output).bytes());
});

test('web CSS matches the pinned digest', async () => {
	const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
	const css = await Bun.file(join(import.meta.dir, '../dist/css/tokens.css')).bytes();
	const digest = 'fb49a3b3fecdc7c9244b958c22cd238d86c953f728a2791e0eb1d991ef8bc068';
	expect(Bun.SHA256.hash(emitCss(steps), 'hex')).toBe(digest);
	expect(Bun.SHA256.hash(css, 'hex')).toBe(digest);
});

function luminance(argb: string) {
	if (!/^FF[A-F0-9]{6}$/.test(argb)) throw new Error(`Expected opaque color: ${argb}`);
	const [r, g, b] = [2, 4, 6].map((i) => {
		const v = parseInt(argb.slice(i, i + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
	const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (light + 0.05) / (dark + 0.05);
}

test('each theme has five accents and five tones with readable switch and resting colors', async () => {
	const themes = await resolveThemes();
	expect(Object.keys(themes)).toEqual(['carbon', 'graphite', 'paper']);
	expect(themes.carbon.accents.neutral).toEqual({
		accent: 'FFF2F0EC',
		accentSoft: '1FF2F0EC',
		actionPressed: 'FFE2DFD9',
		focus: '8CF2F0EC',
		onAccent: 'FF121416',
		switchTrackOn: 'FF66778C'
	});
	for (const [name, { accents, colors, tones }] of Object.entries(themes)) {
		expect(Object.keys(accents)).toEqual(['amber', 'blue', 'indigo', 'neutral', 'violet']);
		expect(Object.keys(tones)).toEqual(['danger', 'info', 'neutral', 'success', 'warning']);
		for (const [accent, { switchTrackOn }] of Object.entries(accents)) {
			expect(
				contrast(switchTrackOn, colors.switchThumb),
				`${name}/${accent}`
			).toBeGreaterThanOrEqual(3.78);
		}
		for (const surface of ['base', 'group', 'raised', 'control', 'track', 'field']) {
			expect(
				contrast(colors.inkMuted, colors[surface]),
				`${name}/${surface}`
			).toBeGreaterThanOrEqual(4.75);
		}
	}
});
