import { fold } from './list.js';

/** `[start, end)` index pairs of matched text, sorted and merged. */
export type MatchRanges = readonly (readonly [number, number])[];

/** How well an item matches a query. */
export interface ScoreMatchResult {
	/** 0 for an empty query; otherwise above 0, up to 100 for a label equal to the query. */
	readonly score: number;
	/**
	 * The parts of the label that matched, as `[start, end)` UTF-16 indexes of the label as given,
	 * sorted and merged. Empty when the score came from keywords.
	 */
	readonly ranges: MatchRanges;
}

/** Text folded as `fold()` does, with where each folded code unit came from in the original. */
interface Folded {
	readonly text: string;
	/** Per folded code unit: the start and end of its code point in the original. */
	readonly starts: readonly number[];
	readonly ends: readonly number[];
}

/** One field's best match for a term: its tier score and the folded ranges it matched. */
interface FieldMatch {
	readonly score: number;
	readonly ranges: MatchRanges;
}

const keywordWeight = 0.8;
/** The factor of a score made from the words of the query one by one. */
const wordsWeight = 0.9;
/** A whole-query score from this tier up is the item's score, even with several words. */
const phraseFloor = 65;

const boundary = /[\s\-_./@]/;

/**
 * Folds one code point at a time, so each folded code unit maps back to the code point it came
 * from. A code point that folds to nothing, such as a combining mark, joins the one before it.
 */
function foldMapped(text: string): Folded {
	let folded = '';
	const starts: number[] = [];
	const ends: number[] = [];
	let index = 0;
	for (const char of text) {
		const part = fold(char);
		const end = index + char.length;
		if (part === '') {
			for (let unit = ends.length - 1; unit >= 0 && ends[unit] === index; unit--) {
				ends[unit] = end;
			}
		}
		for (let unit = 0; unit < part.length; unit++) {
			starts.push(index);
			ends.push(end);
		}
		folded += part;
		index = end;
	}
	return { text: folded, starts, ends };
}

/** Folds one code point at a time, as `foldMapped` does, keeping only the text. */
function foldEach(text: string) {
	let folded = '';
	for (const char of text) folded += fold(char);
	return folded;
}

const atWordStart = (field: string, index: number) =>
	index === 0 || boundary.test(field[index - 1]);

/**
 * Each character of the term in order, the first at a word start and each next one right after
 * the one before or at a word start, taking the first such position with no backtracking.
 */
function wordStarts(field: string, term: string): [number, number][] | null {
	const ranges: [number, number][] = [];
	let previous = -1;
	for (const char of term) {
		let found = -1;
		for (let index = previous + 1; index <= field.length - char.length; index++) {
			if (!field.startsWith(char, index)) continue;
			if (index === previous + 1 || atWordStart(field, index)) {
				found = index;
				break;
			}
		}
		if (found === -1) return null;
		const last = ranges.at(-1);
		if (last && last[1] === found) last[1] = found + char.length;
		else ranges.push([found, found + char.length]);
		previous = found + char.length - 1;
	}
	return ranges;
}

function matchField(field: string, term: string): FieldMatch {
	if (field === term) return { score: 100, ranges: [[0, term.length]] };
	if (field.startsWith(term)) return { score: 80, ranges: [[0, term.length]] };
	const first = field.indexOf(term);
	if (first === -1) {
		const chars = term.length > 1 ? wordStarts(field, term) : null;
		return chars ? { score: 20, ranges: chars } : { score: 0, ranges: [] };
	}
	for (let index = first; index !== -1; index = field.indexOf(term, index + 1)) {
		if (atWordStart(field, index)) {
			return { score: 65, ranges: [[index, index + term.length]] };
		}
	}
	return { score: 40, ranges: [[first, first + term.length]] };
}

/** The best weighted score of the term over the fields; a tie goes to the label. */
function bestMatch(label: Folded, keywords: readonly string[], term: string) {
	const own = matchField(label.text, term);
	let score = own.score;
	let fromLabel = true;
	for (const keyword of keywords) {
		const weighted = matchField(keyword, term).score * keywordWeight;
		if (weighted > score) {
			score = weighted;
			fromLabel = false;
		}
	}
	return { score, ranges: fromLabel ? own.ranges : [] };
}

/** Maps folded ranges back to the label's own indexes, sorted and merged. */
function original(label: Folded, ranges: MatchRanges) {
	const mapped = ranges
		.map(([start, end]): [number, number] => [label.starts[start], label.ends[end - 1]])
		.sort((a, b) => a[0] - b[0]);
	const merged: [number, number][] = [];
	for (const range of mapped) {
		const last = merged.at(-1);
		if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
		else merged.push(range);
	}
	return merged;
}

/**
 * Scores a label, and its keywords at a lower weight, against a typed query, folding case and
 * diacritics. The whole query is scored as one phrase first; below 65, a query of several words
 * scores the mean of each word's best field times 0.9, and a word that matches no field makes it
 * no match. Returns `null` for no match. Pure, with no DOM access.
 */
export function scoreMatch(
	query: string,
	label: string,
	keywords: readonly string[] = []
): ScoreMatchResult | null {
	const words = foldEach(query).trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return { score: 0, ranges: [] };
	const field = foldMapped(label);
	const others = keywords.map(foldEach);

	const phrase = bestMatch(field, others, words.join(' '));
	if (phrase.score >= phraseFloor || words.length === 1) {
		return phrase.score > 0
			? { score: phrase.score, ranges: original(field, phrase.ranges) }
			: null;
	}
	let total = 0;
	const ranges: (readonly [number, number])[] = [];
	for (const word of words) {
		const best = bestMatch(field, others, word);
		if (best.score === 0) return null;
		total += best.score;
		ranges.push(...best.ranges);
	}
	return { score: (total / words.length) * wordsWeight, ranges: original(field, ranges) };
}
