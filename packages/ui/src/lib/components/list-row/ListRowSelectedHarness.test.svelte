<!--
Two selected rows. A plain row whose `end` holds a StatusBadge, a ghost Button, a link Button, a
disabled Button, a disabled pressed Toggle, a checked and an unchecked Checkbox, an Input, a native
Select, an invalid native Select, a select without the field box, a Textarea, and a disabled Input,
Textarea and native Select. A link row with a Badge in `end`, and a ghost Button, a link Button and
a disabled Button in `actions`.
-->
<script lang="ts">
	import { iconMore } from '../../icons/index.js';
	import Badge from '../badge/Badge.svelte';
	import Button from '../button/Button.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import Input from '../input/Input.svelte';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import Toggle from '../toggle/Toggle.svelte';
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
	</span>
{/snippet}

{#snippet linkEnd()}
	<Badge tone="success">Passed</Badge>
{/snippet}

{#snippet linkActions()}
	<Button size="sm" variant="ghost" icon={iconMore} aria-label="Actions for deploy" />
	<Button size="sm" variant="soft" href="#deploy-log">Log</Button>
	<Button size="sm" variant="ghost" disabled>Archive</Button>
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
