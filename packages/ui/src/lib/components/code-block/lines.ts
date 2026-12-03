export interface SplitLines {
	/** Lines in the string: `\r\n` is one break, and a break at the very end starts no line. */
	count: number;
	/** The first `limit` lines, without the break that ends the last of them. */
	shown: string;
	/** Everything after that break, while there are more than `limit` lines. */
	rest?: string;
}

/** Counts the lines of `code` in one pass, and cuts it after line `limit` when it has more. */
export function splitLines(code: string, limit: number): SplitLines {
	let breaks = 0;
	let cut = -1;
	for (let i = code.indexOf('\n'); i !== -1; i = code.indexOf('\n', i + 1)) {
		breaks++;
		if (breaks === limit) cut = i;
	}
	const count = code === '' ? 0 : code.endsWith('\n') ? breaks : breaks + 1;
	if (count <= limit) return { count, shown: code };
	const end = cut > 0 && code[cut - 1] === '\r' ? cut - 1 : cut;
	return { count, shown: code.slice(0, end), rest: code.slice(cut + 1) };
}
