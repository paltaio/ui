import { createContext } from 'svelte';
import type { BreadcrumbEnd } from './types.js';

const [getContext, setContext, hasContext] = createContext<BreadcrumbEnd>();

/**
 * Sets the `end` of every `Breadcrumb` rendered inside the calling component, snippets it renders
 * included, when the trail sets no `end` of its own. Call it during component initialization.
 */
export function setBreadcrumbEnd(end: BreadcrumbEnd): void {
	setContext(end);
}

/** The `end` set by the nearest component above that called `setBreadcrumbEnd`, or `'current'`. */
export function getBreadcrumbEnd(): BreadcrumbEnd {
	return hasContext() ? getContext() : 'current';
}
