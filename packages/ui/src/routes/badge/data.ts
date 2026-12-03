import type { StatusBadgeState } from '#lib';
import { iconGit, iconLock, iconPin } from '#lib/icons/index.js';

export const reasons = {
	queued:
		'Waiting for a runner with 8 GB of memory. The next one frees up when the current build ends, in about 12 minutes.',
	paused: 'Paused by an admin for storage maintenance.',
	failed:
		'The install step exited with status 1: 3 packages could not be resolved against the registry mirror, which answered 503 to every request for 10 minutes before the step timed out.',
	timeout:
		'The test step exited with status 2: 14 tests timed out waiting for the database container, which took more than 5 minutes to accept connections.',
	cancelled: 'Cancelled by its owner.',
	maintenance: 'Paused by an admin during storage maintenance. Resumes when it ends.'
};

export const queue: {
	name: string;
	state: StatusBadgeState;
	label: string;
	reason?: string;
	action?: 'retry' | 'log';
	started: string;
}[] = [
	{ name: 'Nightly build', state: 'running', label: 'Running', started: '2 min ago' },
	{
		name: 'Release notes review',
		state: 'waiting',
		label: 'Queued',
		reason: reasons.queued,
		started: 'Not started'
	},
	{
		name: 'Mirror sync',
		state: 'attention',
		label: 'Paused',
		reason: reasons.paused,
		started: '35 min ago'
	},
	{
		name: 'Dependency update',
		state: 'failed',
		label: 'Failed',
		reason: reasons.failed,
		action: 'retry',
		started: '18 min ago'
	},
	{ name: 'Image cleanup', state: 'done', label: 'Done', started: '1 h ago' },
	{
		name: 'Log export',
		state: 'stopped',
		label: 'Cancelled',
		reason: reasons.cancelled,
		action: 'log',
		started: '9 min ago'
	}
];

export const panelJobs: {
	name: string;
	state: StatusBadgeState;
	label: string;
	reason?: string;
}[] = [
	{ name: 'Mirror sync', state: 'attention', label: 'Paused', reason: reasons.maintenance },
	{ name: 'Dependency update', state: 'failed', label: 'Failed', reason: reasons.failed },
	{ name: 'Image cleanup', state: 'done', label: 'Done' }
];

export const flags = {
	pinned: {
		icon: iconPin,
		name: 'Pinned',
		text: 'Pinned. Stays at the top of the list.'
	},
	branch: {
		icon: iconGit,
		name: 'Tracks a branch',
		text: 'Tracks a branch. Runs on every push to main.'
	},
	locked: { icon: iconLock, name: 'Locked', text: 'Locked. Only its owner can edit the steps.' }
};

export const pipelines: {
	name: string;
	flags: (keyof typeof flags)[];
	tags: string[];
	state: StatusBadgeState;
	label: string;
}[] = [
	{
		name: 'web-deploy',
		flags: ['pinned', 'branch'],
		tags: ['production', 'nightly'],
		state: 'running',
		label: 'Deploying'
	},
	{ name: 'docs-build', flags: ['locked'], tags: ['docs'], state: 'done', label: 'Built' },
	{ name: 'db-backup', flags: [], tags: ['storage'], state: 'waiting', label: 'Queued' }
];
