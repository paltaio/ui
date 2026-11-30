import type { BadgeTone } from '#lib';

export interface LogEvent {
	id: string;
	time: string;
	tone: BadgeTone;
	level: string;
	source: string;
	message: string;
	/** Long enough to wrap: its cell takes two lines. */
	long: boolean;
}

export interface EventDay {
	label: string;
	events: LogEvent[];
}

/** mulberry32: the same sequence of numbers in [0, 1) for the same seed. */
function sequence(seed: number) {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let t = Math.imul(state ^ (state >>> 15), 1 | state);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const sources = [
	'web-01',
	'web-02',
	'db-primary',
	'db-replica-01',
	'cache-01',
	'worker-03',
	'backup-01',
	'edge-proxy-02',
	'scheduler'
];

type Kind = { tone: BadgeTone; level: string; message: (n: number, host: string) => string };

const kinds: Kind[] = [
	{ tone: 'info', level: 'Info', message: (n) => `Health check answered in ${n % 40} ms` },
	{
		tone: 'info',
		level: 'Info',
		message: (n) => `Accepted ${n * 3} connections in the last minute`
	},
	{ tone: 'success', level: 'Done', message: (n) => `Snapshot finished in ${n % 50}m ${n % 60}s` },
	{ tone: 'success', level: 'Done', message: () => 'Certificates renewed and reloaded' },
	{ tone: 'warning', level: 'Warning', message: (n) => `Disk ${80 + (n % 15)}% full` },
	{ tone: 'warning', level: 'Warning', message: (n, host) => `${host} answered after ${n} ms` },
	{ tone: 'danger', level: 'Error', message: (n) => `Lost the connection after ${n % 5} retries` },
	{ tone: 'neutral', level: 'Note', message: (_, host) => `${host} restarted for maintenance` }
];

const longMessages = [
	'Upload of the nightly snapshot to eu-central stopped at 61% because the target volume ran out of space; the next attempt starts at 03:00, after the nightly job prunes the snapshots older than 30 days',
	'Replication fell 41 s behind db-primary while the weekly index rebuild held a lock on the accounts table; reads moved to db-primary until the replica caught up, which took 6 minutes',
	'The certificate for the public endpoints in ap-south expires in 9 days and the renewal failed twice with a timeout from the issuer; the next attempt runs at 01:00 and a person on call is paged if it fails again'
];

/** Days, newest first, with the number of events on each: 200 in all. */
const days = [
	['Monday 16 November', 18],
	['Sunday 15 November', 31],
	['Saturday 14 November', 24],
	['Friday 13 November', 12],
	['Thursday 12 November', 44],
	['Wednesday 11 November', 27],
	['Tuesday 10 November', 9],
	['Monday 9 November', 35]
] as const;

/** The day and position of each long message: one in the second day, the others later. */
const longAt = new Map([
	['1:1', 0],
	['4:7', 1],
	['5:3', 2]
]);

const pad = (n: number) => String(n).padStart(2, '0');

/** 200 events in 8 days, the same on every load. */
export const eventDays: EventDay[] = (() => {
	const next = sequence(20261116);
	let serial = 48400;
	return days.map(([label, count], day) => {
		const seconds = Array.from({ length: count }, () => Math.floor(next() * 86400)).sort(
			(a, b) => b - a
		);
		const events = seconds.map((second, index): LogEvent => {
			const kind = kinds[Math.floor(next() * kinds.length)];
			const source = sources[Math.floor(next() * sources.length)];
			const long = longAt.get(`${day}:${index}`);
			const time = `${pad(Math.floor(second / 3600))}:${pad(Math.floor(second / 60) % 60)}:${pad(second % 60)}`;
			return {
				id: `ev-${serial--}`,
				time,
				tone: long === undefined ? kind.tone : 'warning',
				level: long === undefined ? kind.level : 'Warning',
				source,
				message:
					long === undefined
						? kind.message(Math.floor(next() * 600) + 1, sources[(day + index) % sources.length])
						: longMessages[long],
				long: long !== undefined
			};
		});
		return { label, events };
	});
})();
