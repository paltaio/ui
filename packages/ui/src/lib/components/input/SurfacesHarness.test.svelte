<!-- An Input, a Textarea and a palta-select on one surface, or in an open Dialog. -->
<script lang="ts">
	import * as Dialog from '../dialog/index.js';
	import Textarea from '../textarea/Textarea.svelte';
	import Input from './Input.svelte';

	let { theme, surface }: { theme: string; surface: 'base' | 'canvas' | 'card' | 'dialog' } =
		$props();
</script>

{#snippet fields()}
	<Input aria-label="Name" />
	<Textarea aria-label="Notes" />
	<span class="palta-select">
		<select aria-label="Window">
			<option>Sunday 02:00 to 04:00</option>
		</select>
	</span>
{/snippet}

<div data-theme={theme} data-rm="">
	{#if surface === 'dialog'}
		<Dialog.Root open>
			<Dialog.Content data-testid="surface">
				<Dialog.Title>Rename</Dialog.Title>
				{@render fields()}
			</Dialog.Content>
		</Dialog.Root>
	{:else}
		<div
			data-testid="surface"
			style:padding="16px"
			style:background-color={`var(--palta-color-surface-${surface})`}
		>
			{@render fields()}
		</div>
	{/if}
</div>
