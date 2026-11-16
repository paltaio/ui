/** The modal dialogs the library opened with `showModal()` that are still open, oldest first. */
const open: HTMLDialogElement[] = [];
/** Called right after each change to the list. */
const watchers = new Set<() => void>();

/**
 * Adds a modal dialog to the list of open dialogs, right after `showModal()`, and returns the
 * function that takes it out. Called right before `close()`, while the dialog still renders, it lets
 * the watchers move what is in the dialog with its animations.
 */
export function openModal(node: HTMLDialogElement): () => void {
	open.push(node);
	for (const watch of watchers) watch();
	return () => {
		const index = open.indexOf(node);
		if (index === -1) return;
		open.splice(index, 1);
		for (const watch of watchers) watch();
	};
}

/**
 * Calls `watch` right after each change to the list of open dialogs, in the same task. Returns the
 * function that stops it.
 */
export function watchModals(watch: () => void): () => void {
	watchers.add(watch);
	return () => {
		watchers.delete(watch);
	};
}

/** The topmost open modal dialog, the one opened last. */
export function topModal(): HTMLDialogElement | undefined {
	return open.at(-1);
}
