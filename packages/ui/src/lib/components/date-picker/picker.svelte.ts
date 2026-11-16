interface PickerPanelOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly disabled: boolean;
	/** The trigger, where focus goes after a pick. */
	readonly trigger: HTMLElement | null;
}

/**
 * Opens and closes the panel of a picker. Construct during component init; it closes the panel when
 * the picker turns disabled.
 */
export class PickerPanel {
	readonly #options: PickerPanelOptions;

	constructor(options: PickerPanelOptions) {
		this.#options = options;
		$effect(() => {
			if (options.disabled && options.open) this.close();
		});
	}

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
}

/**
 * Attach to the body of the range picker's panel, its one child. Measures the body's border box
 * into `--palta-date-picker-width` and `--palta-date-picker-height` on the panel, which
 * `date-picker.css` sizes the panel from while it has `data-growing` and motion is not reduced, so
 * its size transitions; otherwise the panel's size is `auto`.
 */
export function fitPanel(body: HTMLElement) {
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
