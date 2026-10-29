<!--
@component
Renders a `<button type="button">` with `role="combobox"`, with the look of a `Button`, that shows
the label of the selected item and opens the list. With a `child` snippet it renders nothing itself:
spread the snippet's `props` onto a button of your own. With `name` or `required` on the root, or
`required` on the trigger, it also renders the hidden input the form reads.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { createAttachmentKey } from 'svelte/attachments';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { iconDown } from '../../icons/index.js';
	import '../button/button.css';
	import Icon from '../icon/Icon.svelte';
	import '../input/input.css';
	import { getSelect } from './select.svelte.js';
	import type { SelectTriggerChildProps } from './types.js';
	import './select.css';

	interface Props extends Omit<
		HTMLButtonAttributes,
		'class' | 'children' | 'id' | 'type' | 'disabled' | 'name' | 'value' | 'role'
	> {
		/**
		 * Defaults to `soft`, which fills the width of its container. `ghost` is as wide as its label,
		 * for a picker in a toolbar or a line of text.
		 */
		variant?: 'soft' | 'ghost';
		/** Defaults to `md`. The heights of the `Button` and `Input` sizes. */
		size?: 'sm' | 'md';
		/** Shown while no item is selected. */
		placeholder?: string;
		/** Defaults to an id of its own. A `Field` sets it. */
		id?: string;
		/** Blocks the form submit while no item is selected, as `required` on the root does. */
		required?: boolean;
		/**
		 * Renders the trigger onto an element of your own, with the label of the selected item. Other
		 * attributes then go unused.
		 */
		child?: Snippet<[{ props: SelectTriggerChildProps; label: string | undefined }]>;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	let {
		variant = 'soft',
		size = 'md',
		placeholder,
		id,
		required = false,
		child,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const select = getSelect('Select.Trigger');
	select.triggerSize = () => size;
	const attachmentKey = createAttachmentKey();
	const isRequired = $derived(required || select.required);
	const label = $derived(select.label);

	function attach(node: HTMLElement) {
		ref = node;
		const detach = select.attachTrigger(node);
		return () => {
			detach();
			if (ref === node) ref = null;
		};
	}

	const triggerProps: SelectTriggerChildProps = $derived({
		id: id ?? select.triggerId,
		type: 'button',
		role: 'combobox',
		'aria-haspopup': 'listbox',
		'aria-expanded': select.open ? 'true' : 'false',
		'aria-controls': select.contentNode ? select.contentId : undefined,
		'aria-activedescendant': (select.open && select.highlighted?.id) || undefined,
		'aria-required': isRequired ? 'true' : undefined,
		disabled: select.disabled,
		'data-state': select.open ? 'open' : 'closed',
		'data-placeholder': label === undefined ? '' : undefined,
		[attachmentKey]: attach
	});
</script>

{#snippet trigger()}
	{#if child}
		{@render child({ props: triggerProps, label })}
	{:else}
		<button
			{...rest}
			{...triggerProps}
			class={['palta-button', 'palta-select-trigger', className]}
			data-slot="select-trigger"
			data-variant={variant}
			data-size={size}
			data-disabled={select.disabled ? '' : undefined}
		>
			<span class="palta-select-value" data-slot="select-value">{label ?? placeholder}</span>
			<Icon icon={iconDown} class="palta-select-chevron" />
		</button>
	{/if}
{/snippet}

{#if select.name !== undefined || isRequired}
	<span class="palta-select-control" data-slot="select-control">
		{@render trigger()}
		<input
			{@attach select.attachFormInput}
			class="palta-select-form-input"
			data-slot="select-form-input"
			type="text"
			tabindex="-1"
			aria-hidden="true"
			inputmode="none"
			autocomplete="off"
			name={select.name}
			value={select.value ?? ''}
			defaultValue={select.initial ?? ''}
			required={isRequired}
			disabled={select.disabled}
		/>
	</span>
{:else}
	{@render trigger()}
{/if}
