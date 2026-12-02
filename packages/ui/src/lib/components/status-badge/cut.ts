/** The group each observed element belongs to. */
const groups = new Map<Element, HTMLElement>();
/** Each group's report, and the elements observed for it. */
const watched = new Map<HTMLElement, { report: (cut: boolean) => void; targets: Element[] }>();

let observer: ResizeObserver | undefined;
let fontWait = false;

/**
 * Whether the two lines cut the group's reason: its text clamped, or the reason itself clipped by
 * a rule of the app's. Neither overflows while nothing is cut.
 */
function cutIn(group: HTMLElement): boolean {
	const slot = group.querySelector(':scope > .palta-status-badge-reason');
	const text = slot?.querySelector('.palta-status-badge-reason-text');
	if (!slot || !text) return false;
	return text.scrollHeight > text.clientHeight || slot.scrollHeight > slot.clientHeight;
}

/** Unobserving and observing again measures again on the next rendering update. */
function observeAgain() {
	for (const { targets } of watched.values()) {
		for (const target of targets) {
			observer?.unobserve(target);
			observer?.observe(target);
		}
	}
}

/**
 * A web font that loads late changes the reason's lines without a resize, so every group is
 * measured again once the fonts are in.
 */
function waitForFonts() {
	fontWait = true;
	const ready = document.fonts.ready;
	ready.then(() => {
		// A font that started loading meanwhile gives `ready` a new promise.
		if (document.fonts.status === 'loading' && document.fonts.ready !== ready) {
			waitForFonts();
			return;
		}
		fontWait = false;
		observeAgain();
	});
}

function measure(entries: ResizeObserverEntry[]) {
	const resized = new Set<HTMLElement>();
	for (const { target } of entries) {
		const group = groups.get(target);
		if (group) resized.add(group);
	}
	// Every read first, then every report, so the writes the reports cause come after all reads.
	const results = [...resized].map((group) => [group, cutIn(group)] as const);
	for (const [group, cut] of results) watched.get(group)?.report(cut);
	if (document.fonts.status === 'loading' && !fontWait) waitForFonts();
}

/**
 * Observes a StatusBadge group and calls `report` with whether the two lines cut its reason, on
 * the next rendering update and after each resize of the group or of its action. Every StatusBadge
 * shares one `ResizeObserver`. Returns the function that stops observing.
 */
export function observeCut(group: HTMLElement, report: (cut: boolean) => void): () => void {
	observer ??= new ResizeObserver(measure);
	const action = group.querySelector(':scope > .palta-status-badge-action');
	const targets = action ? [group, action] : [group];
	watched.set(group, { report, targets });
	for (const target of targets) {
		groups.set(target, group);
		observer.observe(target);
	}
	return () => {
		for (const target of targets) {
			observer?.unobserve(target);
			groups.delete(target);
		}
		watched.delete(group);
	};
}
