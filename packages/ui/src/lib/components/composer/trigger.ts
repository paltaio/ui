export interface Trigger {
	char: string;
	/**
	 * `word`: at the start of the input, after whitespace, a line break or a label. `input`: only as
	 * the first character of the input. Defaults to `word`.
	 */
	start?: 'word' | 'input';
}

/** The longest query a trigger opens. */
const maxQuery = 64;

const space = /\s/;

/**
 * The trigger that opens a query at the end of `text`, the text from the last label or line break,
 * or the start of the input, up to the caret: its character, where it is in `text`, and the query
 * typed after it. `atStart` says whether `text` starts the input. The query holds no whitespace and
 * at most 64 characters.
 */
export function matchTrigger(
	text: string,
	triggers: readonly Trigger[],
	atStart: boolean
): { char: string; index: number; query: string } | null {
	let best: { char: string; index: number; query: string } | null = null;
	for (const { char, start = 'word' } of triggers) {
		if (!char) continue;
		const index = text.lastIndexOf(char);
		if (index < 0 || (best && best.index > index)) continue;
		const query = text.slice(index + char.length);
		if (query.length > maxQuery || space.test(query)) continue;
		const opens =
			start === 'input' ? atStart && index === 0 : index === 0 || space.test(text[index - 1]);
		if (opens) best = { char, index, query };
	}
	return best;
}
