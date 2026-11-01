import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { emitCss } from './css.ts';
import { inlineSteps } from './inline.ts';
import { readSteps } from './resolver.ts';

const css = emitCss(await readSteps(join(import.meta.dir, '../src/palta.resolver.json')));

function ruleOf(selector: string): string {
	const start = css.indexOf(`${selector} {\n`);
	if (start === -1) throw new Error(`no rule for ${selector}`);
	return css.slice(start, css.indexOf('}', start));
}

test('starts with the layer order and wraps tokens in palta.tokens', () => {
	expect(
		css.startsWith(
			'@layer palta.reset, palta.tokens, palta.base, palta.components;\n\n@layer palta.tokens {\n'
		)
	).toBe(true);
});

test('base tokens', () => {
	const base = ruleOf('\t:root');
	expect(base).toContain('--palta-text-display: 28px;');
	expect(base).toContain('--palta-tracking-display: -0.025em;');
	expect(base).toContain('--palta-weight-strong: 600;');
	expect(base).toContain('--palta-layer-tooltip: 1200;');
	expect(base).toContain('--palta-gutter: var(--palta-space-5);');
	expect(base).toContain('--palta-duration-hover: var(--palta-duration-fast);');
	expect(base).toContain('--palta-ease-enter: cubic-bezier(0.05, 0.7, 0.1, 1);');
	expect(base).toContain("--palta-font-display: 'Bricolage Grotesque', sans-serif;");
});

test('default theme rule', () => {
	const theme = ruleOf(':root, [data-theme="carbon"]');
	expect(theme).toContain('color-scheme: dark;');
	expect(theme).toContain('--palta-color-surface-base: oklch(0.145 0 0);');
	expect(theme).toContain('--palta-color-border-default: oklch(1 0 0 / 0.1);');
	expect(theme).toContain('--palta-color-backdrop: oklch(0.08 0 0 / 0.7);');
	expect(theme).toContain('--palta-color-terminal-error: oklch(0.74 0.15 30);');
	expect(theme).toContain('--palta-color-find-current: var(--palta-color-status-warning);');
	expect(theme).toContain('--palta-color-status-progress: var(--palta-color-status-info);');
	expect(theme).toContain(
		'--palta-shadow-switch-thumb: inset 0 1px 0 0 var(--palta-color-edge-solid), inset 0 0 0 1px oklch(0 0 0 / 0), 0 1px 1px 0 oklch(0 0 0 / 0.25), 0 1px 3px 0 oklch(0 0 0 / 0.15);'
	);
	expect(theme).toContain(
		'--palta-shadow-popover: 0 -1px 0 0 var(--palta-color-edge-light), 0 0 0 1px var(--palta-color-border-default), 0 18px 44px -18px oklch(0 0 0 / 0.8);'
	);
});

test('other theme rules', () => {
	expect(css).not.toContain(':root, [data-theme="graphite"]');
	const theme = ruleOf('\t[data-theme="graphite"]');
	expect(theme).toContain('color-scheme: dark;');
	expect(theme).toContain('--palta-color-surface-base: oklch(0.15 0.01 60);');
	expect(theme).toContain('--palta-color-border-default: oklch(0.95 0.02 80 / 0.1);');
	expect(theme).toContain('--palta-color-status-progress: var(--palta-color-status-info);');
});

test('accents redeclare under nested themes and scope to the nearest accent', () => {
	const fallback = ruleOf('\t:root, [data-theme]');
	expect(fallback).toContain('--palta-color-accent: var(--palta-color-content-primary);');
	expect(css).toContain(
		'\t@scope ([data-accent="neutral"]) {\n\t\t:scope, [data-theme] {\n\t\t\t--palta-color-accent: var(--palta-color-content-primary);'
	);
});

test('derived tokens redeclare under nested themes and accents', () => {
	const derived = ruleOf(':root, [data-theme], [data-accent]');
	expect(derived).toContain(
		'--palta-color-action-hover: color-mix(in oklab, var(--palta-color-accent) 93%, var(--palta-color-surface-base));'
	);
});

test('density and font contexts', () => {
	expect(ruleOf(':root, [data-density="comfortable"]')).toContain('--palta-row-h: 40px;');
	expect(ruleOf('\t[data-density="compact"]')).toContain('--palta-row-h: 34px;');
	expect(ruleOf('\t[data-font="onest"]')).toContain(
		"--palta-font-sans: 'Onest', sans-serif;\n\t\t--palta-font-mono: 'Commit Mono', monospace;"
	);
});

test('reduced motion zeroes every duration, aliases included', () => {
	const durations = [
		'fast',
		'quick',
		'moderate',
		'slow',
		'jump',
		'hover',
		'menu',
		'dialog',
		'panel'
	].map((name) => `--palta-duration-${name}: 0ms;`);
	const media = css.indexOf('\t@media (prefers-reduced-motion: reduce) {\n\t\t:root {\n');
	expect(media).toBeGreaterThan(css.indexOf('\t:root {\n'));
	for (const selector of ['\t\t:root', '\t[data-rm]']) {
		const still = css.slice(css.indexOf(`${selector} {\n`, media));
		const block = still.slice(0, still.indexOf('}'));
		const lines = block.trim().split('\n').slice(1);
		expect(lines.map((line) => line.trim())).toEqual(durations);
	}
});

test('untyped aliases of durations count as durations', async () => {
	const steps = await inlineSteps({
		motion: { $type: 'duration', base: { $value: { value: 100, unit: 'ms' } } },
		size: { $type: 'dimension', $value: { value: 4, unit: 'px' } },
		hover: { $value: '{motion.base}' }
	});
	const rm = emitCss(steps).split('[data-rm] {\n')[1];
	expect(rm).toContain('--palta-motion-base: 0ms;');
	expect(rm).toContain('--palta-hover: 0ms;');
	expect(rm).not.toContain('--palta-size');
});

test('durations in a modifier context', async () => {
	const steps = await inlineSteps(
		{ motion: { $type: 'duration', base: { $value: { value: 100, unit: 'ms' } } } },
		{ calm: { slow: { $value: '{motion.base}' } } }
	);
	expect(() => emitCss(steps)).toThrow(
		'slow: durations can only be declared in a set emitted on :root, not in modifier mode'
	);
});

test('paths that collide as custom property names', async () => {
	const steps = await inlineSteps({
		a: { b: { $type: 'number', $value: 1 } },
		'a-b': { $type: 'number', $value: 2 }
	});
	expect(() => emitCss(steps)).toThrow('a.b and a-b both map to --palta-a-b');
});
