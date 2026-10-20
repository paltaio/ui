export interface Word {
	text: string;
	href?: string;
}

export const words = (text: string): Word[] => text.split(' ').map((word) => ({ text: word }));

/** The thinking every streamed example shows, with a link in its second paragraph. */
export const thought: Word[][] = [
	words(
		'The task is to add a region column to the orders table and fill it from each customer address.'
	),
	[
		...words(
			'The orders table has 40 million rows, so one UPDATE would hold its lock for minutes.'
		),
		{ text: 'the migration guide', href: '#migration-guide' },
		...words('says to backfill in batches of 10,000 rows with a short pause between them.')
	],
	words(
		'A nullable column with no default is a catalog change in Postgres, so the schema change can ship first and the backfill can run after it as a background job.'
	),
	words(
		'Once every row has a value, the NOT NULL constraint goes on as NOT VALID and is validated in a second step, which takes no long lock.'
	)
];

/** The answer that follows the thinking in the transcript example. */
export const answer: Word[][] = [
	words('Three steps, each in its own deploy:'),
	words(
		'First, add region as a nullable column. Second, backfill it in batches of 10,000 rows from a background job. Third, add the NOT NULL constraint as NOT VALID and validate it.'
	),
	words('Nothing in the three steps holds a lock on orders for more than a moment.')
];

const tick = 50;

/** Reveals paragraphs of words over about `ms` milliseconds, a few words every 50 ms. */
export class Typing {
	shown = $state(0);
	readonly #paragraphs: Word[][];
	readonly #total: number;
	readonly #step: number;
	#timer: ReturnType<typeof setInterval> | undefined;

	constructor(paragraphs: Word[][], ms: number) {
		this.#paragraphs = paragraphs;
		this.#total = paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0);
		this.#step = Math.ceil(this.#total / (ms / tick));
	}

	/** The paragraphs revealed so far, the last one cut at the last word shown. */
	readonly visible: Word[][] = $derived.by(() => {
		const out: Word[][] = [];
		let left = this.shown;
		for (const paragraph of this.#paragraphs) {
			if (left <= 0) break;
			out.push(paragraph.slice(0, left));
			left -= paragraph.length;
		}
		return out;
	});

	/** Starts from the first word and calls `onEnd` once the last one shows. */
	start(onEnd: () => void) {
		this.stop();
		this.shown = 0;
		this.#timer = setInterval(() => {
			this.shown = Math.min(this.#total, this.shown + this.#step);
			if (this.shown < this.#total) return;
			this.stop();
			onEnd();
		}, tick);
	}

	stop() {
		clearInterval(this.#timer);
		this.#timer = undefined;
	}

	clear() {
		this.stop();
		this.shown = 0;
	}
}
