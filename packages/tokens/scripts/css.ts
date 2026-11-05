import type { Color } from './color.ts';
import {
	isAlias,
	type Alias,
	type ResolvedToken,
	type Source,
	type SourceLiteral,
	type SourceToken,
	type Step,
	type TokenType
} from './resolver.ts';
import type { Measure } from './types.ts';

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

const withUnit = ({ value, unit }: Measure) => `${num(value)}${unit}`;

/** A shadow length: zero is written bare. */
const measure = (length: Measure) => (length.value === 0 ? '0' : withUnit(length));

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
			return withUnit(value.value);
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

/** The CSS value of a resolved token, as a literal with no `var()` references. */
export const cssValue = (token: ResolvedToken) => literal(token, token.unit);

function declaration(token: SourceToken): string {
	const value = isAlias(token.value) ? varRef(token.value) : literal(token.value, token.unit);
	if (token.scale !== null) return `${cssVar(token.path)}: calc(${value} * ${num(token.scale)});`;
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

function durations(tokens: SourceToken[]): Set<string> {
	const byPath = new Map(tokens.map((token) => [token.path, token]));
	const typeOf = (token: SourceToken | undefined, seen = new Set<string>()): TokenType | null => {
		if (!token || seen.has(token.path)) return null;
		seen.add(token.path);
		if (token.type) return token.type;
		return isAlias(token.value) ? typeOf(byPath.get(token.value.alias), seen) : null;
	};
	return new Set(tokens.filter((token) => typeOf(token) === 'duration').map((t) => t.path));
}

function stillRule(selector: string, paths: string[], depth: number): string {
	const pad = '\t'.repeat(depth);
	const lines = paths.map((path) => `${pad}\t${cssVar(path)}: 0ms;`);
	return `${pad}${selector} {\n${lines.join('\n')}\n${pad}}`;
}

/**
 * Emits every set and modifier context as custom properties. A custom
 * property holding `var()` is computed on the element that declares it, so a
 * step whose tokens reach the tokens of another modifier, earlier or later in
 * resolution order, depends on that modifier and is redeclared on its
 * attribute. Every context of a modifier has a rule on its own attribute.
 * The default's rule comes first and also matches `:root` and the attributes
 * of the earlier modifiers it depends on; the other contexts follow in
 * resolver order. These rules share one specificity, so on the same element
 * a context other than the default wins by coming later. A modifier with
 * dependencies also emits each context inside `@scope`, on `:scope` and the
 * attributes it depends on, so where `@scope` is supported the nearest
 * ancestor with the attribute wins. The default's scope also starts at
 * `:root`, so a nested attribute of another modifier picks up the default
 * when the root has no attribute. Its scoped rule comes first, so on a root
 * that carries another context the two scopes tie and the later one wins, as
 * outside `@scope`. Reduced motion, from the media query or a
 * `data-rm` attribute, sets every duration to `0ms`. Aliases are zeroed too,
 * because an alias inherited from `:root` keeps the value computed there.
 * Durations must be declared on `:root` only: a declaration on a nested
 * element would override the zeroed value inherited from `[data-rm]`.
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
		return steps.flatMap((step, other) =>
			other !== index &&
			step.kind === 'modifier' &&
			stepTokens(step).some((token) => reached.has(token.path))
				? [{ attribute: `[data-${step.name}]`, earlier: other < index }]
				: []
		);
	};

	const still = durations(steps.flatMap(stepTokens));
	const rules: string[] = [];
	for (const [index, step] of steps.entries()) {
		const found = dependencies(index, stepTokens(step));
		const dependsOn = found.map(({ attribute }) => attribute);
		const earlier = found
			.filter((dependency) => dependency.earlier)
			.map(({ attribute }) => attribute);
		if (step.kind === 'modifier' || dependsOn.length > 0) {
			const nested = stepTokens(step).find((token) => still.has(token.path));
			if (nested)
				throw new Error(
					`${nested.path}: durations can only be declared in a set emitted on :root, not in ${step.kind} ${step.name}`
				);
		}
		if (step.kind === 'set') {
			rules.push(rule([':root', ...dependsOn].join(', '), step.sources));
			continue;
		}
		const contexts = [
			step.default,
			...Object.keys(step.contexts).filter((context) => context !== step.default)
		];
		const own = (context: string) => `[data-${step.name}="${context}"]`;
		for (const context of contexts) {
			const selectors =
				context === step.default ? [':root', own(context), ...earlier] : [own(context)];
			rules.push(rule(selectors.join(', '), step.contexts[context]));
		}
		if (dependsOn.length === 0) continue;
		for (const context of contexts) {
			const root = context === step.default ? `:root, ${own(context)}` : own(context);
			const scoped = rule([':scope', ...dependsOn].join(', '), step.contexts[context], 2);
			rules.push(`\t@scope (${root}) {\n${scoped}\n\t}`);
		}
	}
	if (still.size > 0) {
		rules.push(
			`\t@media (prefers-reduced-motion: reduce) {\n${stillRule(':root', [...still], 2)}\n\t}`,
			stillRule('[data-rm]', [...still], 1)
		);
	}
	return `${LAYER_ORDER}\n\n@layer palta.tokens {\n${rules.join('\n\n')}\n}\n`;
}
