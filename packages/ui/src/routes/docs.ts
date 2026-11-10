const files = import.meta.glob<string>('../../docs/*.md', {
	query: '?raw',
	import: 'default',
	eager: true
});

export interface Doc {
	/** File name without `.md`, also its gallery path. */
	name: string;
	title: string;
	/** The paragraph after the title, on one line. */
	summary: string;
	body: string;
}

function parse(path: string, body: string): Doc {
	const [heading, summary] = body.split('\n\n');
	return {
		name: path.slice(path.lastIndexOf('/') + 1, -'.md'.length),
		title: heading.replace(/^# /, ''),
		summary: summary.replaceAll('\n', ' '),
		body
	};
}

/** The markdown docs of `@paltaio/ui`, setup first, then by name. */
export const docs: Doc[] = Object.entries(files)
	.map(([path, body]) => parse(path, body))
	.sort((a, b) =>
		a.name === 'setup' ? -1 : b.name === 'setup' ? 1 : a.name.localeCompare(b.name)
	);

export const tokensSummary =
	'Every token as a `--palta-*` custom property, with its value in the default contexts.';

export const markdown = (body: string) =>
	new Response(body, { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
