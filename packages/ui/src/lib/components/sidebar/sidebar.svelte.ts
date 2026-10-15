import { createContext } from 'svelte';

export interface SidebarRootOptions {
	readonly open: boolean;
	setOpen(open: boolean): void;
	readonly sheetOpen: boolean;
	setSheetOpen(open: boolean): void;
	/** The shortcut in `aria-keyshortcuts` syntax, while one is set. */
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

export interface Shortcut {
	/** The key as `KeyboardEvent.key` names it, in lower case for a single character. */
	key: string;
	/** Control or Meta, whichever the keyboard has. */
	mod: boolean;
	ctrl: boolean;
	meta: boolean;
	alt: boolean;
	shift: boolean;
}

const modifiers = ['mod', 'ctrl', 'meta', 'alt', 'shift'] as const;
type Modifier = (typeof modifiers)[number];
const isModifier = (part: string): part is Modifier =>
	modifiers.some((modifier) => modifier === part);

/** Keys with a name, keyed by the name in lower case. */
const named = new Map(
	[
		'ArrowDown',
		'ArrowLeft',
		'ArrowRight',
		'ArrowUp',
		'Backspace',
		'Delete',
		'End',
		'Enter',
		'Escape',
		'Home',
		'Insert',
		'PageDown',
		'PageUp',
		'Tab',
		...Array.from({ length: 12 }, (_, index) => `F${index + 1}`)
	].map((name) => [name.toLowerCase(), name])
);

/**
 * Reads a shortcut such as `mod+b`, `alt+shift+s`, or `mod+arrowleft`: modifiers, then one
 * character or key name, joined by `+`, in any case. Returns the parts it does not know when there
 * are any.
 */
export function parseShortcut(value: string): Shortcut | { unknown: string[] } {
	const parts = value.toLowerCase().split('+');
	const last = parts.pop() ?? '';
	const key = last.length === 1 ? last : named.get(last);
	const unknown = parts.filter((part) => !isModifier(part));
	if (key === undefined) unknown.push(last || value);
	if (key === undefined || unknown.length > 0) return { unknown };
	const has = (modifier: Modifier) => parts.includes(modifier);
	return {
		key,
		mod: has('mod'),
		ctrl: has('ctrl'),
		meta: has('meta'),
		alt: has('alt'),
		shift: has('shift')
	};
}

export function matchesShortcut(event: KeyboardEvent, shortcut: Shortcut): boolean {
	const key = shortcut.key.length === 1 ? event.key.toLowerCase() : event.key;
	// Shift, and Alt on macOS, type another character, so a letter or digit falls back to the
	// physical key.
	const code = /^[a-z0-9]$/.test(shortcut.key)
		? `${/\d/.test(shortcut.key) ? 'Digit' : 'Key'}${shortcut.key.toUpperCase()}`
		: undefined;
	const physical = (event.altKey || event.shiftKey) && event.code === code;
	if (key !== shortcut.key && !physical) return false;
	if (shortcut.mod ? !event.ctrlKey && !event.metaKey : event.ctrlKey !== shortcut.ctrl) {
		return false;
	}
	if (!shortcut.mod && event.metaKey !== shortcut.meta) return false;
	return event.altKey === shortcut.alt && event.shiftKey === shortcut.shift;
}

/** The shortcut in `aria-keyshortcuts` syntax. `mod` lists the Control and the Meta form. */
export function keyShortcuts(shortcut: Shortcut): string {
	const key = shortcut.key.length === 1 ? shortcut.key.toUpperCase() : shortcut.key;
	const form = (mod: string | undefined) =>
		[
			mod,
			shortcut.ctrl && 'Control',
			shortcut.meta && 'Meta',
			shortcut.alt && 'Alt',
			shortcut.shift && 'Shift',
			key
		]
			.filter(Boolean)
			.join('+');
	return shortcut.mod ? `${form('Control')} ${form('Meta')}` : form(undefined);
}

const nonText = new Set([
	'button',
	'checkbox',
	'color',
	'file',
	'hidden',
	'image',
	'radio',
	'range',
	'reset',
	'submit'
]);

/** Whether a key event comes from an `<input>` that takes text or a `<textarea>`. */
export function fromTextField(event: KeyboardEvent): boolean {
	const target = event.composedPath()[0];
	if (target instanceof HTMLTextAreaElement) return true;
	return target instanceof HTMLInputElement && !nonText.has(target.type);
}

/** Whether a key event comes from an element edited in place, such as a rich-text editor. */
export function fromEditingHost(event: KeyboardEvent): boolean {
	const target = event.composedPath()[0];
	return target instanceof HTMLElement && target.isContentEditable;
}

/**
 * Whether the event holds the platform's own shortcut key and not the other one: Command on Apple
 * platforms, where Control with a letter edits text, and Control elsewhere.
 */
export function holdsPlatformModifier(event: KeyboardEvent): boolean {
	const apple = /^(Mac|iPhone|iPad|iPod)/.test(navigator.platform);
	return apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}
