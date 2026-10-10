import type { RouteId } from '$app/types';
import {
	iconAlert,
	iconClick,
	iconComment,
	iconDown,
	iconDock,
	iconHome,
	iconKeyboard,
	iconList,
	iconMinimize,
	iconPip,
	iconRename,
	iconScroll,
	iconSearch,
	iconShapes,
	iconSpinner,
	iconSwatches,
	iconTabs,
	iconTag,
	iconText,
	iconTextbox,
	iconTile,
	iconUpdown,
	iconWindow,
	type IconData
} from '#lib/icons/index.js';

/** Routes that serve markdown or text, not gallery pages. */
type Endpoint = '/[doc].md' | '/llms.txt' | '/tokens.md';

type PageId = Exclude<RouteId, Endpoint>;

export interface GalleryPage {
	id: PageId;
	label: string;
	icon: IconData;
}

type Entry = Omit<GalleryPage, 'id'>;

// Typed by route id, so adding or removing a page route without updating this list fails the check.
const entries: Record<PageId, Entry> = {
	'/': { label: 'Overview', icon: iconHome },
	'/alert-dialog': { label: 'AlertDialog', icon: iconAlert },
	'/badge': { label: 'Badge', icon: iconTag },
	'/button': { label: 'Button', icon: iconClick },
	'/collapsible': { label: 'Collapsible', icon: iconUpdown },
	'/combobox': { label: 'Combobox', icon: iconSearch },
	'/dialog': { label: 'Dialog', icon: iconWindow },
	'/dropdown-menu': { label: 'DropdownMenu', icon: iconList },
	'/field': { label: 'Field', icon: iconTextbox },
	'/icons': { label: 'Icons', icon: iconShapes },
	'/input': { label: 'Input', icon: iconRename },
	'/kbd': { label: 'Kbd', icon: iconKeyboard },
	'/popover': { label: 'Popover', icon: iconPip },
	'/resizable': { label: 'Resizable', icon: iconTile },
	'/scroll-area': { label: 'ScrollArea', icon: iconScroll },
	'/select': { label: 'Select', icon: iconDown },
	'/separator': { label: 'Separator', icon: iconMinimize },
	'/sidebar': { label: 'Sidebar', icon: iconDock },
	'/spinner': { label: 'Spinner', icon: iconSpinner },
	'/tabs': { label: 'Tabs', icon: iconTabs },
	'/textarea': { label: 'Textarea', icon: iconText },
	'/tokens': { label: 'Tokens', icon: iconSwatches },
	'/tooltip': { label: 'Tooltip', icon: iconComment }
};

const isPageId = (id: string): id is PageId => Object.hasOwn(entries, id);

const page = (id: PageId): GalleryPage => ({ id, ...entries[id] });

export const pages: GalleryPage[] = Object.keys(entries).filter(isPageId).map(page);

/** The pages listed before the components. */
export const guides: GalleryPage[] = (['/', '/tokens', '/icons'] as const).map(page);

export const components: GalleryPage[] = pages.filter(
	({ id }) => !guides.some((guide) => guide.id === id)
);
