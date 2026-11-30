import { createContext } from 'svelte';

/** The state shared by the parts of one `Message`. */
export class MessageRootState {
	readonly authorId: string;
	readonly timeId: string;
	readonly #streaming: () => boolean;
	readonly #bubble: () => boolean;

	constructor(id: string, streaming: () => boolean, bubble: () => boolean) {
		this.authorId = `${id}-author`;
		this.timeId = `${id}-time`;
		this.#streaming = streaming;
		this.#bubble = bubble;
	}

	get streaming() {
		return this.#streaming();
	}

	/** Whether the body is a bubble. */
	get bubble() {
		return this.#bubble();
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
