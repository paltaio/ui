<!--
An Input named Website in a form with a Save button, its bound value printed under it. The test
gets the Input's change events, the form's change events, the submitted value and the invalid
events of the form's controls.
-->
<script lang="ts">
	import Input from './Input.svelte';

	let {
		value = '',
		type = 'url',
		onchange,
		onformchange,
		onsubmit,
		oninvalid
	}: {
		value?: string;
		type?: 'url' | 'text';
		onchange?: (value: string) => void;
		onformchange?: (value: string) => void;
		onsubmit?: (value: FormDataEntryValue | null) => void;
		oninvalid?: () => void;
	} = $props();

	const target = (event: Event) => (event.target as HTMLInputElement).value;
</script>

<form
	onchange={(event) => onformchange?.(target(event))}
	oninvalidcapture={() => oninvalid?.()}
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit?.(new FormData(event.currentTarget).get('website'));
	}}
>
	<Input
		aria-label="Website"
		name="website"
		{type}
		bind:value
		onchange={(event) => onchange?.(target(event))}
	/>
	<button>Save</button>
	<p data-testid="value">{value}</p>
</form>
