import { createContext } from 'svelte';
import { on } from 'svelte/events';
import { Roving } from '../../focus/roving.svelte.js';
import { isComposing } from '../../keys/composition.js';
import type { HotkeyDefinition } from '../../keys/shortcut.js';

export interface SidebarRootOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly sheetOpen: boolean;
	setSheetOpen(open: boolean): void;
	/** The keys that toggle the panel, or `false`. */
	readonly shortcut: HotkeyDefinition | string | false;
	/** The shortcut in `aria-keyshortcuts` syntax, while one is in force. */
	readonly keyShortcuts: string | undefined;
	/** Whether the viewport is narrower than the breakpoint, so the panel is a sheet. */
	readonly sheet: boolean;
}

/** The state shared by the parts of one `Sidebar`. */
export class SidebarRootState {
	readonly panelId: string;
	/** The id `Sidebar.Inset` takes when it is given none. */
	readonly insetId: string;
	readonly #options: SidebarRootOptions;

	/** Whether the panel element is in the DOM, so the trigger only points at one that exists. */
	panelMounted: boolean = $state(false);

	/** The `Sidebar.Inset` element, where `Sidebar.SkipLink` looks for the page's `<main>`. */
	insetNode: HTMLElement | null = null;

	/** Reads the id of `Sidebar.Inset`, once the inset has set it. */
	#insetIdOf: (() => string) | null = $state.raw(null);

	constructor(options: SidebarRootOptions, id: string) {
		this.#options = options;
		this.panelId = `${id}-panel`;
		this.insetId = `${id}-inset`;
	}

	/**
	 * The inset's id, its own or `insetId`, which the skip link's `href` points at. A server render
	 * reaches the skip link before the inset, so there it is `insetId`.
	 */
	get insetHref(): string {
		return this.#insetIdOf?.() ?? this.insetId;
	}

	/** Called once by `Sidebar.Inset` with a getter of its id. */
	setInsetId(read: () => string) {
		this.#insetIdOf = read;
	}

	get open() {
		return this.#options.open;
	}

	get sheetOpen() {
		return this.#options.sheetOpen;
	}

	get shortcut() {
		return this.#options.shortcut;
	}

	get keyShortcuts() {
		return this.#options.keyShortcuts;
	}

	get sheet() {
		return this.#options.sheet;
	}

	/** Collapsed to icons beside the page. A sheet always shows the full panel. */
	get collapsed() {
		return !this.sheet && !this.open;
	}

	/** Whether the panel shows in full: expanded beside the page, or an open sheet. */
	get expanded() {
		return this.sheet ? this.sheetOpen : this.open;
	}

	setSheetOpen(open: boolean) {
		this.#options.setSheetOpen(open);
	}

	toggle() {
		if (this.sheet) this.#options.setSheetOpen(!this.sheetOpen);
		else this.#options.setOpen(!this.open);
	}
}

const [getRootContext, setRootContext, hasRootContext] = createContext<SidebarRootState>();

export { setRootContext as setSidebarRoot };

export function getSidebarRoot(component: string): SidebarRootState {
	try {
		return getRootContext();
	} catch {
		throw new Error(`${component} must be inside Sidebar.Root`);
	}
}

/**
 * Roving focus over the rows of a `Sidebar.Menu`. In `Sidebar.Content` the content owns the arrow
 * keys, and the menu keeps only its tab stop.
 */
export function menuRoving(inContent: boolean) {
	return new Roving({
		row: '.palta-sidebar-item',
		target: '.palta-sidebar-button',
		stop: '[data-active]',
		active: inContent ? () => false : undefined
	});
}

const [getMenuContext, setMenuContext, hasMenuContext] = createContext<Roving>();

export { setMenuContext as setSidebarMenu };

/** The roving focus of the `Sidebar.Menu` the calling part is in, if any. */
export function getSidebarMenu(): Roving | undefined {
	return hasMenuContext() ? getMenuContext() : undefined;
}

/**
 * The arrow keys of `Sidebar.Content`: Up, Down, Home and End move through every row and every
 * collapsible group's label in it, in DOM order, across menus and groups. Reads DOM order, never
 * layout.
 */
export class SidebarContentKeys {
	/** The root of the `Sidebar.Content` these keys belong to. */
	readonly root: SidebarRootState;

	constructor(root: SidebarRootState) {
		this.root = root;
	}

	/**
	 * The rows and group labels the arrows reach, in DOM order. A row is the first
	 * `.palta-sidebar-button` anywhere in its item, as `Roving` finds it.
	 */
	#members(body: HTMLElement) {
		const selector = this.root.collapsed
			? '.palta-sidebar-item .palta-sidebar-button'
			: '.palta-sidebar-group-trigger, .palta-sidebar-item .palta-sidebar-button';
		return [...body.querySelectorAll<HTMLElement>(selector)].filter(
			(node) =>
				node.closest('.palta-sidebar-content-body') === body &&
				!node.closest('[data-slot="collapsible-content"][data-state="closed"], [hidden]') &&
				(node.matches('.palta-sidebar-group-trigger') ||
					node.closest('.palta-sidebar-item')?.querySelector('.palta-sidebar-button') === node)
		);
	}

	#keydown(body: HTMLElement, event: KeyboardEvent) {
		if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
		if (isComposing(event)) return;
		const { key } = event;
		if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') return;
		const members = this.#members(body);
		const index = members.indexOf(event.target as HTMLElement);
		if (index < 0) return;
		event.preventDefault();
		let to: HTMLElement | undefined;
		if (key === 'ArrowDown') to = members[index + 1];
		else if (key === 'ArrowUp') to = members[index - 1];
		else if (key === 'Home') to = members[0];
		else to = members.at(-1);
		if (to && to !== members[index]) to.focus();
	}

	/** The listener for the content's body, while it is in the DOM. Returns its cleanup. */
	attach = (body: HTMLElement) => on(body, 'keydown', (event) => this.#keydown(body, event));
}

const [getContentContext, setContentContext, hasContentContext] =
	createContext<SidebarContentKeys>();

export { setContentContext as setSidebarContent };

/**
 * Whether the calling part is inside a `Sidebar.Content` of its own `Sidebar.Root`. A Sidebar
 * nested in another's content is not in it.
 */
export function inSidebarContent(): boolean {
	return hasContentContext() && hasRootContext() && getContentContext().root === getRootContext();
}
