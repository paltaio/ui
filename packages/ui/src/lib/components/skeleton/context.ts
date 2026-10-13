import { createContext } from 'svelte';

/** What a `Skeleton.Root` hands to its items. */
export class SkeletonState {
	#read = false;
	#start: CSSNumberish | null = null;

	/**
	 * The time on the document timeline when the Root mounted, which every item's pulse starts
	 * from. The first call fixes it; call it only in the browser.
	 */
	start(): CSSNumberish | null {
		if (!this.#read) {
			this.#start = document.timeline.currentTime;
			this.#read = true;
		}
		return this.#start;
	}
}

const [getContext, setContext] = createContext<SkeletonState>();

export { setContext as setSkeleton };

export function getSkeleton(component: string): SkeletonState {
	try {
		return getContext();
	} catch {
		throw new Error(`${component} must be inside Skeleton.Root`);
	}
}
