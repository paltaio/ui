<!--
A vertical ScrollArea 220px tall around one Field with an Input, a spacer above it and space
below it, between a Start field and a Save button. `above` is the space between the Start field and
the area. Durations are 0, so an error row snaps open.
-->
<script lang="ts">
	import Button from '../button/Button.svelte';
	import Field from '../field/Field.svelte';
	import Input from '../input/Input.svelte';
	import ScrollArea from './ScrollArea.svelte';

	let {
		description = 'Shown in the member list and in every notice.',
		error,
		fade,
		focusScroll,
		check = false,
		above = 200
	}: {
		description?: string;
		error?: string;
		fade?: boolean;
		focusScroll?: boolean;
		/** Save sets the Field's error and focuses its Input in the same task. */
		check?: boolean;
		above?: number;
	} = $props();

	let input: HTMLInputElement | null = $state(null);

	function save() {
		if (!check) return;
		error = 'Enter a name.';
		input?.focus();
	}
</script>

<input aria-label="Start" />

<div data-rm="">
	<ScrollArea
		{fade}
		{focusScroll}
		data-testid="area"
		style="inline-size: 240px; block-size: 220px; margin-block-start: {above}px"
	>
		<div style="padding: 0 16px 400px">
			<span data-testid="spacer" style:display="block"></span>
			<Field label="Display name shown to every member" {description} {error} data-testid="field">
				{#snippet child({ props })}
					<Input {...props} bind:ref={input} />
				{/snippet}
			</Field>
		</div>
	</ScrollArea>

	<Button onclick={save}>Save</Button>
</div>

<div style:block-size="2000px"></div>
