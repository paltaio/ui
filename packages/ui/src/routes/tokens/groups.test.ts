import { describe, expect, it } from 'vitest';
import { groupTokens, type Token } from './groups.js';

const token = (type: Token['type'], path: string, value: string): Token => ({
	type,
	css: { name: `--palta-${path.replaceAll('.', '-')}`, value }
});

const tokens: Record<string, Token> = Object.fromEntries(
	(
		[
			['color', 'color.surface.base', 'oklch(0.15 0.01 60)'],
			['color', 'color.border.subtle', 'oklch(0.95 0.02 80 / 0.06)'],
			['color', 'color.accent', 'oklch(0.95 0.008 80)'],
			['dimension', 'text.body', '14px'],
			['dimension', 'leading.body', '20px'],
			['dimension', 'text.display', '28px'],
			['dimension', 'leading.display', '34px'],
			['number', 'tracking.display', '-0.025em'],
			['fontFamily', 'font.display', "'Bricolage Grotesque', sans-serif"],
			['dimension', 'space.4', '16px'],
			['dimension', 'row-h', '40px'],
			['duration', 'duration.fast', '120ms'],
			['cubicBezier', 'ease.standard', 'cubic-bezier(0.2, 0, 0, 1)'],
			['fontWeight', 'weight.strong', '600'],
			['number', 'layer.tooltip', '1200'],
			['number', 'ratio', '1.5']
		] as const
	).map(([type, path, value]) => [path, token(type, path, value)])
);

describe('groupTokens', () => {
	const { groups, typeScale } = groupTokens(tokens);
	const titleOf = (path: string) =>
		groups.find((group) => group.entries.some((entry) => entry.path === path))?.title;

	it('places every token outside the type scale in exactly one group', () => {
		const grouped = groups.flatMap((group) => group.entries.map((entry) => entry.path));
		const scaled = typeScale.flatMap(({ size, leading, tracking }) =>
			[size, leading, tracking].filter((entry) => entry !== null).map((entry) => entry.path)
		);
		expect([...grouped, ...scaled].sort()).toEqual(Object.keys(tokens).sort());
	});

	it('groups by path prefix before falling back to the token type', () => {
		expect(titleOf('color.surface.base')).toBe('Surfaces');
		expect(titleOf('color.border.subtle')).toBe('Borders');
		expect(titleOf('color.accent')).toBe('Other colors');
		expect(titleOf('space.4')).toBe('Spacing');
		expect(titleOf('row-h')).toBe('Sizes');
		expect(titleOf('layer.tooltip')).toBe('Stacking order');
		expect(titleOf('ratio')).toBe('Other');
		expect(groups.map((group) => group.title)).not.toContain('Radius');
	});

	it('pairs each text role with its leading, tracking and family', () => {
		const display = typeScale.find((role) => role.role === 'display');
		expect(display?.leading?.value).toBe('34px');
		expect(display?.tracking?.value).toBe('-0.025em');
		expect(display?.family?.name).toBe('--palta-font-display');
		expect(typeScale.find((role) => role.role === 'body')?.tracking).toBeNull();
	});
});
