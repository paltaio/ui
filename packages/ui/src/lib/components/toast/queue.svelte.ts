import { BROWSER } from 'esm-env';
import type { Toast, ToastOptions } from './types.js';

/** Toasts open at once. */
const limit = 3;
/**
 * Closing toasts kept for their exit. Four adds in one task over three open toasts close four: the
 * three and the first of the new ones.
 */
const leaving = 4;

type Entry = Omit<Toast, 'closing'> & {
	closing: boolean;
	/** Set when a newer toast closed it, so its exit runs with the newer one's arrival. */
	evicted: boolean;
	/**
	 * Set when it closed as the newest open toast, so its exit runs with the next one taking its
	 * place.
	 */
	front: boolean;
};

/** The internal state behind a `ToastQueue`. */
export class QueueState {
	toasts: Entry[] = $state([]);
	/** The id the next toast gets. */
	next = 1;
	/** Whether a `Toaster` shows the queue. */
	shown = false;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read from animation events, never reactively
	readonly #announced = new Set<number>();

	add(title: string, { description, kind = 'success' }: ToastOptions = {}) {
		const open = this.toasts.filter((toast) => !toast.closing);
		if (open.length >= limit) {
			const oldest = open.find((toast) => toast.kind === 'success') ?? open[0];
			oldest.closing = true;
			oldest.evicted = true;
		}
		this.toasts.push({
			id: this.next++,
			title,
			description: description ?? null,
			kind,
			closing: false,
			evicted: false,
			front: false
		});
		this.#prune();
	}

	close(id: number) {
		const toast = this.toasts.find((entry) => entry.id === id);
		if (!toast || toast.closing) return;
		toast.front = !this.toasts.some((entry) => entry.id > id && !entry.closing);
		toast.closing = true;
		this.#prune();
	}

	/** Takes a toast out once its exit has played. */
	remove(id: number) {
		const index = this.toasts.findIndex((entry) => entry.id === id);
		if (index !== -1) this.toasts.splice(index, 1);
		this.#announced.delete(id);
	}

	/** Marks a toast announced, and returns false when it already was. */
	announce(id: number) {
		if (this.#announced.has(id)) return false;
		this.#announced.add(id);
		return true;
	}

	/** Starts showing the queue, or returns `null` when another `Toaster` already shows it. */
	claim(): (() => void) | null {
		if (this.shown) return null;
		this.shown = true;
		return () => {
			this.shown = false;
		};
	}

	/**
	 * Closing toasts beyond the newest four leave at once, without their exit, so toasts whose exit
	 * never ends do not pile up: with no `Toaster`, a hidden one, or a user style sheet that turns
	 * animations off.
	 */
	#prune() {
		const closing = this.toasts.filter((toast) => toast.closing);
		if (closing.length <= leaving) return;
		const dropped = closing.slice(0, -leaving);
		this.toasts = this.toasts.filter((toast) => !dropped.includes(toast));
		for (const toast of dropped) this.#announced.delete(toast.id);
	}
}

const states = new WeakMap<ToastQueue, QueueState>();

/** The state behind a queue. */
export function queueState(queue: ToastQueue): QueueState {
	const state = states.get(queue);
	if (!state) throw new Error('Toaster: queue is not a ToastQueue');
	return state;
}

/**
 * The toasts a `Toaster` shows. `toast()` adds to the default queue, which a `Toaster` shows
 * unless it is given another one.
 */
export class ToastQueue {
	readonly #state = new QueueState();

	constructor() {
		states.set(this, this.#state);
	}

	/**
	 * Adds a toast. At most three are open at once: a fourth closes the oldest success, or the
	 * oldest warning when all three are warnings. On the server it does nothing.
	 */
	add(title: string, options?: ToastOptions): void {
		if (!BROWSER) return;
		this.#state.add(title, options);
	}

	/** The toasts in the queue, oldest first, closing ones included. */
	get toasts(): readonly Toast[] {
		return this.#state.toasts;
	}
}

/** The queue `toast()` adds to. */
export const defaultQueue = new ToastQueue();

/**
 * Shows a toast in the `Toaster` of the default queue. It works from any code: before the
 * `Toaster` mounts, and after the component that called it is gone. On the server it does nothing.
 */
export function toast(title: string, options?: ToastOptions): void {
	defaultQueue.add(title, options);
}
