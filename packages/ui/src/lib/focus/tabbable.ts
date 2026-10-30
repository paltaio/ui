/** Elements that can take focus, in the tab order or out of it. */
export const focusableSelector =
	'a[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]';

const isRadio = (element: Element): element is HTMLInputElement =>
	element instanceof HTMLInputElement && element.type === 'radio' && element.name !== '';

/**
 * A test that keeps each radio group to one stop: it returns false for an unchecked radio when a
 * radio with its name in `elements` is checked, and true for every other element.
 */
export function radioStops(elements: HTMLElement[]): (element: HTMLElement) => boolean {
	const checked = new Set(
		elements.filter(isRadio).flatMap((radio) => (radio.checked ? [radio.name] : []))
	);
	return (element) => !(isRadio(element) && !element.checked && checked.has(element.name));
}

/**
 * Whether the element's `tabindex` takes it out of the tab order. Without the attribute, an element
 * that matches `focusableSelector` is in it, though `tabIndex` reads -1 for some, such as an
 * editable element.
 */
export function tabindexSkips(element: HTMLElement): boolean {
	return element.hasAttribute('tabindex') && element.tabIndex < 0;
}

/**
 * Whether an element that matches `focusableSelector` is in the tab order by its own attributes:
 * its `tabindex` keeps it there and it is not disabled. Its ancestors and whether it renders are
 * not checked.
 */
export function inTabOrder(element: HTMLElement): boolean {
	return !tabindexSkips(element) && !element.matches(':disabled');
}

/**
 * The elements in the node that Tab moves through, in document order: those in the tab order that
 * are outside any `inert` subtree, render, and are not `visibility: hidden`. A radio group is one
 * stop, so an unchecked radio is left out when a radio with its name is checked.
 */
export function tabbables(node: HTMLElement): HTMLElement[] {
	const elements = [...node.querySelectorAll<HTMLElement>(focusableSelector)];
	const stops = radioStops(elements);
	return elements.filter(
		(element) =>
			inTabOrder(element) &&
			element.closest('[inert]') === null &&
			element.checkVisibility({ visibilityProperty: true }) &&
			stops(element)
	);
}
