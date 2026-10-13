<!--
@component
A labelled section of the panel, such as a project and its sessions. Renders a `<div role="group">`
named by `label`; put a `Sidebar.Menu` inside it, or a short message when it has no rows. With
`collapsible` the label is a `Collapsible.Trigger` that opens and closes the rows.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { iconDown } from '../../icons/index.js';
	import * as Collapsible from '../collapsible/index.js';
	import Icon from '../icon/Icon.svelte';
	import './sidebar.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'role'> {
		label: string;
		/** Makes the label a button that opens and closes the rows. */
		collapsible?: boolean;
		/** Bindable. Whether a collapsible group shows its rows. */
		open?: boolean;
		/** Called when the label opens or closes a collapsible group, or page search opens it. */
		onOpenChange?: (open: boolean) => void;
		/** Controls at the end of the label row, such as a small `Button` that adds a row. */
		action?: Snippet;
		class?: ClassValue;
		children?: Snippet;
		ref?: HTMLDivElement | null;
	}

	let {
		label,
		collapsible = false,
		open = $bindable(true),
		onOpenChange,
		action,
		class: className,
		children,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const labelId = `palta-sidebar-group-${uid}`;
</script>

{#snippet actions()}
	{#if action}
		<div class="palta-sidebar-group-action" data-slot="sidebar-group-action">
			{@render action()}
		</div>
	{/if}
{/snippet}

<div
	bind:this={ref}
	{...rest}
	role="group"
	aria-labelledby={labelId}
	class={['palta-sidebar-group', className]}
	data-slot="sidebar-group"
	data-collapsible={collapsible ? '' : undefined}
>
	{#if collapsible}
		<Collapsible.Root bind:open {onOpenChange}>
			<div class="palta-sidebar-group-label" data-slot="sidebar-group-label">
				<Collapsible.Trigger class="palta-sidebar-group-trigger">
					<span id={labelId} class="palta-sidebar-group-text">{label}</span>
					<Icon icon={iconDown} class="palta-sidebar-group-chevron" />
				</Collapsible.Trigger>
				{@render actions()}
			</div>
			<Collapsible.Content>
				<div class="palta-sidebar-group-content">
					{@render children?.()}
				</div>
			</Collapsible.Content>
		</Collapsible.Root>
	{:else}
		<div class="palta-sidebar-group-label" data-slot="sidebar-group-label">
			<span id={labelId} class="palta-sidebar-group-text">{label}</span>
			{@render actions()}
		</div>
		<div class="palta-sidebar-group-content">
			{@render children?.()}
		</div>
	{/if}
</div>
