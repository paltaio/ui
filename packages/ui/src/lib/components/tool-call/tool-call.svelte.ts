import { createContext } from 'svelte';
import type { ToolCallStatus } from './types.js';

export interface ToolCallRootState {
	readonly status: ToolCallStatus;
	/** Id of the trigger's name element, which also names the actions group. */
	readonly nameId: string;
	/** The trigger element, while it is mounted. */
	trigger: HTMLElement | null;
}

const [getContext, setContext] = createContext<ToolCallRootState>();

export { setContext as setToolCallRoot };

export function getToolCallRoot(component: string): ToolCallRootState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside ToolCall.Root`);
	}
}
