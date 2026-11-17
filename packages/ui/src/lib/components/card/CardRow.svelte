<!--
@component
One setting in a `Card.Section` with `padding="none"`, in a card of either variant: a title, an
optional description, and one of four kinds at the end. `href` makes the row a link that shows
`value` and a chevron. `control` renders a labelable control, which the title labels; `group` a
group of controls, which the title names; `action` a button, which keeps its own name. The
description describes the control. A link row is named by its text: the title, the description
and the value.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { iconChevron } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import type { CardRowActionProps, CardRowControlProps, CardRowGroupProps } from './types.js';
	import './card.css';

	interface Link {
		/** Makes the row a link. */
		href: string;
		/** The current value, part of the link's name. */
		value?: string;
		control?: undefined;
		group?: undefined;
		action?: undefined;
	}

	interface Control {
		/** A `Switch`, `Select.Trigger` or `Checkbox`: spread `props` onto it. */
		control: Snippet<[{ props: CardRowControlProps }]>;
		href?: undefined;
		value?: undefined;
		group?: undefined;
		action?: undefined;
	}

	interface Group {
		/** A `RadioGroup.Root` or a `ToggleGroup`: spread `props` onto it. */
		group: Snippet<[{ props: CardRowGroupProps }]>;
		href?: undefined;
		value?: undefined;
		control?: undefined;
		action?: undefined;
	}

	interface Action {
		/** A `Button` named for what it does in full: spread `props` onto it. */
		action: Snippet<[{ props: CardRowActionProps }]>;
		href?: undefined;
		value?: undefined;
		control?: undefined;
		group?: undefined;
	}

	interface OwnProps {
		title: string;
		/** Under the title, as the description of the control, or part of a link row's name. */
		description?: string;
		/** Puts the end of the row on the title's line instead of the row's middle. */
		tall?: boolean;
		/**
		 * Dims the text. A link row loses its `href` and leaves the tab order; on the other kinds,
		 * disable the control itself.
		 */
		disabled?: boolean;
		class?: ClassValue;
		ref?: HTMLElement | null;
	}

	// The attributes are intersected whole: `keyof` over the kind union and an `Omit` of them is a
	// union too large for TypeScript, and the component type takes `keyof Props`.
	type Props = OwnProps &
		(Link | Control | Group | Action) &
		HTMLAttributes<HTMLElement> & { children?: undefined };

	let {
		title,
		description,
		href,
		value,
		control,
		group,
		action,
		tall = false,
		disabled = false,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const id = $props.id();
	const titleId = `${id}-title`;
	const descriptionId = `${id}-description`;
	const controlId = `${id}-control`;

	const kind = $derived(
		href !== undefined ? 'link' : control ? 'control' : group ? 'group' : 'action'
	);
	const describedBy = $derived(description && kind !== 'link' ? descriptionId : undefined);
	const flag = (on: boolean) => (on ? '' : undefined);
</script>

{#snippet descriptionText()}
	{#if description}
		<span id={describedBy} class="palta-card-row-description" data-slot="card-row-description">
			{description}
		</span>
	{/if}
{/snippet}

{#if kind === 'link'}
	<a
		bind:this={ref}
		{...rest}
		class={['palta-card-row', className]}
		data-slot="card-row"
		data-kind="link"
		data-tall={flag(tall)}
		data-disabled={flag(disabled)}
		href={disabled ? undefined : href}
		role={disabled ? 'link' : undefined}
		aria-disabled={disabled ? 'true' : undefined}
		tabindex={disabled ? -1 : undefined}
	>
		<span class="palta-card-row-text" data-slot="card-row-text">
			<span class="palta-card-row-title" data-slot="card-row-title">{title}</span>
			{@render descriptionText()}
		</span>
		{#if value}
			<span class="palta-card-row-value" data-slot="card-row-value" dir="auto">{value}</span>
		{/if}
		<span class="palta-card-row-chevron" data-slot="card-row-chevron" aria-hidden="true">
			<Icon icon={iconChevron} />
		</span>
	</a>
{:else}
	<div
		bind:this={ref}
		{...rest}
		class={['palta-card-row', className]}
		data-slot="card-row"
		data-kind={kind}
		data-tall={flag(tall)}
		data-disabled={flag(disabled)}
	>
		<div class="palta-card-row-text" data-slot="card-row-text">
			{#if kind === 'control'}
				<label id={titleId} for={controlId} class="palta-card-row-title" data-slot="card-row-title">
					{title}
				</label>
			{:else}
				<span id={titleId} class="palta-card-row-title" data-slot="card-row-title">{title}</span>
			{/if}
			{@render descriptionText()}
		</div>
		<div class="palta-card-row-control" data-slot="card-row-control">
			{#if control}
				{@render control({
					props: { id: controlId, 'aria-labelledby': titleId, 'aria-describedby': describedBy }
				})}
			{:else if group}
				{@render group({
					props: { 'aria-labelledby': titleId, 'aria-describedby': describedBy }
				})}
			{:else if action}
				{@render action({ props: { 'aria-describedby': describedBy } })}
			{/if}
		</div>
	</div>
{/if}
