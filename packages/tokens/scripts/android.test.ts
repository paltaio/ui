import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { output, renderTokens, resolveThemes } from './android.ts';
import { emitCss } from './css.ts';
import { readSteps } from './resolver.ts';

test('generated Kotlin matches the checked-in bytes', async () => {
	const bytes = new TextEncoder().encode(await renderTokens());
	expect(bytes).toEqual(await Bun.file(output).bytes());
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

test('switch tracks and muted text meet contrast thresholds in each theme', async () => {
	const themes = await resolveThemes();
	for (const [name, { accents, colors }] of Object.entries(themes)) {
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
