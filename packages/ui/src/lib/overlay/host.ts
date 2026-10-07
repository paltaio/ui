import { createContext } from 'svelte';

/** Returns the element floating parts render into, or `null` while there is none. */
export type OverlayHost = () => HTMLElement | null;

const [getContext, setContext, hasContext] = createContext<OverlayHost>();

/**
 * The host set by the nearest open dialog, if any. Floating parts inside a modal dialog render
 * into it: outside it they would sit under the dialog's backdrop and be inert.
 */
export function getOverlayHost(): OverlayHost | undefined {
	return hasContext() ? getContext() : undefined;
}

export { setContext as setOverlayHost };
