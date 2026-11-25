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
	/**
	 * Epoch milliseconds, `NaN` for a `now` that is not a valid time, or `undefined` while no `Config`
	 * sets it.
	 */
	readonly now: number | undefined;
	/** `undefined` while no `Config` sets it: each Field shows the marks of its own props. */
	readonly fieldMarks: 'required' | 'optional' | undefined;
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
	/**
	 * The current time. Relative times, spans with no end and day labels read against it, calendars
	 * and date pickers take today from it, and `DateRangePicker` checks a custom range with no end
	 * day against it. Calendars and date pickers read the clock with no `now`, or for a `now` whose
	 * day in the browser's time zone (UTC on the server) is not in the years 0001 to 9999. Inherits
	 * from the parent `Config`.
	 */
	now?: Date | number;
	/**
	 * Which Fields show a mark: `'required'` puts an asterisk after the label of required Fields,
	 * `'optional'` ends the label of the others with the `optional` message. Unset, each Field shows
	 * the marks of its own `required` and `optional`. Inherits from the parent `Config`.
	 */
	fieldMarks?: 'required' | 'optional';
	children?: Snippet;
}

const defaults: ResolvedConfig = {
	locale: 'en',
	dir: 'ltr',
	messages: defaultMessages,
	hotkeys: { characterKeys: undefined, remap: {}, platform: undefined },
	now: undefined,
	fieldMarks: undefined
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
