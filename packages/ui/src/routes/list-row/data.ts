import type { BadgeTone } from '#lib';

export const minute = 60_000;
export const hour = 60 * minute;
export const day = 24 * hour;

/** The `now` the examples read their times against. */
export const now = Date.UTC(2026, 9, 29, 15, 0);

/** A row's `status` and `statusLabel`, spread onto it. */
export interface Status {
	status: BadgeTone;
	statusLabel: string;
}

export interface Doc {
	id: string;
	title: string;
	project: string;
	/** How long before `now` it changed. */
	ago: number;
	unread?: boolean | number;
	selected?: boolean;
	disabled?: boolean;
}

export const docs: (Doc & { status: Status })[] = [
	{
		id: 'quarterly',
		title: 'Quarterly report',
		project: 'Finance',
		status: { status: 'warning', statusLabel: 'Waiting for review' },
		ago: 2 * minute,
		unread: 12
	},
	{
		id: 'storage',
		title: 'Storage costs by region',
		project: 'Platform',
		status: { status: 'progress', statusLabel: 'Updating' },
		ago: 14 * minute,
		unread: true,
		selected: true
	},
	{
		id: 'hiring',
		title: 'Hiring plan for the second half',
		project: 'People',
		status: { status: 'success', statusLabel: 'Approved' },
		ago: hour,
		unread: 1
	},
	{
		id: 'release',
		title: 'Release checklist',
		project: 'Engineering',
		status: { status: 'danger', statusLabel: 'Blocked' },
		ago: 3 * hour,
		unread: 140
	},
	{
		id: 'office',
		title: 'Office move',
		project: 'Operations',
		status: { status: 'disabled', statusLabel: 'Archived' },
		ago: 2 * day,
		disabled: true
	}
];

const titles = [
	'Onboarding guide',
	'Incident review: cache outage',
	'Vendor contracts',
	'Design review notes',
	'Backup policy',
	'Roadmap for next year',
	'Security audit findings',
	'Team offsite agenda',
	'Pricing experiment results',
	'Support handbook',
	'Data retention rules',
	'Weekly metrics'
] as const;

const projects = ['People', 'Engineering', 'Legal', 'Design', 'Platform', 'Product'] as const;

export const manyDocs = (): Doc[] =>
	titles.map((title, index) => ({
		id: `doc-${index + 1}`,
		title,
		project: projects[index % projects.length],
		ago: (index + 1) * 7 * minute,
		unread: index % 4 === 0 ? index + 1 : undefined,
		selected: index === 3,
		disabled: index === 6
	}));

export interface Session {
	id: string;
	title: string;
	project: string;
	status: Status;
	ago: number;
	unread?: boolean | number;
	disabled?: boolean;
}

export const pinned: Session[] = [
	{
		id: 's1',
		title: 'Fix the tooltip gap',
		project: 'web',
		status: { status: 'warning', statusLabel: 'Waiting for you' },
		ago: 2 * minute,
		unread: 3
	},
	{
		id: 's2',
		title: 'Migrate the billing tables',
		project: 'billing',
		status: { status: 'progress', statusLabel: 'Running' },
		ago: 9 * minute
	}
];

export const recent: Session[] = [
	{
		id: 's3',
		title: 'Add a dark theme to the docs',
		project: 'docs',
		status: { status: 'success', statusLabel: 'Done' },
		ago: hour,
		unread: true
	},
	{
		id: 's4',
		title: 'Rotate the API keys',
		project: 'platform',
		status: { status: 'danger', statusLabel: 'Failed' },
		ago: 5 * hour
	},
	{
		id: 's5',
		title: 'Clean up old preview builds',
		project: 'platform',
		status: { status: 'disabled', statusLabel: 'Archived' },
		ago: 3 * day,
		disabled: true
	}
];

export interface Step {
	id: string;
	title: string;
	status: Status;
	ago: number;
	steps?: Step[];
}

export const pipeline: Step[] = [
	{
		id: 'release',
		title: 'Release 4.2',
		status: { status: 'progress', statusLabel: 'Running' },
		ago: 20 * minute,
		steps: [
			{
				id: 'build',
				title: 'Build',
				status: { status: 'success', statusLabel: 'Done' },
				ago: 18 * minute,
				steps: [
					{
						id: 'compile',
						title: 'Compile',
						status: { status: 'success', statusLabel: 'Done' },
						ago: 18 * minute
					},
					{
						id: 'bundle',
						title: 'Bundle assets',
						status: { status: 'success', statusLabel: 'Done' },
						ago: 15 * minute
					}
				]
			},
			{
				id: 'test',
				title: 'Test',
				status: { status: 'progress', statusLabel: 'Running' },
				ago: 12 * minute,
				steps: [
					{
						id: 'unit',
						title: 'Unit tests',
						status: { status: 'success', statusLabel: 'Done' },
						ago: 12 * minute
					},
					{
						id: 'browser',
						title: 'Browser tests',
						status: { status: 'progress', statusLabel: 'Running' },
						ago: 6 * minute
					}
				]
			},
			{
				id: 'deploy',
				title: 'Deploy',
				status: { status: 'neutral', statusLabel: 'Queued' },
				ago: 20 * minute
			}
		]
	}
];
