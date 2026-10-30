<!--
A callout with a title, a body and an action, in a box `width` pixels wide. With `dismiss` it has
a dismiss button; with `center` the box is a flex column that centers its children. `body` and
`action` set to false leave those parts out.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import Callout from './Callout.svelte';

	let {
		width,
		dismiss = false,
		center = false,
		body = true,
		action = true
	}: {
		width: number;
		dismiss?: boolean;
		center?: boolean;
		body?: boolean;
		action?: boolean;
	} = $props();
</script>

{#snippet text()}
	Requests resume at 2:05 PM.
{/snippet}

{#snippet actions()}
	<Button size="sm">Retry now</Button>
{/snippet}

<div
	style:inline-size={`${width}px`}
	style:display={center ? 'flex' : undefined}
	style:flex-direction={center ? 'column' : undefined}
	style:align-items={center ? 'center' : undefined}
>
	<Callout
		title="Rate limited"
		onDismiss={dismiss ? () => {} : undefined}
		children={body ? text : undefined}
		actions={action ? actions : undefined}
	/>
</div>
