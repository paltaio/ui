<!--
A region for hotkey tests. With `scope` it creates a scope and renders a `<section>` named by
`label` with the scope attached, or attaches the scope to `attachTo` from an effect; without it
the bindings go in the nearest scope. Each binding calls `onFire` with its name when it fires.
-->
<script module lang="ts">
	import type { HotkeyDefinition } from './shortcut.js';
	import type { HotkeyOptions } from './hotkeys.svelte.js';

	export interface TestBinding {
		/** What `onFire` receives. Defaults to the definition's id, or the keys of a string. */
		name?: string;
		shortcut: HotkeyDefinition | string;
		options?: HotkeyOptions;
		/** Read at each firing: true makes the handler return `false`, so the key goes on. */
		passes?: () => boolean;
	}

	export const nameOf = (binding: TestBinding) =>
		binding.name ?? (typeof binding.shortcut === 'string' ? binding.shortcut : binding.shortcut.id);
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { hotkey, hotkeyScope, type HotkeyScopeOptions } from './hotkeys.svelte.js';

	let {
		label,
		scope,
		bindings = [],
		attachTo,
		onFire,
		children
	}: {
		label?: string;
		scope?: HotkeyScopeOptions;
		bindings?: TestBinding[];
		attachTo?: HTMLElement;
		onFire?: (name: string) => void;
		children?: Snippet;
	} = $props();

	const region = untrack(() => scope && hotkeyScope(scope));
	untrack(() =>
		bindings.map((binding) =>
			hotkey(
				binding.shortcut,
				() => {
					onFire?.(nameOf(binding));
					if (binding.passes?.()) return false;
				},
				binding.options
			)
		)
	);

	$effect(() => {
		if (region && attachTo) return region.attach(attachTo);
	});
</script>

{#if region && !attachTo}
	<section aria-label={label} {@attach region.attach}>
		{@render children?.()}
	</section>
{:else}
	{@render children?.()}
{/if}
