import { createContext } from 'svelte';

/** The label that names a `Composer.Group`. */
export class GroupState {
	labelId: string | undefined = $state();
}

const [getContext, setContext, hasContext] = createContext<GroupState>();

export { setContext as setGroup };

export function getGroup(): GroupState | undefined {
	return hasContext() ? getContext() : undefined;
}
