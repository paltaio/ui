<script lang="ts">
	import Config from '../../config/Config.svelte';
	import type { Direction } from '../../config/context.js';
	import { iconClose, iconEdit } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Kbd from '../kbd/Kbd.svelte';
	import * as Tooltip from './index.js';
	import type { TooltipAlign, TooltipSide } from './types.js';

	let {
		delayDuration = 0,
		skipDelayDuration = 300,
		side,
		align,
		dir = 'ltr',
		open = $bindable(false),
		onOpenChange
	}: {
		delayDuration?: number;
		skipDelayDuration?: number;
		side?: TooltipSide;
		align?: TooltipAlign;
		dir?: Direction;
		open?: boolean;
		onOpenChange?: (open: boolean) => void;
	} = $props();
</script>

<input aria-label="Start" />

<Config {dir}>
	<div {dir} style:padding-inline="var(--palta-space-12)">
		<Tooltip.Provider {delayDuration} {skipDelayDuration}>
			<Tooltip.Root bind:open {onOpenChange}>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconEdit} aria-label="Edit" />
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content {side} {align}>Edit the file <Kbd>E</Kbd></Tooltip.Content>
			</Tooltip.Root>

			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button {...props} icon={iconClose} aria-label="Close" />
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content>Close</Tooltip.Content>
			</Tooltip.Root>

			<Tooltip.Root>
				<!-- An unstyled button takes the engine's system colors. In a dark color scheme WebKit
				pairs white text with a light gray face, which fails the contrast check. -->
				<Tooltip.Trigger style="color: inherit; background: none">Plain</Tooltip.Trigger>
				<Tooltip.Content>Opens the plain view</Tooltip.Content>
			</Tooltip.Root>
		</Tooltip.Provider>
	</div>
</Config>

<p>Outside</p>
