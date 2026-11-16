<!--
@component
A time of day typed or stepped segment by segment: the hour, the minute and, on a 12-hour clock, the
day period, in the hour cycle, digits and order of the `Config` locale. The value is `HH:mm`, or
`''` while a segment is empty. `class` goes to the box, `aria-invalid` marks the box and every
segment, and `required` sets `aria-required` on every segment; other attributes go to the group.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { untrack } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { getConfig } from '../../config/context.js';
	import { numberFormat } from '../../format/intl.js';
	import { at, clockOf, parseValue, partsOf, timeFormat, type Part } from './clock.js';
	import { TimeFieldState, type Move } from './time-field.svelte.js';
	import type { TimeFieldHourCycle } from './types.js';
	import '../input/input.css';
	import './time-field.css';

	interface Props extends Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'children' | 'role' | 'dir' | 'aria-invalid'
	> {
		/** Bindable. `HH:mm` from `00:00` to `23:59`, or `''` while a segment is empty. */
		value?: string;
		/** Called with the value after each edit by the user that changes it. */
		onValueChange?: (value: string) => void;
		/** A 12-hour or 24-hour clock in place of the locale's. */
		hourCycle?: TimeFieldHourCycle;
		/** Defaults to `md`. The heights of the `Input` sizes. */
		size?: 'sm' | 'md';
		disabled?: boolean;
		required?: boolean;
		'aria-invalid'?: boolean | 'true' | 'false';
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(''),
		onValueChange,
		hourCycle,
		size = 'md',
		disabled = false,
		required = false,
		id,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledby,
		'aria-describedby': ariaDescribedby,
		'aria-invalid': ariaInvalid,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const config = getConfig();
	const uid = $props.id();
	const groupId = $derived(id ?? `${uid}-group`);
	const valueId = `${uid}-value`;
	const nameIds: Record<Part, string> = {
		hour: `${uid}-hour`,
		minute: `${uid}-minute`,
		dayPeriod: `${uid}-day-period`
	};
	/** `autocorrect` is a global attribute, which `svelte/elements` types on inputs only. */
	const noAutocorrect = { autocorrect: 'off' };
	const invalid = $derived(ariaInvalid === true || ariaInvalid === 'true');

	const field = untrack(() => new TimeFieldState(value, clockOf(config.locale, hourCycle)));
	let group: HTMLDivElement | null = $state(null);

	// A value from outside replaces the segments unless it is the echo of the last value they made;
	// a new locale or hour cycle shows the value in the new clock.
	$effect.pre(() => {
		const incoming = value;
		const clock = clockOf(config.locale, hourCycle);
		untrack(() => {
			if (incoming !== field.held) field.load(incoming, clock);
			else if (clock !== field.clock) field.load(field.held, clock);
		});
	});

	$effect(() => {
		if (DEV && value && parseValue(value) === null) {
			console.warn(`TimeField: "${value}" is not a time from 00:00 to 23:59 as HH:mm`);
		}
	});

	function digits(n: number, length: number) {
		const options = { minimumIntegerDigits: length, useGrouping: false };
		return numberFormat(field.clock.locale, options).format(n);
	}

	const texts: Record<Part, string> = $derived({
		hour: field.hour === null ? '--' : digits(field.hour, 2),
		minute: field.minute === null ? '--' : digits(field.minute, 2),
		dayPeriod: field.clock.periods[field.dayPeriod ?? 0]
	});

	/** Two texts each segment keeps room for, so it holds its width while its value changes. */
	const room: Record<Part, [string, string]> = $derived({
		hour: [digits(0, 2), '--'],
		minute: [digits(0, 2), '--'],
		dayPeriod: [field.clock.periods[0], field.clock.periods[1]]
	});

	const described = $derived.by(() => {
		const minutes = field.minutes;
		return minutes === null ? '' : timeFormat(field.clock, true).format(at(0, minutes));
	});

	function valuetext(part: Part) {
		const current = field[part];
		if (current === null) return config.messages.timeEmpty;
		if (part !== 'hour') return texts[part];
		if (field.twelve && field.dayPeriod === null) return digits(current, 1);
		return timeFormat(field.clock, false).format(at(field.hours24(current, field.dayPeriod ?? 0)));
	}

	const segmentNodes = () => [
		...(group?.querySelectorAll<HTMLElement>('[data-slot="time-field-segment"]') ?? [])
	];

	function focusPart(part: Part | undefined) {
		const node = segmentNodes().find((entry) => entry.dataset.segment === part);
		node?.focus();
	}

	/** The segments as they sit on screen from left to right. */
	function screenOrder(rtl: boolean) {
		return rtl ? partsOf([...field.clock.row].reverse()) : field.clock.parts;
	}

	const neighbor = (part: Part, step: 1 | -1) =>
		field.clock.parts[field.clock.parts.indexOf(part) + step];

	function commit() {
		const next = field.value;
		if (next === field.held) return;
		field.held = next;
		value = next;
		onValueChange?.(next);
	}

	/**
	 * Types text one character at a time into the segment focused when it arrives. Once the day
	 * period has focus, it takes the rest of the text at once.
	 */
	function typeText(start: Part, text: string) {
		const chars = [...text];
		let part = start;
		for (let index = 0; index < chars.length; index++) {
			let move: Move;
			if (part === 'dayPeriod') {
				move = field.typePeriod(chars.slice(index).join(''));
				index = chars.length;
			} else {
				move = field.type(part, chars[index]);
			}
			commit();
			const next = move === 'next' ? neighbor(part, 1) : undefined;
			if (next) {
				focusPart(next);
				part = next;
			}
		}
	}

	function erase(part: Part, back: boolean) {
		if (field.remove(part)) commit();
		else if (back) focusPart(neighbor(part, -1));
	}

	/** Writes a segment's text and keeps the selection collapsed at its end while it has focus. */
	function write(node: HTMLElement, part: Part) {
		node.textContent = texts[part];
		if (node.ownerDocument.activeElement === node) {
			node.ownerDocument.getSelection()?.collapse(node, node.childNodes.length);
		}
	}

	function keydown(event: KeyboardEvent, part: Part) {
		if (disabled || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
		switch (event.key) {
			case 'ArrowLeft':
			case 'ArrowRight': {
				event.preventDefault();
				const order = screenOrder(group?.matches(':dir(rtl)') ?? false);
				focusPart(order[order.indexOf(part) + (event.key === 'ArrowRight' ? 1 : -1)]);
				return;
			}
			case 'ArrowUp':
			case 'ArrowDown':
			case 'PageUp':
			case 'PageDown':
			case 'Home':
			case 'End':
				event.preventDefault();
				field.step(part, event.key);
				commit();
				return;
			case 'Backspace':
			case 'Delete':
				event.preventDefault();
				erase(part, event.key === 'Backspace');
		}
	}

	function beforeinput(event: InputEvent, part: Part) {
		if (event.cancelable) event.preventDefault();
		if (disabled) return;
		switch (event.inputType) {
			case 'insertText':
			case 'insertReplacementText':
				typeText(part, event.data ?? event.dataTransfer?.getData('text/plain') ?? '');
				return;
			case 'deleteContentBackward':
				erase(part, true);
				return;
			case 'deleteContentForward':
				erase(part, false);
		}
	}

	/** An input method composing on the day period: its text is matched as it changes. */
	function input(event: Event, part: Part) {
		if (disabled || part !== 'dayPeriod') return;
		if (!(event instanceof InputEvent) || event.inputType !== 'insertCompositionText') return;
		const move = field.typePeriod(event.data ?? '');
		commit();
		write(event.currentTarget as HTMLElement, part);
		if (move === 'next') focusPart(neighbor(part, 1));
	}

	function compositionend(event: CompositionEvent, part: Part) {
		const node = event.currentTarget as HTMLElement;
		if (!disabled && part !== 'dayPeriod') typeText(part, event.data);
		write(node, part);
	}

	function paste(event: ClipboardEvent) {
		event.preventDefault();
		if (disabled) return;
		const minutes = field.parse(event.clipboardData?.getData('text/plain') ?? '');
		if (minutes === null) return;
		field.reset();
		field.set(minutes);
		commit();
	}

	function focus(event: FocusEvent) {
		const node = event.currentTarget as HTMLElement;
		field.reset();
		node.ownerDocument.getSelection()?.collapse(node, node.childNodes.length);
	}

	/** A press on the box beside the segments focuses the first empty one, else the last. */
	function press(event: MouseEvent) {
		if (disabled || event.button !== 0) return;
		const target = event.target instanceof Element ? event.target : null;
		if (target?.closest('[data-slot="time-field-segment"]')) return;
		event.preventDefault();
		const nodes = segmentNodes();
		(nodes.find((node) => node.hasAttribute('data-placeholder')) ?? nodes.at(-1))?.focus();
	}
</script>

{#snippet segment(part: Part)}
	<span
		{@attach (node) => write(node, part)}
		role="spinbutton"
		contenteditable={disabled ? 'false' : 'true'}
		tabindex={disabled ? undefined : 0}
		class="palta-time-field-segment"
		data-slot="time-field-segment"
		data-segment={part}
		data-placeholder={field[part] === null ? '' : undefined}
		data-room-a={room[part][0]}
		data-room-b={room[part][1]}
		aria-labelledby={[nameIds[part], ariaLabelledby ?? (ariaLabel ? groupId : undefined)]
			.filter(Boolean)
			.join(' ')}
		aria-describedby={invalid || part === field.clock.parts[0] ? ariaDescribedby : undefined}
		aria-valuemin={field.range(part)[0]}
		aria-valuemax={field.range(part)[1]}
		aria-valuenow={field[part] ?? undefined}
		aria-valuetext={valuetext(part)}
		aria-invalid={invalid ? 'true' : undefined}
		aria-required={required ? 'true' : undefined}
		aria-disabled={disabled ? 'true' : undefined}
		inputmode={part === 'dayPeriod' ? 'text' : 'numeric'}
		spellcheck="false"
		{...noAutocorrect}
		autocapitalize="off"
		onkeydown={(event) => keydown(event, part)}
		onbeforeinput={(event) => beforeinput(event, part)}
		oninput={(event) => input(event, part)}
		oncompositionend={(event) => compositionend(event, part)}
		onpaste={paste}
		onfocus={focus}
	></span>
{/snippet}

{#snippet literal(text: string)}
	<span class="palta-time-field-literal" data-slot="time-field-literal" aria-hidden="true"
		>{text}</span
	>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={ref}
	class={['palta-input', 'palta-time-field', className]}
	data-slot="time-field"
	data-size={size}
	data-disabled={disabled ? '' : undefined}
	data-invalid={invalid ? '' : undefined}
	onmousedown={press}
>
	<div
		bind:this={group}
		{...rest}
		role="group"
		id={groupId}
		aria-label={ariaLabel}
		aria-labelledby={ariaLabelledby}
		aria-describedby={[described && valueId, ariaDescribedby].filter(Boolean).join(' ') ||
			undefined}
		class="palta-time-field-group"
		data-slot="time-field-group"
	>
		{#key field.clock}
			{#each field.clock.row as item, index (index)}
				{#if item.kind === 'time'}
					<span dir="ltr" class="palta-time-field-time" data-slot="time-field-time">
						{#each item.items as entry, position (position)}
							{#if entry.kind === 'literal'}
								{@render literal(entry.text)}
							{:else}
								{@render segment(entry.kind)}
							{/if}
						{/each}
					</span>
				{:else if item.kind === 'literal'}
					{@render literal(item.text)}
				{:else}
					{@render segment('dayPeriod')}
				{/if}
			{/each}
		{/key}
	</div>
	<span id={nameIds.hour} hidden>{config.messages.timeHour}</span>
	<span id={nameIds.minute} hidden>{config.messages.timeMinute}</span>
	<span id={nameIds.dayPeriod} hidden>{config.messages.timeDayPeriod}</span>
	<span id={valueId} hidden>{described}</span>
</div>
