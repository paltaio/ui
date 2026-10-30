<!--
A dismissible callout with one action, among the controls `layout` names: `after`, a field after
it; `before`, two fields before it; `between`, a field and a disabled field before it and a field
after it; `region`, no control around it, inside a region with `tabindex="-1"`; `dialog`, inside an
open dialog after a button, with a field after the dialog; `hidden`, a field with
`visibility: hidden` after it and then a field; `radio`, a radio group after it whose second radio
is checked.
-->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Callout from './Callout.svelte';

	let {
		layout,
		onDismiss = () => {},
		focusAfterDismiss
	}: {
		layout: 'after' | 'before' | 'between' | 'region' | 'dialog' | 'hidden' | 'radio';
		onDismiss?: () => void;
		focusAfterDismiss?: ComponentProps<typeof Callout>['focusAfterDismiss'];
	} = $props();
</script>

{#snippet callout()}
	<Callout title="Get notified when a session needs you" {onDismiss} {focusAfterDismiss}>
		{#snippet actions()}
			<button type="button">Turn on notifications</button>
		{/snippet}
	</Callout>
{/snippet}

{#if layout === 'after'}
	{@render callout()}
	<input aria-label="After" />
{:else if layout === 'before'}
	<input aria-label="Earlier" />
	<input aria-label="Before" />
	{@render callout()}
{:else if layout === 'between'}
	<input aria-label="Before" />
	<input aria-label="Disabled" disabled />
	{@render callout()}
	<input aria-label="After" />
{:else if layout === 'region'}
	<div tabindex="-1" data-testid="region">
		{@render callout()}
	</div>
{:else if layout === 'dialog'}
	<dialog open>
		<button type="button">Before</button>
		{@render callout()}
	</dialog>
	<input aria-label="After" />
{:else if layout === 'hidden'}
	{@render callout()}
	<input aria-label="Hidden" style:visibility="hidden" />
	<input aria-label="After" />
{:else}
	{@render callout()}
	<input type="radio" name="plan" aria-label="Free" />
	<input type="radio" name="plan" aria-label="Team" checked />
{/if}
