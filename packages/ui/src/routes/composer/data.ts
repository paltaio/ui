import type { ComposerValue, LabelInit, LabelValue } from '#lib';
import {
	iconConsole,
	iconEntry,
	iconExternal,
	iconMembers,
	type IconData
} from '#lib/icons/index.js';

export interface Person {
	id: string;
	name: string;
	handle: string;
}

export interface Command {
	name: string;
	detail: string;
	/** The label a commit inserts. Without it the command acts at once. */
	label?: LabelInit;
}

export const people: Person[] = [
	{ id: 'u-ana', name: 'Ana Ruiz', handle: 'ana' },
	{ id: 'u-ben', name: 'Ben Okafor', handle: 'ben' },
	{ id: 'u-chen', name: 'Chen Wei', handle: 'chen' },
	{ id: 'u-dara', name: 'Dara Singh', handle: 'dara' },
	{ id: 'u-eli', name: 'Eli Novak', handle: 'eli' }
];

export const commands: Command[] = [
	{
		name: 'summarize',
		detail: 'Summarize the thread',
		label: { kind: 'command', text: '/summarize' }
	},
	{
		name: 'translate',
		detail: 'Translate the reply',
		label: { kind: 'command', text: '/translate' }
	},
	{ name: 'clear', detail: 'Clear the message' }
];

export const mentionOf = (person: Person): LabelInit => ({
	kind: 'mention',
	text: `@${person.handle}`,
	data: { user: person.id }
});

/** The people or commands whose name holds the text of a query of the trigger `char`. */
export function matching<T extends { name: string }>(
	items: T[],
	query: { char: string; text: string } | null,
	char: string
) {
	if (query?.char !== char) return [];
	const text = query.text.toLowerCase();
	return items.filter((item) => item.name.toLowerCase().includes(text));
}

export const descriptions: Record<string, string> = {
	file: 'File',
	mention: 'Person',
	command: 'Command',
	link: 'Link'
};

export const icons: Record<string, IconData> = {
	file: iconEntry,
	mention: iconMembers,
	command: iconConsole,
	link: iconExternal
};

const label = (id: string, init: LabelInit): LabelValue => ({ type: 'label', id, ...init });

export const readOnly: ComposerValue = {
	version: 1,
	pieces: [
		'Thanks ',
		label('m-1', mentionOf(people[0])),
		', the numbers match now.\nThe steps are in ',
		label('k-1', { kind: 'link', text: 'the runbook', href: 'https://example.com/runbook' }),
		' and the export is in ',
		label('f-1', { kind: 'file', text: 'capacity-export.csv' }),
		'.'
	]
};

const sentence =
	'The nightly export finished after the index rebuild, and the totals line up with last week. ';

/** About 5000 characters of text with 50 labels in it. */
export function longValue(): ComposerValue {
	const pieces: ComposerValue['pieces'] = [];
	for (let i = 0; i < 50; i++) {
		const person = people[i % people.length];
		pieces.push(i === 0 ? sentence : ` ${sentence}`, label(`long-${i}`, mentionOf(person)));
	}
	return { version: 1, pieces };
}
