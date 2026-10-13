import type { ModifierMap, TokensFileOf } from './types.ts';

const PREFIX = 'breakpoint.';

/**
 * Each `breakpoint.*` token's CSS value, by the rest of its path. Media queries cannot read custom
 * properties, so a breakpoint is one value for every combination of contexts.
 */
export function breakpointsOf(json: TokensFileOf<ModifierMap>): Record<string, string> {
	const values: Record<string, string> = {};
	for (const { input, tokens } of json.permutations) {
		for (const [path, token] of Object.entries(tokens)) {
			if (!path.startsWith(PREFIX)) continue;
			const name = path.slice(PREFIX.length);
			values[name] ??= token.css.value;
			if (values[name] !== token.css.value) {
				throw new Error(
					`${path}: is ${token.css.value} for ${JSON.stringify(input)} and ${values[name]} elsewhere; a breakpoint has one value`
				);
			}
		}
	}
	return values;
}

/** `breakpoints.js` and its types. */
export function breakpointFiles(json: TokensFileOf<ModifierMap>) {
	const values = breakpointsOf(json);
	const fields = Object.keys(values)
		.map((name) => `\treadonly ${JSON.stringify(name)}: string;\n`)
		.join('');
	return {
		'breakpoints.js': `export const breakpoints = ${JSON.stringify(values, null, '\t')};\n`,
		'breakpoints.d.ts': `/** Each \`breakpoint.*\` token as a CSS length, by the rest of its path. */
export declare const breakpoints: {
${fields}};
`
	};
}
