<!--
@component
A `role="toolbar"` track of `ToggleGroup.Item`s, each switched on and off on its own. The group is
one Tab stop, and the arrow keys move focus between its items. Name it with `aria-label` or
`aria-labelledby`.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { setToggleGroup, type ToggleGroupEntry } from './context.js';
	import type { ToggleGroupSize } from './types.js';
	import './segment.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
		/** Bindable. The values of the items that are on, in the order the items appear. */
		value?: string[];
		/** Called with the new list when the user switches an item. */
		onValueChange?: (value: string[]) => void;
		/** Disables every item. */
		disabled?: boolean;
		/** Defaults to `md`. */
		size?: ToggleGroupSize;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable([]),
		onValueChange,
		disabled = false,
		size = 'md',
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	if (DEV) {
		$effect(() => {
			if (!rest['aria-label'] && !rest['aria-labelledby'])
				console.warn('ToggleGroup.Root: a toolbar needs aria-label or aria-labelledby');
		});
	}

	let entries: ToggleGroupEntry[] = $state.raw([]);
	/** The value of the item focused or clicked last. */
	let last: string | undefined = $state();
	/** Counts changes to the elements inside the root, such as items a keyed each moved. */
	let changes = $state(0);

	/** Items in the order they appear; one not yet in the page keeps the order it mounted in. */
	function byPosition(a: ToggleGroupEntry, b: ToggleGroupEntry) {
		if (!a.node || !b.node) return 0;
		return a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
	}
	const ordered = $derived.by(() => {
		void changes;
		return entries.toSorted(byPosition);
	});
	const enabled = $derived(ordered.filter((entry) => !entry.disabled));
	const stop = $derived(
		(
			enabled.find((entry) => entry.value === last) ??
			enabled.find((entry) => value.includes(entry.value)) ??
			enabled[0]
		)?.value
	);

	const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

	function keyboard(node: HTMLDivElement) {
		// A keyed each moves items without mounting them again, and only the DOM shows the new order.
		const moved = new MutationObserver(() => changes++);
		moved.observe(node, { childList: true, subtree: true });
		const entryOf = (event: Event) => enabled.find((entry) => entry.node === event.target);
		const off = [
			on(node, 'focusin', (event) => {
				const entry = entryOf(event);
				if (entry) last = entry.value;
			}),
			on(node, 'keydown', (event) => {
				if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
				const entry = entryOf(event);
				if (!entry) return;
				const index = enabled.indexOf(entry);
				let next: ToggleGroupEntry | undefined;
				if (event.key === 'Home') next = enabled[0];
				else if (event.key === 'End') next = enabled.at(-1);
				else if (steps[event.key]) {
					const target = event.target as HTMLElement;
					const step = target.matches(':dir(rtl)') ? -steps[event.key] : steps[event.key];
					next = enabled[(index + step + enabled.length) % enabled.length];
				}
				if (!next) return;
				event.preventDefault();
				next.node?.focus();
			})
		];
		return () => {
			moved.disconnect();
			for (const remove of off) remove();
		};
	}

	setToggleGroup({
		get disabled() {
			return disabled;
		},
		get stop() {
			return stop;
		},
		pressed(item) {
			return value.includes(item);
		},
		register(entry) {
			untrack(() => (entries = [...entries, entry]));
			return () => untrack(() => (entries = entries.filter((other) => other !== entry)));
		},
		toggle(item) {
			last = item;
			const pressed = value.includes(item) ? value.filter((v) => v !== item) : [...value, item];
			const known = ordered.map((entry) => entry.value);
			const next = [
				...known.filter((v) => pressed.includes(v)),
				...pressed.filter((v) => !known.includes(v))
			];
			value = next;
			onValueChange?.(next);
		}
	});
</script>

<div
	bind:this={ref}
	{@attach keyboard}
	{...rest}
	role="toolbar"
	class={['palta-segments', 'palta-toggle-group', className]}
	data-slot="toggle-group"
	data-size={size}
	data-disabled={disabled ? '' : undefined}
>
	{@render children?.()}
</div>
