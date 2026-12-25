import type { Snippet } from 'svelte';
import type { IconData } from '../../icons/types.js';
import type { BadgeTone } from '../badge/types.js';

/** `sm` is the size of a sidebar row, `md` of a row on a page. */
export type ListRowSize = 'sm' | 'md';

/** The parts of a row: what `ListRowContent` renders, and `ListRow` passes on. */
export interface ListRowAnatomy {
	/** A snippet can mark search matches with `<mark>`. */
	title: string | Snippet;
	/** The second line. */
	description?: string | Snippet;
	/** Short text at the end of the title line, such as a `Time`. */
	meta?: string | Snippet;
	/** `true` shows a dot, a number of 1 or more its count. The row's name says it in words. */
	unread?: boolean | number;
	/**
	 * Content at the end of the row, beside both lines, such as a `Switch` or a `Badge`. Controls
	 * belong here only when the host is not a link or button.
	 */
	end?: Snippet;
	/** Wraps the title and the second line instead of cutting them off. */
	wrap?: boolean;
	size?: ListRowSize;
}

/**
 * The status icon in the start column, and its words after the title. `icon` replaces the
 * status icon.
 */
export type ListRowStatus =
	| {
			status: BadgeTone;
			/** The status in words, such as "Failed". */
			statusLabel: string;
	  }
	| { status?: never; statusLabel?: never };

/** What stands before the title: an icon, a status, or a picture. */
export type ListRowLeading =
	| ({
			/** Decorative. An icon, or a snippet for an avatar or project mark up to 20px square. */
			icon?: IconData | Snippet;
			thumbnail?: undefined;
	  } & ListRowStatus)
	| {
			/**
			 * Decorative. A picture up to 64 by 48px, such as a screenshot or an `Avatar`, in a box that
			 * keeps its size while the picture loads. Not with `icon` or `status`.
			 */
			thumbnail?: Snippet;
			icon?: undefined;
			status?: undefined;
			statusLabel?: undefined;
	  };

/** `href` makes the row a link, `onSelect` a button, and neither a plain row. */
export type ListRowKind =
	| { href: string; onSelect?: undefined }
	| { href?: undefined; onSelect?: () => void };
