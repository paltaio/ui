export interface Token {
	type: string;
	css: { name: string; value: string };
}

export interface Entry {
	path: string;
	type: string;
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
	leading?: Entry;
	tracking?: Entry;
	family?: Entry;
}

type Rule = [title: string, match: (entry: Entry) => boolean];

const prefix = (title: string, start: string): Rule => [
	title,
	(entry) => entry.path.startsWith(start)
];
const ofType = (title: string, type: string): Rule => [title, (entry) => entry.type === type];

/** The first matching rule picks an entry's group. */
const rules: Rule[] = [
	prefix('Surfaces', 'color.surface.'),
	prefix('Content', 'color.content.'),
	prefix('Borders', 'color.border.'),
	prefix('Status', 'color.status.'),
	prefix('Spacing', 'space.'),
	prefix('Radius', 'radius.'),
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
			leading: entries.get(`leading.${role}`),
			tracking: entries.get(`tracking.${role}`),
			family: entries.get(`font.${role}`)
		});
	}

	const inTypeScale = new Set(
		typeScale.flatMap(({ size, leading, tracking }) => [size, leading, tracking])
	);
	const groups = rules.map(([title]) => ({ title, entries: [] as Entry[] }));
	for (const entry of entries.values()) {
		if (inTypeScale.has(entry)) continue;
		groups[rules.findIndex(([, match]) => match(entry))].entries.push(entry);
	}

	return { groups: groups.filter((group) => group.entries.length > 0), typeScale };
}
