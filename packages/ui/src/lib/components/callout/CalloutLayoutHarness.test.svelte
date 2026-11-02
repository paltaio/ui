<!--
A Start field, then a callout titled "Rate limited" with the text `body` and a Retry now action in
`variant`, in a box `width` pixels wide. `second` adds a soft second action with that name.
`paragraphs` replaces the body text with one `<p>` each. With `dismiss` it has a dismiss button;
with `center` the box is a flex column that centers its children; `action` set to false leaves the
action out.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import type { ButtonVariant } from '../button/context.js';
	import Callout from './Callout.svelte';

	let {
		width,
		body = 'Requests resume at 2:05 PM.',
		paragraphs,
		dismiss = false,
		center = false,
		action = true,
		variant,
		second
	}: {
		width: number;
		body?: string;
		paragraphs?: string[];
		dismiss?: boolean;
		center?: boolean;
		action?: boolean;
		variant?: ButtonVariant;
		second?: string;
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
	<Button size="sm" {variant}>Retry now</Button>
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
		title="Rate limited"
		onDismiss={dismiss ? () => {} : undefined}
		children={text}
		actions={action ? actions : undefined}
	/>
</div>
