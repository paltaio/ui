<!--
@component
A native `<select>` in the library's select style, for the fields of the dialog examples.
-->
<script lang="ts">
	import type { FieldChildProps } from '#lib';

	let { props, name, options }: { props: FieldChildProps; name: string; options: string[] } =
		$props();
</script>

<span class="palta-select">
	<select {...props} {name}>
		{#each options as option (option)}
			<option>{option}</option>
		{/each}
	</select>
</span>
