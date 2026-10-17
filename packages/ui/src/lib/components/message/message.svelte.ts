import { createContext } from 'svelte';

/** The state shared by the parts of one `Message`. */
export class MessageRootState {
	readonly authorId: string;
	readonly timeId: string;
	readonly #streaming: () => boolean;

	constructor(id: string, streaming: () => boolean) {
		this.authorId = `${id}-author`;
		this.timeId = `${id}-time`;
		this.#streaming = streaming;
	}

	get streaming() {
		return this.#streaming();
	}
}

const [getRootContext, setRootContext, hasRootContext] = createContext<MessageRootState>();

export { setRootContext as setMessageRoot };

export function getMessageRoot(component: string): MessageRootState {
	if (!hasRootContext()) throw new Error(`${component} must be inside Message.Root`);
	return getRootContext();
}

/** The enclosing `Message.Root`, or `null` for a part used on its own. */
export const findMessageRoot = (): MessageRootState | null =>
	hasRootContext() ? getRootContext() : null;
