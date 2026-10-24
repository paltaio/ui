import type { QuestionItem } from '#lib';

export const database: QuestionItem[] = [
	{
		id: 'db',
		prompt: 'Which database should the migration target?',
		kind: 'single',
		options: [
			{ label: 'Postgres', description: 'Managed by the host.' },
			{ label: 'SQLite', description: 'One file on disk.', recommended: true },
			{ label: 'MySQL', description: 'Runs on the old cluster.' }
		],
		other: true
	}
];

export const build: QuestionItem = {
	id: 'build',
	prompt: 'Which build fails?',
	kind: 'single',
	options: [{ label: 'Debug' }, { label: 'Release' }, { label: 'Nightly' }]
};

const checks: QuestionItem = {
	id: 'checks',
	prompt: 'Which checks should run?',
	kind: 'multiple',
	options: [
		{ label: 'Lint' },
		{ label: 'Types' },
		{ label: 'Unit tests' },
		{ label: 'End-to-end tests' }
	],
	other: true,
	notes: true
};

const extra: QuestionItem = {
	id: 'extra',
	prompt: 'Anything else to know?',
	kind: 'text',
	optional: true
};

export const several: QuestionItem[] = [build, checks, extra];

/** The same form, its first question about a file whose name is a path. */
export const entries: QuestionItem[] = [
	{
		id: 'entry',
		prompt: 'Which entry point fails to build?',
		kind: 'single',
		options: [{ label: 'dist/app.js' }, { label: 'dist/worker.js' }, { label: 'Both' }]
	},
	checks,
	extra
];

export const release: QuestionItem[] = [
	{
		id: 'channel',
		prompt: 'Which channel should the release go to?',
		kind: 'single',
		options: [
			{
				label: 'Stable',
				description: 'Every user gets it on the next update check.',
				preview: 'channel = "stable"\nrollout = 1.0'
			},
			{
				label: 'Beta',
				description: 'Users who opted in to early builds.',
				recommended: true,
				preview: 'channel = "beta"\nrollout = 1.0'
			},
			{
				label: 'Staged',
				description: 'Stable, to a tenth of users first.',
				preview: 'channel = "stable"\nrollout = 0.1'
			}
		]
	}
];

export const notes: QuestionItem[] = [
	{
		id: 'notes',
		prompt: 'Which release notes should ship?',
		kind: 'single',
		options: [
			{
				label: 'Short',
				preview: 'Fixes the link step on arm64.\nSee the changelog for details.'
			},
			{
				label: 'Full',
				preview:
					'Fixes the link step on arm64, which ran out of memory.\nDebug info now goes to its own file.'
			}
		]
	}
];
