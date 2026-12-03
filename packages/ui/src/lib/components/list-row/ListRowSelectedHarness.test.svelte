<!--
Two selected rows. A plain row whose `end` holds a StatusBadge, a ghost Button, a link Button, a
disabled Button, a disabled pressed Toggle, a checked and an unchecked Checkbox, an Input, a native
Select, an invalid native Select, a select without the field box, a Textarea, a disabled Input,
Textarea and native Select, an Input with a Button in its end, a ButtonGroup, a ToggleGroup with its
last item pressed, a segmented RadioGroup with nothing checked, a text link in a color of its own
and a HoverCard term in a color of its own. A link row with a Badge in `end`, and a ghost Button, a
link Button, a disabled Button and a HoverCard term in a color of its own in `actions`.
-->
<script lang="ts">
	import { iconClose, iconMore } from '../../icons/index.js';
	import Badge from '../badge/Badge.svelte';
	import Button from '../button/Button.svelte';
	import ButtonGroup from '../button-group/ButtonGroup.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import * as HoverCard from '../hover-card/index.js';
	import Input from '../input/Input.svelte';
	import * as RadioGroup from '../radio-group/index.js';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import Toggle from '../toggle/Toggle.svelte';
	import * as ToggleGroup from '../toggle-group/index.js';
	import ListRow from './ListRow.svelte';
</script>

{#snippet plainEnd()}
	<span style:display="flex" style:flex-wrap="wrap" style:gap="var(--palta-space-1)">
		<StatusBadge variant="ghost" status="success">Done</StatusBadge>
		<Button size="sm" variant="ghost" icon={iconMore} aria-label="Retry backup" />
		<Button size="sm" variant="soft" href="#backup">Open</Button>
		<Button size="sm" variant="ghost" disabled>Delete</Button>
		<Toggle size="sm" pressed disabled>Lock</Toggle>
		<Checkbox aria-label="Keep backup" checked />
		<Checkbox aria-label="Share backup" />
		<Input aria-label="Label" value="nightly" style="inline-size: 6rem" />
		<span class="palta-select">
			<select aria-label="Level"><option>Info</option><option>Debug</option></select>
		</span>
		<span class="palta-select">
			<select aria-label="Priority" aria-invalid="true"
				><option>Low</option><option>High</option></select
			>
		</span>
		<select aria-label="Format"><option>Text</option><option>JSON</option></select>
		<Textarea aria-label="Note" value="Flaky" rows={1} style="inline-size: 6rem" />
		<Input aria-label="Branch" value="main" disabled style="inline-size: 6rem" />
		<Textarea aria-label="Reason" value="Stale" rows={1} disabled style="inline-size: 6rem" />
		<span class="palta-select">
			<select aria-label="Mode" disabled><option>Fast</option><option>Full</option></select>
		</span>
		<Input aria-label="Filter" value="error" style="inline-size: 8rem">
			{#snippet end()}
				<Button variant="ghost" icon={iconClose} aria-label="Clear filter" />
			{/snippet}
		</Input>
		<ButtonGroup aria-label="Pages" size="sm">
			<Button>Previous</Button>
			<Button>Next</Button>
		</ButtonGroup>
		<ToggleGroup.Root value={['wrapped']} size="sm" aria-label="View">
			<ToggleGroup.Item value="raw">Raw</ToggleGroup.Item>
			<ToggleGroup.Item value="wrapped">Wrapped</ToggleGroup.Item>
		</ToggleGroup.Root>
		<RadioGroup.Root variant="segmented" size="sm" aria-label="Scope">
			<RadioGroup.Item value="file">File</RadioGroup.Item>
			<RadioGroup.Item value="folder">Folder</RadioGroup.Item>
		</RadioGroup.Root>
		<a class="app-link" href="#backup-details">Details</a>
		<HoverCard.Root>
			<HoverCard.Trigger class="app-term">retention window</HoverCard.Trigger>
			<HoverCard.Content aria-label="Retention window">Days a backup is kept.</HoverCard.Content>
		</HoverCard.Root>
	</span>
{/snippet}

{#snippet linkEnd()}
	<Badge tone="success">Passed</Badge>
{/snippet}

{#snippet linkActions()}
	<Button size="sm" variant="ghost" icon={iconMore} aria-label="Actions for deploy" />
	<Button size="sm" variant="soft" href="#deploy-log">Log</Button>
	<Button size="sm" variant="ghost" disabled>Archive</Button>
	<HoverCard.Root>
		<HoverCard.Trigger class="app-term">deploy window</HoverCard.Trigger>
		<HoverCard.Content aria-label="Deploy window">Hours a deploy may start.</HoverCard.Content>
	</HoverCard.Root>
{/snippet}

<div
	style:inline-size="40rem"
	style:padding="var(--palta-space-1)"
	style:background-color="var(--palta-color-surface-base)"
>
	<ListRow title="Nightly backup" selected wrap end={plainEnd} data-testid="plain" />
	<ListRow
		title="Deploy"
		href="#deploy"
		selected
		end={linkEnd}
		actions={linkActions}
		data-testid="link"
	/>
</div>

<style>
	/* An app's own link color, outside the library's cascade layers. */
	.app-link {
		color: rgb(0 160 0);
	}

	/* An app's own term color, outside the library's cascade layers; the trigger is a component. */
	:global(.app-term) {
		color: rgb(0 160 0);
	}
</style>
