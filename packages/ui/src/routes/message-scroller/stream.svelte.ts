const words = [
	'The arm64 build passes the link step now.',
	'Writing the debug info to its own file keeps the linker under three gigabytes,',
	'and the release archive is back to the size of the last tag.',
	'The storage suite still runs eight compaction workers on a two core runner,',
	'so I set the worker count from the core count and it finishes in fifty seconds.',
	'The end to end suite moved to the last stage, which puts the first failure report five minutes earlier.',
	'Next I will check the checksum step against the signed archive',
	'and compare the version stamp in the binary with the tag on the commit.',
	'If both match, the build goes to staging and the release notes pick up the three changes above.'
]
	.join(' ')
	.split(' ');

/** An assistant reply that arrives one word at a time. */
export class Reply {
	paragraphs: string[] = $state([]);
	#next = 0;
	#inParagraph = 0;
	readonly #paragraphWords: number;

	constructor(paragraphs: string[] = [], paragraphWords = 40) {
		this.paragraphs = paragraphs;
		this.#paragraphWords = paragraphWords;
	}

	/** Adds the next word, and starts a new paragraph after `paragraphWords` words. */
	chunk() {
		const word = words[this.#next++ % words.length];
		if (this.#inParagraph === 0) this.paragraphs.push(word);
		else this.paragraphs[this.paragraphs.length - 1] += ` ${word}`;
		this.#inParagraph = (this.#inParagraph + 1) % this.#paragraphWords;
	}

	/** Words added so far. */
	get length() {
		return this.#next;
	}
}

export type Speed = 'frame' | 'twentieth' | 'tenth';

const intervals = { twentieth: 50, tenth: 100 } as const;

/** Feeds a reply one chunk per animation frame, or twenty or ten chunks a second, until it stops. */
export class Stream {
	running = $state(false);
	/** What a chat announces about the reply: nothing yet, that it is replying, or that it replied. */
	status = $state('');
	#frame = 0;
	#timer: ReturnType<typeof setInterval> | undefined;

	/** Streams into `reply` until `stop`, or until `done` returns true after a chunk. */
	start(reply: Reply, speed: Speed, done?: () => boolean) {
		this.stop();
		this.running = true;
		const step = () => {
			reply.chunk();
			if (done?.()) this.stop();
		};
		if (speed !== 'frame') {
			this.#timer = setInterval(step, intervals[speed]);
			return;
		}
		const frame = () => {
			step();
			if (this.running) this.#frame = requestAnimationFrame(frame);
		};
		this.#frame = requestAnimationFrame(frame);
	}

	stop() {
		cancelAnimationFrame(this.#frame);
		clearInterval(this.#timer);
		this.running = false;
	}

	/** Starts streaming into `reply` at `speed`, or stops, and sets `status` to match. */
	toggle(reply: Reply, speed: Speed) {
		if (this.running) {
			this.stop();
			this.status = 'Assistant replied';
		} else {
			this.start(reply, speed);
			this.status = 'Assistant is replying';
		}
	}
}
