<!--
A tree whose one row, selected, holds an unread ListRowContent with a count, a Badge, a ghost
StatusBadge, a ghost Button, a checked Checkbox, a pressed Toggle, a loading soft link Button, a
disabled pressed Toggle and a disabled Button.
-->
<script lang="ts">
	import { iconMore } from '../../icons/index.js';
	import Badge from '../badge/Badge.svelte';
	import Button from '../button/Button.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import StatusBadge from '../status-badge/StatusBadge.svelte';
	import Toggle from '../toggle/Toggle.svelte';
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
			{/snippet}
		</Tree.Item>
	</Tree.Root>
</div>
