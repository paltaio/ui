/** Rows of the deploy examples, long enough to scroll. */

export const files = [
	{ path: 'src/routes/+layout.svelte', size: '2.1 kB' },
	{ path: 'src/routes/+page.svelte', size: '4.8 kB' },
	{ path: 'src/routes/hosts/+page.svelte', size: '6.3 kB' },
	{ path: 'src/routes/hosts/[id]/+page.server.ts', size: '1.9 kB' },
	{ path: 'src/routes/snapshots/+page.svelte', size: '5.2 kB' },
	{ path: 'src/routes/backups/+page.svelte', size: '3.7 kB' },
	{ path: 'src/lib/api/client.ts', size: '2.4 kB' },
	{ path: 'src/lib/api/hosts.ts', size: '1.6 kB' },
	{ path: 'src/lib/format/bytes.ts', size: '0.8 kB' },
	{ path: 'src/lib/state/session.svelte.ts', size: '1.2 kB' },
	{ path: 'src/lib/state/hosts.svelte.ts', size: '2.2 kB' },
	{ path: 'src/lib/components/HostRow.svelte', size: '3.1 kB' },
	{ path: 'src/lib/components/SnapshotList.svelte', size: '4.4 kB' },
	{ path: 'src/lib/components/BackupStatus.svelte', size: '1.8 kB' },
	{ path: 'src/hooks.server.ts', size: '1.1 kB' },
	{ path: 'src/app.html', size: '0.4 kB' },
	{ path: 'static/favicon.svg', size: '0.7 kB' },
	{ path: 'deploy/web.timer', size: '0.3 kB' },
	{ path: 'deploy/rollback.sh', size: '1.3 kB' },
	{ path: 'deploy/web.service', size: '0.6 kB' },
	{ path: 'deploy/health.sh', size: '0.9 kB' },
	{ path: 'package.json', size: '1.4 kB' }
];

export const log = `$ tail -f /var/log/deploy.log
14:02:11 pulling image registry.local/web:4.18.2
14:02:30 image pulled, 182 MB
14:02:31 web-01 draining connections
14:02:34 web-01 snapshot of /dev/vda taken
14:02:37 web-01 stopping
14:02:40 web-01 starting
14:02:46 web-01 health check 3 of 3 passed
14:02:55 web-02 draining connections
14:02:58 web-02 snapshot of /dev/vda taken
14:03:01 web-02 stopping
14:03:04 web-02 starting
14:03:10 web-02 health check 3 of 3 passed
14:03:19 web-03 draining connections
14:03:22 web-03 snapshot of /dev/vda taken
14:03:25 web-03 stopping
14:03:28 web-03 starting
14:03:34 web-03 health check 3 of 3 passed
14:03:43 api-01 draining connections
14:03:46 api-01 snapshot of /dev/vda taken
14:03:49 api-01 stopping
14:03:52 api-01 starting
14:03:58 api-01 health check 3 of 3 passed
14:04:07 deploy finished, 4 of 4 hosts updated`;

export const events = [
	{ time: '14:02:31', text: 'Deploy started on web-01' },
	{ time: '14:02:34', text: 'Snapshot created for web-01' },
	{ time: '14:02:46', text: 'Health checks passed on web-01' },
	{ time: '14:02:55', text: 'Deploy started on web-02' },
	{ time: '14:02:58', text: 'Snapshot created for web-02' },
	{ time: '14:03:10', text: 'Health checks passed on web-02' },
	{ time: '14:03:19', text: 'Deploy started on web-03' },
	{ time: '14:03:22', text: 'Snapshot created for web-03' },
	{ time: '14:03:34', text: 'Health checks passed on web-03' },
	{ time: '14:03:43', text: 'Deploy started on api-01' },
	{ time: '14:03:46', text: 'Snapshot created for api-01' },
	{ time: '14:03:58', text: 'Health checks passed on api-01' },
	{ time: '14:04:07', text: 'Deploy finished on 4 hosts' }
];
