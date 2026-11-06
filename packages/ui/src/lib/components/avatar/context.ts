import { createContext } from 'svelte';
import type { AvatarSize, AvatarVariant } from './types.js';

/** What an `AvatarGroup` hands to the avatars inside it. */
export interface AvatarDefaults {
	readonly size: AvatarSize;
	readonly variant: AvatarVariant;
}

const [getContext, setContext, hasContext] = createContext<AvatarDefaults>();

/** The defaults of the nearest `AvatarGroup`, if any. Call it during component initialization. */
export function getAvatarDefaults(): AvatarDefaults | undefined {
	return hasContext() ? getContext() : undefined;
}

export { setContext as setAvatarDefaults };
