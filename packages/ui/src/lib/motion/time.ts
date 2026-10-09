/** A `<time>` value as the browser serializes it, such as `0.22s` or `220ms`, in milliseconds. */
export function milliseconds(value: string) {
	return parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000);
}
