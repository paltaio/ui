<!--
A tree whose one row, selected, holds an unread ListRowContent with a count, a Badge, a ghost
StatusBadge, a ghost Button, a checked Checkbox, a pressed Toggle, a loading soft link Button, a
disabled pressed Toggle, a disabled Button, an Input, a native Select, an invalid native Select, a
Textarea, a disabled Input, Textarea and native Select, an Input with a Button in its end, a
ButtonGroup, a ToggleGroup with its last item pressed, a segmented RadioGroup with nothing checked,
a text link in a color of its own, a link Button and a HoverCard term in a color of its own.
-->
<script lang="ts">
	import { iconClose, iconMore } from '../../icons/index.js';
	import Badge from '../badge/Badge.svelte';
	import Button from '../button/Button.svelte';
	import ButtonGroup from '../button-group/ButtonGroup.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import * as HoverCard from '../hover-card/index.js';
	import Input from '../input/Input.svelte';
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import * as RadioGroup from '../radio-group/index.js';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import Toggle from '../toggle/Toggle.svelte';
	import * as ToggleGroup from '../toggle-group/index.js';
	import * as Tree from './index.js';
</script>

<div style="inline-size: 24rem">
	<Tree.Root label="Files" selected="build">
		<Tree.Item value="build">
			{#snippet row()}
				<ListRowContent title="build.log" unread={3} />
				<Badge tone="success">Passed</Badge>
				<StatusBadge variant="ghost" status="success">Done</StatusBadge>
				<Button size="sm" variant="ghost" icon={iconMore} aria-label="Actions for build.log" />
				<Checkbox aria-label="Keep build.log" checked />
				<Toggle size="sm" pressed>Pin</Toggle>
				<Button size="sm" variant="soft" href="#" loading aria-label="Open build.log">Open</Button>
				<Toggle size="sm" pressed disabled>Lock</Toggle>
				<Button size="sm" variant="ghost" disabled>Delete</Button>
				<Input aria-label="Label" value="nightly" style="inline-size: 6rem" />
				<span class="palta-select">
					<select aria-label="Level"><option>Info</option><option>Debug</option></select>
				</span>
				<span class="palta-select">
					<select aria-label="Priority" aria-invalid="true"
						><option>Low</option><option>High</option></select
					>
				</span>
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
				<a class="app-link" href="#build-details">Details</a>
				<Button size="sm" variant="soft" href="#build-history">History</Button>
				<HoverCard.Root>
					<HoverCard.Trigger class="app-term">retention window</HoverCard.Trigger>
					<HoverCard.Content aria-label="Retention window">
						Days a build log is kept.
					</HoverCard.Content>
				</HoverCard.Root>
			{/snippet}
		</Tree.Item>
	</Tree.Root>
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
