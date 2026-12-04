import { expect, test } from 'vitest';
import { scoreMatch } from './score.js';

test('a field equal to the term scores 100', () => {
	expect(scoreMatch('status', 'Status')?.score).toBe(100);
});

test('a field that starts with the term scores 80, and the label wins a tie with a keyword', () => {
	expect(scoreMatch('stat', 'Status')?.score).toBe(80);
	// The keyword scores 0.8 * 100.
	expect(scoreMatch('stat', 'Status', ['stat'])).toEqual({ score: 80, ranges: [[0, 4]] });
});

test('a term right after whitespace, "-", "_", ".", "/" or "@" scores 65', () => {
	for (const boundary of [' ', '-', '_', '.', '/', '@']) {
		expect(scoreMatch('status', `open${boundary}status`)?.score, `"${boundary}"`).toBe(65);
	}
});

test('a term inside a word scores 40', () => {
	expect(scoreMatch('tat', 'Status')?.score).toBe(40);
});

test('a later occurrence after a boundary scores 65 when the first is inside a word', () => {
	expect(scoreMatch('build', 'Rebuild build-cache')).toEqual({ score: 65, ranges: [[8, 13]] });
});

test('a word-start subsequence scores 20 and marks each character; one that jumps into a word is null', () => {
	expect(scoreMatch('chst', 'Change status')).toEqual({
		score: 20,
		ranges: [
			[0, 2],
			[7, 9]
		]
	});
	expect(scoreMatch('hng', 'change')).toBeNull();
});

test('a subsequence that starts inside a word is null', () => {
	expect(scoreMatch('hst', 'Change status')).toBeNull();
});

test('a subsequence takes the first position for each character and never backtracks', () => {
	// "a" is taken at 0, and no "b" follows it or starts a word.
	expect(scoreMatch('abd', 'ax-ab-dd')).toBeNull();
});

test('words found in the label and in a keyword score the mean of their best weighted scores, times 0.9', () => {
	const score = scoreMatch('pref settings', 'Open settings', ['user preferences'])?.score;
	expect(score).toBeCloseTo(52.65); // (0.8 * 65 + 65) / 2 * 0.9
});

test('a word that matches no field makes the item null', () => {
	expect(scoreMatch('status zzz', 'Change status')).toBeNull();
});

test('a phrase that scores 65 beats the mean of its words', () => {
	// The words alone give 65 * 0.9.
	expect(scoreMatch('change status', 'Open change status')).toEqual({
		score: 65,
		ranges: [[5, 18]]
	});
});

test('the phrase is the words joined by one space', () => {
	// The words alone give (80 + 65) / 2 * 0.9.
	expect(scoreMatch('open  change', 'Open change status')?.score).toBe(80);
});

test('a keyword match scores 0.8 times its tier and marks nothing', () => {
	const result = scoreMatch('pref', 'Account', ['user preferences']);
	expect(result?.score).toBeCloseTo(52); // 0.8 * 65
	expect(result?.ranges).toEqual([]);
});

test('a phrase is never matched across the label and a keyword', () => {
	// Joined, "dark mode" would score 65. Each word scores 65 in the label: 65 * 0.9.
	expect(scoreMatch('dark mode', 'Color mode: dark', ['mode toggle'])?.score).toBeCloseTo(58.5);
});

test('case and diacritics fold, and a range indexes a label in NFC', () => {
	// NFC: the "a" with a tilde is one code unit.
	expect(scoreMatch('Sao', 'S\u00e3o Paulo')?.ranges).toEqual([[0, 3]]);
});

test('a query with an accent, in NFC or NFD, folds like the plain one', () => {
	const queries = { NFC: 'S\u00e3o', NFD: 'Sa\u0303o' };
	for (const [form, query] of Object.entries(queries)) {
		expect(scoreMatch(query, 'Sao Paulo'), form).toEqual({ score: 80, ranges: [[0, 3]] });
	}
});

test('a range covers the combining marks that follow a matched character in a label in NFD', () => {
	// NFD: the tilde is its own code unit, at index 2.
	expect(scoreMatch('sa', 'Sa\u0303o Paulo')?.ranges).toEqual([[0, 3]]);
	expect(scoreMatch('sao', 'Sa\u0303o Paulo')?.ranges).toEqual([[0, 4]]);
});

test('a range maps a capital I with a dot above back to its one code unit', () => {
	expect(scoreMatch('istanbul', '\u0130stanbul')?.ranges).toEqual([[0, 8]]);
});

test('ranges count a character outside the BMP as its two code units', () => {
	expect(scoreMatch('status', '\u{1F4C1} Status')).toEqual({ score: 65, ranges: [[3, 9]] });
});

test('the ranges of a multi-word match cover each word in label order', () => {
	expect(scoreMatch('status change', 'Change status')?.ranges).toEqual([
		[0, 6],
		[7, 13]
	]);
});

test('an empty or whitespace-only query scores 0 with no ranges', () => {
	for (const query of ['', ' \t ']) {
		expect(scoreMatch(query, 'Status'), JSON.stringify(query)).toEqual({ score: 0, ranges: [] });
	}
});
