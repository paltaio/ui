import { createContext } from 'svelte';

export type ButtonVariant = 'primary' | 'soft' | 'ghost' | 'danger' | 'danger-soft';
export type ButtonSize = 'sm' | 'md';

/** What a `ButtonGroup` hands to the buttons inside it. */
export interface ButtonDefaults {
	readonly variant: ButtonVariant;
	readonly size: ButtonSize;
}

const [getContext, setContext, hasContext] = createContext<ButtonDefaults>();

/** The defaults of the nearest `ButtonGroup`, if any. Call it during component initialization. */
export function getButtonDefaults(): ButtonDefaults | undefined {
	return hasContext() ? getContext() : undefined;
}

export { setContext as setButtonDefaults };
