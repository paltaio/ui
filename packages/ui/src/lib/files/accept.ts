/** Whether a file matches lowercased `accept` entries: `.pdf`, `text/plain`, or `image/*`. */
function matches(file: File, patterns: string[]) {
	const name = file.name.toLowerCase();
	const type = file.type.toLowerCase();
	return patterns.some((pattern) => {
		if (pattern.startsWith('.')) return name.endsWith(pattern);
		if (pattern.endsWith('/*')) return type.startsWith(pattern.slice(0, -1));
		return type === pattern;
	});
}

/**
 * Splits files into those an `accept` list lets through, read as `<input accept>` reads it, and
 * those it rejects. An unset or empty list lets every file through. With `multiple` false only
 * the first accepted file goes through.
 */
export function splitFiles(files: File[], accept: string | undefined, multiple: boolean) {
	const patterns = (accept ?? '')
		.split(',')
		.map((pattern) => pattern.trim().toLowerCase())
		.filter(Boolean);
	const accepted: File[] = [];
	const rejected: File[] = [];
	for (const file of files) {
		if (patterns.length === 0 || matches(file, patterns)) accepted.push(file);
		else rejected.push(file);
	}
	return { accepted: multiple ? accepted : accepted.slice(0, 1), rejected };
}
