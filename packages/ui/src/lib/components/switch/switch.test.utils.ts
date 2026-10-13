import { page } from 'vitest/browser';

export const egress = () => page.getByRole('switch', { name: 'Allow egress' });
export const node = () => egress().element() as HTMLInputElement;
export const root = () => node().parentElement as HTMLElement;
export const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** The thumb's edges, in pixels from the start of the track. */
export const edges = (element: Element = root()) => {
	const style = getComputedStyle(element);
	return ['start', 'end'].map(
		(edge) => Math.round(parseFloat(style.getPropertyValue(`--palta-switch-${edge}`)) * 100) / 100
	);
};
