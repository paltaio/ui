import { cssValue, cssVar } from './css.ts';
import { FONT_MODIFIER } from './fonts.ts';
import { describeModifiers, permutations, type ModifierInfo, type Step } from './resolver.ts';

const round = (value: unknown): unknown => {
	if (typeof value === 'number') return Number(value.toFixed(4));
	if (Array.isArray(value)) return value.map(round);
	if (typeof value === 'object' && value !== null) {
		return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, round(v)]));
	}
	return value;
};

/** Each modifier's description, with the font modifier marked as having stylesheets. */
export function modifiersOf(steps: Step[]): Record<string, ModifierInfo> {
	const modifiers = describeModifiers(steps);
	if (modifiers[FONT_MODIFIER]) modifiers[FONT_MODIFIER].stylesheets = true;
	return modifiers;
}

/**
 * The contents of `tokens.json`: the modifiers, and every permutation's
 * resolved tokens with their custom property name and CSS value.
 */
export function tokensJson(steps: Step[]) {
	return {
		modifiers: modifiersOf(steps),
		permutations: permutations(steps).map(({ input, tokens }) => ({
			input,
			tokens: Object.fromEntries(
				[...tokens.values()].map((token) => [
					token.path,
					{
						type: token.type,
						value: round(token.value),
						...(token.unit ? { unit: token.unit } : {}),
						css: { name: cssVar(token.path), value: cssValue(token) }
					}
				])
			)
		}))
	};
}
