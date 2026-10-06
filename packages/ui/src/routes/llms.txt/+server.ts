import { resolve } from '$app/paths';
import { docs, tokensSummary } from '../docs.js';
import type { RequestHandler } from './$types.js';

export const GET: RequestHandler = ({ url }) => {
	const link = (title: string, path: string, summary: string) =>
		`- [${title}](${new URL(path, url).href}): ${summary}`;
	const [setup, ...components] = docs.map(({ name, title, summary }) =>
		link(title, resolve('/[doc].md', { doc: name }), summary)
	);
	const body = [
		'# palta-ui',
		'> Svelte 5 components and design tokens. Every link below is a markdown page.',
		'## Docs',
		[setup, link('Tokens', resolve('/tokens.md'), tokensSummary)].join('\n'),
		'## Components',
		components.join('\n')
	].join('\n\n');
	return new Response(`${body}\n`, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
