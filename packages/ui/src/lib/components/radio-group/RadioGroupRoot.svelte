<!--
@component
A `role="radiogroup"` element around `RadioGroup.Item`s, native radios that share one `name`. The
arrow keys, Tab, and Space work as on any radio group. Spread a `Field`'s `props` onto it: the
group takes the Field label as its name. A form reset puts back the first `value`. With
`variant="segmented"` the items are segments of a track, the checked one raised. With
`variant="card"` each item is a card, in `columns` columns once the group is at least 30rem wide.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { on } from 'svelte/events';
	import { setRadioGroup } from './context.js';
	import type { RadioGroupOrientation, RadioGroupSize, RadioGroupVariant } from './types.js';
	import '../toggle-group/segment.css';
	import './radio-group.css';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'> {
		/** Bindable. The `value` of the checked item, or `undefined` while none is. */
		value?: string;
		/** Called when the user checks an item. */
		onValueChange?: (value: string) => void;
		/** The name the radios submit with the form under. Generated when absent. */
		name?: string;
		/** Blocks the form submit while no item is checked. */
		required?: boolean;
		/** Disables every item. */
		disabled?: boolean;
		/** Defaults to `radio`. */
		variant?: RadioGroupVariant;
		/** The size of the segments. Defaults to `md`. */
		size?: RadioGroupSize;
		/** The columns of a `card` group once it is at least 30rem wide; one below. Defaults to 1. */
		columns?: 1 | 2 | 3;
		/** Defaults to `horizontal` for `segmented`, and `vertical` otherwise. */
		orientation?: RadioGroupOrientation;
		children?: Snippet;
		class?: ClassValue;
		ref?: HTMLDivElement | null;
	}

	let {
		value = $bindable(),
		onValueChange,
		name,
		required = false,
		disabled = false,
		variant = 'radio',
		size = 'md',
		columns = 1,
		orientation: orientationProp,
		children,
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const orientation = $derived(
		orientationProp ?? (variant === 'segmented' ? 'horizontal' : 'vertical')
	);
	const initial = untrack(() => value);
	const uid = $props.id();
	const groupName = $derived(name ?? `palta-radio-group-${uid}`);
	const steps: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

	/**
	 * The arrows and Tab work the same in every browser: the arrows go round and skip disabled
	 * radios, and Shift+Tab into a group with none checked reaches the last radio.
	 */
	function keyboard(node: HTMLDivElement) {
		/** The radio focus came to from after the group, until Tab goes up. */
		let entered: EventTarget | null = null;
		const radioOf = (event: Event) => {
			const target = event.target;
			return target instanceof HTMLInputElement &&
				target.type === 'radio' &&
				target.name === groupName
				? target
				: null;
		};
		const enabled = () =>
			[...node.querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter(
				(radio) => radio.name === groupName && !radio.disabled
			);
		const off = [
			on(node, 'focusin', (event) => {
				const from = event.relatedTarget;
				entered =
					from instanceof Node &&
					!node.contains(from) &&
					node.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING
						? event.target
						: null;
			}),
			on(node, 'keydown', (event) => {
				const radio = radioOf(event);
				if (!radio || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
					return;
				}
				const radios = enabled();
				if (event.key === 'Tab') {
					// With none checked, Shift+Tab leaves from the first radio, so the browser's move goes
					// out of the group rather than to the first.
					if (event.shiftKey && !radios.some((r) => r.checked)) radios[0]?.focus();
					return;
				}
				let step = steps[event.key];
				const index = radios.indexOf(radio);
				if (!step || index === -1) return;
				const across = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
				if (across && radio.matches(':dir(rtl)')) step = -step;
				event.preventDefault();
				const next = radios[(index + step + radios.length) % radios.length];
				next.focus();
				if (!next.checked) next.click();
			}),
			on(node, 'keyup', (event) => {
				if (event.key !== 'Tab') return;
				const radio = radioOf(event);
				const fromAfter = radio !== null && entered === radio;
				entered = null;
				if (!fromAfter) return;
				const radios = enabled();
				if (!radios.some((r) => r.checked)) radios.at(-1)?.focus();
			})
		];
		return () => {
			for (const stop of off) stop();
		};
	}

	setRadioGroup({
		get value() {
			return value;
		},
		initial,
		get name() {
			return groupName;
		},
		get required() {
			return required;
		},
		get disabled() {
			return disabled;
		},
		get variant() {
			return variant;
		},
		select(next) {
			value = next;
			onValueChange?.(next);
		},
		reset() {
			value = initial;
		}
	});
</script>

<div
	bind:this={ref}
	{@attach keyboard}
	{...rest}
	role="radiogroup"
	aria-required={required ? 'true' : undefined}
	class={['palta-radio-group', variant === 'segmented' && 'palta-segments', className]}
	data-slot="radio-group"
	data-variant={variant}
	data-size={size}
	data-orientation={orientation}
	data-columns={variant === 'card' ? columns : undefined}
>
	{#if variant === 'card'}
		<div class="palta-radio-cards" data-slot="radio-group-cards">
			{@render children?.()}
		</div>
	{:else}
		{@render children?.()}
	{/if}
</div>
