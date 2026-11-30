import type { BadgeTone } from '#lib';

export interface Run {
	id: string;
	job: string;
	tone: BadgeTone;
	result: string;
	started: string;
	duration: string;
	host: string;
	exit: string;
	log: string[];
}

/** Recent runs of scheduled jobs, newest first, each with the end of its log. */
export const runs: Run[] = [
	{
		id: 'run-1042',
		job: 'Rebuild the arm64 image',
		tone: 'progress',
		result: 'Running',
		started: '14:02:11',
		duration: '6m 12s',
		host: 'build-runner-arm64',
		exit: '-',
		log: [
			'14:02:11 pulled base image 2.4.1 (212 MB)',
			'14:04:37 step 3 of 5: compile the services',
			'14:08:23 step 4 of 5: run the unit tests'
		]
	},
	{
		id: 'run-1041',
		job: 'Prune old snapshots',
		tone: 'danger',
		result: 'Failed',
		started: '13:30:02',
		duration: '0m 04s',
		host: 'backup-01',
		exit: '2',
		log: [
			'13:30:02 listing snapshots older than 30 days',
			'13:30:05 found 14 snapshots (1.8 TB)',
			'13:30:06 error: volume /srv/snapshots is mounted read-only'
		]
	},
	{
		id: 'run-1040',
		job: 'Nightly backup',
		tone: 'success',
		result: 'Done',
		started: '02:00:14',
		duration: '14m 08s',
		host: 'backup-01',
		exit: '0',
		log: [
			'02:00:14 snapshot of db-primary started',
			'02:13:51 uploaded 212.4 GB to eu-central',
			'02:14:22 checksums match, snapshot kept for 30 days'
		]
	},
	{
		id: 'run-1039',
		job: 'Rotate the TLS certificates',
		tone: 'warning',
		result: 'Retried',
		started: '01:00:00',
		duration: '2m 51s',
		host: 'edge-proxy-02',
		exit: '0',
		log: [
			'01:00:00 renewing 6 certificates',
			'01:01:12 attempt 1 timed out on 2 of 6, retrying in 60 s',
			'01:02:51 all 6 certificates renewed and reloaded'
		]
	},
	{
		id: 'run-1038',
		job: 'Sync the package mirror',
		tone: 'success',
		result: 'Done',
		started: '00:30:00',
		duration: '9m 40s',
		host: 'cache-01',
		exit: '0',
		log: [
			'00:30:00 comparing 48,211 packages with the upstream index',
			'00:38:02 fetched 312 new packages (2.1 GB)',
			'00:39:40 index written'
		]
	},
	{
		id: 'run-1037',
		job: 'Run the integration tests',
		tone: 'success',
		result: 'Done',
		started: '00:00:05',
		duration: '21m 33s',
		host: 'web-02',
		exit: '0',
		log: [
			'00:00:05 starting 4 shards',
			'00:19:47 1,204 passed, 0 failed, 12 skipped',
			'00:21:38 report saved'
		]
	}
];
