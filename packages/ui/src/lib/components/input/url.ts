const space = '[\\t\\n\\f\\r ]';
const outerSpace = new RegExp(`^${space}+|${space}+$`, 'g');
const innerSpace = new RegExp(space);
const labelChar = '[^\\s/?#:@[\\]\\\\.%]';
const label = `${labelChar}+`;
// A last label holds an ASCII letter or a non-ASCII character, so `1.5` is not a host.
const lastLabel = `(?=${labelChar}*[a-z\\u0080-\\uffff])${label}`;
const octet = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const host = `(?:localhost|${octet}(?:\\.${octet}){3}|\\[[\\da-f:.]+\\]|(?:${label}\\.)+${lastLabel}\\.?)`;
const bareHost = new RegExp(`^${host}(?::\\d{1,5})?(?:[/?#].*)?$`, 'i');

/**
 * The value with `https://` before it when, trimmed of ASCII whitespace, it is a bare host with an
 * optional port, path, query and fragment; `null` for any other value.
 */
export function completeUrl(value: string): string | null {
	const trimmed = value.replace(outerSpace, '');
	if (innerSpace.test(trimmed) || !bareHost.test(trimmed)) return null;
	return `https://${trimmed}`;
}
