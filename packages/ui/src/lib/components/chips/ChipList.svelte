<!--
@component
The chips of a field that holds several values, from a `Chips`: a list of soft Badges, each with a
remove button out of the tab order. Renders nothing while there are no chips.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { getConfig } from '../../config/context.js';
	import { iconClose } from '../../icons/index.js';
	import '../../motion/enter.css';
	import Badge from '../badge/Badge.svelte';
	import Icon from '../icon/Icon.svelte';
	import type { Chips } from './chips.svelte.js';
	import './chips.css';

	interface Props {
		chips: Chips;
		disabled: boolean;
		/** The `data-slot` of the list, of each chip, of its text, and of its remove button. */
		slots: { list: string; chip: string; text: string; remove: string };
		/** The hidden element that holds the chips' labels, for the field's description. */
		labels: { id: string; slot: string };
	}

	let { chips, disabled, slots, labels }: Props = $props();

	const config = getConfig();
	const listFormat = $derived(new Intl.ListFormat(config.locale, { type: 'conjunction' }));
	const staying = $derived(chips.shown.some((chip) => chip.leaving === null));

	// Where everything shows is read before the DOM takes the new chips, and each part that moved
	// slides from there once it has.
	$effect.pre(() => {
		void chips.items;
		untrack(() => chips.update());
	});

	$effect(() => {
		void chips.shown;
		untrack(() => chips.play());
	});

	$effect(() => () => untrack(() => chips.reset()));

	const arrivals = ['palta-enter', 'palta-enter-still'];
	const exits = ['palta-chip-leave', 'palta-chip-gone'];

	function ended(event: AnimationEvent, key: string) {
		if (event.target !== event.currentTarget) return;
		if (arrivals.includes(event.animationName)) chips.entered(key);
		else if (exits.includes(event.animationName)) chips.ended(key);
	}
</script>

{#if chips.shown.length > 0}
	<!-- WebKit drops list semantics from a list without bullets unless it has the role. -->
	<ul
		{@attach chips.attachList}
		class="palta-chips"
		data-slot={slots.list}
		role={staying ? 'list' : 'none'}
	>
		{#each chips.shown as chip (chip.key)}
			<!-- A chip removed during its arrival fades out from the opacity it had reached. -->
			<li
				class="palta-chip"
				data-slot={slots.chip}
				data-chip=""
				data-key={chip.key}
				data-entering={chips.entering(chip.key) ? '' : undefined}
				data-leaving={chip.leaving ?? undefined}
				inert={chip.leaving !== null}
				style:left={chip.leaving === 'out' && chip.place ? `${chip.place.x}px` : undefined}
				style:top={chip.leaving === 'out' && chip.place ? `${chip.place.y}px` : undefined}
				style:inline-size={chip.leaving === 'out' && chip.place
					? `${chip.place.width}px`
					: undefined}
				style:opacity={chip.place && chip.place.opacity < 1 ? chip.place.opacity : undefined}
				onanimationend={(event) => ended(event, chip.key)}
			>
				<Badge tone={disabled ? 'disabled' : 'neutral'}>
					<span class="palta-chip-text" data-slot={slots.text}
						>{chip.label}<span class="palta-chip-baseline"></span></span
					>
					<button
						{@attach chips.attachRemove(chip.key)}
						type="button"
						tabindex="-1"
						class="palta-chip-remove"
						data-slot={slots.remove}
						data-chip-remove=""
						aria-label={config.messages.removeTag.replace('{tag}', () => chip.label)}
						{disabled}
					>
						<Icon icon={iconClose} />
					</button>
				</Badge>
			</li>
		{/each}
	</ul>
{/if}
{#each chips.handovers as handover (handover.id)}
	<span
		class="palta-chip-handover"
		data-handover={handover.id}
		data-scrolled={handover.scroll > 0 ? '' : undefined}
		aria-hidden="true"
		style:left={handover.rtl ? undefined : `${handover.x}px`}
		style:right={handover.rtl ? `${handover.x}px` : undefined}
		style:top={`${handover.y}px`}
		style:inline-size={`${handover.width}px`}
		style:block-size={`${handover.height}px`}
		style:text-indent={handover.scroll > 0 ? `${-handover.scroll}px` : undefined}
		onanimationend={(event) => {
			if (event.target === event.currentTarget) chips.handedOver(handover.id);
		}}><span>{handover.text}<span class="palta-chip-baseline"></span></span></span
	>
{/each}
{#if chips.items.length > 0}
	<span hidden id={labels.id} data-slot={labels.slot}
		>{listFormat.format(chips.items.map((chip) => chip.label))}</span
	>
{/if}
