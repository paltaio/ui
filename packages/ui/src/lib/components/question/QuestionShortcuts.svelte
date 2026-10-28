<!--
@component
The digit shortcuts of a Question, in a scope of their own on `element`. It renders nothing, so
the scope never becomes the nearest one of the app's snippets inside the Question.
-->
<script lang="ts">
	import { bindHotkey, hotkeyScope } from '../../keys/hotkeys.svelte.js';
	import { questionHotkeys } from './hotkeys.js';

	let {
		element,
		active,
		pending,
		onDigit
	}: {
		element: HTMLElement | null;
		/** Digits work with focus outside the Question. */
		active: boolean;
		pending: boolean;
		/** Picks row `n` from 1 for the keydown; `false` leaves the key alone. */
		onDigit: (n: number, event: KeyboardEvent) => boolean;
	} = $props();

	const scope = hotkeyScope({
		get activation() {
			return active ? 'page' : 'focus';
		},
		when: () => pending
	});
	for (const [index, definition] of questionHotkeys.entries()) {
		bindHotkey(
			() => definition,
			(event) => onDigit(index + 1, event),
			undefined,
			true
		);
	}

	$effect(() => {
		if (element) return scope.attach(element);
	});
</script>
