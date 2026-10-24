import type { ClassValue, HTMLAttributes } from 'svelte/elements';

/** The bar's accessible name: `label`, or the id of a visible label in `aria-labelledby`. */
type Name =
	| { label: string; 'aria-labelledby'?: undefined }
	| { label?: undefined; 'aria-labelledby': string };

type Owned =
	| 'class'
	| 'children'
	| 'role'
	| 'aria-label'
	| 'aria-labelledby'
	| 'aria-valuenow'
	| 'aria-valuemin'
	| 'aria-valuemax'
	| 'aria-valuetext';

export type BarProps = Omit<HTMLAttributes<HTMLDivElement>, Owned> &
	Name & {
		/** Replaces the default whole percent as `aria-valuetext` and the bar's hidden text. */
		valueText?: string;
		/**
		 * Moves the fill at an even pace through frequent updates, and grows it from empty when the
		 * bar first shows.
		 */
		smooth?: boolean;
		class?: ClassValue;
		ref?: HTMLElement | null;
	};
