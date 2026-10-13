import { tick } from 'svelte';
import { onTestFinished } from 'vitest';
import { commands, page } from 'vitest/browser';
import type { DialogSide } from './types.js';

export const trigger = () => page.getByRole('button', { name: 'Rename' });
export const content = () => page.getByTestId('content');
export const dialog = () => content().element() as HTMLDialogElement;
export const close = () => page.getByRole('button', { name: 'Close' });
export const state = () => page.getByTestId('state');
export const handleSelector = '[data-slot="dialog-handle"]';

/** The animations of the dialog and its backdrop, without those of elements inside it. */
export const own = (node: HTMLDialogElement) =>
	node
		.getAnimations({ subtree: true })
		.filter(({ effect }) => effect instanceof KeyframeEffect && effect.target === node);

export const box = () => dialog().getBoundingClientRect();
export const backdrop = () => Number(getComputedStyle(dialog(), '::backdrop').opacity);

/** The pixels per step a drag toward each edge moves the pointer, in left-to-right text. */
export const toward: Record<DialogSide, [number, number]> = {
	top: [0, -1],
	right: [1, 0],
	bottom: [0, 1],
	left: [-1, 0],
	start: [-1, 0],
	end: [1, 0]
};

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A pointer whose events go straight to an element, pressed at a point of its box given as
 * fractions. Moves are pixels from the press.
 */
export function pointer(
	element: Element,
	fx = 0.5,
	fy = 0.5,
	pointerType = 'touch',
	pointerId = 1
) {
	const rect = element.getBoundingClientRect();
	const x = rect.left + rect.width * fx;
	const y = rect.top + rect.height * fy;
	let dx = 0;
	let dy = 0;
	const send = (type: string) =>
		element.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				pointerId,
				pointerType,
				isPrimary: pointerId === 1,
				button: type === 'pointermove' ? -1 : 0,
				buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
				clientX: x + dx,
				clientY: y + dy
			})
		);
	return {
		down: () => send('pointerdown'),
		async move(toX: number, toY: number) {
			dx = toX;
			dy = toY;
			send('pointermove');
			await tick();
		},
		up: () => send('pointerup'),
		cancel: () => send('pointercancel')
	};
}

/**
 * Drags the sheet `distance` pixels toward its edge from the middle of an element, the pointer
 * resting before the release, so the release has no speed. The first step passes the slop, which
 * the sheet does not follow.
 */
export async function drag(
	side: DialogSide,
	distance: number,
	element: Element = dialog(),
	rtl = false
) {
	const [sx, sy] = toward[side];
	const flip = rtl && (side === 'start' || side === 'end') ? -1 : 1;
	const finger = pointer(element);
	finger.down();
	await finger.move(sx * flip * 10, sy * 10);
	await finger.move(sx * flip * (10 + distance), sy * (10 + distance));
	return finger;
}

/** A layer over the viewport, and the target the `mouse` and `touch` commands take for a point on it. */
export function viewport() {
	const layer = document.createElement('div');
	layer.dataset.testid = 'viewport';
	layer.style.cssText = 'position: fixed; inset: 0; pointer-events: none';
	document.body.append(layer);
	onTestFinished(() => layer.remove());
	const selector = page.getByTestId('viewport').selector;
	return (x: number, y: number) => ({ selector, x: x / innerWidth, y: y / innerHeight });
}

/** The mouse, moved to a point of the viewport in pixels, and pressed or released there. */
export function viewportMouse() {
	const at = viewport();
	onTestFinished(() => commands.mouse({ button: 'up' }));
	return (x: number, y: number, button?: 'down' | 'up') => commands.mouse({ to: at(x, y), button });
}
