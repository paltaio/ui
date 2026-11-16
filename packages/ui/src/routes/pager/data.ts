export interface Host {
	name: string;
	region: string;
	address: string;
}

export const hosts: Host[] = [
	{ name: 'build-01', region: 'eu-west', address: '10.0.1.11' },
	{ name: 'build-02', region: 'eu-west', address: '10.0.1.12' },
	{ name: 'build-03', region: 'us-east', address: '10.0.2.11' },
	{ name: 'db-primary', region: 'eu-west', address: '10.0.1.20' },
	{ name: 'db-replica-01', region: 'us-east', address: '10.0.2.20' },
	{ name: 'edge-01', region: 'ap-south', address: '10.0.3.11' },
	{ name: 'edge-02', region: 'us-east', address: '10.0.2.31' },
	{ name: 'edge-03', region: 'eu-west', address: '10.0.1.31' },
	{ name: 'gpu-01', region: 'us-east', address: '10.0.2.40' },
	{ name: 'gpu-02', region: 'ap-south', address: '10.0.3.40' },
	{ name: 'runner-01', region: 'eu-west', address: '10.0.1.50' },
	{ name: 'runner-02', region: 'ap-south', address: '10.0.3.50' }
];

export interface LogEvent {
	id: number;
	time: string;
	source: string;
	message: string;
}

export const events: LogEvent[] = [
	{ id: 1, time: '14:02:11', source: 'edge-03', message: 'Lost the connection after 3 retries' },
	{ id: 2, time: '14:01:56', source: 'runner-01', message: 'Draining: 2 jobs left' },
	{ id: 3, time: '14:01:40', source: 'gpu-01', message: 'Downloading 2.4.1 (48 MB)' },
	{ id: 4, time: '14:00:03', source: 'build-01', message: 'Nightly backup finished' },
	{ id: 5, time: '13:58:47', source: 'scheduler', message: 'build-02 went offline' },
	{ id: 6, time: '13:57:12', source: 'build-02', message: 'Started the arm64 image rebuild' },
	{ id: 7, time: '13:55:30', source: 'build-01', message: 'Upload to eu-west failed' },
	{ id: 8, time: '13:54:02', source: 'db-primary', message: 'Checkpoint took 4.2 s' },
	{ id: 9, time: '13:51:47', source: 'edge-01', message: 'Certificate renewed' },
	{ id: 10, time: '13:49:15', source: 'runner-02', message: 'Job 4127 finished in 6m 12s' },
	{ id: 11, time: '13:46:38', source: 'gpu-02', message: 'Driver reloaded' },
	{ id: 12, time: '13:44:09', source: 'scheduler', message: 'Placed 3 jobs on us-east' }
];
