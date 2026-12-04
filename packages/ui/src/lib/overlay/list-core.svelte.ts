import { on } from 'svelte/events';
import { isTouch, reveal } from './list.js';

/**
 * Where the highlight goes when the list opens, and again each time the options change until a key
 * or the pointer moves it: `first` and `last` to the selected option, else to that end; `selected`
 * only to the selected option; `none` nowhere; `typed` to the first option.
 */
export type ListStart = 'first' | 'last' | 'selected' | 'none' | 'typed';

interface ListCoreOptions {
	/** The options the keys reach, shown and enabled, in DOM order. */
	options(): HTMLElement[];
	/** The option of the value among `options()`, for the `first`, `last` and `selected` starts. */
	selected?(): HTMLElement | undefined;
	/** Whether the list takes input. */
	active(): boolean;
	/** Whether the pointer may highlight or choose the option. */
	enabled(option: HTMLElement): boolean;
	/** Runs on Enter with an option highlighted, and on a click on an enabled option. */
	choose(option: HTMLElement, event: KeyboardEvent | MouseEvent): void;
	/** Whether the arrows go on from one end to the other. Defaults to `false`. */
	wrap?: boolean;
}

export const optionSelector = '[role="option"]';

/**
 * The highlight of a list whose focus stays elsewhere, such as in a text field: the arrows move it,
 * Enter and a click choose, and the pointer highlights the option under it.
 */
export class ListCore {
	/** The option the keyboard acts on. */
	highlighted: HTMLElement | null = $state(null);
	readonly #options: ListCoreOptions;
	/** Where the highlight goes; `null` once the user has moved it. */
	#start: ListStart | null = 'first';
	#node: HTMLElement | null = null;

	constructor(options: ListCoreOptions) {
		this.#options = options;
	}

	/** Sets where the highlight goes at the next `sync()`. */
	start(start: ListStart) {
		this.#start = start;
	}

	/**
	 * Moves the highlight by the start, or drops it once its option is gone after the user moved
	 * it. Call it once the list is in the DOM, and after its options change.
	 */
	sync() {
		const options = this.#options.options();
		const start = this.#start;
		if (start === null) {
			if (this.highlighted && !options.includes(this.highlighted)) this.highlighted = null;
			return;
		}
		let option: HTMLElement | undefined;
		if (start === 'typed') option = options[0];
		else if (start !== 'none') {
			const selected = this.#options.selected?.();
			if (start === 'first') option = selected ?? options[0];
			else if (start === 'last') option = selected ?? options.at(-1);
			else option = selected;
		}
		this.highlighted = option ?? null;
		this.reveal();
	}

	/**
	 * Scrolls the list so the highlighted option is in view, or in its middle when `center` is set.
	 * Centering needs the list at its final size, so call it with `center` once the open list is
	 * placed.
	 */
	reveal(center = false) {
		if (this.highlighted && this.#node) reveal(this.#node, this.highlighted, center);
	}

	/** Highlights an option the user moved to, which ends the highlight following the start. */
	highlight(option: HTMLElement) {
		this.#start = null;
		this.highlighted = option;
		this.reveal();
	}

	/**
	 * Highlights the next or the previous option, or the first or the last while none is. Stops at
	 * the ends unless `wrap` is set.
	 */
	move(step: 1 | -1) {
		const options = this.#options.options();
		const count = options.length;
		if (count === 0) return;
		const index = this.highlighted ? options.indexOf(this.highlighted) : -1;
		let to: number;
		if (index === -1) to = step === 1 ? 0 : count - 1;
		else if (this.#options.wrap) to = (index + step + count) % count;
		else to = Math.max(0, Math.min(count - 1, index + step));
		this.highlight(options[to]);
	}

	/**
	 * ArrowDown and ArrowUp move the highlight, and Enter chooses the highlighted option, while the
	 * list takes input. Returns whether it took the key, which it prevents.
	 */
	keydown(event: KeyboardEvent): boolean {
		if (!this.#options.active()) return false;
		const { key } = event;
		if (key === 'ArrowDown' || key === 'ArrowUp') {
			// Prevented, so the caret of a text field stays where it is.
			event.preventDefault();
			this.move(key === 'ArrowDown' ? 1 : -1);
			return true;
		}
		if (key === 'Enter') {
			// Prevented, so the form around the field does not submit.
			event.preventDefault();
			if (this.highlighted) this.#options.choose(this.highlighted, event);
			return true;
		}
		return false;
	}

	/** Listeners for the list element. Presses in it keep focus where it is. */
	attach = (node: HTMLElement) => {
		this.#node = node;
		const optionOf = (event: Event) => {
			const target = event.target instanceof Element ? event.target.closest(optionSelector) : null;
			return target instanceof HTMLElement && node.contains(target) ? target : null;
		};
		const off = [
			on(node, 'mousedown', (event) => event.preventDefault()),
			on(node, 'pointermove', (event) => {
				const option = optionOf(event);
				if (isTouch(event) || !option || option === this.highlighted) return;
				if (!this.#options.active()) return;
				if (this.#options.enabled(option)) this.highlight(option);
			}),
			on(node, 'click', (event) => {
				const option = optionOf(event);
				if (!option || !this.#options.active()) return;
				if (this.#options.enabled(option)) this.#options.choose(option, event);
			})
		];
		return () => {
			for (const stop of off) stop();
			if (this.#node === node) this.#node = null;
		};
	};

	/** Puts back the start and drops the highlight, as when the list closes. */
	reset() {
		this.#start = 'first';
		this.highlighted = null;
	}
}

/**
 * The text of a status region, set once a delay passes with no newer message. Emptied first, a
 * message the same as the last one is read again.
 */
export class ListStatus {
	text = $state('');
	readonly #when: () => boolean;
	readonly #onset: (() => void) | null;

	/**
	 * `when` is checked as the delay ends: the text is set only while it holds. `onset` runs each
	 * time the delay sets the text.
	 */
	constructor(when: () => boolean, onset?: () => void) {
		this.#when = when;
		this.#onset = onset ?? null;
	}

	/**
	 * Empties the text at once and sets it to `text` after `delay` milliseconds, unless `text` is
	 * `null`. Returns the cleanup that stops the delay, for an effect to return.
	 */
	say(text: string | null, delay = 1400): () => void {
		this.text = '';
		if (text === null) return () => {};
		const timer = setTimeout(() => {
			if (!this.#when()) return;
			this.text = text;
			this.#onset?.();
		}, delay);
		return () => clearTimeout(timer);
	}
}
