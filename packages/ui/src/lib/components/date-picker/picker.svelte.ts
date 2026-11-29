import { untrack } from 'svelte';
import { on } from 'svelte/events';

interface PickerPanelOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly disabled: boolean;
	/** The trigger, where focus goes after a pick. */
	readonly trigger: HTMLElement | null;
	/** Whether the panel shows the preset list, which the trigger drives with focus on it. */
	readonly listShown: boolean;
	/**
	 * Called, untracked, each time the panel opens from closed, before its body renders: the picker
	 * reads what the panel starts from here. A reopen while the panel is closing is not an open from
	 * closed, so what the closing panel showed is kept.
	 */
	opened(): void;
}

/**
 * Opens and closes the panel of a picker, and grows it from one state to another. Construct during
 * component init, after the state `opened` reads and writes, since a picker mounted open calls it
 * from the constructor. It closes the panel when the picker turns disabled.
 */
export class PickerPanel {
	readonly #options: PickerPanelOptions;
	/**
	 * While the panel grows to the state the picker shows next, its size and its place transition
	 * together, to the place of the grown panel. At other times it takes its body's size in the same
	 * frame, and so does a move over the trigger (a change of side still glides), so a row that
	 * opens or closes inside it never runs past its edge.
	 */
	#growing = $state(false);
	/** Whether the body is in the DOM: from an open until the close has ended. */
	#rendered = false;

	constructor(options: PickerPanelOptions) {
		this.#options = options;
		$effect(() => {
			if (options.disabled && options.open) this.close();
		});
		$effect.pre(() => {
			if (options.open && !this.#rendered) {
				untrack(() => options.opened());
				// A close during a growth unmounts the body before its marker ends.
				this.#growing = false;
			}
		});
	}

	/**
	 * Whether the panel is growing. The picker sets `data-growing` and `data-floating-grow` on the
	 * panel from it, both or neither.
	 */
	get growing() {
		return this.#growing;
	}

	/**
	 * Starts a growth to the state the picker shows next. It ends when the body's
	 * `palta-date-picker-grow` animation ends, or when the panel opens from closed again.
	 */
	grow = () => {
		this.#growing = true;
	};

	show = () => {
		if (this.#options.open) return;
		this.#options.setOpen(true);
	};

	close = () => {
		if (this.#options.open) this.#options.setOpen(false);
	};

	/**
	 * Closes the panel after a pick inside it. Focus goes to the trigger first: once the closing panel
	 * is inert, Chromium blurs a focused day whose attributes change in the same update.
	 */
	finish = () => {
		this.#options.trigger?.focus();
		this.close();
	};

	/**
	 * Attach to the body of the panel, its one child. While the list shows, a press anywhere in the
	 * body, its padding included, keeps focus where it is.
	 */
	body = (body: HTMLElement) => {
		this.#rendered = true;
		const off = [
			fitPanel(body),
			on(body, 'mousedown', (event) => {
				if (this.#options.listShown) event.preventDefault();
			}),
			on(body, 'animationend', (event) => {
				if (event.target === body && event.animationName === 'palta-date-picker-grow') {
					this.#growing = false;
				}
			})
		];
		return () => {
			this.#rendered = false;
			for (const stop of off) stop?.();
		};
	};
}

/**
 * Measures the body's border box into `--palta-date-picker-width` and
 * `--palta-date-picker-height` on the panel, its parent, which `date-picker.css` sizes the panel
 * from while it has `data-growing` and motion is not reduced, so its size transitions; otherwise
 * the panel's size is `auto`.
 */
function fitPanel(body: HTMLElement) {
	const panel = body.parentElement;
	if (!panel) return;
	const observer = new ResizeObserver(([entry]) => {
		const box = entry?.borderBoxSize[0];
		if (!box) return;
		panel.style.setProperty('--palta-date-picker-width', `${box.inlineSize}px`);
		panel.style.setProperty('--palta-date-picker-height', `${box.blockSize}px`);
	});
	observer.observe(body);
	return () => observer.disconnect();
}
