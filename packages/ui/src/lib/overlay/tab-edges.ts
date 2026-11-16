import { on } from 'svelte/events';
import { tabbables } from '../focus/tabbable.js';

/**
 * Tab at the edges of a panel that renders away from its trigger, until the returned function
 * runs: Shift+Tab from the panel or its first element moves focus to the trigger, and Tab from its
 * last element, or the panel when it has none, moves on from the trigger.
 */
export function tabEdges(
	node: HTMLElement,
	getTrigger: () => HTMLElement | null,
	open: () => boolean
): () => void {
	return on(node, 'keydown', (event) => {
		if (event.key !== 'Tab' || event.defaultPrevented || !open()) return;
		const trigger = getTrigger();
		if (!trigger) return;
		const list = tabbables(node);
		const edge = event.shiftKey
			? event.target === node || event.target === list[0]
			: event.target === (list.at(-1) ?? node);
		if (!edge) return;
		// Shift+Tab stops on the trigger. Tab goes on from it: the browser moves focus from the
		// element focused when the key's default action runs.
		if (event.shiftKey) event.preventDefault();
		trigger.focus();
	});
}
