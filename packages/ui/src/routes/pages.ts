import { resolve } from '$app/paths';
import type { RouteId } from '$app/types';
import {
	iconActivity,
	iconAlert,
	iconAttach,
	iconCalendar,
	iconChart,
	iconBot,
	iconCascade,
	iconCheck,
	iconChevron,
	iconClick,
	iconClock,
	iconComment,
	iconCompose,
	iconConsole,
	iconDown,
	iconDock,
	iconEdit,
	iconEntry,
	iconFilter,
	iconFollow,
	iconForward,
	iconGrip,
	iconHistory,
	iconHome,
	iconInbox,
	iconKeyboard,
	iconLayers,
	iconList,
	iconMap,
	iconMarkdown,
	iconMinimize,
	iconMore,
	iconNumbers,
	iconPin,
	iconPip,
	iconRunbooks,
	iconRename,
	iconScreen,
	iconScroll,
	iconSearch,
	iconSend,
	iconServer,
	iconSettings,
	iconShapes,
	iconSlash,
	iconSpinner,
	iconStatusInfo,
	iconStatusSuccess,
	iconSwatches,
	iconTabs,
	iconTag,
	iconText,
	iconTextbox,
	iconTile,
	iconTopology,
	iconUpdown,
	iconUser,
	iconWindow,
	type IconData
} from '#lib/icons/index.js';

/** Routes that serve markdown or text, not gallery pages. */
type Endpoint = '/llms.txt' | '/tokens.md';

/** Pages that end-to-end tests open, not gallery pages. */
type Harness = `/harness/${string}`;

/** Static routes only: `href` cannot fill in a `[param]`. */
type PageId = Exclude<RouteId, Endpoint | Harness | `${string}[${string}`>;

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
	'/attachments': { label: 'Attachments', icon: iconAttach },
	'/avatar': { label: 'Avatar', icon: iconUser },
	'/badge': { label: 'Badge', icon: iconTag },
	'/breadcrumb': { label: 'Breadcrumb', icon: iconChevron },
	'/button': { label: 'Button', icon: iconClick },
	'/calendar': { label: 'Calendar', icon: iconCalendar },
	'/callout': { label: 'Callout', icon: iconStatusInfo },
	'/card': { label: 'Card', icon: iconSettings },
	'/checkbox': { label: 'Checkbox', icon: iconCheck },
	'/code-input': { label: 'CodeInput', icon: iconEntry },
	'/collapsible': { label: 'Collapsible', icon: iconUpdown },
	'/combobox': { label: 'Combobox', icon: iconSearch },
	'/command-palette': { label: 'CommandPalette', icon: iconKeyboard },
	'/composer': { label: 'Composer', icon: iconCompose },
	'/context-menu': { label: 'ContextMenu', icon: iconMore },
	'/count-badge': { label: 'CountBadge', icon: iconActivity },
	'/date-picker': { label: 'DatePicker', icon: iconCalendar },
	'/dialog': { label: 'Dialog', icon: iconWindow },
	'/dropdown-menu': { label: 'DropdownMenu', icon: iconList },
	'/editable-text': { label: 'EditableText', icon: iconEdit },
	'/empty-state': { label: 'EmptyState', icon: iconInbox },
	'/field': { label: 'Field', icon: iconTextbox },
	'/format': { label: 'Format', icon: iconNumbers },
	'/hotkeys': { label: 'Hotkeys', icon: iconSlash },
	'/hover-card': { label: 'HoverCard', icon: iconStatusInfo },
	'/icons': { label: 'Icons', icon: iconShapes },
	'/input': { label: 'Input', icon: iconRename },
	'/kbd': { label: 'Kbd', icon: iconKeyboard },
	'/list-row': { label: 'ListRow', icon: iconList },
	'/marker': { label: 'Marker', icon: iconHistory },
	'/message': { label: 'Message', icon: iconSend },
	'/message-scroller': { label: 'MessageScroller', icon: iconFollow },
	'/meter': { label: 'Meter', icon: iconChart },
	'/nav-tabs': { label: 'NavTabs', icon: iconMap },
	'/page-header': { label: 'PageHeader', icon: iconScreen },
	'/pager': { label: 'Pager', icon: iconForward },
	'/popover': { label: 'Popover', icon: iconPip },
	'/prose': { label: 'Prose', icon: iconMarkdown },
	'/question': { label: 'Question', icon: iconRunbooks },
	'/radio-group': { label: 'RadioGroup', icon: iconStatusSuccess },
	'/reasoning': { label: 'Reasoning', icon: iconBot },
	'/resizable': { label: 'Resizable', icon: iconTile },
	'/scroll-area': { label: 'ScrollArea', icon: iconScroll },
	'/select': { label: 'Select', icon: iconDown },
	'/separator': { label: 'Separator', icon: iconMinimize },
	'/sidebar': { label: 'Sidebar', icon: iconDock },
	'/skeleton': { label: 'Skeleton', icon: iconLayers },
	'/sortable-list': { label: 'SortableList', icon: iconGrip },
	'/spinner': { label: 'Spinner', icon: iconSpinner },
	'/switch': { label: 'Switch', icon: iconSettings },
	'/table': { label: 'Table', icon: iconServer },
	'/tabs': { label: 'Tabs', icon: iconTabs },
	'/tag-input': { label: 'TagInput', icon: iconTag },
	'/textarea': { label: 'Textarea', icon: iconText },
	'/time-field': { label: 'TimeField', icon: iconClock },
	'/toast': { label: 'Toast', icon: iconCascade },
	'/toggle': { label: 'Toggle', icon: iconPin },
	'/toggle-group': { label: 'ToggleGroup', icon: iconFilter },
	'/tokens': { label: 'Tokens', icon: iconSwatches },
	'/tool-call': { label: 'ToolCall', icon: iconConsole },
	'/tooltip': { label: 'Tooltip', icon: iconComment },
	'/tree': { label: 'Tree', icon: iconTopology }
};

const isPageId = (id: string): id is PageId => Object.hasOwn(entries, id);

/**
 * The path of a gallery page. TypeScript gives up relating a union of more than 25 routes to the
 * per-route arguments of `resolve`, so the id goes in as those arguments.
 */
export const href = (id: PageId) => resolve(...([id] as Parameters<typeof resolve<PageId>>));

const page = (id: PageId): GalleryPage => ({ id, ...entries[id] });

export const pages: GalleryPage[] = Object.keys(entries).filter(isPageId).map(page);

/** The pages listed before the components. */
export const guides: GalleryPage[] = (['/', '/tokens', '/icons'] as const).map(page);

export const components: GalleryPage[] = pages.filter(
	({ id }) => !guides.some((guide) => guide.id === id)
);
