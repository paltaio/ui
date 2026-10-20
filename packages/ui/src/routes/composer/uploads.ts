import type { LabelInit } from '#lib';
import type { LabelPatch } from '#lib/composer.js';

/** How often a simulated upload reports progress, in milliseconds. */
const tick = 100;
/** How long a simulated upload takes, in milliseconds. */
const duration = 1500;

interface Target {
	updateLabel(id: string, patch: LabelPatch): void;
}

/**
 * Simulated uploads of the files of a composer's labels. Progress grows over 1.5 s; a file named
 * `fails.txt` stops at 60 % with an error, and its retry fails again.
 */
export class Uploads {
	#timers = new Map<string, ReturnType<typeof setInterval>>();
	#next = 1;
	#target: () => Target | undefined;

	constructor(target: () => Target | undefined) {
		this.#target = target;
	}

	/** The labels for the files, each with its upload started. */
	start = (files: File[]): LabelInit[] =>
		files.map((file) => {
			const id = `file-${this.#next++}`;
			const fails = file.name === 'fails.txt';
			// The composer inserts the label once this returns.
			queueMicrotask(() => this.#run(id, fails));
			return { id, kind: 'file', text: file.name, data: { size: file.size } };
		});

	retry = (id: string, fails: boolean) => this.#run(id, fails);

	stop = (id: string) => {
		clearInterval(this.#timers.get(id));
		this.#timers.delete(id);
	};

	destroy() {
		for (const timer of this.#timers.values()) clearInterval(timer);
		this.#timers.clear();
	}

	#run(id: string, fails: boolean) {
		this.stop(id);
		let elapsed = 0;
		this.#target()?.updateLabel(id, { status: 'uploading' });
		const timer = setInterval(() => {
			elapsed += tick;
			const progress = Math.min(elapsed / duration, 1);
			const target = this.#target();
			if (fails && progress >= 0.6) {
				target?.updateLabel(id, { status: 'error' });
				this.stop(id);
			} else if (progress >= 1) {
				target?.updateLabel(id, { status: 'ready', data: { upload: `up-${id}` } });
				this.stop(id);
			} else {
				target?.updateLabel(id, { status: 'uploading', progress });
			}
		}, tick);
		this.#timers.set(id, timer);
	}
}
