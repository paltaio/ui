import type { Reply } from '../stream.svelte.js';

export type Block =
	| { type: 'text'; text: string }
	| { type: 'list'; items: string[] }
	| { type: 'code'; code: string }
	| { type: 'table'; head: string[]; rows: string[][] }
	| { type: 'image'; label: string }
	| { type: 'tool'; summary: string; output: string }
	| { type: 'lines'; code: string };

export interface Message {
	id: number;
	author: 'user' | 'assistant';
	blocks: Block[];
	/** The text of a reply that is still arriving, after the blocks. */
	reply?: Reply;
}

const questions = [
	'The release build failed again on the arm64 target. Can you look at the log?',
	'Does the cache key include the lockfile?',
	'Can we run the slow integration suites last?',
	'What changed in the linker flags since last week?',
	'The package is 40% bigger than the last release. Where does that come from?',
	'Run the build again with verbose output.',
	'Why does the storage test time out only on the build runner?',
	'Is the version stamp right?',
	'Pin the compiler to the version from the last green build.',
	'Does the checksum step run before or after signing?',
	'Ship it to staging once it passes.',
	'How long does a clean build take now?'
];

const log = [
	'[14:02:11] link   storage-engine  release  arm64  ld: out of memory allocating 268435456 bytes after a total of 7811043328 bytes, while merging .debug_info from 412 objects',
	'[14:02:11] error  linker exited with code 137 (killed)',
	'[14:02:12] info   build step "link" failed after 4m 12s; 3 later steps skipped'
].join('\n');

const answers: Block[][] = [
	[
		{
			type: 'text',
			text: 'The arm64 job stops at the link step. The linker runs out of memory while it merges the debug sections of the storage engine:'
		},
		{ type: 'code', code: log },
		{
			type: 'text',
			text: 'Writing the debug info to a separate file keeps the peak under 3 GB. I can change the release profile to do that.'
		}
	],
	[
		{ type: 'text', text: 'Partly. The key is built from three inputs:' },
		{
			type: 'list',
			items: ['the hash of the lockfile,', 'the toolchain version file,', 'the target name.']
		},
		{
			type: 'text',
			text: 'It leaves out the build flags, so a flag change reuses a stale cache. Adding the flags file to the key fixes that.'
		}
	],
	[
		{ type: 'text', text: 'Here are the suites by their median time on the runner:' },
		{
			type: 'table',
			head: ['Suite', 'Tests', 'Median', 'Slowest'],
			rows: [
				['unit', '1,284', '41 s', 'parser'],
				['storage', '212', '3 m 40 s', 'compaction'],
				['network', '96', '1 m 12 s', 'reconnect'],
				['end to end', '38', '6 m 05 s', 'upgrade path']
			]
		},
		{
			type: 'text',
			text: 'Running storage and end to end last puts the first failure report about five minutes earlier.'
		}
	],
	[
		{
			type: 'text',
			text: 'Two flags changed in the release profile. Link-time optimization went from thin to full, and the frame pointers are now kept:'
		},
		{
			type: 'code',
			code: '- lto = "thin"\n+ lto = "full"\n+ frame-pointers = true'
		},
		{ type: 'text', text: 'Full optimization explains most of the longer link time.' }
	],
	[
		{ type: 'text', text: 'Most of the growth comes from three places:' },
		{
			type: 'list',
			items: [
				'debug symbols left in the binary, 31 MB,',
				'the new compression tables, 6 MB,',
				'a second copy of the font assets, 4 MB.'
			]
		},
		{
			type: 'text',
			text: 'Stripping the symbols again brings it back to 2% over the last release.'
		}
	],
	[
		{
			type: 'text',
			text: 'Started a verbose build. It is compiling the storage engine, the fourth of nine targets.'
		}
	],
	[
		{
			type: 'text',
			text: 'The runner has 2 cores, and the test starts 8 compaction workers. On a laptop it finishes in 20 seconds; on the runner the workers wait on each other and it passes the 120 second limit.'
		},
		{
			type: 'text',
			text: 'Setting the worker count from the core count keeps it under a minute there.'
		}
	],
	[
		{
			type: 'text',
			text: 'It reads 2.14.0-rc.3 in the binary and in the package metadata. The tag on the commit matches.'
		}
	],
	[
		{
			type: 'text',
			text: 'Pinned it to 1.92.1 in the toolchain file. The cache will miss once on every target.'
		}
	],
	[
		{
			type: 'text',
			text: 'After. The checksum covers the signed archive, so a download can be checked against the published sums.'
		}
	],
	[{ type: 'text', text: 'Queued. Staging gets it as soon as the last suite passes.' }],
	[
		{
			type: 'text',
			text: 'A clean build takes 18 minutes on the runner, 11 of them in the release link of the storage engine.'
		}
	]
];

/** Message `id` of the build conversation: a question at odd ids, its answer at even ids. */
export function message(id: number): Message {
	const turn = Math.floor((id - 1) / 2) % questions.length;
	return id % 2 === 1
		? { id, author: 'user', blocks: [{ type: 'text', text: questions[turn] }] }
		: { id, author: 'assistant', blocks: answers[turn] };
}

/** Messages `from` to `to`, both included. */
export const messages = (from: number, to: number) =>
	Array.from({ length: to - from + 1 }, (_, index) => message(from + index));

const notes = [
	'Can you also check the nightly job?',
	'Thanks. Keep me posted.',
	'Any news on the arm64 build?',
	'The staging deploy looks fine so far.'
];

/** A short message from the user, the `n`th one added. */
export const note = (id: number, n: number): Message => ({
	id,
	author: 'user',
	blocks: [{ type: 'text', text: notes[n % notes.length] }]
});

/** An assistant message whose text arrives through `reply`. */
export const replying = (id: number, reply: Reply): Message => ({
	id,
	author: 'assistant',
	blocks: [{ type: 'text', text: 'Here is where the build stands.' }],
	reply
});
