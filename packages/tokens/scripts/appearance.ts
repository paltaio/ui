import { join } from 'node:path';
import type { ModifierMap } from './types.ts';

const transpiler = new Bun.Transpiler({ loader: 'ts' });

const declarations = (modifiers: string) => `
/** Each modifier's contexts and default, the same as \`modifiers\` in \`tokens.json\`. */
export declare const modifiers: ${modifiers};

export type Modifiers = typeof modifiers;
export type Appearance = AppearanceOf<Modifiers>;
export type Permutation = PermutationOf<Modifiers>;
export type TokensFile = TokensFileOf<Modifiers>;

export declare const readAppearance: ReadAppearance<Modifiers>;
export declare const applyAppearance: ApplyAppearance<Modifiers>;
`;

/**
 * The files generated from the browser code in `runtime.ts` and the types in `types.ts`:
 * `appearance.js` with its types, the types of `tokens.json`, and `prepaint.js`, which wraps the
 * same code in `paltaPrepaint(storageKey, fontsHref)` for an app to inline in its HTML head.
 */
export async function appearanceFiles(modifiers: ModifierMap) {
	const [runtime, types] = await Promise.all([
		Bun.file(join(import.meta.dir, 'runtime.ts')).text(),
		Bun.file(join(import.meta.dir, 'types.ts')).text()
	]);
	const code = transpiler.transformSync(runtime);
	const data = JSON.stringify(modifiers, null, '\t');
	return {
		'appearance.js': `export const modifiers = ${data};\n\n${code}`,
		'appearance.d.ts': `${types}${declarations(data)}`,
		'tokens.json.d.ts': `import type { TokensFile } from './appearance.js';

declare const tokens: TokensFile;
export default tokens;
`,
		'prepaint.js': `function paltaPrepaint(storageKey, fontsHref) {
const modifiers = ${JSON.stringify(modifiers)};

${code.replaceAll(/^export /gm, '')}
applyAppearance(document.documentElement, readAppearance(storageKey), { fontsHref });
}
`
	};
}
