<script lang="ts">
	import { Button, ButtonGroup, Kbd, Tooltip } from '#lib';
	import {
		iconBack,
		iconClone,
		iconDownload,
		iconEdit,
		iconForward,
		iconHistory,
		iconPin,
		iconRefresh,
		iconSearch
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const toolbar = [
		{ icon: iconEdit, label: 'Edit' },
		{ icon: iconClone, label: 'Duplicate' },
		{ icon: iconDownload, label: 'Download' },
		{ icon: iconPin, label: 'Pin' }
	];
	const sides = ['top', 'right', 'bottom', 'left'] as const;
	const history = [
		{ icon: iconBack, label: 'Previous day', tip: 'Previous day' },
		{ icon: undefined, label: 'Today', tip: 'Jump to today' },
		{ icon: iconForward, label: 'Next day', tip: 'Next day' }
	];

	let open = $state(false);
</script>

<ComponentPage name="Tooltip" imports={['Tooltip', 'Kbd']}>
	<Example title="Icon buttons">
		{#each toolbar as { icon, label } (label)}
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" {icon} aria-label={label} />
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content>{label}</Tooltip.Content>
			</Tooltip.Root>
		{/each}
	</Example>

	<Example title="With a shortcut">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconSearch} aria-keyshortcuts="Control+K">Search</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>Search files <Kbd>Ctrl</Kbd> <Kbd>K</Kbd></Tooltip.Content>
		</Tooltip.Root>
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconRefresh} aria-label="Refresh" aria-keyshortcuts="R" />
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>Reload the list <Kbd>R</Kbd></Tooltip.Content>
		</Tooltip.Root>
	</Example>

	<Example title="Sides">
		{#each sides as side (side)}
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button {...props}>{side[0].toUpperCase() + side.slice(1)}</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content {side}>Placed on the {side}</Tooltip.Content>
			</Tooltip.Root>
		{/each}
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Bottom start</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" align="start">Aligned to the start edge</Tooltip.Content>
		</Tooltip.Root>
	</Example>

	<Example title="Long text">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconHistory}>Retention</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content>
				Snapshots older than 30 days are removed every night at 02:00, except pinned ones and the
				latest snapshot of each guest.
			</Tooltip.Content>
		</Tooltip.Root>
	</Example>

	<Example title="In a button group">
		<ButtonGroup aria-label="History">
			{#each history as { icon, label, tip } (label)}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							{#if icon}
								<Button {...props} {icon} aria-label={label} />
							{:else}
								<Button {...props}>{label}</Button>
							{/if}
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom">{tip}</Tooltip.Content>
				</Tooltip.Root>
			{/each}
		</ButtonGroup>
	</Example>

	<Example title="Controlled">
		<Button onclick={() => (open = !open)}>{open ? 'Hide tooltip' : 'Show tooltip'}</Button>
		<Tooltip.Root bind:open>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button {...props} variant="ghost" icon={iconEdit} aria-label="Edit" />
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="right">Edit the snapshot name</Tooltip.Content>
		</Tooltip.Root>
	</Example>
</ComponentPage>
