<!--
@component
The preset list of a compact picker: one option per label, the checked one marked.
-->
<script lang="ts">
	import { iconCheck } from '../../icons/index.js';
	import Icon from '../icon/Icon.svelte';
	import type { PresetList } from './preset-list.svelte.js';

	interface Props {
		list: PresetList;
		labels: readonly string[];
		/** The index of the checked option, or -1. */
		selected: number;
		/** The start of each option's id. */
		idBase: string;
	}

	let { list, labels, selected, idBase }: Props = $props();
</script>

<div class="palta-date-picker-list" data-slot="date-picker-list" {@attach list.attach}>
	{#each labels as label, index (index)}
		<div
			role="option"
			id="{idBase}-{index}"
			aria-selected={index === selected ? 'true' : 'false'}
			class="palta-list-item palta-list-option"
			data-highlighted={list.core.highlighted?.id === `${idBase}-${index}` ? '' : undefined}
		>
			<span class="palta-list-item-label">{label}</span>
			<span class="palta-list-indicator">
				{#if index === selected}
					<Icon icon={iconCheck} />
				{/if}
			</span>
		</div>
	{/each}
</div>
