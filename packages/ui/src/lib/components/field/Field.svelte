<!--
@component
A label, an optional description and an optional error for one control, which the `child` snippet
renders: spread its `props` onto an `Input`, a `Textarea`, a `Select.Trigger`, a `Combobox.Input`,
a `Checkbox`, a `Switch`, a `RadioGroup.Root`, a `<select>`, or an `<input type="checkbox">`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { iconStatusDanger } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import type { FieldChildProps } from './types.js';
	import '../input/input.css';
	import '../checkbox/checkbox.css';
	import './field.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'> {
		label: string;
		/** A hint under the control, read as part of its description. */
		description?: string;
		/** Shown under the control, which turns invalid while it is set. */
		error?: string;
		/** Marks the label and sets `required` on the control. */
		required?: boolean;
		/** Ends the label with the `optional` message, which is part of the control's name. */
		optional?: boolean;
		child: Snippet<[{ props: FieldChildProps }]>;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		label,
		description,
		error,
		required = false,
		optional = false,
		child,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const id = $props.id();
	const controlId = `${id}-control`;
	const labelId = `${id}-label`;
	const descriptionId = `${id}-description`;
	const errorId = `${id}-error`;

	const controlProps: FieldChildProps = $derived({
		id: controlId,
		'aria-labelledby': labelId,
		'aria-describedby':
			[description && descriptionId, error && errorId].filter(Boolean).join(' ') || undefined,
		'aria-invalid': error ? 'true' : undefined,
		required: required || undefined
	});
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-field', className]}
	data-slot="field"
	data-invalid={error ? '' : undefined}
>
	<label id={labelId} class="palta-field-label" data-slot="field-label" for={controlId}>
		{label}{#if required}<span class="palta-field-required" aria-hidden="true">*</span
			>{/if}{#if optional}<span class="palta-field-optional" data-slot="field-optional"
				>{` ${config.messages.optional}`}</span
			>{/if}
	</label>
	{@render child({ props: controlProps })}
	{#if description}
		<p id={descriptionId} class="palta-field-description" data-slot="field-description">
			{description}
		</p>
	{/if}
	<!-- Always in the page, so screen readers announce an error added to it. -->
	<p id={errorId} class="palta-field-error" data-slot="field-error" aria-live="polite">
		{#if error}
			<Icon icon={iconStatusDanger} />
			{error}
		{/if}
	</p>
</div>
