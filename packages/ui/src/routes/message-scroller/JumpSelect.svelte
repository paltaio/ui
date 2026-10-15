<!--
@component
The gallery's "Jump" select: how the jump control goes to the end.
-->
<script lang="ts">
	import { Field } from '#lib';

	let { value = $bindable() }: { value: 'instant' | 'smooth' } = $props();
</script>

<Field label="Jump">
	{#snippet child({ props })}
		<span class="palta-select">
			<select {...props} bind:value>
				<option value="instant">Instant</option>
				<option value="smooth">Smooth</option>
			</select>
		</span>
	{/snippet}
</Field>
