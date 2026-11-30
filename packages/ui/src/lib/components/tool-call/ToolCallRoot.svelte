<!--
@component
One tool invocation in an agent transcript: a `ToolCall.Trigger` row that opens and closes a
`ToolCall.Content`, and optionally `ToolCall.Actions` that ask for approval. Renders a `<div>`.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { CollapsibleRootState, setCollapsibleRoot } from '../collapsible/collapsible.svelte.js';
	import { setToolCallRoot } from './tool-call.svelte.js';
	import type { ToolCallStatus } from './types.js';
	import { setFrame } from '../../frame/frame.svelte.js';
	import { Arrival } from '../../motion/enter.svelte.js';
	import './tool-call.css';
	import '../../motion/enter.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class'> {
		status: ToolCallStatus;
		/** The reader's reason for a denial, shown under the trigger while `status` is `denied`. */
		reason?: string;
		/** Bindable. Defaults to `true` when `status` is `waiting` at mount. */
		open?: boolean;
		/**
		 * Called when the trigger or page search changes `open`, and when the call opens because it
		 * starts waiting for approval.
		 */
		onOpenChange?: (open: boolean) => void;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		status,
		reason,
		// A fallback that reads `status` would follow it and drop the reader's toggles.
		open = $bindable(untrack(() => status === 'waiting')),
		onOpenChange,
		class: className,
		children,
		ref = $bindable(null),
		onanimationend,
		...rest
	}: Props = $props();

	const arrival = new Arrival();
	setFrame(() => 'box');

	const uid = $props.id();
	/** Set once the reader opens or closes the call, by the trigger or page search. */
	let toggled = false;

	setCollapsibleRoot(
		new CollapsibleRootState(
			{
				get open() {
					return open;
				},
				setOpen(value) {
					if (open === value) return;
					toggled = true;
					open = value;
					onOpenChange?.(value);
				},
				disabled: false
			},
			`palta-tool-call-${uid}-content`
		)
	);

	setToolCallRoot({
		get status() {
			return status;
		},
		nameId: `palta-tool-call-${uid}-name`,
		get reason() {
			return status === 'denied' && reason ? reason : null;
		},
		reasonId: `palta-tool-call-${uid}-reason`,
		trigger: null
	});

	// A call that starts waiting for approval opens, so its input is in view, unless the reader has
	// opened or closed it. It never closes on its own.
	let previous = untrack(() => status);
	$effect.pre(() => {
		const now = status;
		if (now === previous) return;
		previous = now;
		if (now !== 'waiting' || toggled || untrack(() => open)) return;
		open = true;
		onOpenChange?.(true);
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-tool-call', className]}
	data-entering={arrival.entering ? '' : undefined}
	onanimationend={arrival.entering
		? (event) => {
				arrival.end(event, event.currentTarget);
				onanimationend?.(event);
			}
		: onanimationend}
	data-slot="tool-call"
	data-status={status}
	data-state={open ? 'open' : 'closed'}
>
	{@render children?.()}
</div>
