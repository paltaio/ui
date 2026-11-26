import { on } from 'svelte/events';
import { page } from 'vitest/browser';

export function parts(orientation: 'vertical' | 'horizontal' = 'vertical') {
	const area = page.getByTestId('area').element() as HTMLElement;
	const viewport = area.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
	const bar = area.querySelector<HTMLElement>(
		`[data-slot="scroll-area-scrollbar"][data-orientation="${orientation}"]`
	);
	const thumb = bar?.querySelector<HTMLElement>('[data-slot="scroll-area-thumb"]');
	if (!viewport || !bar || !thumb) throw new Error('scroll area parts not rendered');
	return { area, viewport, bar, thumb };
}

/** Space between the scrollbar edge and the track, the padding of the scrollbar. */
export const inset = (bar: HTMLElement) => parseFloat(getComputedStyle(bar).paddingTop);

/** Whether the engine has scroll-driven animations, which make a fade as deep as the content beyond. */
export const scrollTimelines = CSS.supports('animation-timeline: scroll()');

/** The harness cards snap at their start, so a snapped viewport sits on a card edge or the end. */
export function snapped(viewport: HTMLElement) {
	const card = viewport.querySelector<HTMLElement>('.card')?.offsetWidth ?? 0;
	const max = viewport.scrollWidth - viewport.clientWidth;
	const position = Math.abs(viewport.scrollLeft);
	return (
		Math.abs(position - max) < 1 || Math.abs(position - Math.round(position / card) * card) < 1
	);
}

/**
 * Records where the pointer is over `node`. Firefox and WebKit land a pointer up to a pixel away
 * from the point asked for, so checks measure from the point it reached.
 */
export function trackPointer(node: HTMLElement, axis: 'clientX' | 'clientY') {
	let position = 0;
	const record = (event: PointerEvent) => (position = event[axis]);
	on(node, 'pointerdown', record);
	on(node, 'pointermove', record);
	return () => position;
}
