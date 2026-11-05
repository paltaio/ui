import { dirname, join } from 'node:path';
import { mix, type Color, type MixSpace } from './color.ts';
import type {
	Measure,
	ModifierInfo,
	ModifierMap,
	ShadowLayer as ResolvedShadowLayer
} from './types.ts';

export const TOKEN_TYPES = [
	'color',
	'dimension',
	'duration',
	'cubicBezier',
	'fontFamily',
	'fontWeight',
	'number',
	'shadow'
] as const;

export type TokenType = (typeof TOKEN_TYPES)[number];

export interface Alias {
	alias: string;
}

/** A shadow layer whose color may still be an alias before resolution. */
export type ShadowLayer<C> = Omit<ResolvedShadowLayer, 'color'> & { color: C };

export type Literal<ShadowColor> =
	| { type: 'color'; value: Color }
	| { type: 'dimension' | 'duration'; value: Measure }
	| { type: 'cubicBezier'; value: [number, number, number, number] }
	| { type: 'fontFamily'; value: string[] }
	| { type: 'fontWeight' | 'number'; value: number }
	| { type: 'shadow'; value: ShadowLayer<ShadowColor>[] };

export type SourceLiteral = Literal<Color | Alias>;
export type ResolvedLiteral = Literal<Color>;

export interface Mix {
	space: MixSpace;
	with: Alias | 'transparent';
	amount: number;
}

export interface SourceToken {
	path: string;
	type: TokenType | null;
	value: Alias | SourceLiteral;
	mix: Mix | null;
	/** A factor the dimension value is multiplied by. */
	scale: number | null;
	unit: string | null;
}

export interface Source {
	tokens: SourceToken[];
	scheme: string | null;
}

export type Step =
	| { kind: 'set'; name: string; sources: Source[] }
	| { kind: 'modifier'; name: string; contexts: Record<string, Source[]>; default: string };

export type Input = Record<string, string>;

export type ResolvedToken = ResolvedLiteral & { path: string; unit: string | null };

type Json = Record<string, unknown>;

const MIX_KEY = 'me.palta.mix';
const SCALE_KEY = 'me.palta.scale';
const UNIT_KEY = 'me.palta.unit';
const THEME_KEY = 'me.palta.theme';
const GROUP_KEYS = new Set(['$type', '$description', '$extensions', '$deprecated', '$schema']);
const TOKEN_KEYS = new Set(['$value', '$type', '$description', '$extensions', '$deprecated']);
const ALIAS = /^\{([^{}]+)\}$/;

const isObject = (value: unknown): value is Json =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
	typeof value === 'number' && Number.isFinite(value);

function fail(path: string, message: string): never {
	throw new Error(`${path || '(root)'}: ${message}`);
}

export function aliasOf(value: unknown): Alias | null {
	const match = typeof value === 'string' ? ALIAS.exec(value) : null;
	return match ? { alias: match[1] } : null;
}

export const isAlias = (value: object): value is Alias => 'alias' in value;

function parseType(path: string, value: unknown): TokenType {
	const type = TOKEN_TYPES.find((name) => name === value);
	return type ?? fail(path, `unsupported $type ${JSON.stringify(value)}`);
}

function parseColor(path: string, raw: unknown): Color {
	if (!isObject(raw) || raw.colorSpace !== 'oklch') {
		return fail(path, 'colors must be { colorSpace: "oklch", components: [L, C, H] }');
	}
	const components = raw.components;
	if (!Array.isArray(components) || components.length !== 3 || !components.every(isNumber)) {
		return fail(path, 'oklch needs three numeric components');
	}
	const color: Color = {
		colorSpace: 'oklch',
		components: [components[0], components[1], components[2]]
	};
	if (raw.alpha !== undefined) {
		if (!isNumber(raw.alpha) || raw.alpha < 0 || raw.alpha > 1) {
			return fail(path, 'alpha must be between 0 and 1');
		}
		color.alpha = raw.alpha;
	}
	return color;
}

function parseMeasure(path: string, raw: unknown, units: string[]): Measure {
	if (
		!isObject(raw) ||
		!isNumber(raw.value) ||
		typeof raw.unit !== 'string' ||
		!units.includes(raw.unit)
	) {
		return fail(path, `expected { value, unit } with unit ${units.join(' or ')}`);
	}
	return { value: raw.value, unit: raw.unit };
}

function parseShadowLayer(path: string, raw: unknown): ShadowLayer<Color | Alias> {
	if (!isObject(raw)) return fail(path, 'shadow layers must be objects');
	if (raw.inset !== undefined && typeof raw.inset !== 'boolean') {
		return fail(path, 'shadow inset must be a boolean');
	}
	return {
		color: aliasOf(raw.color) ?? parseColor(path, raw.color),
		offsetX: parseMeasure(path, raw.offsetX, ['px', 'rem']),
		offsetY: parseMeasure(path, raw.offsetY, ['px', 'rem']),
		blur: parseMeasure(path, raw.blur, ['px', 'rem']),
		spread: parseMeasure(path, raw.spread, ['px', 'rem']),
		inset: raw.inset ?? false
	};
}

function parseLiteral(path: string, type: TokenType, raw: unknown): SourceLiteral {
	switch (type) {
		case 'color':
			return { type, value: parseColor(path, raw) };
		case 'dimension':
			return { type, value: parseMeasure(path, raw, ['px', 'rem']) };
		case 'duration':
			return { type, value: parseMeasure(path, raw, ['ms', 's']) };
		case 'cubicBezier': {
			if (!Array.isArray(raw) || raw.length !== 4 || !raw.every(isNumber)) {
				return fail(path, 'cubicBezier needs four numbers');
			}
			return { type, value: [raw[0], raw[1], raw[2], raw[3]] };
		}
		case 'fontFamily': {
			const families: unknown[] = [raw].flat();
			if (
				families.length === 0 ||
				!families.every((family): family is string => typeof family === 'string')
			) {
				return fail(path, 'fontFamily must be a string or an array of strings');
			}
			return { type, value: families };
		}
		case 'fontWeight':
			if (!isNumber(raw) || raw < 1 || raw > 1000) return fail(path, 'fontWeight must be 1-1000');
			return { type, value: raw };
		case 'number':
			if (!isNumber(raw)) return fail(path, 'expected a number');
			return { type, value: raw };
		case 'shadow':
			return { type, value: [raw].flat().map((layer) => parseShadowLayer(path, layer)) };
	}
}

function parseMix(path: string, raw: unknown): Mix | null {
	if (raw === undefined) return null;
	const invalid = `${MIX_KEY} needs space oklch or oklab, with "transparent" or an alias, and amount between 0 and 1`;
	if (!isObject(raw)) return fail(path, invalid);
	const { space, amount } = raw;
	const target = raw.with === 'transparent' ? 'transparent' : aliasOf(raw.with);
	if (
		(space !== 'oklch' && space !== 'oklab') ||
		!target ||
		!isNumber(amount) ||
		amount < 0 ||
		amount > 1
	) {
		return fail(path, invalid);
	}
	if (space === 'oklch' && target !== 'transparent') {
		return fail(path, `${MIX_KEY} with an alias needs space oklab`);
	}
	return { space, with: target, amount };
}

function parseToken(path: string, node: Json, groupType: TokenType | null): SourceToken {
	for (const key of Object.keys(node)) {
		if (!TOKEN_KEYS.has(key)) fail(path, `${key} is not supported in a token`);
	}
	const type = node.$type === undefined ? groupType : parseType(path, node.$type);
	const extensions = isObject(node.$extensions) ? node.$extensions : {};
	const alias = aliasOf(node.$value);
	const value =
		alias ?? (type ? parseLiteral(path, type, node.$value) : fail(path, 'has no $type'));
	const mixSpec = parseMix(path, extensions[MIX_KEY]);
	if (mixSpec && !isAlias(value) && value.type !== 'color') fail(path, `${MIX_KEY} needs a color`);
	const scale = extensions[SCALE_KEY];
	if (scale !== undefined && !isNumber(scale)) fail(path, `${SCALE_KEY} must be a number`);
	if (scale !== undefined && !isAlias(value) && value.type !== 'dimension') {
		fail(path, `${SCALE_KEY} needs a dimension`);
	}
	const unit = extensions[UNIT_KEY];
	if (unit !== undefined && typeof unit !== 'string') fail(path, `${UNIT_KEY} must be a string`);
	return { path, type, value, mix: mixSpec, scale: scale ?? null, unit: unit ?? null };
}

function walk(group: Json, path: string[], inherited: TokenType | null, out: SourceToken[]) {
	const where = path.join('.');
	const groupType = group.$type === undefined ? inherited : parseType(where, group.$type);
	for (const [key, node] of Object.entries(group)) {
		if (key.startsWith('$')) {
			if (!GROUP_KEYS.has(key)) fail(where, `${key} is not supported`);
			continue;
		}
		const nodePath = [...path, key];
		if (/[{}.]/.test(key)) fail(nodePath.join('.'), 'invalid token name');
		if (!isObject(node)) fail(nodePath.join('.'), 'is neither a token nor a group');
		if ('$value' in node) out.push(parseToken(nodePath.join('.'), node, groupType));
		else walk(node, nodePath, groupType, out);
	}
}

export function parseTokens(doc: Json): Source {
	const tokens: SourceToken[] = [];
	walk(doc, [], null, tokens);
	const theme = isObject(doc.$extensions) ? doc.$extensions[THEME_KEY] : undefined;
	const scheme = isObject(theme) && typeof theme.scheme === 'string' ? theme.scheme : null;
	return { tokens, scheme };
}

/**
 * Reads a resolver document. Supports the subset `palta.resolver.json` uses: `sets` and
 * `modifiers` whose sources are file references or inline tokens, and a
 * `resolutionOrder` of `#/sets/<name>` and `#/modifiers/<name>` references. A token is defined
 * once: two sources of one set or context, or two steps, cannot both define it.
 */
export async function loadSteps(
	resolver: Json,
	load: (ref: string) => Promise<Json>
): Promise<Step[]> {
	if (resolver.version !== '2025.10') throw new Error('resolver version must be "2025.10"');
	const sets = isObject(resolver.sets) ? resolver.sets : {};
	const modifiers = isObject(resolver.modifiers) ? resolver.modifiers : {};
	if (!Array.isArray(resolver.resolutionOrder)) throw new Error('resolutionOrder is missing');

	const sources = async (list: unknown, where: string): Promise<Source[]> => {
		if (!Array.isArray(list)) return fail(where, 'sources must be an array');
		const parsed = await Promise.all(
			list.map(async (entry, index) => {
				if (!isObject(entry)) return fail(where, 'invalid source');
				const ref = typeof entry.$ref === 'string' ? entry.$ref : null;
				const name = ref ?? `${where}[${index}]`;
				return { name, source: parseTokens(ref ? await load(ref) : entry) };
			})
		);
		const owners = new Map<string, string>();
		for (const { name, source } of parsed) {
			for (const { path } of source.tokens) {
				const other = owners.get(path);
				if (other) fail(path, `defined in both ${other} and ${name}`);
				owners.set(path, name);
			}
		}
		return parsed.map(({ source }) => source);
	};

	const steps = await Promise.all(
		resolver.resolutionOrder.map(async (item): Promise<Step> => {
			const ref = isObject(item) && typeof item.$ref === 'string' ? item.$ref : '';
			const match = /^#\/(sets|modifiers)\/(.+)$/.exec(ref);
			if (!match) throw new Error(`unsupported resolutionOrder entry ${JSON.stringify(item)}`);
			const [, kind, name] = match;
			if (kind === 'sets') {
				const set = sets[name];
				if (!isObject(set)) throw new Error(`missing set ${name}`);
				return { kind: 'set', name, sources: await sources(set.sources, `sets.${name}`) };
			}
			const modifier = modifiers[name];
			if (!isObject(modifier) || !isObject(modifier.contexts)) {
				throw new Error(`missing modifier ${name}`);
			}
			const names = Object.keys(modifier.contexts);
			if (names.length === 0) throw new Error(`modifier ${name} has no contexts`);
			const fallback = modifier.default ?? names[0];
			if (typeof fallback !== 'string' || !names.includes(fallback)) {
				throw new Error(`modifier ${name}: default ${JSON.stringify(fallback)} is not a context`);
			}
			const contexts = Object.fromEntries(
				await Promise.all(
					Object.entries(modifier.contexts).map(
						async ([context, list]) =>
							[context, await sources(list, `modifiers.${name}.${context}`)] as const
					)
				)
			);
			return { kind: 'modifier', name, contexts, default: fallback };
		})
	);
	const owners = new Map<string, string>();
	for (const step of steps) {
		const lists = step.kind === 'set' ? [step.sources] : Object.values(step.contexts);
		const paths = new Set(lists.flat().flatMap((source) => source.tokens.map(({ path }) => path)));
		for (const path of paths) {
			const other = owners.get(path);
			if (other) fail(path, `defined in both the ${other} and the ${step.name} step`);
			owners.set(path, step.name);
		}
	}
	return steps;
}

export async function readSteps(resolverPath: string): Promise<Step[]> {
	const dir = dirname(resolverPath);
	return loadSteps(await Bun.file(resolverPath).json(), (ref) => Bun.file(join(dir, ref)).json());
}

/** Each modifier's contexts and default, plus the color scheme of contexts that declare one. */
export function describeModifiers(steps: Step[]): ModifierMap {
	return Object.fromEntries(
		steps.flatMap((step) => {
			if (step.kind !== 'modifier') return [];
			const schemes = Object.entries(step.contexts).flatMap(([context, sources]) => {
				const scheme = sources.find((source) => source.scheme)?.scheme;
				return scheme ? [[context, scheme]] : [];
			});
			const info: ModifierInfo = { contexts: Object.keys(step.contexts), default: step.default };
			if (schemes.length) info.schemes = Object.fromEntries(schemes);
			return [[step.name, info]];
		})
	);
}

/** Every combination of modifier contexts, in resolution order. */
export function inputs(steps: Step[]): Input[] {
	let result: Input[] = [{}];
	for (const step of steps) {
		if (step.kind !== 'modifier') continue;
		result = result.flatMap((input) =>
			Object.keys(step.contexts).map((context) => ({ ...input, [step.name]: context }))
		);
	}
	return result;
}

function stepSources(step: Step, input: Input): Source[] {
	if (step.kind === 'set') return step.sources;
	const context = input[step.name] ?? step.default;
	return step.contexts[context] ?? fail(step.name, `no context ${context}`);
}

export function merge(steps: Step[], input: Input): Map<string, SourceToken> {
	const tokens = new Map<string, SourceToken>();
	for (const step of steps) {
		for (const source of stepSources(step, input)) {
			for (const token of source.tokens) tokens.set(token.path, token);
		}
	}
	return tokens;
}

/** Resolves aliases and color mixes into literal values. */
export function resolve(tokens: Map<string, SourceToken>): Map<string, ResolvedToken> {
	const done = new Map<string, ResolvedToken>();

	const visit = (path: string, stack: string[]): ResolvedToken => {
		const cached = done.get(path);
		if (cached) return cached;
		if (stack.includes(path)) throw new Error(`alias cycle: ${[...stack, path].join(' -> ')}`);
		const token =
			tokens.get(path) ?? fail(stack.at(-1) ?? path, `references missing token ${path}`);
		const next = [...stack, path];

		const colorOf = (value: Color | Alias): Color => {
			if (!isAlias(value)) return value;
			const target = visit(value.alias, next);
			return target.type === 'color' ? target.value : fail(path, `${value.alias} is not a color`);
		};

		let literal: ResolvedLiteral;
		if (isAlias(token.value)) {
			const target = visit(token.value.alias, next);
			if (token.type && token.type !== target.type) {
				fail(path, `$type ${token.type} does not match ${target.path} (${target.type})`);
			}
			literal = target;
		} else if (token.value.type === 'shadow') {
			literal = {
				type: 'shadow',
				value: token.value.value.map((layer) => ({ ...layer, color: colorOf(layer.color) }))
			};
		} else {
			literal = token.value;
		}

		if (token.mix) {
			if (literal.type !== 'color') return fail(path, `${MIX_KEY} needs a color`);
			const other = token.mix.with === 'transparent' ? 'transparent' : colorOf(token.mix.with);
			literal = {
				type: 'color',
				value: mix(literal.value, other, token.mix.amount, token.mix.space)
			};
		}

		if (token.scale !== null) {
			if (literal.type !== 'dimension') return fail(path, `${SCALE_KEY} needs a dimension`);
			literal = {
				type: 'dimension',
				value: { ...literal.value, value: literal.value.value * token.scale }
			};
		}

		const result: ResolvedToken = { ...literal, path, unit: token.unit };
		done.set(path, result);
		return result;
	};

	for (const path of tokens.keys()) visit(path, []);
	return done;
}

/**
 * Resolves every permutation and checks they declare the same tokens with
 * the same types, so outputs for any input have one shape.
 */
export function permutations(steps: Step[]) {
	const all = inputs(steps).map((input) => ({ input, tokens: resolve(merge(steps, input)) }));
	const [first, ...rest] = all;
	const base = JSON.stringify(first.input);
	for (const { input, tokens } of rest) {
		const where = JSON.stringify(input);
		for (const [path, token] of tokens) {
			const expected = first.tokens.get(path);
			if (!expected) fail(path, `declared for ${where} but not for ${base}`);
			if (expected.type !== token.type)
				fail(path, `is ${token.type} for ${where}, ${expected.type} for ${base}`);
		}
		for (const path of first.tokens.keys()) {
			if (!tokens.has(path)) fail(path, `missing for ${where}`);
		}
	}
	return all;
}
