<!--
A TimeField in a Field, or named by `aria-label` alone, in a locale and under a `dir` set on the
DOM only.
-->
<script lang="ts">
	import Config from '../../config/Config.svelte';
	import Field from '../field/Field.svelte';
	import TimeField from './TimeField.svelte';
	import type { TimeFieldHourCycle } from './types.js';

	let {
		value = '',
		onValueChange,
		hourCycle,
		locale = 'en',
		dir,
		field = true,
		description,
		error,
		required = false,
		disabled = false
	}: {
		value?: string;
		onValueChange?: (value: string) => void;
		hourCycle?: TimeFieldHourCycle;
		locale?: string;
		dir?: 'ltr' | 'rtl';
		field?: boolean;
		description?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
	} = $props();
</script>

<input aria-label="Start" />

<div {dir} lang={locale} style="padding: 16px">
	<Config {locale}>
		{#if field}
			<Field label="Start time" {description} {error} {required}>
				{#snippet child({ props })}
					<TimeField {...props} {value} {onValueChange} {hourCycle} {disabled} />
				{/snippet}
			</Field>
		{:else}
			<TimeField aria-label="Start time" {value} {onValueChange} {hourCycle} {disabled} />
		{/if}
	</Config>
</div>
