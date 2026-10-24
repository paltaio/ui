<!--
@component
A row in a transcript that is no one's message: a note such as "Session resumed", or a divider
with a label such as "Today".
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import type { IconData } from '../../icons/types.js';
	import type { BadgeTone } from '../badge/types.js';
	import Icon from '../icon/Icon.svelte';
	import { Arrival } from '../../motion/enter.svelte.js';
	import './marker.css';
	import '../../motion/enter.css';

	type Props = Omit<
		HTMLAttributes<HTMLDivElement>,
		'class' | 'role' | 'aria-label' | 'aria-labelledby'
	> & {
		/** Makes the text a heading of this level. */
		level?: 2 | 3 | 4 | 5 | 6;
		class?: ClassValue;
		children: Snippet;
		ref?: HTMLDivElement | null;
	} & (
			| {
					/** `divider` centers the text between two lines. Defaults to `note`. */
					variant?: 'note';
					/** Shown before the text, decorative. */
					icon?: IconData;
					/** The status color of the icon. Defaults to `neutral`. */
					tone?: BadgeTone;
			  }
			| { variant: 'divider'; icon?: never; tone?: never }
		);

	let {
		variant = 'note',
		icon,
		tone = 'neutral',
		level,
		class: className,
		children,
		ref = $bindable(null),
		onanimationend,
		...rest
	}: Props = $props();

	const arrival = new Arrival();
</script>

<div
	bind:this={ref}
	{...rest}
	class={['palta-marker', className]}
	data-entering={arrival.entering ? '' : undefined}
	onanimationend={arrival.entering
		? (event) => {
				arrival.end(event, event.currentTarget);
				onanimationend?.(event);
			}
		: onanimationend}
	data-slot="marker"
	data-variant={variant}
	data-tone={tone}
>
	{#if icon}
		<span class="palta-marker-icon" data-slot="marker-icon" aria-hidden="true">
			<Icon {icon} />
		</span>
	{/if}
	<span
		class="palta-marker-content"
		data-slot="marker-content"
		role={level ? 'heading' : undefined}
		aria-level={level}
	>
		{@render children()}
	</span>
</div>
