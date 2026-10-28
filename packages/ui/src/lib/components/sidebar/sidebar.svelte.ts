import { createContext } from 'svelte';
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
	readonly #options: SidebarRootOptions;

	/** Whether the panel element is in the DOM, so the trigger only points at one that exists. */
	panelMounted: boolean = $state(false);

	constructor(options: SidebarRootOptions, id: string) {
		this.#options = options;
		this.panelId = `${id}-panel`;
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

const [getRootContext, setRootContext] = createContext<SidebarRootState>();

export { setRootContext as setSidebarRoot };

export function getSidebarRoot(component: string): SidebarRootState {
	try {
		return getRootContext();
	} catch {
		throw new Error(`${component} must be inside Sidebar.Root`);
	}
}
