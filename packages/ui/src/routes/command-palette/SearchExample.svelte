<!--
A header row with the Trigger of a palette over sessions, projects and commands, and a line that
names the last item run.
-->
<script lang="ts">
	import { CommandPalette, type CommandItem, type CommandPage } from '#lib';
	import {
		iconArchive,
		iconChip,
		iconClone,
		iconDelete,
		iconDock,
		iconDownload,
		iconKeyboard,
		iconPlus,
		iconRename,
		iconSettings,
		iconShrink,
		iconSignout
	} from '#lib/icons/index.js';
	import TriggerRow, { ran } from './TriggerRow.svelte';

	let {
		height,
		shortcut
	}: {
		height?: 'fixed' | 'fit';
		shortcut?: false;
	} = $props();

	let query = $state('');
	let model = $state('balanced');
	let lastRun = $state('');

	const run = () => {};

	const places = ['Mobile app', 'Docs site', 'Search service', 'Status page', 'Design system'];
	const tasks = ['Fix', 'Review', 'Draft', 'Plan', 'Test'];
	const areas = [
		'login flow',
		'billing export',
		'search index',
		'upload retries',
		'release notes',
		'docs sidebar',
		'rate limits',
		'access log',
		'webhook retries',
		'onboarding emails'
	];
	const sessions: CommandItem[] = tasks.flatMap((task, t) =>
		areas.map((area, a) => {
			const index = t * areas.length + a;
			return {
				id: `session-${index + 1}`,
				label: `${task} ${area}`,
				keywords: ['session'],
				detail: places[index % places.length],
				run
			};
		})
	);

	const models = [
		{ id: 'fast', label: 'Fast' },
		{ id: 'balanced', label: 'Balanced' },
		{ id: 'thorough', label: 'Thorough' }
	];
	const modelPage: CommandPage = {
		id: 'model',
		label: 'Model',
		groups: [
			{
				id: 'models',
				items: models.map(({ id, label }) => ({
					id,
					label,
					get checked() {
						return model === id;
					},
					run: () => {
						model = id;
					}
				}))
			}
		]
	};

	const root: CommandPage = {
		id: 'search',
		label: 'Search',
		groups: [
			{
				id: 'pinned',
				heading: 'Pinned',
				show: 'empty',
				items: [
					{ id: 'release', label: 'Release checklist', detail: 'Docs site', run },
					{ id: 'incident', label: 'Incident review', detail: 'Status page', run },
					{ id: 'onboarding', label: 'Onboarding redesign', detail: 'Mobile app', run }
				]
			},
			{
				id: 'recent',
				heading: 'Recent',
				show: 'empty',
				items: [
					{ id: 'login', label: 'Fix login redirect', detail: 'Mobile app', run },
					{ id: 'pricing', label: 'Draft pricing page', detail: 'Docs site', run },
					{ id: 'refunds', label: 'Review refund flow', detail: 'Billing service', run },
					{ id: 'roadmap', label: 'Plan the Q3 roadmap', detail: 'Design system', run },
					{
						id: 'install',
						label: 'Write install guide',
						detail: 'docs/guides/getting-started/installing-on-a-server.md',
						run
					}
				]
			},
			{
				id: 'projects',
				heading: 'Projects',
				limit: 4,
				items: [
					'Payments API',
					'Payments dashboard',
					'Payments worker',
					'Docs site',
					'Mobile app',
					'Search service',
					'Status page',
					'Design system'
				].map((label) => ({ id: label.toLowerCase().replaceAll(' ', '-'), label, run }))
			},
			{ id: 'sessions', heading: 'Sessions', show: 'query', items: sessions },
			{
				id: 'commands',
				heading: 'Commands',
				items: [
					{
						id: 'new-session',
						label: 'New session',
						icon: iconPlus,
						shortcut: { id: 'new-session', keys: 'mod+shift+o' },
						run
					},
					{ id: 'settings', label: 'Open settings', icon: iconSettings, run },
					{
						id: 'sidebar',
						label: 'Toggle sidebar',
						icon: iconDock,
						shortcut: { id: 'toggle-sidebar', keys: 'mod+shift+u' },
						run
					},
					{
						id: 'density',
						label: 'Toggle compact density',
						icon: iconShrink,
						keepOpen: true,
						run
					},
					{ id: 'copy-link', label: 'Copy session link', icon: iconClone, run },
					{ id: 'rename', label: 'Rename session', icon: iconRename, run },
					{ id: 'archive', label: 'Archive session', icon: iconArchive, run },
					{
						id: 'export',
						label: 'Export transcript',
						icon: iconDownload,
						disabled: true,
						run
					},
					{
						id: 'clear-cache',
						label: 'Clear local cache',
						icon: iconDelete,
						searchOnly: true,
						run
					},
					{ id: 'model', label: 'Change model', icon: iconChip, page: modelPage },
					{ id: 'shortcuts', label: 'Keyboard shortcuts', icon: iconKeyboard, run },
					{ id: 'sign-out', label: 'Sign out', icon: iconSignout, run }
				]
			},
			{
				id: 'ask',
				fallback: true,
				items: [
					{
						id: 'ask',
						get label() {
							return `Ask the agent "${query.trim()}"`;
						},
						run
					}
				]
			}
		]
	};
</script>

<TriggerRow status={ran(lastRun)}>
	<CommandPalette.Root {root} bind:query {shortcut} onRun={(item) => (lastRun = item.label)}>
		<CommandPalette.Trigger />
		<CommandPalette.Content {height} />
	</CommandPalette.Root>
</TriggerRow>
