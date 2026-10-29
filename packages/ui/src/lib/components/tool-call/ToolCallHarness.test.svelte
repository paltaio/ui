<!--
One tool call after a field. While `status` is `waiting` it shows Approve, and with `onDeny` a
`ToolCall.Reason` in `mode`. Approve sets `status` to `running` and a denial sets it to `denied`
with the reason, which removes the actions, unless `prevent` is set, when they only call
`preventDefault()`. `binding` picks how the parent holds `open`: not at all, in its own state, or
through a setter that refuses every change.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import * as ToolCall from './index.js';
	import type { ToolCallStatus } from './types.js';

	let {
		status = $bindable('done'),
		reason = $bindable(),
		binding = 'none',
		open = $bindable(false),
		onOpenChange,
		locale,
		duration,
		statusLabel,
		input,
		output,
		outputLines,
		outputLabel,
		error = false,
		outputChildren = false,
		highlighted = false,
		onApprove,
		onDeny,
		mode,
		loading = false,
		prevent = false
	}: {
		status?: ToolCallStatus;
		reason?: string;
		binding?: 'none' | 'state' | 'refuse';
		/** The parent's open state when `binding` is `state` or `refuse`. */
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
		locale?: string;
		duration?: number;
		statusLabel?: string;
		/** The input's code; without it there is no input section. */
		input?: string;
		/** The output's code; without it, and without `outputChildren`, there is no output section. */
		output?: string;
		outputLines?: number;
		outputLabel?: string;
		error?: boolean;
		/** Renders the output from children instead of a code string. */
		outputChildren?: boolean;
		/** Renders the output's code through a highlight snippet that marks each piece it is given. */
		highlighted?: boolean;
		onApprove?: (event: MouseEvent) => void;
		onDeny?: (reason: string, event: Event) => void;
		mode?: 'on-deny' | 'inline';
		loading?: boolean;
		prevent?: boolean;
	} = $props();

	function approve(event: MouseEvent) {
		onApprove?.(event);
		if (prevent) event.preventDefault();
		else status = 'running';
	}

	function deny(text: string, event: Event) {
		onDeny?.(text, event);
		if (prevent) {
			event.preventDefault();
		} else {
			status = 'denied';
			reason = text;
		}
	}
</script>

{#snippet highlight(text: string)}<mark data-testid="highlight">{text}</mark>{/snippet}

{#snippet parts()}
	<ToolCall.Trigger name="read_file" {duration} {statusLabel}>src/app.ts</ToolCall.Trigger>
	<ToolCall.Content data-testid="content">
		{#if input !== undefined}
			<ToolCall.Input code={input} language="json" />
		{/if}
		{#if outputChildren}
			<ToolCall.Output {error} label={outputLabel}>
				<p>The screenshot has 2 pages.</p>
			</ToolCall.Output>
		{:else if output !== undefined}
			<ToolCall.Output
				code={output}
				{error}
				label={outputLabel}
				lines={outputLines}
				highlight={highlighted ? highlight : undefined}
			/>
		{/if}
	</ToolCall.Content>
	{#if status === 'waiting'}
		<ToolCall.Actions>
			<ToolCall.Action onclick={approve}>Approve</ToolCall.Action>
			{#if onDeny}
				<ToolCall.Reason onDeny={deny} {mode} {loading} />
			{/if}
		</ToolCall.Actions>
	{/if}
{/snippet}

<input aria-label="Start" />

<Config {locale}>
	<div style="inline-size: 480px; padding: 16px; background-color: var(--palta-color-surface-base)">
		{#if binding === 'state'}
			<ToolCall.Root {status} {reason} bind:open {onOpenChange} data-testid="root">
				{@render parts()}
			</ToolCall.Root>
		{:else if binding === 'refuse'}
			<ToolCall.Root
				{status}
				{reason}
				bind:open={() => open, () => {}}
				{onOpenChange}
				data-testid="root"
			>
				{@render parts()}
			</ToolCall.Root>
		{:else}
			<ToolCall.Root {status} {reason} {onOpenChange} data-testid="root">
				{@render parts()}
			</ToolCall.Root>
		{/if}
	</div>
</Config>

<p data-testid="state">{open ? 'Open' : 'Closed'}</p>
