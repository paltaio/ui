import type { RouteId } from '$app/types';

/** Routes that serve markdown or text, not gallery pages. */
type Endpoint = '/[doc].md' | '/llms.txt' | '/tokens.md';

type PageId = Exclude<RouteId, Endpoint>;

export interface GalleryPage {
	id: PageId;
	label: string;
}

// Typed by route id, so adding or removing a page route without updating this list fails the check.
const labels: Record<PageId, string> = {
	'/': 'Index',
	'/alert-dialog': 'AlertDialog',
	'/badge': 'Badge',
	'/button': 'Button',
	'/collapsible': 'Collapsible',
	'/dialog': 'Dialog',
	'/dropdown-menu': 'DropdownMenu',
	'/field': 'Field',
	'/icons': 'Icons',
	'/input': 'Input',
	'/kbd': 'Kbd',
	'/scroll-area': 'ScrollArea',
	'/separator': 'Separator',
	'/sidebar': 'Sidebar',
	'/spinner': 'Spinner',
	'/tabs': 'Tabs',
	'/textarea': 'Textarea',
	'/tokens': 'Tokens',
	'/tooltip': 'Tooltip'
};

const isPageId = (id: string): id is PageId => Object.hasOwn(labels, id);

export const pages: GalleryPage[] = Object.keys(labels)
	.filter(isPageId)
	.map((id) => ({ id, label: labels[id] }));
