import { createContext } from 'svelte';
import type { RadioGroupVariant } from './types.js';

/** What a `RadioGroup.Root` hands to its items. */
export interface RadioGroupContext {
	readonly value: string | undefined;
	/** The value the group started with, which a form reset puts back. */
	readonly initial: string | undefined;
	readonly name: string;
	readonly required: boolean;
	readonly disabled: boolean;
	readonly variant: RadioGroupVariant;
	/** Called when the user checks the radio of `value`. */
	select(value: string): void;
	/** Puts back the value the group started with. */
	reset(): void;
}

const [getContext, setContext] = createContext<RadioGroupContext>();

export { setContext as setRadioGroup };

export function getRadioGroup(component: string): RadioGroupContext {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside RadioGroup.Root`);
	}
}
