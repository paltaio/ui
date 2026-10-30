<!--
A sidebar in a form, between a Start field and an End field, with session rows that hold a
`ListRowContent`. The first menu starts with a disabled submit row whose `onclick` calls
`onPaused`; the form's submit calls `onSubmit`. `homeAction` gives the Home row an action.
-->
<script lang="ts">
	import { iconHome, iconMore } from '../../icons/index.js';
	import Button from '../button/Button.svelte';
	import ListRowContent from '../list-row/ListRowContent.svelte';
	import * as Sidebar from './index.js';

	let {
		open = true,
		homeAction = false,
		onPaused,
		onSubmit
	}: {
		open?: boolean;
		homeAction?: boolean;
		onPaused?: () => void;
		onSubmit?: () => void;
	} = $props();
</script>

<form
	onsubmit={(event) => {
		event.preventDefault();
		onSubmit?.();
	}}
>
	<input aria-label="Start" />

	<div data-rm="">
		<Sidebar.Root {open} breakpoint="0px" style="block-size: 480px">
			<Sidebar.Panel>
				<Sidebar.Content>
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button type="submit" disabled onclick={onPaused}>
								Paused queue
							</Sidebar.Button>
						</Sidebar.Item>
						<Sidebar.Item>
							<Sidebar.Button>Settings</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
					<Sidebar.Menu>
						<Sidebar.Item>
							<Sidebar.Button href="#home" icon={iconHome}>Home</Sidebar.Button>
							{#if homeAction}
								<Sidebar.Action>
									<Button size="sm" variant="ghost" icon={iconMore} aria-label="Actions for Home" />
								</Sidebar.Action>
							{/if}
						</Sidebar.Item>
						<Sidebar.Item>
							<Sidebar.Button href="#tooltip" active tooltip="Fix the tooltip gap">
								<ListRowContent
									size="sm"
									title="Fix the tooltip gap"
									description="palta-ui"
									status="warning"
									statusLabel="Waiting for you"
									unread={3}
									meta="2m ago"
								/>
							</Sidebar.Button>
							<Sidebar.Action>
								<Button
									size="sm"
									variant="ghost"
									icon={iconMore}
									aria-label="Actions for Fix the tooltip gap"
								/>
							</Sidebar.Action>
						</Sidebar.Item>
						<Sidebar.Item>
							<Sidebar.Button href="#backup" disabled tooltip="Nightly backup">
								<ListRowContent
									size="sm"
									title="Nightly backup"
									description="storage"
									status="danger"
									statusLabel="Failed"
								/>
							</Sidebar.Button>
						</Sidebar.Item>
					</Sidebar.Menu>
				</Sidebar.Content>
			</Sidebar.Panel>
			<Sidebar.Inset>
				<input aria-label="End" style:box-sizing="border-box" style:inline-size="100%" />
			</Sidebar.Inset>
		</Sidebar.Root>
	</div>
</form>
