import type { IconData } from '../../icons/types.js';

/** One link of a `NavTabs` row. */
export interface NavTabsItem {
	/** Where the link goes. Unique in the row; also its key. */
	href: string;
	/** The link's text. */
	label: string;
	/** Items on the page, after the label: "12", or "99+" above `max`. Nothing below 1. */
	count?: number;
	/** The largest count shown. Default 99. */
	max?: number;
	/** A dot after the label, for something new on the page. Ignored while a count shows. */
	dot?: boolean;
	/** Read after the label in place of the number or "New", such as "3 waiting". */
	markLabel?: string;
}

/** The colors of a mark in a `NavTabs` bar. */
export type NavTabsTone = 'neutral' | 'warning' | 'danger';

/** One cell of a `NavTabs` bar: a link, or a button that opens a sheet. */
export type NavTabsBarItem = {
	/** The cell's text. Unique among the buttons of the bar. */
	label: string;
	icon?: IconData;
	/** Items on the page, over the icon or after the label: "12", or "99+" above `max`. Nothing below 1. */
	count?: number;
	/** The largest count shown. Default 99. */
	max?: number;
	/** A dot in the same place, for something new on the page. Ignored while a count shows. */
	dot?: boolean;
	/** Read after the label in place of the number or "New", such as "3 to review". */
	markLabel?: string;
	/** The color of the count or the dot. Default `neutral`. Say what it means in `markLabel`. */
	tone?: NavTabsTone;
} & (
	| {
			/** Where the link goes. Unique in the bar; also its key. */
			href: string;
			onSelect?: undefined;
			open?: undefined;
	  }
	| {
			href?: undefined;
			/** Called on a press, to open the sheet. */
			onSelect: () => void;
			/** Whether the sheet is open. */
			open: boolean;
	  }
);
