<!--
@component
A point in time as a `<time>`, formatted with `Intl` in the `Config` locale. Inside a
`Message.Root` it names the message after the author; outside one it is a plain `<time>`. An
invalid date renders nothing.
-->
<script lang="ts">
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { formatTime } from '../../format/time.js';
	import { findMessageRoot } from './message.svelte.js';
	import './message.css';

	interface Props extends Omit<HTMLAttributes<HTMLTimeElement>, 'class' | 'children'> {
		/** A `Date` or epoch milliseconds. */
		value: Date | number;
		/** Defaults to the hour and minute. Pass `timeZone` when the page renders on a server. */
		format?: Intl.DateTimeFormatOptions;
		class?: ClassValue;
		/** Used outside a `Message.Root`; inside one the id is the root's, which names the message. */
		id?: string;
		ref?: HTMLTimeElement | null;
	}

	let { value, format, class: className, id, ref = $bindable(null), ...rest }: Props = $props();

	const config = getConfig();
	const root = findMessageRoot();
	const date = $derived(new Date(value));
</script>

{#if !Number.isNaN(date.getTime())}
	<!-- The text's own script sets its direction, so "2:05 PM" keeps its order in right-to-left text. -->
	<time
		bind:this={ref}
		dir="auto"
		{...rest}
		id={root ? root.timeId : id}
		class={['palta-message-time', className]}
		data-slot="message-time"
		datetime={date.toISOString()}>{formatTime(date, config.locale, format)}</time
	>
{/if}
