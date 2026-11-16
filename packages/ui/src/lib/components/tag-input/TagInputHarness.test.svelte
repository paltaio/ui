<!--
A TagInput in a Field labelled "Labels", alone in a form, inside a Config. Its bound value is
printed as JSON. With `inDialog` the stage is a modal `<dialog>`, opened with `showModal()`.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import type { Messages } from '../../config/messages.js';
	import Field from '../field/Field.svelte';
	import TagInput from './TagInput.svelte';

	let {
		value = $bindable([]),
		onValueChange,
		normalize,
		description,
		error,
		required = false,
		disabled = false,
		dir = 'ltr',
		locale,
		messages,
		onkeydown,
		onsubmit,
		inDialog = false,
		theme
	}: {
		value?: string[];
		onValueChange?: (value: string[]) => void;
		// eslint-disable-next-line svelte/require-event-prefix -- maps a word, not an event callback
		normalize?: (text: string) => string;
		description?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		dir?: Direction;
		locale?: string;
		messages?: Partial<Messages>;
		onkeydown?: (event: KeyboardEvent) => void;
		onsubmit?: () => void;
		inDialog?: boolean;
		theme?: string;
	} = $props();

	function showModal(node: HTMLElement) {
		if (node instanceof HTMLDialogElement) node.showModal();
	}
</script>

<svelte:element
	this={inDialog ? 'dialog' : 'div'}
	{@attach showModal}
	aria-label={inDialog ? 'Edit labels' : undefined}
	data-theme={theme}
	{dir}
	style="display: grid; gap: 16px; inline-size: 320px; padding: 16px; background-color: var(--palta-color-surface-card)"
>
	<Config {dir} {locale} {messages}>
		<form
			onsubmit={(event) => {
				event.preventDefault();
				onsubmit?.();
			}}
		>
			<Field label="Labels" {description} {error} {required}>
				{#snippet child({ props })}
					<TagInput
						{...props}
						bind:value
						{onValueChange}
						{normalize}
						placeholder="Add a label"
						{disabled}
						{onkeydown}
					/>
				{/snippet}
			</Field>
		</form>
	</Config>
	<output data-testid="value">{JSON.stringify(value)}</output>
</svelte:element>
