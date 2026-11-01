/** The `<li>` of a trail's current item, inside `within`. */
export function currentItem(within: ParentNode = document) {
	const item = within.querySelector<HTMLElement>('[data-slot="breadcrumb-item"][data-current]');
	if (!item) throw new Error('no current item');
	return item;
}
