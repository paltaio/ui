import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { output, pathCalls, renderIcons, renderPaths, renderVector } from './icons-kotlin.js';

test('moveto changes to lineto for subsequent pairs and preserves relative coordinates', () => {
	expect(pathCalls('M1e2-2.5.5.5 4,5m-2E-1,+8 1-3z')).toEqual([
		'moveTo(100f, -2.5f)',
		'lineTo(0.5f, 0.5f)',
		'lineTo(4f, 5f)',
		'moveToRelative(-0.2f, 8f)',
		'lineToRelative(1f, -3f)',
		'close()'
	]);
});

test('arc flags consume one digit even next to the endpoint or a repeated arc', () => {
	expect(pathCalls('M0 1a8,8,0,0,1-8,8 2 4 45 1012.5.3')).toEqual([
		'moveTo(0f, 1f)',
		'arcToRelative(8f, 8f, 0f, false, true, -8f, 8f)',
		'arcToRelative(2f, 4f, 45f, true, false, 12.5f, 0.3f)'
	]);
});

test('quadratic and smooth curves keep their control points', () => {
	expect(pathCalls('M0 0Q1 2 3 4t5 6S7 8 9 10')).toEqual([
		'moveTo(0f, 0f)',
		'quadTo(1f, 2f, 3f, 4f)',
		'reflectiveQuadToRelative(5f, 6f)',
		'reflectiveCurveTo(7f, 8f, 9f, 10f)'
	]);
});

test('invalid commands, incomplete pairs and invalid flags fail generation', () => {
	expect(() => pathCalls('M1 2X3 4')).toThrow('Invalid SVG command: X');
	expect(() => pathCalls('M1 2L3')).toThrow('Invalid SVG L argument 2');
	expect(() => pathCalls('M1 2A3 4 0 2 0 1 2')).toThrow('Invalid SVG A argument 4');
});

test('each path has its own fill rule', () => {
	const paths = renderPaths('<path d="M0 0h1z" fill-rule="evenodd"/><path d="M2 2v3z"/>');
	expect(paths.match(/path\(.*\)/g)).toEqual([
		'path(fill = SolidColor(Color.Black), pathFillType = PathFillType.EvenOdd)',
		'path(fill = SolidColor(Color.Black))'
	]);
});

test('both renders reproduce all 39 checked-in vectors', async () => {
	const first = await renderIcons();
	expect(await renderIcons()).toBe(first);
	expect(Buffer.from(first)).toEqual(await readFile(output));
	const vectors = first.split(': ImageVector by lazy {').slice(1);
	expect(vectors).toHaveLength(39);
	for (const vector of vectors) {
		expect(vector).toMatch(
			/path\(fill = SolidColor\(Color.Black\).*?\{\s+moveTo(?:Relative)?\([^)]+\)\s+\w+\(/
		);
	}
});

test('only Back mirrors in RTL', async () => {
	const vectors = (await renderIcons()).split('    val ').slice(1);
	expect(vectors.filter((v) => v.includes('autoMirror = true,'))).toEqual([
		expect.stringMatching(/^Back:/)
	]);
	expect(renderVector('play', { icon: 'ph:play', autoMirror: false })).not.toContain('autoMirror');
});

test('invalid icon entries fail generation', () => {
	for (const entry of [
		{},
		{ icon: 1 },
		{ icon: 'ph:play', autoMirror: 'true' },
		{ icon: 'ph:play', mirror: true }
	]) {
		expect(() => renderVector('play', entry)).toThrow('Invalid icon entry: play');
	}
});
