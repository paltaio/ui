import type { VirtualElement } from '@floating-ui/dom';

/**
 * The size of an element before transforms, or its rendered size when it has none, as inline
 * elements do.
 */
function layoutSize(element: HTMLElement, rect: DOMRect) {
	const { width, height } = getComputedStyle(element);
	const size = { width: parseFloat(width), height: parseFloat(height) };
	return Number.isNaN(size.width) || Number.isNaN(size.height)
		? { width: rect.width, height: rect.height }
		: size;
}

/**
 * A floating-ui reference for the box an element lays out in: its size before transforms,
 * centered where it renders. Content placed against it holds still while the element is
 * transformed, such as a button that scales down while pressed. Position updates still follow the
 * element itself.
 */
export function layoutReference(element: HTMLElement): VirtualElement {
	return {
		contextElement: element,
		getBoundingClientRect() {
			const rect = element.getBoundingClientRect();
			const { width, height } = layoutSize(element, rect);
			const x = rect.left + (rect.width - width) / 2;
			const y = rect.top + (rect.height - height) / 2;
			return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height };
		}
	};
}
