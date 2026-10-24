import { createContext } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';

/** What the position keeper does for the jump control. */
export interface Jumps {
	/** Starts a smooth jump at `time`. */
	glide(time: number): void;
	/** Scrolls to the end at once. */
	toEnd(): void;
}

export interface MessageScrollerOptions {
	readonly label: string;
	readonly onReachStart: (() => void) | undefined;
	readonly atEnd: boolean;
	readonly motion: boolean;
	/** Called each time the end of the transcript comes into view or leaves it. */
	setAtEnd(atEnd: boolean): void;
}

/**
 * Tracks the transcript from intersection entries: the end sentinel fully in the viewport, and the
 * start region within one viewport height above it. It reads no size or position.
 */
export class MessageScrollerState {
	readonly #options: MessageScrollerOptions;
	/** What the end sentinel last reported, which is true until it reports. */
	#atEnd = true;
	#viewport: HTMLElement | null = null;
	#jump: HTMLElement | null = null;
	#jumps: Jumps | null = null;
	/** Set once the viewport is observed, after the first render. */
	#mounted = false;
	/** Set by a write to the end, until the end sentinel next reports. */
	#sent = false;
	/** Whether a smooth jump is gliding to the end. */
	gliding = $state(false);

	constructor(options: MessageScrollerOptions) {
		this.#options = options;
	}

	get label() {
		return this.#options.label;
	}

	/** Whether the end of the transcript is in view, which is when it follows new content. */
	get atEnd() {
		return this.#options.atEnd;
	}

	/** Whether the transcript animates arrivals and the settle of a Question. */
	get motion() {
		return this.#options.motion;
	}

	/**
	 * Whether a part created now arrives where the reader watches: motion is on, the viewport is
	 * past its first render, the page is visible, and the end is in view or was just scrolled to.
	 * Content of a first render, content added while the page is hidden, and content added while
	 * the reader is away from the end, is not live.
	 */
	get live() {
		return (
			this.motion &&
			this.#mounted &&
			document.visibilityState === 'visible' &&
			(this.atEnd || this.#sent)
		);
	}

	#arrive(atEnd: boolean) {
		if (this.#atEnd === atEnd) return;
		this.#atEnd = atEnd;
		this.#options.setAtEnd(atEnd);
		// The jump control hides at the end; focus on it would fall to the page.
		if (atEnd && this.#jump?.matches(':focus')) this.#viewport?.focus({ preventScroll: true });
	}

	/**
	 * Watches `end` and `start` from `viewport`, and `messages` for elements added or removed at any
	 * depth, until the returned function runs. `onReachStart` runs when the start comes near, then
	 * again only after the messages change, so a slow load is not requested twice. A busy main thread
	 * can deliver several entries for one target in a batch, so each callback goes by the last.
	 */
	observe(viewport: HTMLElement, start: HTMLElement, messages: HTMLElement, end: HTMLElement) {
		this.#viewport = viewport;
		let requested = false;
		// At the end within 1px, where some of the 2px sentinel is still in view and anchoring follows.
		const ends = new IntersectionObserver(
			(entries) => {
				this.#sent = false;
				this.#arrive(entries[entries.length - 1].intersectionRatio === 1);
			},
			{ root: viewport, rootMargin: '0px 0px 1px 0px', threshold: 1 }
		);
		// The top margin brings the start in a viewport height early.
		const starts = new IntersectionObserver(
			(entries) => {
				if (!entries[entries.length - 1].isIntersecting || requested) return;
				requested = true;
				this.#options.onReachStart?.();
			},
			{ root: viewport, rootMargin: '100% 0px 0px 0px' }
		);
		// Observing the start again delivers a fresh entry for it, once its new place is laid out.
		const mutations = new MutationObserver(() => {
			requested = false;
			starts.unobserve(start);
			starts.observe(start);
		});
		ends.observe(end);
		starts.observe(start);
		this.#mounted = true;
		mutations.observe(messages, { childList: true, subtree: true });
		return () => {
			mutations.disconnect();
			ends.disconnect();
			starts.disconnect();
			this.#mounted = false;
			if (this.#viewport === viewport) this.#viewport = null;
		};
	}

	/** Registers the jump control until the returned function runs. */
	attachJump(node: HTMLElement) {
		this.#jump = node;
		return () => {
			if (this.#jump === node) this.#jump = null;
		};
	}

	/** Registers the keeper's jumps until the returned function runs. */
	setJumps(jumps: Jumps) {
		this.#jumps = jumps;
		return () => {
			if (this.#jumps === jumps) this.#jumps = null;
		};
	}

	/**
	 * Focuses the viewport and goes to the end: at once, over any `scroll-behavior` of the app, or
	 * gliding from `time` when `smooth` and the reader has not asked for reduced motion.
	 */
	jump(smooth: boolean, time: number) {
		const jumps = this.#jumps;
		if (!this.#viewport || !jumps) return;
		this.#sent = true;
		this.#viewport.focus({ preventScroll: true });
		if (smooth && !prefersReducedMotion.current) jumps.glide(time);
		else jumps.toEnd();
	}

	/** Goes to the end at once, as the instant jump does, and leaves focus where it is. */
	scrollToEnd() {
		this.#sent = true;
		this.#jumps?.toEnd();
	}
}

const [getContext, setContext] = createContext<MessageScrollerState>();

export { setContext as setMessageScroller };

export function getMessageScroller(component: string): MessageScrollerState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside MessageScroller.Root`);
	}
}
