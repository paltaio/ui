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
