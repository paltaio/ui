<!--
@component
A time as a `<time>`, formatted with `Intl` in the `Config` locale, in tabular figures and on one
line. A point in time, `value`, reads absolute or, with `relative`, against the `now` of `Config`,
"2m ago", and opens a card with its exact date, time and zone on hover, focus or a press unless
`exact` is `false`. With `day` it is the calendar day of `value`, "Today", "Yesterday". With
`start` it is the span to `end`, or to `now` while `end` is not set, "4m 12s". Relative times,
running spans and day labels change only when `now` does. An invalid value renders nothing.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { calendarDay, formatDay } from '../../format/day.js';
	import { durationString, formatElapsed } from '../../format/elapsed.js';
	import { epoch } from '../../format/intl.js';
	import { formatRelativeTime } from '../../format/relative.js';
	import { defaultTimeFormat, exactTimeFormat, formatTime } from '../../format/time.js';
	import * as HoverCard from '../hover-card/index.js';
	import './time.css';

	interface Base extends Omit<HTMLAttributes<HTMLTimeElement>, 'class' | 'children'> {
		class?: ClassValue;
		ref?: HTMLTimeElement | null;
	}

	/** A point in time. */
	interface PointProps extends Base {
		/** A `Date` or epoch milliseconds. */
		value: Date | number;
		/** Reads as the distance from the `now` of `Config`, such as "2m ago". */
		relative?: boolean;
		/** An absolute time's format. Defaults to the hour and minute. */
		format?: Intl.DateTimeFormatOptions;
		/** A relative time's unit names. Defaults to `'narrow'`. */
		unitDisplay?: Intl.RelativeTimeFormatStyle;
		/** Milliseconds from `now` at which a relative time becomes a date. Defaults to 48 hours. */
		threshold?: number;
		/** The exact date, time and zone in a card opened by hover, focus or a press. Defaults to `true`. */
		exact?: boolean;
		/** The time zone of the text and the card. */
		timeZone?: string;
		day?: false;
	}

	/** The calendar day of `value`: "Today", "Yesterday", "Tuesday, Nov 17". */
	interface DayProps extends Base {
		/** A `Date` or epoch milliseconds. */
		value: Date | number;
		day: true;
		/** The time zone the days are counted in. */
		timeZone?: string;
	}

	/** The span from `start` to `end`, or to the `now` of `Config` while `end` is not set. */
	interface SpanProps extends Base {
		/** A `Date` or epoch milliseconds. */
		start: Date | number;
		/** A `Date` or epoch milliseconds. */
		end?: Date | number;
		/** Unit names. Defaults to `'narrow'`, "4m 12s". */
		unitDisplay?: Intl.RelativeTimeFormatStyle;
	}

	type PropKeys = keyof PointProps | keyof DayProps | keyof SpanProps;

	/**
	 * Every shape maps over the same keys, `undefined` where a key is another shape's, so `keyof` of
	 * the union is one key set. With different key sets that each hold a `data-${string}` index
	 * signature, TypeScript expands their intersection past its union size limit (TS2590).
	 */
	type Shape<T> = { [K in PropKeys]?: K extends keyof T ? T[K] : undefined };

	type Props =
		| (Shape<PointProps> & { value: Date | number })
		| (Shape<DayProps> & { value: Date | number; day: true })
		| (Shape<SpanProps> & { start: Date | number });

	let {
		value,
		relative = false,
		format,
		unitDisplay,
		threshold,
		exact = true,
		timeZone,
		day = false,
		start,
		end,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const uid = $props.id();
	const exactId = `palta-time-${uid}`;
	const rendered = Date.now();
	const clock = $derived(config.now ?? rendered);
	const at = $derived(epoch(value ?? Number.NaN));
	const card = $derived(start === undefined && !day && exact);
	// The zone of the text: an absolute time's `format` can carry it.
	const exactZone = $derived(timeZone ?? format?.timeZone);

	const shown = $derived.by(() => {
		if (start !== undefined) {
			const span = (end === undefined ? clock : epoch(end)) - epoch(start);
			const text = formatElapsed(span, config.locale, { style: unitDisplay });
			return text && { text, datetime: durationString(span) };
		}
		if (day) {
			const text = formatDay(at, clock, config.locale, { timeZone });
			return text && { text, datetime: calendarDay(at, timeZone) };
		}
		const text = relative
			? formatRelativeTime(at, clock, config.locale, { style: unitDisplay, threshold, timeZone })
			: formatTime(at, config.locale, {
					...(format ?? defaultTimeFormat),
					...(timeZone === undefined ? {} : { timeZone })
				});
		return text && { text, datetime: new Date(at).toISOString() };
	});

	let trigger: HTMLElement | null = $state(null);

	if (DEV) {
		$effect(() => {
			const live = start === undefined ? relative || day : end === undefined;
			if (live && config.now === undefined) {
				console.warn(
					'Time: a relative time, a running span or a day label has no `now` in its Config, so it reads against the time it rendered and does not change'
				);
			}
		});

		$effect(() => {
			const interactive =
				'a[href], button, label, summary, [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="tab"], [role="treeitem"]';
			if (!trigger?.parentElement?.closest(interactive)) return;
			console.warn(
				'Time: a time with an exact-time card is inside interactive content; pass exact={false}'
			);
		});
	}
</script>

{#snippet element(text: string, datetime: string)}
	<!-- The text's own script sets its direction, so "2:05 PM" keeps its order in right-to-left text. -->
	<time
		bind:this={ref}
		dir="auto"
		{...rest}
		class={['palta-time', className]}
		data-slot="time"
		{datetime}>{text}</time
	>
{/snippet}

{#if shown}
	{#if card}
		<!-- No whitespace between the parts: it would render as a space after the time. -->
		<HoverCard.Root
			><HoverCard.Trigger underline={false} bind:ref={trigger}
				>{@render element(shown.text, shown.datetime)}</HoverCard.Trigger
			><HoverCard.Content aria-labelledby={exactId}
				><span id={exactId}
					>{formatTime(at, config.locale, { ...exactTimeFormat, timeZone: exactZone })}</span
				></HoverCard.Content
			></HoverCard.Root
		>
	{:else}
		{@render element(shown.text, shown.datetime)}
	{/if}
{/if}
