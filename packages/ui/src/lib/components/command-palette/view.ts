import type { ResolvedConfig } from '../../config/context.js';
import { formatCount } from '../../format/count.js';
import { scoreMatch, type MatchRanges } from '../../overlay/score.js';
import type { CommandGroup, CommandItem, CommandPage } from './types.js';

/** One option of the list: an item, or the "Show N more" row of a group. */
export interface PaletteRow {
	/** The key of the row in its group. */
	readonly key: string;
	/** The option's DOM id. */
	readonly id: string;
	readonly section: PaletteSection;
	/** `null` for a "more" row. */
	readonly item: CommandItem | null;
	readonly ranges: MatchRanges;
	/** How many rows a "more" row shows. */
	readonly more: number;
	/** The DOM id of the first row a "more" row adds. */
	readonly next: string | null;
}

/** One group as the list shows it. */
export interface PaletteSection {
	readonly key: string;
	readonly group: CommandGroup;
	readonly headingId: string;
	readonly rows: PaletteRow[];
	/** Whether a separator comes before it. */
	readonly separator: boolean;
}

export interface PaletteView {
	readonly sections: readonly PaletteSection[];
	/** Every row shown, by its DOM id. */
	readonly rows: ReadonlyMap<string, PaletteRow>;
	/** The rows shown outside fallback groups, "more" rows left out. */
	readonly results: number;
	/** The first enabled row of the first fallback group shown. */
	readonly fallback: PaletteRow | null;
	/** Whether the query holds more than whitespace. */
	readonly searching: boolean;
}

export interface ViewInput {
	readonly page: CommandPage;
	readonly query: string;
	readonly loaded: readonly CommandGroup[] | null;
	/** The keys of the sections whose "more" row was chosen. */
	readonly expanded: readonly string[];
	/** The start of every DOM id. */
	readonly base: string;
	/** Called with a message for each duplicate id dropped. */
	readonly warn: (message: string) => void;
}

/** The text of a "Show N more" row. */
export const moreText = (config: ResolvedConfig, count: number) =>
	config.messages.commandMore.replace('{count}', () => formatCount(count, config.locale));

interface Scored {
	readonly item: CommandItem;
	readonly score: number;
	readonly ranges: MatchRanges;
}

const unscored = (items: readonly CommandItem[]): Scored[] =>
	items.map((item) => ({ item, score: 0, ranges: [] }));

/** A part of a DOM id: letters and digits as they are, any other character as `_hex_`. */
const escape = (id: string) =>
	id.replace(/[^A-Za-z0-9]/gu, (char) => `_${char.codePointAt(0)?.toString(16)}_`);

/** Drops groups whose id came before, and items whose id came before in their group. */
function unique(
	groups: readonly CommandGroup[],
	where: string,
	warn: ViewInput['warn']
): CommandGroup[] {
	const seen = new Set<string>();
	const out: CommandGroup[] = [];
	for (const group of groups) {
		if (seen.has(group.id)) {
			warn(`CommandPalette: dropped a second ${where} group with the id "${group.id}"`);
			continue;
		}
		seen.add(group.id);
		const ids = new Set<string>();
		const items: CommandItem[] = [];
		for (const item of group.items) {
			if (ids.has(item.id)) {
				warn(
					`CommandPalette: dropped a second item with the id "${item.id}" in the group "${group.id}"`
				);
				continue;
			}
			ids.add(item.id);
			items.push(item);
		}
		out.push(items.length === group.items.length ? group : { ...group, items });
	}
	return out;
}

/** The rows of the page for the query, in the order the list shows them. */
export function buildView({ page, query, loaded, expanded, base, warn }: ViewInput): PaletteView {
	const searching = query.trim() !== '';
	const sections: PaletteSection[] = [];
	const rows = new Map<string, PaletteRow>();
	let results = 0;

	function add(
		group: CommandGroup,
		kind: 's' | 'l',
		scored: readonly Scored[],
		fallback: boolean,
		limit = Infinity
	) {
		const key = `${kind}:${group.id}`;
		const prefix = `${base}-${kind}${escape(group.id)}`;
		const idOf = (item: CommandItem) => `${prefix}-${escape(item.id)}`;
		const section: PaletteSection = {
			key,
			group,
			headingId: `${prefix}--heading`,
			rows: [],
			separator: sections.length > 0 && (fallback || !group.heading)
		};
		const shown = expanded.includes(key) ? scored : scored.slice(0, limit);
		for (const { item, ranges } of shown) {
			section.rows.push({
				key: `i:${item.id}`,
				id: idOf(item),
				section,
				item,
				ranges,
				more: 0,
				next: null
			});
		}
		if (shown.length < scored.length) {
			section.rows.push({
				key: 'more',
				id: `${prefix}--more`,
				section,
				item: null,
				ranges: [],
				more: scored.length - shown.length,
				next: idOf(scored[shown.length].item)
			});
		}
		if (!fallback) results += shown.length;
		for (const row of section.rows) rows.set(row.id, row);
		sections.push(section);
	}

	const groups = unique(page.groups ?? [], 'static', warn);
	const ranked: { group: CommandGroup; scored: Scored[]; best: number }[] = [];
	for (const group of groups) {
		if (group.fallback) continue;
		const show = group.show ?? 'always';
		if (show === (searching ? 'empty' : 'query')) continue;
		if (!searching) {
			ranked.push({
				group,
				scored: unscored(group.items.filter((item) => !item.searchOnly)),
				best: 0
			});
			continue;
		}
		const scored: Scored[] = [];
		for (const item of group.items) {
			const match = scoreMatch(query, item.label, item.keywords);
			if (match && match.score > 0) scored.push({ item, ...match });
		}
		if (scored.length === 0) continue;
		scored.sort((a, b) => b.score - a.score);
		ranked.push({ group, scored, best: scored[0].score });
	}
	if (searching) ranked.sort((a, b) => b.best - a.best);
	for (const { group, scored } of ranked) {
		add(group, 's', scored, false, searching ? (group.limit ?? Infinity) : Infinity);
	}

	for (const group of unique(loaded ?? [], 'loaded', warn)) {
		add(group, 'l', unscored(group.items), false);
	}

	let fallback: PaletteRow | null = null;
	if (searching) {
		for (const group of groups) {
			if (!group.fallback) continue;
			const enabled = unscored(group.items.filter((item) => !item.disabled));
			if (enabled.length === 0) continue;
			add(group, 's', enabled, true);
			fallback ??= sections.at(-1)?.rows[0] ?? null;
		}
	}

	return { sections, rows, results, fallback, searching };
}
