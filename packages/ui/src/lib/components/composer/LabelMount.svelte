<!--
@component
Renders one label of the editor through the composer's `label` snippet, a `Label` by default,
with the label view as its host.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { setLabelHost, type LabelHost } from '../label/host.js';
	import Label from '../label/Label.svelte';
	import type { LabelValue } from '../label/value.js';
	import type { LabelState } from './types.js';

	let {
		label,
		source,
		host
	}: {
		label: LabelValue;
		source: {
			/** The upload state of a label, kept beside the value. */
			stateOf(id: string): LabelState;
			readonly snippet: Snippet<[LabelValue, LabelState]> | undefined;
		};
		host: LabelHost;
	} = $props();

	// The host belongs to the label view, which passes the same one for the life of the mount.
	// svelte-ignore state_referenced_locally
	setLabelHost(host);

	const labelState = $derived(source.stateOf(label.id));
</script>

{#if source.snippet}{@render source.snippet(label, labelState)}{:else}<Label
		text={label.text}
		status={labelState.status}
		progress={labelState.progress}
	/>{/if}
