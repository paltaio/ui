import tokens from '@paltaio/ui-tokens/tokens.json';
import { markdown, tokensSummary } from '../docs.js';
import { groupTokens, type Entry } from '../tokens/groups.js';
import type { RequestHandler } from './$types.js';

const code = (value: string) => `\`${value}\``;
const row = (cells: string[]) => `| ${cells.join(' | ')} |`;

function table(head: string[], rows: string[][]): string {
	return [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
}

export const GET: RequestHandler = () => {
	const modifiers = Object.entries(tokens.modifiers);
	const defaultOf = new Map<string, string>(
		modifiers.map(([name, { default: context }]) => [name, context])
	);
	const defaults =
		tokens.permutations.find(({ input }) =>
			Object.entries(input).every(([name, context]) => defaultOf.get(name) === context)
		) ?? tokens.permutations[0];
	const { groups, typeScale } = groupTokens(defaults.tokens);
	const entry = ({ path, name, value }: Entry) => [code(path), code(name), code(value)];

	const sections = [
		`# Tokens\n\n${tokensSummary}`,
		[
			'## Contexts',
			'Set `data-<modifier>="<context>"` on an element to switch a context for it and its descendants. `@paltaio/ui-tokens/tokens.json` holds the values for every combination.',
			table(
				['Modifier', 'Contexts', 'Default'],
				modifiers.map(([name, { contexts, default: context }]) => [
					name,
					contexts.map(code).join(', '),
					code(context)
				])
			)
		].join('\n\n'),
		`## Type scale\n\n${table(
			['Role', 'Size', 'Line height', 'Tracking'],
			typeScale.map(({ role, size, leading, tracking }) => [
				role,
				code(size.value),
				leading ? code(leading.value) : '',
				tracking ? code(tracking.value) : ''
			])
		)}`,
		...groups.map(
			({ title, entries }) =>
				`## ${title}\n\n${table(['Token', 'Custom property', 'Value'], entries.map(entry))}`
		)
	];
	return markdown(`${sections.join('\n\n')}\n`);
};
