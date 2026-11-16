/**
 * What a toast reports: `success` for an action that worked, `warning` for one that partly failed.
 * A success leaves on its own. A warning stays until it is dismissed, or until a new toast arrives
 * while it is the oldest of three open warnings.
 */
export type ToastKind = 'success' | 'warning';

export interface ToastOptions {
	/** A second line under the title, such as what to do next. */
	description?: string;
	/** Defaults to `success`. */
	kind?: ToastKind;
}

/** A toast in `ToastQueue.toasts`. */
export interface Toast {
	/** Grows by one with each toast added to the queue. */
	readonly id: number;
	readonly title: string;
	readonly description: string | null;
	readonly kind: ToastKind;
	/**
	 * Set once the toast starts to leave: its time ran out, it was dismissed, or a newer toast
	 * pushed it out.
	 */
	readonly closing: boolean;
}
