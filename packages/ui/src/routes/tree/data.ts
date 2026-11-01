import type { BadgeTone } from '#lib';
import {
	iconBinary,
	iconEntry,
	iconEnv,
	iconFiles,
	iconFirewall,
	iconHtml,
	iconInbox,
	iconMarkdown,
	iconScript,
	iconSettings,
	iconSwatches,
	type IconData
} from '#lib/icons/index.js';

export interface FileEntry {
	/** The path from the top folder, unique in the tree. */
	path: string;
	name: string;
	folder: boolean;
}

const file = (folder: string, name: string): FileEntry => ({
	path: `${folder}/${name}`,
	name,
	folder: false
});
const dir = (folder: string, name: string): FileEntry => ({
	path: `${folder}/${name}`,
	name,
	folder: true
});

/** The entries of each folder by its path, as a file server would list them. */
const listing: Record<string, FileEntry[]> = {
	assets: [dir('assets', 'fonts'), file('assets', 'logo.svg'), file('assets', 'favicon.png')],
	'assets/fonts': [file('assets/fonts', 'body.woff2'), file('assets/fonts', 'display.woff2')],
	backups: [file('backups', '2026-09-30.tar.zst'), file('backups', '2026-10-07.tar.zst')],
	docs: [
		file('docs', 'getting-started.md'),
		file('docs', 'deployment.md'),
		file('docs', 'quarterly-report-final-revised-with-appendix-and-all-sources.md')
	],
	drafts: [],
	photos: Array.from({ length: 240 }, (_, index) =>
		file('photos', `IMG_${String(index + 1).padStart(4, '0')}.jpg`)
	),
	src: [
		dir('src', 'lib'),
		dir('src', 'routes'),
		file('src', 'app.html'),
		file('src', 'app.css'),
		file('src', 'main.ts')
	],
	'src/lib': [dir('src/lib', 'server'), file('src/lib', 'format.ts'), file('src/lib', 'index.ts')],
	'src/lib/server': [file('src/lib/server', 'db.ts'), file('src/lib/server', 'session.ts')],
	'src/routes': [file('src/routes', 'index.html'), file('src/routes', 'settings.html')]
};

/** The top folder, listed with the page. */
export const top: FileEntry[] = [
	...['assets', 'backups', 'docs', 'drafts', 'photos', 'src'].map((name) => ({
		path: name,
		name,
		folder: true
	})),
	...['.env', 'README.md', 'package.json', 'notes.txt'].map((name) => ({
		path: name,
		name,
		folder: false
	}))
];

/** Lists a folder after a delay, as a request to a file server would, or fails with `fail`. */
export const list = (path: string, fail = false) =>
	new Promise<FileEntry[]>((done, reject) =>
		setTimeout(() => {
			if (fail) reject(new Error(`Could not list ${path}`));
			else done(listing[path] ?? []);
		}, 900)
	);

export function fileIcon(entry: FileEntry): IconData {
	if (entry.folder) return iconFiles;
	if (entry.name === '.env') return iconEnv;
	const extension = entry.name.slice(entry.name.lastIndexOf('.') + 1);
	if (extension === 'md') return iconMarkdown;
	if (extension === 'html') return iconHtml;
	if (extension === 'txt') return iconEntry;
	if (['ts', 'css', 'json'].includes(extension)) return iconScript;
	return iconBinary;
}

export type RunStatus = 'running' | 'done' | 'failed' | 'waiting';

export const runStatuses = {
	running: ['progress', 'Running'],
	done: ['success', 'Done'],
	failed: ['danger', 'Failed'],
	waiting: ['neutral', 'Waiting']
} as const satisfies Record<RunStatus, readonly [BadgeTone, string]>;

export interface Run {
	id: string;
	name: string;
	status: RunStatus;
	/** The runs this one started. */
	runs: Run[];
}

const run = (id: string, name: string, status: RunStatus, runs: Run[] = []): Run => ({
	id,
	name,
	status,
	runs
});

export const release: Run[] = [
	run('release', 'Release 2.4.0', 'running', [
		run('build', 'Build', 'done', [
			run('build/compile', 'Compile', 'done'),
			run('build/bundle', 'Bundle assets', 'done')
		]),
		run('lint', 'Lint', 'failed'),
		run('test', 'Test', 'running', [
			run('test/unit', 'Unit tests', 'done'),
			run('test/integration', 'Integration tests', 'running', [
				run('test/integration/db', 'Database suite', 'running'),
				run('test/integration/queue', 'Queue suite', 'waiting')
			])
		]),
		run('deploy', 'Deploy', 'waiting', [
			run('deploy/staging', 'Staging', 'waiting'),
			run('deploy/production', 'Production', 'waiting')
		])
	])
];

export interface Member {
	id: string;
	name: string;
	away: boolean;
}

export interface Team {
	id: string;
	name: string;
	teams: Team[];
	members: Member[];
}

const member = (id: string, name: string, away = false): Member => ({ id, name, away });

export const teams: Team[] = [
	{
		id: 'platform',
		name: 'Platform',
		teams: [
			{
				id: 'platform/infra',
				name: 'Infrastructure',
				teams: [],
				members: [
					member('m-ana', 'Ana Ruiz'),
					member('m-tomas', 'Tomás Becker'),
					member('m-li', 'Li Wei', true)
				]
			},
			{
				id: 'platform/tooling',
				name: 'Tooling',
				teams: [],
				members: [member('m-sofia', 'Sofía Duarte'), member('m-omar', 'Omar Haddad')]
			}
		],
		members: []
	},
	{
		id: 'design',
		name: 'Design',
		teams: [],
		members: [member('m-ines', 'Inés Carvalho'), member('m-noah', 'Noah Fischer')]
	},
	{
		id: 'support',
		name: 'Support',
		teams: [],
		members: [
			member('m-amara', 'Amara Okafor'),
			member('m-jonas', 'Jonas Lind'),
			member('m-mei', 'Mei Tanaka')
		]
	}
];

export interface Section {
	id: string;
	name: string;
	icon: IconData | null;
	description: string;
	sections: Section[];
}

const subsection = (id: string, name: string, description: string): Section => ({
	id,
	name,
	icon: null,
	description,
	sections: []
});

export const settings: Section[] = [
	{
		id: 'general',
		name: 'General',
		icon: iconSettings,
		description: 'Workspace name, language, and time zone.',
		sections: [
			subsection('general/language', 'Language', 'The language of menus and dates.'),
			subsection('general/time', 'Time zone', 'Schedules and logs show times in this zone.')
		]
	},
	{
		id: 'appearance',
		name: 'Appearance',
		icon: iconSwatches,
		description: 'Theme, font pair, and row density.',
		sections: [
			subsection('appearance/theme', 'Theme', 'Carbon or graphite.'),
			subsection('appearance/density', 'Density', 'Row height in lists and tables.')
		]
	},
	{
		id: 'notifications',
		name: 'Notifications',
		icon: iconInbox,
		description: 'What sends an email and what only shows in the inbox.',
		sections: [
			subsection('notifications/email', 'Email', 'Failed runs and weekly reports.'),
			subsection('notifications/inbox', 'Inbox', 'Every run that needs a review.')
		]
	},
	{
		id: 'security',
		name: 'Security',
		icon: iconFirewall,
		description: 'Password, signed-in devices, and access keys.',
		sections: [
			subsection('security/password', 'Password', 'Changed 4 months ago.'),
			subsection('security/sessions', 'Sessions', '3 devices are signed in.'),
			subsection('security/keys', 'Access keys', '2 keys, one unused for 90 days.')
		]
	}
];

/** The section with the id, after the sections above it, or nothing when no section has it. */
export function sectionPath(id: string, list = settings, above: Section[] = []): Section[] {
	for (const section of list) {
		const path = [...above, section];
		if (section.id === id) return path;
		const found = sectionPath(id, section.sections, path);
		if (found.length > 0) return found;
	}
	return [];
}
