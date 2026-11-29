import { DEV } from 'esm-env';
import type { Messages } from '../config/messages.js';

/** Which modifier `mod` is: Command on Apple platforms, Control elsewhere. */
export type Platform = 'apple' | 'other';

/** A shortcut as data: safe at module scope and on the server. */
export interface HotkeyDefinition {
	/** Unique in the app; the key for remapping and for a help list. */
	readonly id: string;
	/** The default keys, such as `'mod+enter'`, `'escape'`, `'1'` or `` '`' ``. */
	readonly keys: string;
	/** What it does, for a help list or a settings screen. */
	readonly label?: string;
}

/** Settings for every shortcut inside a `Config`. */
export interface HotkeySettings {
	/** `false` turns off every shortcut that is a single character, with or without Shift. */
	characterKeys?: boolean;
	/** New keys per definition id; `false` turns that shortcut off. */
	remap?: Readonly<Record<string, string | false>>;
	/** Which modifier `mod` is, in place of the one read from the browser. */
	platform?: Platform;
}

/** A shortcut read into its parts. */
export interface ResolvedKeys {
	/** The key as `KeyboardEvent.key` names it, in lower case for a single character. */
	readonly key: string;
	/** Control or Command: the platform's key in text fields, either one elsewhere. */
	readonly mod: boolean;
	readonly ctrl: boolean;
	readonly meta: boolean;
	readonly alt: boolean;
	readonly shift: boolean;
	/** The platform `mod` stands for in text fields. `'other'` when absent. */
	readonly platform?: Platform;
}

const modifiers = ['mod', 'ctrl', 'meta', 'alt', 'shift'] as const;
type Modifier = (typeof modifiers)[number];
const isModifier = (part: string): part is Modifier =>
	modifiers.some((modifier) => modifier === part);

/** Keys with a name, keyed by the name in lower case. */
const named = new Map([
	...[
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
	].map((name) => [name.toLowerCase(), name] as const),
	['space', ' '],
	['plus', '+']
]);

/** Whether the key is a letter, which Shift turns into another letter. */
const isLetter = (key: string) => key.length === 1 && key.toLowerCase() !== key.toUpperCase();
const isFunctionKey = (key: string) => /^F\d+$/.test(key);

/**
 * Reads a shortcut such as `mod+b`, `alt+shift+s`, `mod+arrowleft` or `?`: modifiers, then one
 * character or key name, joined by `+`, in any case. Returns what is wrong when it cannot.
 */
export function parseShortcut(value: string): ResolvedKeys | { error: string } {
	const parts = value.toLowerCase().split('+');
	const last = parts.pop() ?? '';
	if (parts.includes('')) {
		return {
			error: `"${value}" has a "+" with nothing before it; write the + key as "plus", such as "mod+plus"`
		};
	}
	const key = named.get(last) ?? (last.length === 1 ? last : undefined);
	const unknown = parts.filter((part) => !isModifier(part));
	if (key === undefined && last !== '' && !isModifier(last)) unknown.push(last);
	if (unknown.length > 0) {
		return {
			error: `"${value}" has parts it does not know (${unknown.join(', ')}); use modifiers mod, ctrl, meta, alt, shift and one key, such as "mod+b"`
		};
	}
	if (key === undefined) {
		return {
			error: `"${value}" has no key; end it with one character or key name, such as "mod+b"`
		};
	}
	const has = (modifier: Modifier) => parts.includes(modifier);
	if (has('shift') && key.length === 1 && !isLetter(key) && key !== ' ') {
		return {
			error: `"${value}" holds shift with "${key}"; write the character Shift types, such as "?" in place of "shift+/"`
		};
	}
	return {
		key,
		mod: has('mod'),
		ctrl: has('ctrl'),
		meta: has('meta'),
		alt: has('alt'),
		shift: has('shift')
	};
}

/**
 * Tests for shortcuts the browser or system keeps, or people rely on, and the reason
 * defineHotkey gives.
 */
const conflicts: [test: (keys: ResolvedKeys) => boolean, reason: string][] = [
	[
		(keys) =>
			commandOrControl(keys) &&
			!keys.alt &&
			(['w', 't', 'n', 'Tab'].includes(keys.key) ||
				(!keys.shift && ['q', 'PageUp', 'PageDown', 'F4'].includes(keys.key))),
		'the browser keeps it for its tabs and windows'
	],
	[
		(keys) => keys.alt && !commandOrControl(keys) && keys.key === 'F4',
		'the system keeps it to close the window'
	],
	[
		(keys) =>
			commandOrControl(keys) &&
			!keys.shift &&
			!keys.alt &&
			'cvxzaflprsd'.includes(keys.key) &&
			keys.key.length === 1,
		'people use it to edit, find, print or save, or to reload, bookmark or reach the address bar'
	],
	[
		(keys) =>
			(keys.mod || keys.meta) &&
			!keys.alt &&
			(/^[1-9]$/.test(keys.key) || ['h', 'm', ' ', 'Tab', '`'].includes(keys.key)),
		'on Apple platforms the system or the browser uses Command with it to switch tabs, windows or apps, hide, minimize or open search'
	]
];

function commandOrControl(keys: ResolvedKeys) {
	return keys.mod || keys.ctrl || keys.meta;
}

/** Checks the definition in development and returns a frozen copy of it. */
export function defineHotkey(definition: HotkeyDefinition): HotkeyDefinition {
	if (DEV) {
		const parsed = parseShortcut(definition.keys);
		if ('error' in parsed) {
			console.warn(`defineHotkey: ${parsed.error}`);
		} else {
			for (const [test, reason] of conflicts) {
				if (test(parsed)) console.warn(`defineHotkey: "${definition.keys}" conflicts: ${reason}`);
			}
		}
	}
	return Object.freeze({ ...definition });
}

/** Whether the shortcut is a single character with no modifier but Shift, as WCAG 2.1.4 counts. */
export function isCharacterKey(keys: ResolvedKeys): boolean {
	return keys.key.length === 1 && keys.key !== ' ' && !commandOrControl(keys) && !keys.alt;
}

/**
 * The keys in force for a shortcut under these settings: the remap of its id, or its own keys;
 * `null` while it is off. `problem` says what did not parse, for a string or a remap.
 */
export function resolveShortcut(
	shortcut: HotkeyDefinition | string | null,
	settings: HotkeySettings,
	platform: Platform
): { keys: ResolvedKeys | null; problem?: string } {
	if (shortcut === null) return { keys: null };
	const own = typeof shortcut === 'string' ? shortcut : shortcut.keys;
	const id = typeof shortcut === 'string' ? undefined : shortcut.id;
	const remap =
		id === undefined || !settings.remap || !Object.hasOwn(settings.remap, id)
			? undefined
			: settings.remap[id];
	if (remap === false) return { keys: null };
	let problem: string | undefined;
	let parsed = parseShortcut(remap ?? own);
	if ('error' in parsed && remap !== undefined) {
		problem = `the remap of "${id}" keeps its default keys: ${parsed.error}`;
		parsed = parseShortcut(own);
	}
	// A definition that does not parse has warned from `defineHotkey` already.
	if ('error' in parsed) {
		return {
			keys: null,
			problem: problem ?? (typeof shortcut === 'string' ? parsed.error : undefined)
		};
	}
	if (settings.characterKeys === false && isCharacterKey(parsed)) return { keys: null, problem };
	return { keys: { ...parsed, platform }, problem };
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

/** Whether an element takes typed text: a text `<input>`, a `<textarea>` or an editing host. */
export function takesText(element: Element): boolean {
	if (element instanceof HTMLInputElement) return !nonText.has(element.type);
	return (
		element instanceof HTMLTextAreaElement ||
		(element instanceof HTMLElement && element.isContentEditable)
	);
}

/** Whether a key event comes from an `<input>` that takes text, a `<textarea>` or a `<select>`. */
export function fromTextField(event: Event): boolean {
	const target = event.composedPath()[0];
	if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
	return target instanceof HTMLInputElement && !nonText.has(target.type);
}

/** Whether a key event comes from an element edited in place, such as a rich-text editor. */
export function fromEditingHost(event: Event): boolean {
	const target = event.composedPath()[0];
	return target instanceof HTMLElement && target.isContentEditable;
}

/** Whether the keydown types the key, or presses the key that types it on a US layout. */
function keyMatches(event: KeyboardEvent, key: string): boolean {
	if (key.length !== 1) return event.key === key;
	if (event.key.toLowerCase() === key) return true;
	// A layout that types no ASCII letter or digit there, such as Cyrillic, or Option on macOS
	// typing another character, still has the key in the same place.
	if (!/^[a-z0-9]$/.test(key) || /^[a-zA-Z0-9]$/.test(event.key)) return false;
	return event.code === (/\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`);
}

/**
 * Whether the keydown matches the keys as the listener would match them; false when `keys` is
 * null. In a text field or an editing host `mod` matches only the platform's key, so Control+K
 * keeps moving the caret in macOS text fields.
 */
export function matchesShortcut(event: KeyboardEvent, keys: ResolvedKeys | null): boolean {
	if (!keys || !keyMatches(event, keys.key)) return false;
	// Windows reports AltGr, which types characters such as @ on a German layout, as Control+Alt.
	if ((keys.ctrl || keys.alt) && event.getModifierState('AltGraph')) return false;
	if (event.altKey !== keys.alt) return false;
	// The character says whether Shift was needed for anything but a letter.
	const shiftCounts = keys.key.length !== 1 || keys.key === ' ' || isLetter(keys.key);
	if (shiftCounts && event.shiftKey !== keys.shift) return false;
	if (!keys.mod) return event.ctrlKey === keys.ctrl && event.metaKey === keys.meta;
	const platformKey = fromTextField(event) || fromEditingHost(event);
	const forms: [ctrl: boolean, meta: boolean][] = platformKey
		? [keys.platform === 'apple' ? [keys.ctrl, true] : [true, keys.meta]]
		: [
				[true, keys.meta],
				[keys.ctrl, true]
			];
	return forms.some(([ctrl, meta]) => event.ctrlKey === ctrl && event.metaKey === meta);
}

/**
 * Whether a shortcut may fire from a text field (`'field'`) or an editing host (`'host'`): Escape
 * and F-keys, and shortcuts that hold Control or Command; in an editing host those only with
 * `inText: true`. On Apple platforms Control with a letter edits text, so it does not count.
 */
export function allowedInText(
	keys: ResolvedKeys,
	where: 'field' | 'host',
	inText: boolean | undefined
): boolean {
	if (inText === false) return false;
	if (keys.key === 'Escape' || isFunctionKey(keys.key)) return true;
	if (where === 'host' && inText !== true) return false;
	return holdsCommandOrControl(keys);
}

/** Whether the shortcut holds Control or Command in a way that keeps it out of typing. */
export function holdsCommandOrControl(keys: ResolvedKeys): boolean {
	if (keys.mod || keys.meta) return true;
	return keys.ctrl && !(keys.platform === 'apple' && isLetter(keys.key));
}

/**
 * The shortcut in `aria-keyshortcuts` syntax. With no platform, `mod` lists the Control and the
 * Command form.
 */
export function keyShortcuts(keys: ResolvedKeys, platform: Platform | undefined): string {
	const key =
		keys.key === ' ' ? 'Space' : keys.key.length === 1 ? keys.key.toUpperCase() : keys.key;
	const form = (ctrl: boolean, meta: boolean) =>
		[ctrl && 'Control', meta && 'Meta', keys.alt && 'Alt', keys.shift && 'Shift', key]
			.filter(Boolean)
			.join('+');
	if (!keys.mod) return form(keys.ctrl, keys.meta);
	const control = form(true, keys.meta);
	const command = form(keys.ctrl, true);
	if (platform === 'apple') return command;
	if (platform === 'other') return control;
	return `${control} ${command}`;
}

const appleKeys: Record<string, string> = {
	Enter: '↩',
	Backspace: '⌫',
	Delete: '⌦',
	Tab: '⇥'
};

const arrows: Record<string, string> = {
	ArrowUp: '↑',
	ArrowDown: '↓',
	ArrowLeft: '←',
	ArrowRight: '→'
};

const keyMessages: Record<string, keyof Messages> = {
	Enter: 'keyEnter',
	Escape: 'keyEscape',
	' ': 'keySpace',
	Tab: 'keyTab',
	Backspace: 'keyBackspace',
	Delete: 'keyDelete',
	PageUp: 'keyPageUp',
	PageDown: 'keyPageDown',
	Home: 'keyHome',
	End: 'keyEnd',
	Insert: 'keyInsert'
};

/** Marks that sit at the top of the line, which read as an empty cap at their own place. */
const highMarks = new Set(['`', "'", '"', '^', '*']);

/** One key cap: its text, and whether that text is a single mark that sits at the top. */
export interface KeyCap {
	readonly text: string;
	readonly high: boolean;
}

/**
 * The key caps that show the keys: on Apple platforms one cap of symbols in the order Control,
 * Option, Shift, Command, then the key; elsewhere one cap per key, Ctrl, Alt, Shift, Meta, key.
 */
export function keyCaps(keys: ResolvedKeys, messages: Messages): KeyCap[] {
	return capTexts(keys, messages).map((text) => ({ text, high: highMarks.has(text) }));
}

function capTexts(keys: ResolvedKeys, messages: Messages): string[] {
	const apple = keys.platform === 'apple';
	const ctrl = keys.ctrl || (keys.mod && !apple);
	const meta = keys.meta || (keys.mod && apple);
	const name =
		arrows[keys.key] ??
		(apple ? appleKeys[keys.key] : undefined) ??
		(keyMessages[keys.key] ? messages[keyMessages[keys.key]] : keys.key.toUpperCase());
	if (apple) {
		return [
			[ctrl && '⌃', keys.alt && '⌥', keys.shift && '⇧', meta && '⌘', name].filter(Boolean).join('')
		];
	}
	return [
		ctrl && messages.keyControl,
		keys.alt && messages.keyAlt,
		keys.shift && messages.keyShift,
		meta && messages.keyMeta,
		name
	].filter((cap): cap is string => typeof cap === 'string');
}
