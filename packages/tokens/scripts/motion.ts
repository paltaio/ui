import type { ModifierMap, TokenEntry, TokensFileOf } from './types.ts';

export interface Motion {
	/** Each `duration.*` token in milliseconds, by the rest of its path. */
	durations: Record<string, number>;
	/** Each `ease.*` token as the four numbers of a `cubic-bezier()`, by the rest of its path. */
	easings: Record<string, [number, number, number, number]>;
}

/**
 * The duration and easing tokens as numbers, for motion driven by script. Each has one value for
 * every combination of contexts; reduced motion is the script's to check.
 */
export function motionOf(json: TokensFileOf<ModifierMap>): Motion {
	const durations: Record<string, number> = {};
	const easings: Record<string, [number, number, number, number]> = {};
	const seen: Record<string, string> = {};
	const sameInEveryContext = (path: string, entry: TokenEntry, input: object) => {
		seen[path] ??= entry.css.value;
		if (seen[path] !== entry.css.value) {
			throw new Error(
				`${path}: is ${entry.css.value} for ${JSON.stringify(input)} and ${seen[path]} elsewhere; a motion token has one value`
			);
		}
	};
	for (const { input, tokens } of json.permutations) {
		for (const [path, entry] of Object.entries(tokens)) {
			if (entry.type === 'duration' && path.startsWith('duration.')) {
				sameInEveryContext(path, entry, input);
				const { value, unit } = entry.value;
				durations[path.slice('duration.'.length)] = unit === 's' ? value * 1000 : value;
			} else if (entry.type === 'cubicBezier' && path.startsWith('ease.')) {
				sameInEveryContext(path, entry, input);
				easings[path.slice('ease.'.length)] = entry.value;
			}
		}
	}
	return { durations, easings };
}

/** `motion.js` and its types. */
export function motionFiles(json: TokensFileOf<ModifierMap>) {
	const { durations, easings } = motionOf(json);
	const field = (type: string) => (name: string) =>
		`\treadonly ${JSON.stringify(name)}: ${type};\n`;
	return {
		'motion.js': `export const durations = ${JSON.stringify(durations, null, '\t')};\n\nexport const easings = ${JSON.stringify(easings, null, '\t')};\n`,
		'motion.d.ts': `/** Each \`duration.*\` token in milliseconds, by the rest of its path. */
export declare const durations: {
${Object.keys(durations).map(field('number')).join('')}};

/** Each \`ease.*\` token as the four numbers of a \`cubic-bezier()\`, by the rest of its path. */
export declare const easings: {
${Object.keys(easings).map(field('readonly [number, number, number, number]')).join('')}};
`
	};
}
