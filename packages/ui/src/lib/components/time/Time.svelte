<!--
@component
A point in time as a `<time>`, formatted with `Intl` in the `Config` locale. With `relative` it
reads against the `now` of `Config`, "2m ago", and changes only when `now` does; its `title` is
the full date and time. An invalid value renders nothing.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { epoch } from '../../format/intl.js';
	import { formatRelativeTime } from '../../format/relative.js';
	import { defaultTimeFormat, formatTime } from '../../format/time.js';

	interface Props extends Omit<HTMLAttributes<HTMLTimeElement>, 'class' | 'children'> {
		/** A `Date` or epoch milliseconds. */
		value: Date | number;
		/** Reads as the distance from the `now` of `Config`, such as "2m ago". */
		relative?: boolean;
		/** An absolute time's format. Defaults to the hour and minute. */
		format?: Intl.DateTimeFormatOptions;
		/** A relative time's unit names. Defaults to `'narrow'`. */
		unitDisplay?: Intl.RelativeTimeFormatStyle;
		/** Milliseconds from `now` at which a relative time becomes a date. Defaults to 7 days. */
		threshold?: number;
		/** The time zone of the text and title. */
		timeZone?: string;
		class?: ClassValue;
		ref?: HTMLTimeElement | null;
	}

	let {
		value,
		relative = false,
		format,
		unitDisplay,
		threshold,
		timeZone,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const rendered = Date.now();
	const ms = $derived(epoch(value));
	const text = $derived(
		relative
			? formatRelativeTime(ms, config.now ?? rendered, config.locale, {
					style: unitDisplay,
					threshold,
					timeZone
				})
			: formatTime(ms, config.locale, {
					...(format ?? defaultTimeFormat),
					...(timeZone === undefined ? {} : { timeZone })
				})
	);
	const title = $derived(
		relative
			? formatTime(ms, config.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone })
			: undefined
	);

	if (DEV) {
		$effect(() => {
			if (relative && config.now === undefined) {
				console.warn(
					'Time: a relative time has no `now` in its Config, so it reads against the time it rendered and does not change'
				);
			}
		});
	}
</script>

{#if text}
	<!-- The text's own script sets its direction, so "2:05 PM" keeps its order in right-to-left text. -->
	<time
		bind:this={ref}
		dir="auto"
		{title}
		{...rest}
		class={className}
		data-slot="time"
		datetime={new Date(ms).toISOString()}>{text}</time
	>
{/if}
