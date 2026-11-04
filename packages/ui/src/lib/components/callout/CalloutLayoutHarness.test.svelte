<!--
A Start field, then a `variant` callout titled "Rate limited" with the text `body` and a Retry now
action in `actionVariant`, in a box `width` pixels wide. `second` adds a soft second action with
that name. `paragraphs` replaces the body text with one `<p>` each. With `dismiss` it has a dismiss
button; with `center` the box is a flex column that centers its children; `action` set to false
leaves the action out.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import type { ButtonVariant } from '../button/context.js';
	import Callout from './Callout.svelte';
	import type { CalloutVariant } from './types.js';

	let {
		width,
		body = 'Requests resume at 2:05 PM.',
		paragraphs,
		dismiss = false,
		center = false,
		action = true,
		actionVariant,
		second,
		variant
	}: {
		width: number;
		body?: string;
		paragraphs?: string[];
		dismiss?: boolean;
		center?: boolean;
		action?: boolean;
		actionVariant?: ButtonVariant;
		second?: string;
		variant?: CalloutVariant;
	} = $props();
</script>

{#snippet text()}
	{#if paragraphs}
		{#each paragraphs as paragraph (paragraph)}
			<p>{paragraph}</p>
		{/each}
	{:else}
		{body}
	{/if}
{/snippet}

{#snippet actions()}
	<Button size="sm" variant={actionVariant}>Retry now</Button>
	{#if second}
		<Button size="sm">{second}</Button>
	{/if}
{/snippet}

<input aria-label="Start" />

<div
	style:inline-size={`${width}px`}
	style:display={center ? 'flex' : undefined}
	style:flex-direction={center ? 'column' : undefined}
	style:align-items={center ? 'center' : undefined}
>
	<Callout
		{variant}
		title="Rate limited"
		onDismiss={dismiss ? () => {} : undefined}
		children={text}
		actions={action ? actions : undefined}
	/>
</div>
