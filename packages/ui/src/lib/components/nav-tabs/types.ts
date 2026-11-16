/** One link of a `NavTabs` row. */
export interface NavTabsItem {
	/** Where the link goes. Unique in the row; also its key. */
	href: string;
	/** The link's text. */
	label: string;
}
