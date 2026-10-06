import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { emitCss } from './css.ts';
import { permutations, readSteps } from './resolver.ts';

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

const modifiers = Object.fromEntries(
	steps.flatMap((step) => {
		if (step.kind !== 'modifier') return [];
		const schemes = Object.entries(step.contexts).flatMap(([context, sources]) => {
			const scheme = sources.find((source) => source.scheme)?.scheme;
			return scheme ? [[context, scheme]] : [];
		});
		const info = { contexts: Object.keys(step.contexts), default: step.default };
		return [[step.name, schemes.length ? { ...info, schemes: Object.fromEntries(schemes) } : info]];
	})
);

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

await rm(dist, { recursive: true, force: true });
await Bun.write(join(dist, 'css/tokens.css'), emitCss(steps));
await Bun.write(join(dist, 'tokens.json'), `${JSON.stringify(json, null, '\t')}\n`);
