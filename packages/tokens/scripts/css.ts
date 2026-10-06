import type { Color } from './color.ts';
import {
	isAlias,
	type Alias,
	type Measure,
	type Source,
	type SourceLiteral,
	type SourceToken,
	type Step
} from './resolver.ts';

export const LAYER_ORDER = '@layer palta.reset, palta.tokens, palta.base, palta.components;';

export const GENERIC_FAMILIES = new Set([
	'serif',
	'sans-serif',
	'monospace',
	'cursive',
	'fantasy',
	'system-ui',
	'ui-serif',
	'ui-sans-serif',
	'ui-monospace',
	'ui-rounded',
	'math',
	'emoji'
]);

export const cssVar = (path: string) => `--palta-${path.replaceAll('.', '-')}`;

const varRef = ({ alias }: Alias) => `var(${cssVar(alias)})`;

const num = (n: number) => String(Number(n.toFixed(4)));

const measure = ({ value, unit }: Measure) => (value === 0 ? '0' : `${num(value)}${unit}`);

function color({ components, alpha }: Color): string {
	const channels = components.map(num).join(' ');
	return alpha === undefined || alpha === 1
		? `oklch(${channels})`
		: `oklch(${channels} / ${num(alpha)})`;
}

export const family = (name: string) =>
	GENERIC_FAMILIES.has(name) ? name : `'${name.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;

function literal(value: SourceLiteral, unit: string | null): string {
	switch (value.type) {
		case 'color':
			return color(value.value);
		case 'dimension':
		case 'duration':
			return measure(value.value);
		case 'cubicBezier':
			return `cubic-bezier(${value.value.map(num).join(', ')})`;
		case 'fontFamily':
			return value.value.map(family).join(', ');
		case 'fontWeight':
			return String(value.value);
		case 'number':
			return `${num(value.value)}${unit ?? ''}`;
		case 'shadow':
			return value.value
				.map((layer) =>
					[
						layer.inset ? 'inset' : '',
						measure(layer.offsetX),
						measure(layer.offsetY),
						measure(layer.blur),
						measure(layer.spread),
						isAlias(layer.color) ? varRef(layer.color) : color(layer.color)
					]
						.filter(Boolean)
						.join(' ')
				)
				.join(', ');
	}
}

function declaration(token: SourceToken): string {
	const value = isAlias(token.value) ? varRef(token.value) : literal(token.value, token.unit);
	if (!token.mix) return `${cssVar(token.path)}: ${value};`;
	const other = token.mix.with === 'transparent' ? 'transparent' : varRef(token.mix.with);
	const amount = num(token.mix.amount * 100);
	return `${cssVar(token.path)}: color-mix(in ${token.mix.space}, ${value} ${amount}%, ${other});`;
}

function references(token: SourceToken): string[] {
	const refs: string[] = [];
	if (isAlias(token.value)) refs.push(token.value.alias);
	else if (token.value.type === 'shadow') {
		for (const layer of token.value.value) if (isAlias(layer.color)) refs.push(layer.color.alias);
	}
	if (token.mix && token.mix.with !== 'transparent') refs.push(token.mix.with.alias);
	return refs;
}

const tokensOf = (sources: Source[]) => sources.flatMap((source) => source.tokens);

const stepTokens = (step: Step) =>
	step.kind === 'set' ? tokensOf(step.sources) : Object.values(step.contexts).flatMap(tokensOf);

function rule(selector: string, sources: Source[], depth = 1): string {
	const pad = '\t'.repeat(depth);
	const tokens = new Map(tokensOf(sources).map((token) => [token.path, token]));
	const scheme = sources.find((source) => source.scheme)?.scheme;
	const lines = [
		...(scheme ? [`color-scheme: ${scheme};`] : []),
		...[...tokens.values()].map(declaration)
	];
	return `${pad}${selector} {\n${lines.map((line) => `${pad}\t${line}`).join('\n')}\n${pad}}`;
}

/**
 * Emits every set and modifier context as custom properties. A custom
 * property holding `var()` is computed on the element that declares it, so
 * anything that aliases tokens of an earlier modifier is redeclared on that
 * modifier's attribute. Contexts with such dependencies are wrapped in
 * `@scope`, so the nearest ancestor with the attribute wins, whatever the
 * specificity or source order.
 */
export function emitCss(steps: Step[]): string {
	const names = new Map<string, string>();
	const refs = new Map<string, string[]>();
	for (const token of steps.flatMap(stepTokens)) {
		const name = cssVar(token.path);
		const other = names.get(name);
		if (other && other !== token.path)
			throw new Error(`${other} and ${token.path} both map to ${name}`);
		names.set(name, token.path);
		refs.set(token.path, [...(refs.get(token.path) ?? []), ...references(token)]);
	}

	const reach = (tokens: SourceToken[]) => {
		const seen = new Set<string>();
		const queue = tokens.flatMap(references);
		for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
			if (seen.has(path)) continue;
			seen.add(path);
			queue.push(...(refs.get(path) ?? []));
		}
		return seen;
	};

	const dependencies = (index: number, tokens: SourceToken[]) => {
		const reached = reach(tokens);
		return steps
			.slice(0, index)
			.filter((step) => step.kind === 'modifier')
			.filter((step) => stepTokens(step).some((token) => reached.has(token.path)))
			.map((step) => `[data-${step.name}]`);
	};

	const rules: string[] = [];
	for (const [index, step] of steps.entries()) {
		const dependsOn = dependencies(index, stepTokens(step));
		if (step.kind === 'set') {
			rules.push(rule([':root', ...dependsOn].join(', '), step.sources));
			continue;
		}
		for (const [context, sources] of Object.entries(step.contexts)) {
			const own = `[data-${step.name}="${context}"]`;
			const isDefault = context === step.default;
			if (dependsOn.length === 0) {
				rules.push(rule(isDefault ? `:root, ${own}` : own, sources));
				continue;
			}
			if (isDefault) rules.push(rule([':root', ...dependsOn].join(', '), sources));
			rules.push(
				`\t@scope (${own}) {\n${rule([':scope', ...dependsOn].join(', '), sources, 2)}\n\t}`
			);
		}
	}
	return `${LAYER_ORDER}\n\n@layer palta.tokens {\n${rules.join('\n\n')}\n}\n`;
}
