<!--
@component
The presets of a date picker: a group of buttons with the pressed look of a `Toggle`, each a Tab
stop, and an optional last button for a custom range.
-->
<script lang="ts">
	import { getConfig } from '../../config/context.js';
	import Button from '../button/Button.svelte';
	import '../toggle/toggle.css';
	import type { DatePreset } from './types.js';

	interface Props {
		presets: readonly DatePreset[];
		/** The key of the pressed preset, if any. */
		pressed: string | undefined;
		/** The key of the preset that takes focus when the panel opens, if any. */
		target: string | undefined;
		onpick: (key: string) => void;
		/** The custom range button, last, when set. */
		custom?: { pressed: boolean; onclick: () => void };
	}

	let { presets, pressed, target, onpick, custom }: Props = $props();

	const config = getConfig();
</script>

<div
	role="group"
	aria-label={config.messages.presets}
	class="palta-date-picker-presets"
	data-slot="date-picker-presets"
>
	{#each presets as preset (preset.key)}
		<Button
			variant="ghost"
			size="sm"
			class="palta-toggle"
			aria-pressed={pressed === preset.key ? 'true' : 'false'}
			autofocus={target === preset.key || undefined}
			onclick={() => onpick(preset.key)}
		>
			{preset.label}
		</Button>
	{/each}
	{#if custom}
		<Button
			variant="ghost"
			size="sm"
			class="palta-toggle"
			aria-pressed={custom.pressed ? 'true' : 'false'}
			onclick={custom.onclick}
		>
			{config.messages.rangeCustom}
		</Button>
	{/if}
</div>
