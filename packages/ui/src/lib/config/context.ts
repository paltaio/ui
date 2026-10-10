import { createContext, type Snippet } from 'svelte';
import { defaultMessages, type Messages } from './messages.js';

export type Direction = 'ltr' | 'rtl';

export interface ResolvedConfig {
	/** BCP 47 language tag. */
	readonly locale: string;
	readonly dir: Direction;
	readonly messages: Messages;
}

export interface ConfigProps {
	/** BCP 47 language tag. Inherits from the parent `Config`, or `'en'`. */
	locale?: string;
	/** Inherits from the parent `Config`, or `'ltr'`. */
	dir?: Direction;
	/** Merged over the parent `Config` messages, or the English defaults. */
	messages?: Partial<Messages>;
	children?: Snippet;
}

const defaults: ResolvedConfig = { locale: 'en', dir: 'ltr', messages: defaultMessages };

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
