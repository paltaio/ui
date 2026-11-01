import type { BadgeTone } from '#lib';

export type Status = 'running' | 'degraded' | 'stopped';

export interface Host {
	name: string;
	region: string;
	status: Status;
	/** Hours since the last start, 0 while stopped. */
	uptime: number;
	/** Disk size in GB. */
	size: number;
	created: string;
}

/** The hosts most examples list. */
export const hosts: Host[] = [
	{
		name: 'web-01',
		region: 'eu-west',
		status: 'running',
		uptime: 987,
		size: 80,
		created: '2026-03-14'
	},
	{
		name: 'web-02',
		region: 'eu-west',
		status: 'running',
		uptime: 987,
		size: 80,
		created: '2026-03-14'
	},
	{
		name: 'db-primary',
		region: 'us-east',
		status: 'running',
		uptime: 2210,
		size: 1200,
		created: '2025-11-02'
	},
	{
		name: 'db-replica-01',
		region: 'us-east',
		status: 'degraded',
		uptime: 31,
		size: 1200,
		created: '2025-11-02'
	},
	{
		name: 'cache-01',
		region: 'ap-south',
		status: 'running',
		uptime: 402,
		size: 16,
		created: '2026-06-21'
	},
	{
		name: 'build-runner-for-nightly-images',
		region: 'eu-central',
		status: 'running',
		uptime: 6,
		size: 320,
		created: '2026-09-30'
	},
	{
		name: 'worker-03',
		region: 'us-west',
		status: 'stopped',
		uptime: 0,
		size: 160,
		created: '2026-01-08'
	},
	{
		name: 'backup-01',
		region: 'eu-central',
		status: 'running',
		uptime: 4380,
		size: 4000,
		created: '2025-04-19'
	},
	{
		name: 'edge-proxy-02',
		region: 'ap-south',
		status: 'degraded',
		uptime: 52,
		size: 40,
		created: '2026-08-03'
	}
];

const regions = ['eu-west', 'eu-central', 'us-east', 'us-west', 'ap-south'] as const;

/** A hundred hosts for the sticky header example. */
export const fleet = Array.from({ length: 100 }, (_, index) => {
	const status: Status = index % 17 === 5 ? 'stopped' : index % 11 === 3 ? 'degraded' : 'running';
	return {
		name: `node-${String(index + 1).padStart(3, '0')}`,
		region: regions[index % regions.length],
		status,
		uptime: status === 'stopped' ? 0 : ((index * 37) % 900) + 3,
		size: [40, 80, 160, 320][index % 4]
	};
});

/** A host with its state as a status and the word for it. */
export interface Machine {
	name: string;
	region: string;
	status: BadgeTone;
	label: string;
	jobs: number;
	version: string;
}

/** The hosts of the overview, admin page and badge examples. */
export const machines: Machine[] = [
	{
		name: 'build-01',
		region: 'eu-west',
		status: 'success',
		label: 'Online',
		jobs: 3,
		version: '2.4.1'
	},
	{
		name: 'build-02',
		region: 'eu-west',
		status: 'success',
		label: 'Online',
		jobs: 1,
		version: '2.4.1'
	},
	{
		name: 'gpu-01',
		region: 'us-east',
		status: 'progress',
		label: 'Updating',
		jobs: 0,
		version: '2.4.0'
	},
	{
		name: 'runner-05',
		region: 'us-east',
		status: 'warning',
		label: 'Draining',
		jobs: 2,
		version: '2.4.1'
	},
	{
		name: 'edge-03',
		region: 'ap-south',
		status: 'danger',
		label: 'Unreachable',
		jobs: 0,
		version: '2.3.2'
	},
	{
		name: 'build-04',
		region: 'us-west',
		status: 'neutral',
		label: 'Offline',
		jobs: 0,
		version: '2.2.7'
	}
];

export interface Job {
	title: string;
	status: BadgeTone;
	label: string;
	duration: string;
}

/** The jobs of the overview and the host sheet. */
export const jobs: Job[] = [
	{ title: 'Rebuild the arm64 image', status: 'progress', label: 'Running', duration: '6m 12s' },
	{
		title: 'Rotate the TLS certificates',
		status: 'warning',
		label: 'Waiting',
		duration: '0m 40s'
	},
	{ title: 'Nightly backup', status: 'success', label: 'Done', duration: '14m 08s' },
	{ title: 'Prune old snapshots', status: 'danger', label: 'Failed', duration: '0m 04s' }
];
