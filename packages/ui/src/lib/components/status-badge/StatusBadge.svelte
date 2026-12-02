<!--
@component
A `Badge` for a state: the glyph in the status color, and the children as the state's name. `state`
sets the tone and the glyph of one of six states; `status` takes a tone and its glyph, and apps map
their own states onto it: work that is running or updating is `progress`. With a `reason` or an
`action` it renders a group: the badge, the reason under it and the action after them. A reason
the two lines cut is a button and the action a button or a link, so a badge with a reason or an
action never goes inside a link or a button.
-->
<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import type { IconData } from '../../icons/types.js';
	import Badge from '../badge/Badge.svelte';
	import type { BadgeTone } from '../badge/types.js';
	import * as HoverCard from '../hover-card/index.js';
	import { observeCut } from './cut.js';
	import { stateIcons, stateTones, statusIcons } from './icons.js';
	import type { StatusBadgeState } from './types.js';

	type Props = Omit<ComponentProps<typeof Badge>, 'tone'> &
		(
			| { status: BadgeTone; state?: never }
			| {
					/** Sets the tone and the glyph. Pass it or `status`. */
					state: StatusBadgeState;
					status?: never;
			  }
		) & {
			/** Replaces the status glyph. */
			icon?: IconData;
			/**
			 * Why the state holds. Shown under the state on up to two lines; when the lines cut it, it
			 * opens a card with the whole text.
			 */
			reason?: string;
			/** After the state and its reason: a link or a small button. */
			action?: Snippet;
		};

	let {
		status,
		state: stateName,
		icon,
		reason,
		action,
		id,
		variant = 'soft',
		class: className,
		ref = $bindable(null),
		...rest
	}: Props = $props();

	const uid = $props.id();
	const tone = $derived(stateName ? stateTones[stateName] : status);
	const glyph = $derived(
		icon ?? (stateName ? stateIcons[stateName] : status && statusIcons[status])
	);
	const stateId = $derived(id ?? `${uid}-state`);
	const badgeId = $derived(reason ? stateId : id);

	// The reason is a card trigger while the two lines cut it, and stays one while it has focus or
	// its card is open or closing, so a resize never drops focus or ends a card before its exit does.
	let cut = $state(false);
	let focused = $state(false);
	let card: HTMLDivElement | null = $state(null);

	// A new `reason` observes the group again, which measures again; so does an action that comes or
	// goes, since observeCut observes the action too.
	function watchCut(group: HTMLElement) {
		void action;
		if (!reason) return;
		return observeCut(group, (value) => (cut = value));
	}

	// A trigger removed while it holds focus, such as by an emptied `reason`, may get no blur, so
	// its removal ends the hold. The card's ref resets on its own when the card leaves.
	function endHold() {
		return () => {
			focused = false;
		};
	}
</script>

{#snippet badge()}
	<Badge
		bind:ref
		{...rest}
		id={badgeId}
		{variant}
		class={['palta-status-badge', className]}
		{tone}
		icon={glyph}
	/>
{/snippet}

{#if reason || action}
	<span
		class="palta-status-badge-group"
		data-slot="status-badge-group"
		data-variant={variant}
		data-reason={reason ? '' : undefined}
		data-action={action ? '' : undefined}
		{@attach watchCut}
	>
		{@render badge()}
		{#if reason}
			{#if cut || focused || card}
				<HoverCard.Root>
					<HoverCard.Trigger>
						{#snippet child({ props })}
							<button
								{...props}
								aria-describedby={undefined}
								type="button"
								class="palta-plain-button palta-hover-card-trigger palta-status-badge-reason"
								data-slot="status-badge-reason"
								data-underline=""
								onfocus={() => (focused = true)}
								onblur={() => (focused = false)}
								{@attach endHold}
								><span class="palta-status-badge-reason-text">{reason}</span></button
							>
						{/snippet}
					</HoverCard.Trigger>
					<HoverCard.Content bind:ref={card} aria-labelledby={stateId} width="wide"
						><span class="palta-status-badge-card-text">{reason}</span></HoverCard.Content
					>
				</HoverCard.Root>
			{:else}
				<span class="palta-status-badge-reason" data-slot="status-badge-reason"
					><span class="palta-status-badge-reason-text">{reason}</span></span
				>
			{/if}
		{/if}
		{#if action}
			<span class="palta-status-badge-action" data-slot="status-badge-action"
				>{@render action()}</span
			>
		{/if}
	</span>
{:else}
	{@render badge()}
{/if}
