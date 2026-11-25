import { createSubscriber } from 'svelte/reactivity';

/**
 * The current time for relative times and running spans, as app code keeps it: it starts at the
 * server's `now`, so hydration matches the server's render, and while anything reads `now` it
 * moves to the real time every `interval` milliseconds.
 */
export class Clock {
	#now: number;
	#subscribe: () => void;

	constructor(start: number, interval = 15_000) {
		this.#now = start;
		this.#subscribe = createSubscriber((update) => {
			const timer = setInterval(() => {
				this.#now = Date.now();
				update();
			}, interval);
			return () => clearInterval(timer);
		});
	}

	get now() {
		this.#subscribe();
		return this.#now;
	}
}
