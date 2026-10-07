<script lang="ts">
	import { Button, ButtonGroup, Separator } from '#lib';
	import {
		iconBack,
		iconClone,
		iconCut,
		iconForward,
		iconPaste,
		iconUndo,
		iconZoomin,
		iconZoomout
	} from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const sections = [
		{ title: 'General', text: 'Name, language, and time zone of the workspace.' },
		{ title: 'Notifications', text: 'Email and desktop alerts for failed jobs.' },
		{ title: 'Storage', text: '38.2 GB of 100 GB used. Snapshots are kept for 30 days.' }
	];
</script>

<ComponentPage name="Separator">
	<Example title="Between sections">
		<div class="sections">
			{#each sections as { title, text }, index (title)}
				{#if index > 0}
					<Separator />
				{/if}
				<div class="section">
					<h3>{title}</h3>
					<p>{text}</p>
				</div>
			{/each}
		</div>
	</Example>

	<Example title="Vertical, in a row of text">
		<div class="meta">
			<span>24 files</span>
			<Separator orientation="vertical" />
			<span>3.2 MB</span>
			<Separator orientation="vertical" />
			<span>Updated 4 minutes ago</span>
		</div>
	</Example>

	<Example title="Between groups of controls">
		<div class="toolbar">
			<ButtonGroup aria-label="Edit" variant="ghost">
				<Button icon={iconUndo} aria-label="Undo" />
				<Button icon={iconCut} aria-label="Cut" />
				<Button icon={iconClone} aria-label="Copy" />
				<Button icon={iconPaste} aria-label="Paste" />
			</ButtonGroup>
			<Separator orientation="vertical" decorative={false} />
			<ButtonGroup aria-label="Zoom" variant="ghost">
				<Button icon={iconZoomout} aria-label="Zoom out" />
				<Button>100%</Button>
				<Button icon={iconZoomin} aria-label="Zoom in" />
			</ButtonGroup>
		</div>
	</Example>

	<Example title="In a button group">
		<ButtonGroup aria-label="History">
			<Button icon={iconBack} aria-label="Back" />
			<Button icon={iconForward} aria-label="Forward" />
			<Separator orientation="vertical" />
			<Button>Today</Button>
		</ButtonGroup>
		<ButtonGroup aria-label="Deploy" variant="primary">
			<Button>Deploy</Button>
			<Separator orientation="vertical" />
			<Button>Schedule</Button>
		</ButtonGroup>
	</Example>
</ComponentPage>

<style>
	.sections {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: 100%;
	}

	.section {
		display: grid;
		gap: var(--palta-space-1);
	}

	h3 {
		margin: 0;
		font-size: var(--palta-text-body);
		line-height: var(--palta-leading-body);
		font-weight: var(--palta-weight-medium);
	}

	p {
		margin: 0;
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.meta {
		display: flex;
		gap: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.toolbar {
		display: flex;
		gap: var(--palta-space-2);
	}
</style>
