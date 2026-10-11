<!-- An EditableText named Name with a button that toggles it, its value, and a line below. -->
<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import Button from '../button/Button.svelte';
	import EditableText from './EditableText.svelte';

	type Props = Omit<ComponentProps<typeof EditableText>, 'label'> & {
		/** Shows the toggle button. */
		button?: boolean;
		theme?: string;
		/** Sets the panel duration. Without it, motion is reduced. */
		panelDuration?: string;
		reducedMotion?: boolean;
		width?: string;
	};

	let {
		value = $bindable('web-01'),
		editing = $bindable(false),
		button = true,
		theme,
		panelDuration,
		reducedMotion = false,
		width = '320px',
		...rest
	}: Props = $props();
</script>

<div
	data-theme={theme}
	data-rm={panelDuration === undefined || reducedMotion ? '' : undefined}
	style:--palta-duration-panel={panelDuration}
	style:inline-size={width}
	style:padding="16px"
	style:background-color="var(--palta-color-surface-card)"
>
	<div style:display="flex" style:align-items="center" style:gap="8px">
		<EditableText bind:value bind:editing label="Name" style="flex: 1" {...rest} />
		{#if button}
			<Button
				size="sm"
				variant="ghost"
				style="inline-size: 4rem"
				onclick={() => (editing = !editing)}
			>
				{editing ? 'Done' : 'Edit'}
			</Button>
		{/if}
	</div>
	<p data-testid="value">{value}</p>
	<p data-testid="below">Below</p>
</div>
