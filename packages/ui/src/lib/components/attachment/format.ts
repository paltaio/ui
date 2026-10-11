import {
	iconArchive,
	iconBinary,
	iconEntry,
	iconHtml,
	iconMarkdown,
	iconScript
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';

const units = ['kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

/**
 * A byte count in the smallest unit that keeps it under 1000 once rounded to one decimal:
 * `1.2 MB`, and `1 MB` for 999 950 bytes.
 */
export function formatSize(bytes: number, locale: string): string {
	if (bytes < 1000) {
		return new Intl.NumberFormat(locale, {
			style: 'unit',
			unit: 'byte',
			unitDisplay: 'long'
		}).format(bytes);
	}
	let value = bytes / 1000;
	let index = 0;
	while (Math.round(value * 10) >= 10_000 && index < units.length - 1) {
		value /= 1000;
		index += 1;
	}
	return new Intl.NumberFormat(locale, {
		style: 'unit',
		unit: units[index],
		unitDisplay: 'short',
		maximumFractionDigits: 1
	}).format(value);
}

/** Icons by MIME type and by extension. */
const iconsByKey = new Map<string, IconData>(
	(
		[
			[iconMarkdown, ['text/markdown', 'md', 'markdown']],
			[iconHtml, ['text/html', 'html', 'htm']],
			[
				iconScript,
				[
					'application/json',
					'application/javascript',
					'text/javascript',
					'application/xml',
					'text/xml',
					'text/css',
					'application/x-sh',
					'json',
					'js',
					'mjs',
					'ts',
					'css',
					'xml',
					'yaml',
					'yml',
					'toml',
					'sh',
					'py',
					'rs',
					'go',
					'svelte'
				]
			],
			[
				iconArchive,
				[
					'application/zip',
					'application/gzip',
					'application/x-tar',
					'application/x-7z-compressed',
					'zip',
					'gz',
					'tgz',
					'tar',
					'7z'
				]
			],
			[iconEntry, ['text/plain', 'text/csv', 'txt', 'log', 'csv']]
		] as const
	).flatMap(([icon, keys]) => keys.map((key) => [key, icon] as const))
);

/** The icon for a file from its MIME type, then its extension, then the generic file icon. */
export function fileIcon(type: string | undefined, name: string): IconData {
	const mime = type?.split(';')[0].trim().toLowerCase() ?? '';
	const dot = name.lastIndexOf('.');
	const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
	return (
		iconsByKey.get(mime) ??
		iconsByKey.get(extension) ??
		(mime.startsWith('text/') ? iconEntry : iconBinary)
	);
}
