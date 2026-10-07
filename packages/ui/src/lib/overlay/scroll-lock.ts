let locks = 0;
let restore: (() => void) | undefined;

/**
 * Stops the page from scrolling until every lock taken is released. Returns the release
 * function, which does nothing after its first call. The scroll position stays where it is.
 *
 * A page scrollbar that takes up space is hidden and replaced by padding of the same width on the
 * root, so the content does not move, and fixed and top-layer elements such as a sheet and the
 * dialog backdrop reach the edge of the viewport.
 */
export function lockScroll(): () => void {
	if (locks++ === 0) {
		const html = document.documentElement;
		const computed = getComputedStyle(html);
		const scrollbar = window.innerWidth - html.clientWidth;
		// Chromium puts the scrollbar of a right-to-left page on the left, which moves the root right.
		const side =
			html.getBoundingClientRect().left - parseFloat(computed.marginLeft) > 0
				? 'paddingLeft'
				: 'paddingRight';
		const padding = parseFloat(computed[side]);
		// A gutter the page reserves with scrollbar-gutter stays when the scrollbar hides.
		const gutter = computed.scrollbarGutter?.startsWith('stable');
		const previous = { overflow: html.style.overflow, padding: html.style[side] };
		html.style.overflow = 'hidden';
		if (scrollbar > 0 && !gutter) html.style[side] = `${padding + scrollbar}px`;
		restore = () => {
			html.style.overflow = previous.overflow;
			html.style[side] = previous.padding;
		};
	}
	let released = false;
	return () => {
		if (released) return;
		released = true;
		if (--locks === 0) {
			restore?.();
			restore = undefined;
		}
	};
}
