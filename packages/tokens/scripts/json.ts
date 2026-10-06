import { cssValue, cssVar } from './css.ts';
import { FONT_MODIFIER } from './fonts.ts';
import { describeModifiers, permutations, type ResolvedToken, type Step } from './resolver.ts';
import type { Color, Measure, ModifierMap, TokenEntry, TokensFileOf } from './types.ts';

const round = (value: number) => Number(value.toFixed(4));
const roundMeasure = (measure: Measure): Measure => ({ ...measure, value: round(measure.value) });
const roundColor = ({ components: [l, c, h], alpha, ...color }: Color): Color => ({
	...color,
	components: [round(l), round(c), round(h)],
	...(alpha === undefined ? {} : { alpha: round(alpha) })
});

function entry(token: ResolvedToken): TokenEntry {
	const meta = {
		...(token.unit ? { unit: token.unit } : {}),
		css: { name: cssVar(token.path), value: cssValue(token) }
	};
	switch (token.type) {
		case 'color':
			return { type: token.type, value: roundColor(token.value), ...meta };
		case 'dimension':
		case 'duration':
			return { type: token.type, value: roundMeasure(token.value), ...meta };
		case 'cubicBezier': {
			const [x1, y1, x2, y2] = token.value;
			return { type: token.type, value: [round(x1), round(y1), round(x2), round(y2)], ...meta };
		}
		case 'fontFamily':
			return { type: token.type, value: token.value, ...meta };
		case 'fontWeight':
		case 'number':
			return { type: token.type, value: round(token.value), ...meta };
		case 'shadow':
			return {
				type: token.type,
				value: token.value.map((layer) => ({
					...layer,
					color: roundColor(layer.color),
					offsetX: roundMeasure(layer.offsetX),
					offsetY: roundMeasure(layer.offsetY),
					blur: roundMeasure(layer.blur),
					spread: roundMeasure(layer.spread)
				})),
				...meta
			};
	}
}

/** Each modifier's description, with the font modifier marked as having stylesheets. */
export function modifiersOf(steps: Step[]): ModifierMap {
	const modifiers = describeModifiers(steps);
	if (modifiers[FONT_MODIFIER]) modifiers[FONT_MODIFIER].stylesheets = true;
	return modifiers;
}

/**
 * The contents of `tokens.json`: the modifiers, and every permutation's
 * resolved tokens with their custom property name and CSS value.
 */
export function tokensJson(steps: Step[]): TokensFileOf<ModifierMap> {
	return {
		modifiers: modifiersOf(steps),
		permutations: permutations(steps).map(({ input, tokens }) => ({
			input,
			tokens: Object.fromEntries([...tokens.values()].map((token) => [token.path, entry(token)]))
		}))
	};
}
