import { describe, expect, test } from 'bun:test';
import { join, posix } from 'node:path';
import { FONT_SOURCES, fontSheets, keepFace, parseFaces, planFonts } from './fonts.ts';
import { readSteps } from './resolver.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const plan = await planFonts(steps);

const face = (file: string, style: string, range = 'U+0000-00FF') =>
	`/* ${file} */\n@font-face {\n  font-family: 'Demo Variable';\n  font-style: ${style};\n  font-display: swap;\n  font-weight: 400 700;\n  src: url(./files/${file}.woff2) format('woff2-variations');\n  unicode-range: ${range};\n}\n`;

describe('parseFaces', () => {
	const css = [
		face('demo-vietnamese-wght-normal', 'normal'),
		face('demo-latin-ext-wght-normal', 'normal', 'U+0100-02BA'),
		face('demo-latin-wght-normal', 'normal'),
		face('demo-latin-wght-italic', 'italic')
	].join('\n');

	test('reads subset, style, weight, and range from each face', () => {
		expect(parseFaces(css, 'demo')[1]).toEqual({
			file: 'demo-latin-ext-wght-normal.woff2',
			subset: 'latin-ext',
			style: 'normal',
			weight: '400 700',
			unicodeRange: 'U+0100-02BA'
		});
	});

	test('keeps latin and latin-ext normal faces only', () => {
		expect(
			parseFaces(css, 'demo')
				.filter(keepFace)
				.map((f) => f.file)
		).toEqual(['demo-latin-ext-wght-normal.woff2', 'demo-latin-wght-normal.woff2']);
	});
});

describe('palta fonts', () => {
	test('each context loads the families its tokens name', () => {
		expect(fontSheets(steps)).toEqual({
			instrument: ['Bricolage Grotesque', 'Instrument Sans', 'Fragment Mono'],
			onest: ['Onest', 'Commit Mono'],
			figtree: ['Figtree', 'JetBrains Mono']
		});
	});

	test('stylesheets declare plain family names with swap', () => {
		for (const [context, css] of Object.entries(plan.sheets)) {
			const names = [...css.matchAll(/font-family: '([^']+)';/g)].map(([, name]) => name);
			expect(new Set(names)).toEqual(new Set(fontSheets(steps)[context]));
			expect(css.match(/font-display: swap;/g)?.length).toBe(names.length);
		}
	});

	test('every url() points at a copied woff2 of a latin or latin-ext normal face', () => {
		const copied = new Set(plan.files.map((file) => file.to));
		for (const css of Object.values(plan.sheets)) {
			const urls = [...css.matchAll(/url\(([^)]+)\) format\('woff2'\)/g)].map(([, url]) => url);
			expect(urls.length).toBe(css.match(/@font-face/g)?.length ?? 0);
			for (const url of urls) {
				expect(copied).toContain(posix.join('css/fonts', url));
				expect(url).toMatch(/-latin(-ext)?-[a-z0-9]+-normal\.woff2$/);
			}
		}
	});

	test('every copied file exists', async () => {
		for (const file of plan.files) expect(await Bun.file(file.from).exists()).toBe(true);
	});

	test('every family ships a license with its copyright', async () => {
		const licenses = new Map(plan.files.map((file) => [file.to, file.from]));
		for (const { package: pkg } of Object.values(FONT_SOURCES)) {
			const from = licenses.get(`fonts/${pkg.split('/')[1]}/LICENSE`);
			expect(from).toBeDefined();
			const text = await Bun.file(from ?? '').text();
			expect(text).toMatch(/^Copyright (\(c\) )?\d{4} /m);
			expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1');
		}
	});

	test('Commit Mono ships weights 400, 500 and 600', () => {
		const weights = plan.sheets.onest
			.split('@font-face')
			.filter((block) => block.includes("'Commit Mono'"))
			.map((block) => /font-weight: ([^;]+);/.exec(block)?.[1]);
		expect(weights).toEqual(['400', '500', '600']);
	});

	test('families without a source fail the build', async () => {
		const sources = Object.fromEntries(
			Object.entries(FONT_SOURCES).filter(([name]) => name !== 'Onest')
		);
		await expect(planFonts(steps, sources)).rejects.toThrow('no font source for Onest');
	});
});
