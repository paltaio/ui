import { createContext } from 'svelte';

/**
 * One floating layer, such as a menu or a list, linked to the layers opened from inside its
 * content. A press or focus in a nested layer is inside every layer around it, and Escape belongs
 * to the innermost open layer.
 */
export class Layer {
	/** The layer whose content this one was opened from, if any. */
	readonly parent: Layer | undefined;
	readonly #open: () => boolean;
	/** The nested layers whose content is in the DOM. */
	readonly #children = new Set<Layer>();
	#node: HTMLElement | null = null;

	constructor(parent: Layer | undefined, open: () => boolean) {
		this.parent = parent;
		this.#open = open;
	}

	/** Attachment for the content element: the layer and its parent know it while it is in the DOM. */
	attach = (node: HTMLElement) => {
		const siblings = this.parent && this.parent.#children;
		this.#node = node;
		siblings?.add(this);
		return () => {
			if (this.#node !== node) return;
			siblings?.delete(this);
			this.#node = null;
		};
	};

	/** Whether the node is in the content of this layer or of an open layer nested in it. */
	contains(node: Node): boolean {
		if (this.#node?.contains(node)) return true;
		for (const child of this.#children) if (child.#open() && child.contains(node)) return true;
		return false;
	}

	/** Whether no nested layer is open, so Escape is for this layer. */
	get innermost(): boolean {
		for (const child of this.#children) if (child.#open()) return false;
		return true;
	}
}

const [getContext, setContext, hasContext] = createContext<Layer>();

/** The layer whose content the calling component is in, if any. Call it during component init. */
export function getLayer(): Layer | undefined {
	return hasContext() ? getContext() : undefined;
}

/** Set by the content of a layer, so the layers opened inside it take it as their parent. */
export { setContext as setLayer };
