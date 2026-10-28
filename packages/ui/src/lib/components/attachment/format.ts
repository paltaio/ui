import {
	iconArchive,
	iconBinary,
	iconEntry,
	iconHtml,
	iconMarkdown,
	iconScript
} from '../../icons/index.js';
import type { IconData } from '../../icons/types.js';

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
