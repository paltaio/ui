import { focusableSelector, inTabOrder, radioStops } from './tabbable.js';

/**
 * Focuses the element and returns whether it took focus. The browser's focusing steps refuse an
 * element that is not rendered or is inert.
 */
export function takeFocus(element: HTMLElement): boolean {
	element.focus();
	return element.ownerDocument.activeElement === element;
}

/**
 * Moves focus to the element nearest `node` that takes it, for when `node` is about to leave the
 * page: the first one after `node` and its descendants that Tab would stop on, else the nearest
 * one before it, else the closest ancestor of `node` with a `tabindex`. Elements in `node` are
 * passed over. `scope` bounds the search and defaults to the nearest `<dialog>` around `node`, or
 * the document. A radio group is one stop: an unchecked radio is passed over when a radio with its
 * name is checked. Returns the element that took focus, or `null` when none did.
 */
export function focusNear(
	node: Element,
	scope: ParentNode = node.closest('dialog') ?? node.ownerDocument
): HTMLElement | null {
	const elements = [...scope.querySelectorAll<HTMLElement>(focusableSelector)];
	const stops = radioStops(elements);
	const before: HTMLElement[] = [];
	const after: HTMLElement[] = [];
	for (const element of elements) {
		const position = node.compareDocumentPosition(element);
		if (position & (Node.DOCUMENT_POSITION_CONTAINED_BY | Node.DOCUMENT_POSITION_CONTAINS))
			continue;
		if (!inTabOrder(element) || element.closest('[inert], [hidden]') !== null || !stops(element))
			continue;
		(position & Node.DOCUMENT_POSITION_FOLLOWING ? after : before).push(element);
	}
	for (const element of [...after, ...before.reverse()]) {
		if (takeFocus(element)) return element;
	}
	const region = node.parentElement?.closest<HTMLElement>('[tabindex]');
	if (region && scope.contains(region) && takeFocus(region)) return region;
	return null;
}
