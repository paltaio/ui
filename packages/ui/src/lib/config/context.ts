import { createContext, type Snippet } from 'svelte';
import type { HotkeySettings, Platform } from '../keys/shortcut.js';
import { defaultMessages, type Messages } from './messages.js';

export type Direction = 'ltr' | 'rtl';

export interface ResolvedConfig {
	/** BCP 47 language tag. */
	readonly locale: string;
	readonly dir: Direction;
	readonly messages: Messages;
	readonly hotkeys: ResolvedHotkeySettings;
	/** Epoch milliseconds that relative times read against. */
	readonly now: number | undefined;
}

export interface ResolvedHotkeySettings {
	/** `undefined` while no `Config` sets it: character keys are on. */
	readonly characterKeys: boolean | undefined;
	readonly remap: Readonly<Record<string, string | false>>;
	/** `undefined` while no `Config` sets it: the platform read from the browser. */
	readonly platform: Platform | undefined;
}

export interface ConfigProps {
	/** BCP 47 language tag. Inherits from the parent `Config`, or `'en'`. */
	locale?: string;
	/** Inherits from the parent `Config`, or `'ltr'`. */
	dir?: Direction;
	/** Merged over the parent `Config` messages, or the English defaults. */
	messages?: Partial<Messages>;
	/** Merged over the parent `Config`: `remap` by id, the others when set. */
	hotkeys?: HotkeySettings;
	/** The current time, which relative times read against. Inherits from the parent `Config`. */
	now?: Date | number;
	children?: Snippet;
}

const defaults: ResolvedConfig = {
	locale: 'en',
	dir: 'ltr',
	messages: defaultMessages,
	hotkeys: { characterKeys: undefined, remap: {}, platform: undefined },
	now: undefined
};

const [getContext, setContext, hasContext] = createContext<ResolvedConfig>();

/**
 * Returns the config of the nearest `Config`, or the defaults when none is mounted.
 * Call it during component initialization and read properties where they are used:
 * they update when `Config` props change.
 */
export function getConfig(): ResolvedConfig {
	return hasContext() ? getContext() : defaults;
}

export { setContext as setConfig };
