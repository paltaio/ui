import { createContext } from 'svelte';
import type { ToolCallStatus } from './types.js';

export interface ToolCallRootState {
	readonly status: ToolCallStatus;
	/** Id of the trigger's name element, which also names the actions group. */
	readonly nameId: string;
	/** The denial's reason while `status` is `denied` and it is not empty. */
	readonly reason: string | null;
	/** Id of the line that shows `reason`, which describes the trigger. */
	readonly reasonId: string;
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
