<!--
@component
A `<button type="button">` that opens and closes `Reasoning.Content`: the label, then a chevron.
The label reads "Thinking" while the thinking streams, then "Thought for" its duration, or
"Reasoning" without one. Children replace the label in every state.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLButtonAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatDurationLong } from '../../format/duration.js';
	import { iconDown } from '../../icons/index.js';
	import * as Collapsible from '../collapsible/index.js';
	import Icon from '../icon/Icon.svelte';
	import { getReasoningRoot } from './reasoning.svelte.js';
	import '../../overlay/plain-button.css';

	interface Props extends Omit<HTMLButtonAttributes, 'class' | 'type' | 'disabled'> {
		/** Replaces the label. */
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLButtonElement | null;
	}

	let { children, class: className, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
	const root = getReasoningRoot('Reasoning.Trigger');

	const label = $derived.by(() => {
		const { messages } = config;
		if (root.streaming) return messages.thinking;
		if (root.duration === undefined) return messages.reasoning;
		return messages.thoughtFor.replace(
			'{duration}',
			formatDurationLong(root.duration, config.locale)
		);
	});
</script>

<Collapsible.Trigger>
	{#snippet child({ props })}
		<button
			bind:this={ref}
			{...rest}
			{...props}
			type="button"
			class={['palta-plain-button', 'palta-reasoning-trigger', className]}
			data-slot="reasoning-trigger"
			data-streaming={root.streaming ? '' : undefined}
		>
			<span class="palta-reasoning-label" data-slot="reasoning-label"
				>{#if children}{@render children()}{:else}{label}{/if}</span
			>
			<span class="palta-reasoning-chevron" data-slot="reasoning-chevron" aria-hidden="true">
				<Icon icon={iconDown} />
			</span>
		</button>
	{/snippet}
</Collapsible.Trigger>
