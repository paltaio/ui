import { describe, expect, test } from 'bun:test';
import { join } from 'node:path';
import { emitCss } from './css.ts';
import { tokensJson } from './json.ts';
import { readSteps } from './resolver.ts';

const steps = await readSteps(join(import.meta.dir, '../src/palta.resolver.json'));
const json = tokensJson(steps);
const css = emitCss(steps);

const permutation = (input: Record<string, string>) => {
	const found = json.permutations.find((p) =>
		Object.entries(input).every(([name, context]) => p.input[name] === context)
	);
	if (!found) throw new Error(`no permutation for ${JSON.stringify(input)}`);
	return found.tokens;
};

describe('tokens.json', () => {
	const defaults = permutation({
		theme: 'carbon',
		accent: 'neutral',
		density: 'comfortable',
		font: 'instrument'
	});
	const value = (path: string) => defaults[path].css.value;

	test('names every token by the custom property tokens.css declares', () => {
		for (const { tokens } of json.permutations) {
			for (const token of Object.values(tokens)) expect(css).toContain(`${token.css.name}: `);
		}
		expect(defaults['color.surface.base'].css.name).toBe('--palta-color-surface-base');
	});

	test('writes CSS values in the tokens.css format', () => {
		expect(value('color.surface.base')).toBe('oklch(0.145 0 0)');
		expect(value('color.border.default')).toBe('oklch(1 0 0 / 0.1)');
		expect(value('shadow.switch-thumb')).toBe(
			'0 0 0 0.5px oklch(0 0 0 / 0.25), 0 1px 1px 0 oklch(0 0 0 / 0.25), 0 1px 3px 0 oklch(0 0 0 / 0.15), inset 0 1px 0 0 oklch(1 0 0 / 0.16)'
		);
		expect(value('font.sans')).toBe("'Instrument Sans', sans-serif");
		expect(value('tracking.display')).toBe('-0.025em');
		expect(value('ease.standard')).toBe('cubic-bezier(0.2, 0, 0, 1)');
	});

	test('resolves aliases and mixes to literals', () => {
		expect(value('gutter')).toBe('20px');
		expect(value('duration.hover')).toBe('120ms');
		expect(value('color.action-hover')).toBe('oklch(0.8983 0 0)');
		expect(value('shadow.popover')).toBe(
			'0 -1px 0 0 oklch(1 0 0 / 0.06), 0 0 0 1px oklch(1 0 0 / 0.1), 0 18px 44px -18px oklch(0 0 0 / 0.8)'
		);
	});

	test('follows the permutation input', () => {
		const compact = permutation({ density: 'compact', font: 'onest' });
		expect(compact['row-h'].css.value).toBe('34px');
		expect(compact['font.sans'].css.value).toBe("'Onest', sans-serif");
		const graphite = permutation({ theme: 'graphite' });
		expect(graphite['color.surface.base'].css.value).toBe('oklch(0.15 0.01 60)');
		expect(graphite['color.action-hover'].css.value).toBe('oklch(0.894 0.0081 78.3065)');
	});

	test('marks the font modifier as having stylesheets', () => {
		expect(json.modifiers.font.stylesheets).toBe(true);
		expect(json.modifiers.theme.stylesheets).toBeUndefined();
		expect(json.modifiers.theme.schemes).toEqual({ carbon: 'dark', graphite: 'dark' });
	});
});
