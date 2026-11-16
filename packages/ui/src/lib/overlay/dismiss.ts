import { on } from 'svelte/events';
import { isComposing } from '../keys/composition.js';
import { swallowClick } from './floating.svelte.js';
import type { Layer } from './layer.js';

/**
 * Why a panel closes: `outside` is a press outside, `focus` is focus landing outside, and `other`
 * is every other close, Escape among them.
 */
export type CloseReason = 'outside' | 'focus' | 'other';

export interface DismissOptions {
	/** Whether the node belongs to the panel: its trigger, its content, or a layer nested in it. */
	inside(node: Node): boolean;
	/** The panel's layer. Escape is for it only while no layer nested in it is open. */
	layer: Layer;
	content(): HTMLElement | null;
	/** Runs on a press outside, before the press moves focus. */
	onOutside(): void;
	/** Runs when focus lands outside. */
	onFocusOut(): void;
	/** Runs on an Escape for the panel, after preventing it. */
	onEscape(): void;
}

/**
 * Document listeners of an open non-modal panel: a press or focus outside it, and Escape wherever
 * focus is, until the returned function runs. A press on the backdrop of the dialog the panel is
 * in closes only the panel.
 */
export function listenDismiss({
	inside,
	layer,
	content,
	onOutside,
	onFocusOut,
	onEscape
}: DismissOptions): () => void {
	const off = [
		on(
			document,
			'pointerdown',
			(event) => {
				const target = event.target;
				if (!(target instanceof Node) || inside(target)) return;
				onOutside();
				if (target instanceof HTMLDialogElement && target.contains(content())) swallowClick();
			},
			{ capture: true }
		),
		on(document, 'focusin', (event) => {
			if (event.target instanceof Node && !inside(event.target)) onFocusOut();
		}),
		// Escape is for the innermost open layer, which prevents the Escape it closes on. A nested
		// layer that listens before this one has prevented it already; one that listens after, as a
		// tooltip opened inside does, is still open here, so this layer is not innermost.
		on(document, 'keydown', (event) => {
			if (event.key !== 'Escape' || event.defaultPrevented || !layer.innermost) return;
			// An Escape that cancels a composition in a field inside is for the input method.
			if (isComposing(event)) return;
			// Prevented, so a dialog around the panel stays open.
			event.preventDefault();
			onEscape();
		})
	];
	return () => {
		for (const stop of off) stop();
	};
}
