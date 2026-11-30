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

/** Nine hosts in five regions, one with a long name. */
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

export const regions = ['eu-west', 'eu-central', 'us-east', 'us-west', 'ap-south'] as const;

/** A hundred generated hosts. */
export const hundredHosts = Array.from({ length: 100 }, (_, index) => {
	const status: Status = index % 17 === 5 ? 'stopped' : index % 11 === 3 ? 'degraded' : 'running';
	return {
		name: `node-${String(index + 1).padStart(3, '0')}`,
		region: regions[index % regions.length],
		status,
		uptime: status === 'stopped' ? 0 : ((index * 37) % 900) + 3,
		size: [40, 80, 160, 320][index % 4]
	};
});

/** A host with its state as a badge tone and the word for it. */
export interface JobHost {
	name: string;
	region: string;
	status: BadgeTone;
	label: string;
	jobs: number;
	version: string;
}

/** Hosts with a badge tone, job count and agent version. */
export const jobHosts: JobHost[] = [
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

/** Four jobs, each with a badge tone, its word and a duration. */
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

/** The badge tone and word of each host status. */
export const statusBadges: Record<Status, { tone: BadgeTone; label: string }> = {
	running: { tone: 'success', label: 'Online' },
	degraded: { tone: 'warning', label: 'Degraded' },
	stopped: { tone: 'neutral', label: 'Stopped' }
};

export const formatUptime = (hours: number) =>
	hours === 0 ? '-' : hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d ${hours % 24}h`;

export const formatSize = (gb: number, digits = 0) =>
	`${gb.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })} GB`;

export interface HostWithId extends Host {
	id: string;
}

/** Hosts with ids, two with long names. */
export const hostsWithIds: HostWithId[] = [
	{
		id: 'h-4c1e07a2',
		name: 'web-01',
		region: 'eu-west',
		status: 'running',
		uptime: 987,
		size: 80,
		created: '2026-03-14'
	},
	{
		id: 'h-9b2f5d10',
		name: 'storage-gateway-for-nightly-image-builds-02',
		region: 'eu-central',
		status: 'running',
		uptime: 211,
		size: 2400,
		created: '2026-07-02'
	},
	{
		id: 'h-1d7a3e58',
		name: 'db-primary',
		region: 'us-east',
		status: 'running',
		uptime: 2210,
		size: 1200,
		created: '2025-11-02'
	},
	{
		id: 'h-63e0b9f4',
		name: 'db-replica-01',
		region: 'us-east',
		status: 'degraded',
		uptime: 31,
		size: 1200,
		created: '2025-11-02'
	},
	{
		id: 'h-a85c2671',
		name: 'metrics-collector-ap-south-secondary-replica',
		region: 'ap-south',
		status: 'degraded',
		uptime: 52,
		size: 640,
		created: '2026-08-03'
	},
	{
		id: 'h-27f4c0e9',
		name: 'cache-01',
		region: 'ap-south',
		status: 'running',
		uptime: 402,
		size: 16,
		created: '2026-06-21'
	},
	{
		id: 'h-e3096b1d',
		name: 'worker-03',
		region: 'us-west',
		status: 'stopped',
		uptime: 0,
		size: 160,
		created: '2026-01-08'
	},
	{
		id: 'h-5a1d8f32',
		name: 'backup-01',
		region: 'eu-central',
		status: 'running',
		uptime: 4380,
		size: 4000,
		created: '2025-04-19'
	}
];

export interface DescribedHost {
	name: string;
	description: string;
	/** Date and time of the last heartbeat. */
	seen: string;
	/** Disk used, in GB. */
	used: number;
}

/** Hosts with free-text descriptions of every length. */
export const describedHosts: DescribedHost[] = [
	{
		name: 'web-01',
		description: 'Front end for the eu-west region.',
		seen: '2026-11-16 14:02',
		used: 41.2
	},
	{
		name: 'db-primary',
		description:
			'Primary database for the billing and accounts services. Writes go here; reads go to the replicas in us-east and eu-central. Snapshots run every six hours and are kept for 30 days, then pruned by the nightly job.',
		seen: '2026-11-16 14:01',
		used: 1048.6
	},
	{
		name: 'cache-01',
		description: 'In-memory cache shared by the web hosts in ap-south.',
		seen: '2026-11-16 13:58',
		used: 9.8
	},
	{
		name: 'build-runner-arm64',
		description:
			'Builds the arm64 images every night and on each tagged release. Takes up to four jobs at a time; a fifth waits in the queue.',
		seen: '2026-11-16 13:47',
		used: 287.0
	},
	{
		name: 'worker-03',
		description: 'Stopped until the disk is replaced.',
		seen: '2026-11-12 08:15',
		used: 151.3
	},
	{
		name: 'edge-proxy-02',
		description:
			'Terminates TLS for the public endpoints in ap-south and forwards to the web hosts. Certificates renew on the first of each month.',
		seen: '2026-11-16 14:02',
		used: 3.4
	}
];

export interface CheckedHost {
	name: string;
	status: Status;
	reason: string;
	region: string;
	checked: string;
	/** CPU load over the last five minutes, in percent. */
	load: number;
}

/** Hosts whose status comes with the reason for it. */
export const checkedHosts: CheckedHost[] = [
	{
		name: 'web-01',
		status: 'running',
		reason: 'Answered the health check in 12 ms',
		region: 'eu-west',
		checked: '14:02:11',
		load: 23
	},
	{
		name: 'db-replica-01',
		status: 'degraded',
		reason: 'Replication is 41 s behind db-primary',
		region: 'us-east',
		checked: '14:02:08',
		load: 87
	},
	{
		name: 'cache-01',
		status: 'running',
		reason: 'Answered the health check in 3 ms',
		region: 'ap-south',
		checked: '14:01:59',
		load: 9
	},
	{
		name: 'worker-03',
		status: 'stopped',
		reason: 'Stopped for a disk replacement on 12 November',
		region: 'us-west',
		checked: '14:01:40',
		load: 0
	},
	{
		name: 'edge-proxy-02',
		status: 'degraded',
		reason: 'Disk 91% full; logs rotate at 95%',
		region: 'ap-south',
		checked: '14:01:32',
		load: 54
	}
];
