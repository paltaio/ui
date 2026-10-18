import { createContext } from 'svelte';

export interface ReasoningRootState {
	readonly streaming: boolean;
	readonly duration: number | undefined;
	/** The content element, while it is mounted. */
	content: HTMLElement | null;
}

const [getContext, setContext] = createContext<ReasoningRootState>();

export { setContext as setReasoningRoot };

export function getReasoningRoot(component: string): ReasoningRootState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside Reasoning.Root`);
	}
}
