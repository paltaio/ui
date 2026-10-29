<!--
@component
The call's header row, a `<button type="button">` that opens and closes `ToolCall.Content`: a
chevron, the status icon, the tool's name, the summary, and the duration. Its accessible name is
the name, the summary, the status text and the duration. A denied call with a reason shows the
reason on a line after the row, which describes the button.
-->
<script module lang="ts">
	import type { Messages } from '../../config/messages.js';
	import {
		iconSpinner,
		iconStatusDanger,
		iconStatusDenied,
		iconStatusDisabled,
		iconStatusNeutral,
		iconStatusSuccess,
		iconStatusWarning
	} from '../../icons/index.js';
	import type { IconData } from '../../icons/types.js';
	import type { ToolCallStatus } from './types.js';

	const statuses: Record<ToolCallStatus, { icon: IconData; message: keyof Messages }> = {
		pending: { icon: iconStatusNeutral, message: 'toolPending' },
		running: { icon: iconSpinner, message: 'toolRunning' },
		waiting: { icon: iconStatusWarning, message: 'toolWaiting' },
		done: { icon: iconStatusSuccess, message: 'toolDone' },
		failed: { icon: iconStatusDanger, message: 'toolFailed' },
		canceled: { icon: iconStatusDisabled, message: 'toolCanceled' },
		denied: { icon: iconStatusDenied, message: 'toolDenied' }
	};
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatDuration } from '../../format/duration.js';
	import { iconDown } from '../../icons/index.js';
	import * as Collapsible from '../collapsible/index.js';
	import Icon from '../icon/Icon.svelte';
	import { getToolCallRoot } from './tool-call.svelte.js';
	import '../../overlay/plain-button.css';
	import '../spinner/spinner.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'class' | 'children' | 'name' | 'type' | 'disabled'
	> {
		/** The tool's name, as it should show. */
		name: string;
		/** One line about the input, such as a path or a command. */
		children?: Snippet;
		/** Milliseconds the call took. */
		duration?: number;
		/** Replaces the status text from the `Config` messages. */
		statusLabel?: string;
		class?: ClassValue;
		ref?: HTMLButtonElement | null;
	}

	let {
		name,
		children,
		duration,
		statusLabel,
		'aria-describedby': describedBy,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const root = getToolCallRoot('ToolCall.Trigger');

	const statusText = $derived(statusLabel ?? config.messages[statuses[root.status].message]);
	const description = $derived(
		[describedBy, root.reason === null ? undefined : root.reasonId].filter(Boolean).join(' ') ||
			undefined
	);

	function register(node: HTMLButtonElement) {
		root.trigger = node;
		return () => {
			if (root.trigger === node) root.trigger = null;
		};
	}
</script>

<Collapsible.Trigger>
	{#snippet child({ props })}
		<button
			bind:this={ref}
			{...rest}
			{...props}
			{@attach register}
			aria-describedby={description}
			type="button"
			class={['palta-plain-button', 'palta-tool-call-trigger', className]}
			data-slot="tool-call-trigger"
		>
			<span class="palta-tool-call-chevron" data-slot="tool-call-chevron" aria-hidden="true">
				<Icon icon={iconDown} />
			</span>
			<span
				class="palta-tool-call-icon"
				data-slot="tool-call-icon"
				data-status={root.status}
				aria-hidden="true"
			>
				<Icon
					icon={statuses[root.status].icon}
					class={root.status === 'running' ? 'palta-spinner-icon' : undefined}
				/>
			</span>
			<!-- The spaces between the parts keep their words apart in the accessible name. -->
			<span class="palta-tool-call-name" id={root.nameId} data-slot="tool-call-name">{name}</span>
			{#if children}
				<span class="palta-tool-call-summary" data-slot="tool-call-summary"
					>{@render children()}</span
				>
			{/if}
			<span class="palta-tool-call-status" data-slot="tool-call-status">{statusText}</span>
			{#if duration !== undefined}
				<span class="palta-tool-call-duration" data-slot="tool-call-duration"
					>{formatDuration(duration, config.locale)}</span
				>
			{/if}
		</button>
	{/snippet}
</Collapsible.Trigger>
{#if root.reason !== null}
	<p class="palta-tool-call-denial" id={root.reasonId} data-slot="tool-call-denial">
		<span class="palta-tool-call-denial-label">{config.messages.toolReason}</span>
		<span class="palta-tool-call-denial-text">{root.reason}</span>
	</p>
{/if}
