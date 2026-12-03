<!--
A table of two selected rows. The first holds a ListRowContent, a ghost Button, a soft Button, a
link Button, a loading soft link Button, a disabled Button, a disabled pressed Toggle, a checked and
an unchecked Checkbox, a native Select, an invalid native Select, a select without the field box, an
Input, a Textarea, a disabled Input, Textarea and native Select, an Input with a Button in its end,
and a HoverCard term in a color of its own; the second an unread ListRowContent with a dot.
-->
<script lang="ts">
	import { iconClose, iconMore } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import Checkbox from '../checkbox/Checkbox.svelte';
	import * as HoverCard from '../hover-card/index.js';
	import Input from '../input/Input.svelte';
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import Textarea from '../textarea/Textarea.svelte';
	import Toggle from '../toggle/Toggle.svelte';
	import * as Table from './index.js';
</script>

<div style:padding="var(--palta-space-4)">
	<Table.Root aria-label="Builds">
		<Table.Header>
			<Table.Row>
				<Table.Head>Name</Table.Head>
				<Table.Head>Controls</Table.Head>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			<Table.Row selected data-testid="build">
				<Table.Cell><ListRowContent title="build.log" /></Table.Cell>
				<Table.Cell>
					<div style:display="flex" style:flex-wrap="wrap" style:gap="var(--palta-space-1)">
						<Button size="sm" variant="ghost" icon={iconMore} aria-label="Actions for build.log" />
						<Button size="sm" variant="soft">Retry</Button>
						<Button size="sm" variant="soft" href="#build">Open</Button>
						<Button size="sm" variant="soft" href="#build" loading aria-label="Download build.log"
							>Download</Button
						>
						<Button size="sm" variant="ghost" disabled>Delete</Button>
						<Toggle size="sm" pressed disabled>Lock</Toggle>
						<Checkbox aria-label="Keep build.log" checked />
						<Checkbox aria-label="Share build.log" />
						<span class="palta-select">
							<select aria-label="Level"><option>Info</option><option>Debug</option></select>
						</span>
						<span class="palta-select">
							<select aria-label="Priority" aria-invalid="true"
								><option>Low</option><option>High</option></select
							>
						</span>
						<select aria-label="Format"><option>Text</option><option>JSON</option></select>
						<Input aria-label="Label" value="nightly" style="inline-size: 6rem" />
						<Textarea aria-label="Note" value="Flaky" rows={1} style="inline-size: 6rem" />
						<Input aria-label="Branch" value="main" disabled style="inline-size: 6rem" />
						<Textarea
							aria-label="Reason"
							value="Stale"
							rows={1}
							disabled
							style="inline-size: 6rem"
						/>
						<span class="palta-select">
							<select aria-label="Mode" disabled><option>Fast</option><option>Full</option></select>
						</span>
						<Input aria-label="Filter" value="error" style="inline-size: 8rem">
							{#snippet end()}
								<Button variant="ghost" icon={iconClose} aria-label="Clear filter" />
							{/snippet}
						</Input>
						<HoverCard.Root>
							<HoverCard.Trigger class="app-term">retention window</HoverCard.Trigger>
							<HoverCard.Content aria-label="Retention window">
								Days a build log is kept.
							</HoverCard.Content>
						</HoverCard.Root>
					</div>
				</Table.Cell>
			</Table.Row>
			<Table.Row selected data-testid="deploy">
				<Table.Cell><ListRowContent title="deploy.log" unread /></Table.Cell>
				<Table.Cell>-</Table.Cell>
			</Table.Row>
		</Table.Body>
	</Table.Root>
</div>

<style>
	/* An app's own term color, outside the library's cascade layers; the trigger is a component. */
	:global(.app-term) {
		color: rgb(0 160 0);
	}
</style>
