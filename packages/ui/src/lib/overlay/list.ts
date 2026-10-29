/*
 * Typeahead matching adapted from bits-ui 2.19.5, packages/bits-ui/src/lib/bits/menu/menu.svelte.ts
 * and packages/bits-ui/src/lib/internal/arrays.ts (https://github.com/huntabyte/bits-ui).
 *
 * Copyright (c) 2024 Hunter Johnston <https://github.com/huntabyte>
 * Copyright (c) 2024 Pavel Stianko <https://github.com/pavelstianko>
 * Copyright (c) 2024 CokaKoala <https://github.com/adriangonz97>
 *
 * MIT License. The full notices are in THIRD_PARTY_NOTICES.
 */

/** Milliseconds the typed letters add up before the next one starts a new search. */
const typeaheadReset = 500;

export const isTouch = (event: PointerEvent) => event.pointerType === 'touch';

/**
 * Scrolls the list, and only the list, so the option is in view: by as little as it takes, or
 * with the option in the middle of the list when `center` is set. Layout offsets ignore the scale
 * of an opening animation.
 */
export function reveal(list: HTMLElement, option: HTMLElement, center = false) {
	let top = 0;
	for (let node: HTMLElement | null = option; node && node !== list;) {
		top += node.offsetTop;
		const parent: Element | null = node.offsetParent;
		node = parent instanceof HTMLElement ? parent : null;
	}
	const bottom = top + option.offsetHeight;
	if (center) {
		list.scrollTop = (top + bottom - list.clientHeight) / 2;
		return;
	}
	const padding = parseFloat(getComputedStyle(list).paddingBlockStart) || 0;
	if (top - padding < list.scrollTop) list.scrollTop = top - padding;
	else if (bottom + padding > list.scrollTop + list.clientHeight) {
		list.scrollTop = bottom + padding - list.clientHeight;
	}
}

/** Lowercase and without diacritics, so a search finds "São Paulo" from "sao". */
export function fold(text: string) {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The name of a list, taken from what names the control it opens from: its `aria-labelledby`,
 * else its labels, else its `aria-label`.
 */
export function listName(control: HTMLElement): { labelledBy?: string; label?: string } {
	const labelledBy = control.getAttribute('aria-labelledby');
	if (labelledBy) return { labelledBy };
	const labels =
		control instanceof HTMLButtonElement || control instanceof HTMLInputElement
			? [...(control.labels ?? [])]
			: [];
	const ids = labels.map((label) => label.id).filter(Boolean);
	if (ids.length > 0) return { labelledBy: ids.join(' ') };
	return { label: control.getAttribute('aria-label') ?? undefined };
}

/** The letters typed into a list, which start over after a pause. */
export class Typeahead {
	#search = '';
	#timer: ReturnType<typeof setTimeout> | undefined;

	/** Whether letters were typed since the last pause, so a space goes on with the search. */
	get typing() {
		return this.#search !== '';
	}

	type(key: string) {
		clearTimeout(this.#timer);
		this.#search += fold(key);
		this.#timer = setTimeout(() => (this.#search = ''), typeaheadReset);
	}

	clear() {
		clearTimeout(this.#timer);
		this.#search = '';
	}

	/**
	 * The first option whose label starts with the letters typed so far, from the one at `index`
	 * on (from the first when `index` is -1), going on from the start after the last. A single
	 * letter, or one letter typed again, starts after the option at `index`, so it goes on to the
	 * next option that starts with it.
	 */
	match<T>(options: readonly T[], index: number, label: (option: T) => string): T | undefined {
		const search = this.#search;
		if (!search) return;
		const term = [...search].every((char) => char === search[0]) ? search[0] : search;
		const start = index === -1 ? 0 : index + (term.length === 1 ? 1 : 0);
		for (let step = 0; step < options.length; step++) {
			const option = options[(start + step) % options.length];
			if (fold(label(option)).startsWith(term)) return option;
		}
	}
}
