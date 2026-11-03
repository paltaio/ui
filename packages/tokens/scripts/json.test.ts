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
			'inset 0 1px 0 0 oklch(1 0 0 / 0.16), inset 0 0 0 1px oklch(0 0 0 / 0), 0 1px 1px 0 oklch(0 0 0 / 0.25), 0 1px 3px 0 oklch(0 0 0 / 0.15)'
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

	// A box-shadow list transitions only when each layer pairs with one of the same kind, inset or not.
	test('raised, pressed, solid, danger and both switch thumbs pair up layer for layer, inset with inset', () => {
		for (const theme of json.modifiers.theme.contexts) {
			const tokens = permutation({ theme });
			const insets = (path: string) => {
				const token = tokens[path];
				if (token?.type !== 'shadow') throw new Error(`${theme}: ${path} is not a shadow`);
				return token.value.map((layer) => layer.inset === true);
			};
			const shadows = [
				'shadow.raised',
				'shadow.pressed',
				'shadow.solid',
				'shadow.danger',
				'shadow.switch-thumb',
				'shadow.switch-thumb-off'
			];
			const [first, ...rest] = shadows.map(insets);
			for (const [i, other] of rest.entries()) {
				const shared = Math.min(first.length, other.length);
				expect(other.slice(0, shared), `${theme}: ${shadows[i + 1]} against shadow.raised`).toEqual(
					first.slice(0, shared)
				);
			}
		}
	});

	test('shadow.card is two inset layers, one of them in color.card-ring, in every theme', () => {
		for (const theme of json.modifiers.theme.contexts) {
			const tokens = permutation({ theme });
			const card = tokens['shadow.card'];
			if (card.type !== 'shadow') throw new Error('shadow.card is not a shadow');

			expect(
				card.value.map((layer) => layer.inset),
				theme
			).toEqual([true, true]);
			const ring = tokens['color.card-ring'];
			if (ring?.type !== 'color') throw new Error(`${theme}: color.card-ring is not a color`);
			expect(
				card.value.map((layer) => layer.color),
				theme
			).toContainEqual(ring.value);
		}
	});

	test('marks the font modifier as having stylesheets', () => {
		expect(json.modifiers.font.stylesheets).toBe(true);
		expect(json.modifiers.theme.stylesheets).toBeUndefined();
		expect(json.modifiers.theme.schemes).toEqual({
			carbon: 'dark',
			graphite: 'dark',
			paper: 'light'
		});
	});

	test('the focus ring, the row ring and the focus bar take the accent color in light themes, and one color for every accent in dark ones', () => {
		for (const { input, tokens } of json.permutations) {
			const pair = `${input.theme} ${input.accent}`;
			const color = (from: typeof tokens, path: string) => {
				const token = from[path];
				if (token?.type !== 'color') throw new Error(`${pair}: ${path} is not a color`);
				return token.value;
			};
			if (json.modifiers.theme.schemes?.[input.theme] === 'light') {
				const accent = color(tokens, 'color.accent');
				expect(color(tokens, 'color.focus-bar'), pair).toEqual(accent);
				for (const path of ['color.focus', 'focus-line']) {
					expect(color(tokens, path).components, `${pair}: ${path}`).toEqual(accent.components);
				}
			} else {
				const neutral = permutation({ ...input, accent: 'neutral' });
				for (const path of ['color.focus', 'focus-line', 'color.focus-bar']) {
					expect(color(tokens, path), `${pair}: ${path}`).toEqual(color(neutral, path));
				}
			}
		}
	});

	test("takes the accent and on-accent colors from the accent's pair for the theme's scheme", () => {
		for (const { input, tokens } of json.permutations) {
			const scheme = json.modifiers.theme.schemes?.[input.theme];
			const pair = `${input.theme} ${input.accent}`;
			expect(tokens['color.accent'].value, pair).toEqual(
				tokens[`color.accent-for.${scheme}`]?.value
			);
			expect(tokens['color.on-accent'].value, pair).toEqual(
				tokens[`color.on-accent-for.${scheme}`]?.value
			);
		}
	});
});
