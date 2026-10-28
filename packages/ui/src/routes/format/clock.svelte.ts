import { createSubscriber } from 'svelte/reactivity';

/**
 * The current time for relative times, as app code keeps it: it starts at the server's `now`, so
 * hydration matches the server's render, and while anything reads `now` it moves to the real time
 * every 15 seconds.
 */
export class Clock {
	#now: number;
	#subscribe: () => void;

	constructor(start: number) {
		this.#now = start;
		this.#subscribe = createSubscriber((update) => {
			const interval = setInterval(() => {
				this.#now = Date.now();
				update();
			}, 15_000);
			return () => clearInterval(interval);
		});
	}

	get now() {
		this.#subscribe();
		return this.#now;
	}
}
