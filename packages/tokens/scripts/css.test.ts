import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { emitCss } from './css.ts';
import { inlineSteps } from './inline.ts';
import { modifiersOf } from './json.ts';
import { readSteps } from './resolver.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const css = emitCss(steps);
const modifiers = Object.entries(modifiersOf(steps));

/** The selector lists of the rules outside `@scope` and `@media`, in source order. */
const unscoped = [...css.matchAll(/^\t([^\t@].*) \{$/gm)].map((match) => match[1].split(', '));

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

test('reading text roles and the prose measure', () => {
	const base = ruleOf('\t:root');
	for (const declaration of [
		'--palta-measure-prose: 544px;',
		'--palta-text-reading: 16px;',
		'--palta-leading-reading: 26px;',
		'--palta-text-headline: 24px;',
		'--palta-leading-headline: 30px;',
		'--palta-text-subtitle: 18px;',
		'--palta-leading-subtitle: 24px;'
	]) {
		expect(base).toContain(declaration);
	}
});

test('default theme rule', () => {
	const theme = ruleOf(':root, [data-theme="carbon"]');
	expect(theme).toContain('color-scheme: dark;');
	expect(theme).toContain('--palta-color-surface-base: oklch(0.145 0 0);');
	expect(theme).toContain('--palta-color-border-default: oklch(1 0 0 / 0.1);');
	expect(theme).toContain('--palta-color-backdrop: oklch(0.08 0 0 / 0.7);');
	expect(theme).toContain('--palta-color-terminal-error: oklch(0.74 0.15 30);');
	expect(theme).toContain('--palta-color-find-current: var(--palta-color-status-warning);');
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
});

test('every context has a rule outside @scope on its own attribute', () => {
	for (const [name, { contexts }] of modifiers) {
		for (const context of contexts) {
			const own = `[data-${name}="${context}"]`;
			expect(
				unscoped.some((selectors) => selectors.includes(own)),
				own
			).toBe(true);
		}
	}
});

test('the default theme rule is on :root, and each default rule comes first', () => {
	expect(unscoped.filter((selectors) => selectors.includes('[data-theme="carbon"]'))).toEqual([
		[':root', '[data-theme="carbon"]']
	]);
	for (const [name, modifier] of modifiers) {
		const order = unscoped.flatMap((selectors) =>
			modifier.contexts.filter((context) => selectors.includes(`[data-${name}="${context}"]`))
		);
		expect(order[0], name).toBe(modifier.default);
	}
});

test('the default accent redeclares on nested themes outside @scope', () => {
	const fallback = ruleOf('\t:root, [data-accent="neutral"], [data-theme]');
	expect(fallback).toContain('--palta-color-accent-for-dark: var(--palta-color-content-primary);');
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
		'panel',
		'toast'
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

test('zero dimensions and durations keep their unit', async () => {
	const steps = await inlineSteps({
		gap: { $type: 'dimension', $value: { value: 0, unit: 'px' } },
		delay: { $type: 'duration', $value: { value: 0, unit: 'ms' } }
	});
	const out = emitCss(steps);
	const root = out.slice(out.indexOf('\t:root {\n'), out.indexOf('}'));
	expect(root).toContain('--palta-gap: 0px;');
	expect(root).toContain('--palta-delay: 0ms;');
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
