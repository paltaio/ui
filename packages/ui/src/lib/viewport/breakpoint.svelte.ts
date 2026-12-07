import { breakpoints } from '@paltaio/ui-tokens/breakpoints';
import { onMount } from 'svelte';
import { MediaQuery } from 'svelte/reactivity';

export type BreakpointName = keyof typeof breakpoints;

/** A breakpoint token's name, such as `'compact'`, or a CSS length, such as `'40rem'`. */
export type BreakpointWidth = BreakpointName | `${number}${'px' | 'rem' | 'em'}`;

/**
 * The media query that matches a viewport narrower than the width. Written without `<`, which a
 * server-rendered `<style>` with the same query escapes.
 */
export function belowQuery(width: BreakpointWidth) {
	const length = Object.hasOwn(breakpoints, width) ? breakpoints[width as BreakpointName] : width;
	return `not all and (min-width: ${length})`;
}

/** One per query, so every `Breakpoint` with the same width shares its listener. */
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a cache, never read reactively
const queries = new Map<string, MediaQuery>();

function shared(query: string) {
	let media = queries.get(query);
	if (!media) {
		media = new MediaQuery(query);
		queries.set(query, media);
	}
	return media;
}

/**
 * The shared `MediaQuery` that matches a viewport narrower than the width. It reads the browser
 * from its first read, so it is for state that the server never renders, such as a dialog that
 * shows only after `showModal()`.
 */
export function belowMedia(width: BreakpointWidth): MediaQuery {
	return shared(belowQuery(width));
}

/**
 * Whether the viewport is narrower than a width, or than the width a getter returns, which it
 * follows. Create it during component initialization: it reads `false` on the server and until
 * the component has mounted, so hydration matches the server's render.
 */
export class Breakpoint {
	#query: MediaQuery;
	#mounted = $state(false);

	constructor(width: BreakpointWidth | (() => BreakpointWidth)) {
		const resolve = typeof width === 'function' ? width : () => width;
		this.#query = $derived(belowMedia(resolve()));
		onMount(() => {
			this.#mounted = true;
		});
	}

	/** Whether the viewport is narrower than the width. `false` on the server and until mount. */
	get below() {
		return this.#mounted && this.#query.current;
	}
}
