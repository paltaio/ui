<script lang="ts">
	import type { ClassValue } from 'svelte/elements';
	import Config from '../../config/Config.svelte';
	import type { Messages } from '../../config/messages.js';
	import * as Skeleton from './index.js';

	let {
		label,
		messages,
		lines = 1,
		second = false,
		block = false,
		reducedMotion = false,
		theme,
		rootClass,
		itemClass
	}: {
		label?: string;
		messages?: Partial<Messages>;
		lines?: number;
		/** Adds a circle item after the text item. */
		second?: boolean;
		/** Adds a block item at the end. */
		block?: boolean;
		reducedMotion?: boolean;
		theme?: string;
		rootClass?: ClassValue;
		itemClass?: ClassValue;
	} = $props();

	let root: HTMLDivElement | null = $state(null);
	let item: HTMLSpanElement | null = $state(null);
</script>

<Config {messages}>
	<div
		data-testid="frame"
		data-theme={theme}
		data-rm={reducedMotion ? '' : undefined}
		style:inline-size="20rem"
		style:font-size="16px"
		style:line-height="24px"
	>
		<Skeleton.Root bind:ref={root} {label} class={rootClass} data-testid="root">
			<Skeleton.Item bind:ref={item} class={itemClass} data-testid="text" {lines} />
			{#if second}
				<Skeleton.Item data-testid="circle" shape="circle" />
			{/if}
			{#if block}
				<Skeleton.Item data-testid="block" shape="block" />
			{/if}
		</Skeleton.Root>
	</div>
	<output data-testid="refs">{root?.dataset.slot} {item?.dataset.slot}</output>
</Config>
