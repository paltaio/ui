import {
	iconActivity,
	iconArchive,
	iconFiles,
	iconHistory,
	iconInbox,
	iconPin,
	type IconData
} from '#lib/icons/index.js';

export interface Message {
	id: number;
	text: string;
}

export const messages: Message[] = [
	{ id: 1, text: 'Check why the nightly backup took twice as long as usual.' },
	{
		id: 2,
		text: 'Then draft a short note for the team about the storage move on Thursday: which volumes move, the hour they go read-only, and who to ask if something looks off.'
	},
	{ id: 3, text: 'List the hosts that still run the old kernel version.' },
	{ id: 4, text: 'Rename the staging group to preview in the inventory.' }
];

export interface Section {
	id: string;
	label: string;
	icon: IconData;
}

export const sections: Section[] = [
	{ id: 'pinned', label: 'Pinned', icon: iconPin },
	{ id: 'inbox', label: 'Inbox', icon: iconInbox },
	{ id: 'recent', label: 'Recent', icon: iconHistory },
	{ id: 'files', label: 'Files', icon: iconFiles },
	{ id: 'activity', label: 'Activity', icon: iconActivity },
	{ id: 'archive', label: 'Archive', icon: iconArchive }
];

export interface Step {
	id: string;
	label: string;
}

export const steps: Step[] = [
	'Freeze writes on the primary',
	'Take a snapshot of every volume',
	'Copy the snapshots to the new pool',
	'Check the copies against their checksums',
	'Point the replicas at the new pool',
	'Promote a replica to primary',
	'Move the DNS record',
	'Watch the error rate for ten minutes',
	'Turn writes back on',
	'Remove the old snapshots',
	'Close the maintenance window',
	'Write up what changed',
	'Archive the runbook',
	'Tell the team it is done'
].map((label, index) => ({ id: `step-${index + 1}`, label }));

export const rules = ['Deny by default', 'Allow the office network', 'Allow health checks'];

export const release = [
	'Run the test suite',
	'Build the images',
	'Tag the release',
	'Publish the notes'
];

export const columns = ['Name', 'Status', 'Address', 'Owner', 'Last seen'];
