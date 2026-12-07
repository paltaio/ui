import type { TokenEntry } from '@paltaio/ui-tokens/appearance';

export type Token = Pick<TokenEntry, 'type' | 'css'>;

export interface Entry {
	path: string;
	type: Token['type'];
	/** Custom property name. */
	name: string;
	/** Resolved value in CSS syntax. */
	value: string;
}

export interface Group {
	title: string;
	entries: Entry[];
}

export interface TextRole {
	role: string;
	size: Entry;
	leading: Entry | null;
	tracking: Entry | null;
	family: Entry | null;
}

type Rule = [title: string, match: (entry: Entry) => boolean];

const prefix = (title: string, start: string): Rule => [
	title,
	(entry) => entry.path.startsWith(start)
];
const ofType = (title: string, type: Token['type']): Rule => [
	title,
	(entry) => entry.type === type
];

/** The first matching rule picks an entry's group. */
const rules: Rule[] = [
	prefix('Surfaces', 'color.surface.'),
	prefix('Content', 'color.content.'),
	prefix('Borders', 'color.border.'),
	prefix('Status', 'color.status.'),
	prefix('Spacing', 'space.'),
	prefix('Radius', 'radius.'),
	prefix('Stacking order', 'layer.'),
	ofType('Shadows', 'shadow'),
	ofType('Durations', 'duration'),
	ofType('Easing', 'cubicBezier'),
	ofType('Other colors', 'color'),
	ofType('Sizes', 'dimension'),
	ofType('Font families', 'fontFamily'),
	ofType('Font weights', 'fontWeight'),
	['Other', () => true]
];

/** Sorts every token into one display group; text, leading and tracking tokens form the type scale. */
export function groupTokens(tokens: Record<string, Token>): {
	groups: Group[];
	typeScale: TextRole[];
} {
	const entries = new Map<string, Entry>();
	for (const [path, token] of Object.entries(tokens)) {
		entries.set(path, { path, type: token.type, ...token.css });
	}

	const typeScale: TextRole[] = [];
	for (const [path, size] of entries) {
		if (!path.startsWith('text.')) continue;
		const role = path.slice('text.'.length);
		typeScale.push({
			role,
			size,
			leading: entries.get(`leading.${role}`) ?? null,
			tracking: entries.get(`tracking.${role}`) ?? null,
			family: entries.get(`font.${role}`) ?? null
		});
	}

	const inTypeScale = new Set(
		typeScale.flatMap(({ size, leading, tracking }) => [size, leading, tracking])
	);
	const groups = rules.map(([title]): Group => ({ title, entries: [] }));
	for (const entry of entries.values()) {
		if (inTypeScale.has(entry)) continue;
		groups[rules.findIndex(([, match]) => match(entry))].entries.push(entry);
	}

	return { groups: groups.filter((group) => group.entries.length > 0), typeScale };
}
