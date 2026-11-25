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
		/**
		 * Sets `required` on the control, and puts an asterisk after the label unless `fieldMarks` is
		 * `'optional'`.
		 */
		required?: boolean;
		/**
		 * Ends the label of a Field that is not required with the `optional` message, which is part of
		 * the control's name. Under a `Config` with `fieldMarks="required"` no Field shows it; under
		 * `fieldMarks="optional"` every Field that is not required shows it unless `optional` is
		 * `false`, and a Field around a Checkbox or a Switch only when `optional` is `true`.
		 */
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
		optional,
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

	const markRequired = $derived(required && config.fieldMarks !== 'optional');
	const markOptional = $derived.by(() => {
		if (required || config.fieldMarks === 'required') return false;
		return config.fieldMarks === 'optional' ? optional !== false : optional === true;
	});

	/** The last error shown, which the closing row keeps on screen until it has closed. */
	let lastError = '';
	let leaving = $derived.by(() => {
		if (error) lastError = error;
		return error ? '' : lastError;
	});

	function closed(event: AnimationEvent) {
		if (event.target === event.currentTarget && event.animationName === 'palta-field-error-close') {
			lastError = '';
			leaving = '';
		}
	}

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
	data-focus-scroll=""
	data-invalid={error ? '' : undefined}
>
	<label id={labelId} class="palta-field-label" data-slot="field-label" for={controlId}>
		{label}{#if markRequired}<span class="palta-field-required" aria-hidden="true">*</span
			>{/if}{#if markOptional}<span
				class="palta-field-optional"
				data-slot="field-optional"
				data-implicit={optional === undefined ? '' : undefined}
				>{` ${config.messages.optional}`}</span
			>{/if}
	</label>
	{@render child({ props: controlProps })}
	{#if description}
		<p id={descriptionId} class="palta-field-description" data-slot="field-description">
			{description}
		</p>
	{/if}
	<div
		class="palta-field-error-row"
		data-slot="field-error-row"
		data-state={error ? 'open' : 'closed'}
		data-leaving={leaving ? '' : undefined}
		onanimationend={closed}
	>
		<div class="palta-field-error-inner">
			<!-- Always in the page, so screen readers announce an error added to it. -->
			<p id={errorId} class="palta-field-error" data-slot="field-error" aria-live="polite">
				{#if error}
					<Icon icon={iconStatusDanger} />
					{error}
				{/if}
			</p>
			{#if leaving}
				<p class="palta-field-error" data-slot="field-error-leaving" aria-hidden="true">
					<Icon icon={iconStatusDanger} />
					{leaving}
				</p>
			{/if}
		</div>
	</div>
</div>
