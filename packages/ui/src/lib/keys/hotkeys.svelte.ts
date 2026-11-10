import { DEV } from 'esm-env';
import { createContext, untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import { on } from 'svelte/events';
import { getConfig, type ResolvedConfig } from '../config/context.js';
import { tabbables } from '../focus/tabbable.js';
import { isComposing } from './composition.js';
import { detectPlatform, platformOf } from './platform.svelte.js';
import {
	allowedInText,
	fromEditingHost,
	fromTextField,
	isCharacterKey,
	keyShortcuts,
	matchesShortcut,
	resolveShortcut,
	type HotkeyDefinition,
	type ResolvedKeys
} from './shortcut.js';

export interface HotkeyScopeOptions {
	/**
	 * `'focus'`: active while focus is inside the scope's element. `'page'`: active wherever focus
	 * is, outside a modal dialog the element is not in. Read at each keydown.
	 */
	activation?: 'focus' | 'page';
	/** Active only while this returns true. Read at each keydown. */
	when?: () => boolean;
}

export interface HotkeyScope {
	/**
	 * Attachment for the region's element; also callable from an effect as `scope.attach(node)`,
	 * returning its cleanup. The scope does nothing until it is attached.
	 */
	readonly attach: Attachment<HTMLElement>;
}

export interface HotkeyOptions {
	/**
	 * Text fields and editing hosts. By default a text field takes Control or Command shortcuts,
	 * Escape and F-keys, and an editing host Escape and F-keys. `true` adds Control or Command
	 * shortcuts in editing hosts; `false` keeps the binding out of both.
	 */
	inText?: boolean;
	/**
	 * Fires again on the keydowns of a held key. Without it they are prevented and reach no other
	 * shortcut.
	 */
	repeat?: boolean;
	/** Active only while this returns true. Read at each keydown. */
	when?: () => boolean;
}

export interface HotkeyBinding {
	/** The keys in force after the `Config` settings, or `null` while the shortcut is off. */
	readonly keys: ResolvedKeys | null;
	/** For the control the shortcut acts on, such as `'Meta+Enter'`; `undefined` while off. */
	readonly keyshortcuts: string | undefined;
}

type Shortcut = HotkeyDefinition | string | null;
type Handler = (event: KeyboardEvent) => boolean | void;

interface Scope {
	readonly options: HotkeyScopeOptions;
	/** Bigger for a scope attached later. */
	order: number;
	element: HTMLElement | null;
	/** In the order they registered. */
	readonly bindings: Binding[];
}

interface Binding {
	readonly scope: Scope;
	readonly shortcut: () => Shortcut;
	readonly keys: () => ResolvedKeys | null;
	readonly config: ResolvedConfig;
	readonly handler: Handler;
	readonly options: HotkeyOptions | undefined;
	/** Made by a component that is one control; its character keys warn only in a page scope. */
	readonly onFocus: boolean;
}

/** The scope with no element, always active outside a modal dialog. */
const documentScope: Scope = { options: {}, order: 0, element: null, bindings: [] };
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read only by the keydown listener
const attached = new Set<Scope>();
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- read only by the keydown listener
const bindings = new Set<Binding>();
let attachments = 0;
let stopListening: (() => void) | undefined;

const [getScope, setScope, hasScope] = createContext<Scope>();

/** Keys that never fire a shortcut: modifiers alone, and keys that are not done typing. */
const ignored = new Set([
	'Shift',
	'Control',
	'Alt',
	'Meta',
	'AltGraph',
	'CapsLock',
	'Fn',
	'Dead',
	'Process',
	'Unidentified'
]);

/** Whether the node is the container or inside it, through the shadow roots it sits in. */
function within(node: Node, container: Node): boolean {
	for (let current: Node | null = node; current;) {
		if (container.contains(current)) return true;
		const root = current.getRootNode();
		current = root instanceof ShadowRoot ? root.host : null;
	}
	return false;
}

/** The scopes that may take the keydown, in the order they get it. */
function candidates(path: EventTarget[]): Scope[] {
	const modal = path.find(
		(node): node is HTMLDialogElement => node instanceof HTMLDialogElement && node.matches(':modal')
	);
	const inside: [index: number, scope: Scope][] = [];
	const page: Scope[] = [];
	for (const scope of attached) {
		const element = scope.element;
		if (!element || (modal && !within(element, modal))) continue;
		const index = path.indexOf(element);
		if (index < 0 && scope.options.activation !== 'page') continue;
		if (scope.options.when && !scope.options.when()) continue;
		if (index < 0) page.push(scope);
		else inside.push([index, scope]);
	}
	inside.sort(([a, first], [b, second]) => a - b || second.order - first.order);
	page.sort((first, second) => second.order - first.order);
	return [...inside.map(([, scope]) => scope), ...page, ...(modal ? [] : [documentScope])];
}

function dispatch(event: KeyboardEvent) {
	if (event.defaultPrevented || isComposing(event) || ignored.has(event.key)) return;
	const where = fromTextField(event) ? 'field' : fromEditingHost(event) ? 'host' : undefined;
	for (const scope of candidates(event.composedPath())) {
		for (const binding of [...scope.bindings].reverse()) {
			const { options } = binding;
			const keys = binding.keys();
			if (!keys || !matchesShortcut(event, keys)) continue;
			if (where && !allowedInText(keys, where, options?.inText)) continue;
			if (options?.when && !options.when()) continue;
			// A repeat of a held key stops at the first binding that matches it, unless that
			// binding sets `repeat`.
			if (event.repeat && !options?.repeat) {
				event.preventDefault();
				return;
			}
			if (DEV) warnCharacterKey(binding, keys);
			if (binding.handler(event) === false) continue;
			event.preventDefault();
			return;
		}
	}
}

const copyFlag = Symbol.for('palta.hotkeys');
const copyToken = {};
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- development warnings, never rendered
const warnedCharacterKeys = new Set<string>();

const nameOf = (shortcut: Shortcut) =>
	typeof shortcut === 'string' ? shortcut : (shortcut?.id ?? '');

/** WCAG 2.1.4: a character key that acts beyond one focused control needs a user setting. */
function warnCharacterKey(binding: Binding, keys: ResolvedKeys) {
	const shortcut = binding.shortcut();
	const name = nameOf(shortcut);
	if (!isCharacterKey(keys) || warnedCharacterKeys.has(name)) return;
	const { scope, config } = binding;
	const page = scope.options.activation === 'page';
	if (binding.onFocus && !page) return;
	const settings = config.hotkeys;
	const remapped = typeof shortcut === 'object' && shortcut && Object.hasOwn(settings.remap, name);
	if (settings.characterKeys !== undefined || remapped) return;
	const where =
		scope === documentScope
			? 'the document scope'
			: page
				? 'a page scope'
				: scope.element && tabbables(scope.element).length > 1
					? 'a focus scope with more than one control'
					: undefined;
	if (!where) return;
	warnedCharacterKeys.add(name);
	console.warn(
		`hotkey: "${name}" is a character key shortcut in ${where}. Give users a setting that turns character keys off or remaps them, and pass it to Config hotkeys (WCAG 2.1.4).`
	);
}

function register(binding: Binding) {
	if (DEV) checkRegistration(binding);
	binding.scope.bindings.push(binding);
	bindings.add(binding);
	if (bindings.size === 1) stopListening = on(window, 'keydown', dispatch);
}

function unregister(binding: Binding) {
	const list = binding.scope.bindings;
	list.splice(list.indexOf(binding), 1);
	bindings.delete(binding);
	if (bindings.size > 0) return;
	stopListening?.();
	stopListening = undefined;
	if (DEV && Reflect.get(window, copyFlag) === copyToken) Reflect.deleteProperty(window, copyFlag);
}

const keysOf = (keys: ResolvedKeys) => keyShortcuts(keys, 'other');

function checkRegistration(binding: Binding) {
	if (bindings.size === 0) {
		if (Reflect.has(window, copyFlag)) {
			console.warn(
				'hotkey: another copy of @paltaio/ui has shortcuts on this page. Each copy listens on its own, so precedence between their scopes follows the order their listeners were added.'
			);
		} else {
			Reflect.set(window, copyFlag, copyToken);
		}
	}
	const shortcut = binding.shortcut();
	if (typeof shortcut === 'object' && shortcut) {
		for (const other of bindings) {
			const theirs = other.shortcut();
			if (
				typeof theirs === 'object' &&
				theirs?.id === shortcut.id &&
				theirs.keys !== shortcut.keys
			) {
				console.warn(
					`hotkey: the id "${shortcut.id}" is bound with "${theirs.keys}" and with "${shortcut.keys}"; ids are unique in an app.`
				);
				break;
			}
		}
	}
	const keys = binding.keys();
	if (keys && binding.scope.bindings.some((other) => sameKeys(other.keys(), keys))) {
		console.warn(
			`hotkey: two bindings in one scope take ${keysOf(keys)}; the one bound later is tried first.`
		);
	}
}

const sameKeys = (a: ResolvedKeys | null, b: ResolvedKeys) => a !== null && keysOf(a) === keysOf(b);

/**
 * The keys in force for a shortcut under the `Config` at this place, for showing it. Call during
 * component initialization.
 */
export function hotkeyKeys(
	shortcut: () => Shortcut,
	config: ResolvedConfig = getConfig()
): HotkeyBinding & { readonly problem: string | undefined } {
	const resolved = $derived(
		resolveShortcut(shortcut(), config.hotkeys, platformOf(config) ?? 'other')
	);
	const keyshortcuts = $derived(
		resolved.keys ? keyShortcuts(resolved.keys, platformOf(config)) : undefined
	);
	$effect(() => {
		if (config.hotkeys.platform === undefined) untrack(detectPlatform);
	});
	return {
		get keys() {
			return resolved.keys;
		},
		get keyshortcuts() {
			return keyshortcuts;
		},
		get problem() {
			return resolved.problem;
		}
	};
}

/**
 * `hotkey` with the shortcut read through a function, so a component can follow a prop. `onFocus`
 * marks bindings of a component that is one control.
 */
export function bindHotkey(
	shortcut: () => Shortcut,
	handler: Handler,
	options?: HotkeyOptions,
	onFocus = false
): HotkeyBinding {
	const scope = hasScope() ? getScope() : documentScope;
	const config = getConfig();
	const shown = hotkeyKeys(shortcut, config);
	const binding: Binding = {
		scope,
		shortcut,
		keys: () => shown.keys,
		config,
		handler,
		options,
		onFocus
	};
	$effect(() =>
		untrack(() => {
			register(binding);
			return () => unregister(binding);
		})
	);
	if (DEV) {
		$effect(() => {
			if (shown.problem) console.warn(`hotkey: ${shown.problem}`);
			const keys = shown.keys;
			if (options?.inText && keys && !allowedInText(keys, 'field', undefined)) {
				console.warn(
					`hotkey: "${nameOf(untrack(shortcut))}" sets inText, which reaches only Escape, F-keys and shortcuts with Control or Command; on Apple platforms Control with a letter does not count.`
				);
			}
		});
	}
	return {
		get keys() {
			return shown.keys;
		},
		get keyshortcuts() {
			return shown.keyshortcuts;
		}
	};
}

/**
 * Call during component initialization. Creates a scope and makes it the nearest one for the rest
 * of this component and its children, so a `hotkey()` called after it binds in it.
 */
export function hotkeyScope(options: HotkeyScopeOptions = {}): HotkeyScope {
	const scope: Scope = { options, order: 0, element: null, bindings: [] };
	setScope(scope);
	return {
		attach(node) {
			if (node.ownerDocument !== document) {
				if (DEV) {
					console.warn(
						'hotkeyScope: the element is in another document, such as an iframe, where shortcuts do not reach; the scope stays inactive.'
					);
				}
				return;
			}
			scope.element = node;
			scope.order = ++attachments;
			attached.add(scope);
			// An outroing branch keeps its attachment until the outro ends, so this cleanup can run
			// after the same scope attached to the next element.
			return () => {
				if (scope.element !== node) return;
				attached.delete(scope);
				scope.element = null;
			};
		}
	};
}

/**
 * Call during component initialization. Binds the shortcut in the nearest scope, or in the
 * document scope when there is none, for the life of the component, with the `Config` at this
 * place. The handler returns `false` to let the key go on to the next shortcut; otherwise the
 * keydown is prevented.
 */
export function hotkey(
	shortcut: HotkeyDefinition | string,
	handler: Handler,
	options?: HotkeyOptions
): HotkeyBinding {
	return bindHotkey(() => shortcut, handler, options);
}
