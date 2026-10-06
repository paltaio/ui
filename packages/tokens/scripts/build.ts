import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { emitCss } from './css.ts';
import { planFonts } from './fonts.ts';
import { prepaintSource } from './prepaint.ts';
import { describeModifiers, permutations, readSteps } from './resolver.ts';

const root = join(import.meta.dir, '..');
const dist = join(root, 'dist');

const round = (value: unknown): unknown => {
	if (typeof value === 'number') return Number(value.toFixed(4));
	if (Array.isArray(value)) return value.map(round);
	if (typeof value === 'object' && value !== null) {
		return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, round(v)]));
	}
	return value;
};

const steps = await readSteps(join(root, 'src/palta.resolver.json'));
const modifiers = describeModifiers(steps);

const json = {
	modifiers,
	permutations: permutations(steps).map(({ input, tokens }) => ({
		input,
		tokens: Object.fromEntries(
			[...tokens.values()].map(({ path, type, value, unit }) => [
				path,
				{ type, value: round(value), ...(unit ? { unit } : {}) }
			])
		)
	}))
};

const fonts = await planFonts(steps);

await rm(dist, { recursive: true, force: true });
await Promise.all([
	Bun.write(join(dist, 'css/tokens.css'), emitCss(steps)),
	Bun.write(join(dist, 'tokens.json'), `${JSON.stringify(json, null, '\t')}\n`),
	Bun.write(join(dist, 'prepaint.js'), prepaintSource(modifiers)),
	...Object.entries(fonts.sheets).map(([context, css]) =>
		Bun.write(join(dist, `css/fonts/${context}.css`), css)
	),
	...fonts.files.map((file) => Bun.write(join(dist, file.to), Bun.file(file.from)))
]);
