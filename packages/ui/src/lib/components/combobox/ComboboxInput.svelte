<!--
@component
The text field, with `role="combobox"` and the look of an `Input`, that filters the list and shows
the label of the selected item, with a chevron at the end that opens and closes the list. `class`
goes to the box; other attributes go to the `<input>`. With a `child` snippet it renders nothing
itself: spread the snippet's `props` onto an `<input>` of your own. With `name` or `required` on
the root, or `required` on the input, it also renders the hidden input the form reads.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLInputAttributes } from 'svelte/elements';
	import { iconDown } from '../../icons/index.js';
	import '../button/button.css';
	import Icon from '../icon/Icon.svelte';
	import '../input/input.css';
	import { getCombobox } from './combobox.svelte.js';
	import type { ComboboxInputChildProps } from './types.js';
	import './combobox.css';

	interface Props extends Omit<
		HTMLInputAttributes,
		| 'class'
		| 'children'
		| 'id'
		| 'type'
		| 'size'
		| 'value'
		| 'defaultValue'
		| 'disabled'
		| 'name'
		| 'required'
		| 'role'
	> {
		/** Defaults to `md`. The heights of the `Input` and `Button` sizes. */
		size?: 'sm' | 'md';
		/** Defaults to an id of its own. A `Field` sets it. */
		id?: string;
		/** Blocks the form submit while no item is selected, as `required` on the root does. */
		required?: boolean;
		/**
		 * Renders the field onto an `<input>` of your own, without the box and the chevron. Other
		 * attributes then go unused.
		 */
		child?: Snippet<[{ props: ComboboxInputChildProps }]>;
		class?: ClassValue;
		ref?: HTMLInputElement | null;
	}

	let {
		size = 'md',
		id,
		required = false,
		child,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const combobox = getCombobox('Combobox.Input');
	combobox.inputSize = () => size;
	const attachmentKey = createAttachmentKey();
	const isRequired = $derived(required || combobox.required);
	const hasFormInput = $derived(combobox.name !== undefined || isRequired);

	function attach(node: HTMLInputElement) {
		ref = node;
		const detach = combobox.attachInput(node);
		// Without the box, presses on the field itself toggle the list.
		const detachAnchor = child ? combobox.attachAnchor(node) : undefined;
		return () => {
			detach();
			detachAnchor?.();
			if (ref === node) ref = null;
		};
	}

	// The default value is the text, so a form reset that leaves the value as it was leaves the
	// field showing its label.
	const inputProps: ComboboxInputChildProps = $derived({
		id: id ?? combobox.inputId,
		type: 'text',
		role: 'combobox',
		value: combobox.text,
		defaultValue: combobox.text,
		autocomplete: 'off',
		spellcheck: 'false',
		'aria-autocomplete': 'list',
		'aria-expanded': combobox.open ? 'true' : 'false',
		'aria-controls': combobox.contentNode ? combobox.contentId : undefined,
		'aria-activedescendant': (combobox.open && combobox.list.highlighted?.id) || undefined,
		'aria-required': isRequired ? 'true' : undefined,
		disabled: combobox.disabled,
		'data-state': combobox.open ? 'open' : 'closed',
		[attachmentKey]: attach
	});
</script>

{#snippet formInput()}
	<input
		{@attach combobox.attachFormInput}
		class="palta-combobox-form-input"
		data-slot="combobox-form-input"
		type="text"
		tabindex="-1"
		aria-hidden="true"
		inputmode="none"
		autocomplete="off"
		name={combobox.name}
		value={combobox.value}
		defaultValue={combobox.initial}
		required={isRequired}
		disabled={combobox.disabled}
	/>
{/snippet}

{#if child}
	{#if hasFormInput}
		<span class="palta-combobox-control" data-slot="combobox-control">
			{@render child({ props: inputProps })}
			{@render formInput()}
		</span>
	{:else}
		{@render child({ props: inputProps })}
	{/if}
{:else}
	<span
		{@attach combobox.attachAnchor}
		class={['palta-input', 'palta-combobox', className]}
		data-slot="combobox"
		data-size={size}
	>
		<input {...rest} {...inputProps} class="palta-input-control" data-slot="combobox-input" />
		<span class="palta-input-end" data-slot="combobox-end">
			<!-- The field opens the list by keyboard; the chevron is only for the pointer. -->
			<button
				type="button"
				tabindex="-1"
				aria-hidden="true"
				class="palta-button"
				data-slot="combobox-toggle"
				data-variant="ghost"
				data-size={size}
				data-icon-only=""
				disabled={combobox.disabled}
			>
				<Icon icon={iconDown} />
			</button>
		</span>
		{#if hasFormInput}
			{@render formInput()}
		{/if}
	</span>
{/if}
