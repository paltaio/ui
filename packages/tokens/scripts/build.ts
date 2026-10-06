import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { appearanceFiles } from './appearance.ts';
import { emitCss } from './css.ts';
import { planFonts } from './fonts.ts';
import { modifiersOf, tokensJson } from './json.ts';
import { readSteps } from './resolver.ts';

const root = join(import.meta.dir, '..');
const dist = join(root, 'dist');

const steps = await readSteps(join(root, 'src/palta.resolver.json'));
const modifiers = modifiersOf(steps);

const [fonts, appearance] = await Promise.all([planFonts(steps), appearanceFiles(modifiers)]);

await rm(dist, { recursive: true, force: true });
await Promise.all([
	Bun.write(join(dist, 'css/tokens.css'), emitCss(steps)),
	Bun.write(join(dist, 'tokens.json'), `${JSON.stringify(tokensJson(steps), null, '\t')}\n`),
	...Object.entries(appearance).map(([name, text]) => Bun.write(join(dist, name), text)),
	...Object.entries(fonts.sheets).map(([context, css]) =>
		Bun.write(join(dist, `css/fonts/${context}.css`), css)
	),
	...fonts.files.map((file) => Bun.write(join(dist, file.to), Bun.file(file.from)))
]);
