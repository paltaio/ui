import { createContext, untrack } from 'svelte';

/** What a `MessageScroller.Root` tells the transcript parts inside it. */
export interface Transcript {
	/** Whether the transcript animates: arrivals and the settle of a Question. */
	readonly motion: boolean;
	/**
	 * Whether a part created now arrives live: motion is on, the scroller has mounted, and the view
	 * is at the end or was just sent there.
	 */
	readonly live: boolean;
}

interface Scope {
	readonly transcript: Transcript;
	/** Whether this part or one around it runs its arrival. */
	readonly entering: boolean;
}

const [getScope, setScope, hasScope] = createContext<Scope>();

/** Makes `transcript` the source of arrivals for the parts inside the calling component. */
export function setTranscript(transcript: Transcript) {
	setScope({ transcript, entering: false });
}

/** The transcript around the calling component, or `undefined` outside one. */
export function getTranscript(): Transcript | undefined {
	return hasScope() ? getScope().transcript : undefined;
}

const fades = ['palta-enter', 'palta-enter-still'];
const unfolds = ['palta-question-unfold', 'palta-enter-still'];

/**
 * The arrival of one transcript part, decided once at its creation. The part enters when it is
 * created live (`Transcript.live`) and no part around it is entering, since two nested fades would
 * multiply their opacity. With `unfold`, as for a Question, it enters whenever it is created live,
 * and only fades when no part around it is entering.
 */
export class Arrival {
	/** Set from creation until the arrival animation ends. */
	entering = $state(false);
	/** Whether the root runs the fade, or only the unfold. */
	readonly fade: boolean;
	readonly #names: string[];

	constructor(unfold = false) {
		const scope = hasScope() ? getScope() : undefined;
		const [live, around] = untrack(() => [
			scope?.transcript.live ?? false,
			scope?.entering ?? false
		]);
		this.fade = live && !around;
		this.entering = unfold ? live : this.fade;
		this.#names = unfold ? unfolds : fades;
		if (!scope) return;
		const own = () => this.entering;
		setScope({
			transcript: scope.transcript,
			get entering() {
				return own() || scope.entering;
			}
		});
	}

	/**
	 * Clears the mark when the arrival animation that runs on `node` ends. Events of other
	 * animations, and of other elements, change nothing.
	 */
	end(event: AnimationEvent, node: Element | null) {
		if (event.target === node && this.#names.includes(event.animationName)) this.entering = false;
	}
}
