import { on } from 'svelte/events';

/**
 * Calls `action` for each click inside `node` that no click handler prevented, until the returned
 * function runs. Svelte runs `onclick` attributes from a listener at the app root, after listeners
 * on the element itself. A listener on the parent runs the ones below it first, so they can
 * prevent the action, as a loading or disabled `Button` does.
 */
export function onTriggerClick(node: HTMLElement, action: (event: Event) => void) {
	return on(node.parentNode ?? node, 'click', (event) => {
		if (event.target instanceof Node && node.contains(event.target) && !event.defaultPrevented) {
			action(event);
		}
	});
}
