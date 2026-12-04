<script lang="ts">
	import {
		Button,
		Checkbox,
		CommandPalette,
		Config,
		Dialog,
		Field,
		Input,
		scoreMatch,
		type CommandGroup,
		type CommandItem,
		type CommandPage
	} from '#lib';
	import {
		iconClone,
		iconDelete,
		iconEdit,
		iconFiles,
		iconPlus,
		iconUpload
	} from '#lib/icons/index.js';
	import { on } from 'svelte/events';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import SearchExample from './SearchExample.svelte';
	import TriggerRow, { ran } from './TriggerRow.svelte';

	const uid = $props.id();
	const run = () => {};

	// Pages: a theme picker and a chain of three pages.
	let pagesRun = $state('');
	let theme = $state('dark');
	const notifications = $state({ email: true, desktop: true, mobile: false });

	const toggle = (key: keyof typeof notifications, label: string): CommandItem => ({
		id: key,
		label,
		get checked() {
			return notifications[key];
		},
		keepOpen: true,
		run: () => {
			notifications[key] = !notifications[key];
		}
	});

	const notificationsPage: CommandPage = {
		id: 'notifications',
		label: 'Notifications',
		groups: [
			{
				id: 'channels',
				items: [
					toggle('email', 'Email'),
					toggle('desktop', 'Desktop'),
					toggle('mobile', 'Mobile push')
				]
			}
		]
	};
	const settingsPage: CommandPage = {
		id: 'settings',
		label: 'Settings',
		groups: [
			{
				id: 'sections',
				items: [
					{ id: 'notifications', label: 'Notifications', page: notificationsPage },
					{ id: 'editor', label: 'Editor', run },
					{ id: 'privacy', label: 'Privacy', run }
				]
			}
		]
	};
	const sessionPage: CommandPage = {
		id: 'session',
		label: 'Session',
		groups: [
			{
				id: 'session-actions',
				items: [
					{ id: 'settings', label: 'Settings', page: settingsPage },
					{ id: 'rename', label: 'Rename session', run },
					{ id: 'share', label: 'Share session', run },
					{ id: 'archive', label: 'Archive session', run }
				]
			}
		]
	};
	const themePage: CommandPage = {
		id: 'theme',
		label: 'Theme',
		groups: [
			{
				id: 'themes',
				items: ['Light', 'Dark', 'System'].map((label) => ({
					id: label.toLowerCase(),
					label,
					get checked() {
						return theme === label.toLowerCase();
					},
					run: () => {
						theme = label.toLowerCase();
					}
				}))
			}
		]
	};
	const pagesRoot: CommandPage = {
		id: 'search',
		label: 'Search',
		groups: [
			{
				id: 'go',
				heading: 'Go to',
				items: [
					{ id: 'session', label: 'Session', page: sessionPage },
					{ id: 'theme', label: 'Theme', page: themePage },
					{ id: 'shortcuts', label: 'Keyboard shortcuts', run }
				]
			}
		]
	};

	// Loading: files that arrive after a delay the page sets, or that wait until the call is aborted.
	const loading = $state({ delay: 800, hold: false, aborted: 0 });
	const files = [
		['install-guide.md', 'docs/guides/getting-started/installing-on-a-server.md'],
		['README.md', 'docs'],
		['release-notes.md', 'docs/releases/2026'],
		['settings.json', 'config/workspace'],
		['onboarding.md', 'docs/guides/teams'],
		['access-log.csv', 'exports/2026-11'],
		['pricing.md', 'docs/site/content/pages/pricing'],
		['upload-retries.ts', 'src/server/uploads']
	].map(([label, detail]): CommandItem => ({ id: label, label, detail, icon: iconFiles, run }));

	function loadFiles(query: string, signal: AbortSignal) {
		const items = files.filter((file) => scoreMatch(query, file.label) !== null);
		const groups: CommandGroup[] =
			items.length > 0 ? [{ id: 'files', heading: 'Files', items }] : [];
		return new Promise<readonly CommandGroup[]>((resolve, reject) => {
			const timer = loading.hold
				? undefined
				: setTimeout(() => {
						stop();
						resolve(groups);
					}, loading.delay);
			const stop = on(signal, 'abort', () => {
				stop();
				clearTimeout(timer);
				loading.aborted++;
				reject(new DOMException('The load was aborted', 'AbortError'));
			});
		});
	}

	const filesRoot: CommandPage = {
		id: 'files',
		label: 'Files',
		placeholder: 'Search files',
		groups: [
			{
				id: 'actions',
				heading: 'Actions',
				items: [
					{ id: 'upload', label: 'Upload file', icon: iconUpload, run },
					{ id: 'folder', label: 'New folder', icon: iconPlus, run }
				]
			}
		],
		load: loadFiles
	};

	// Focus after run: "Edit notes" returns the Notes field, so focus goes there once it closes.
	let notesRun = $state('');
	let notes = $state('Call the vendor about the renewal.');
	let notesField: HTMLInputElement | null = $state(null);
	const notesRoot: CommandPage = {
		id: 'search',
		label: 'Search',
		groups: [
			{
				id: 'notes',
				heading: 'Notes',
				items: [
					{ id: 'edit', label: 'Edit notes', icon: iconEdit, run: () => notesField },
					{
						id: 'clear',
						label: 'Clear notes',
						icon: iconDelete,
						run: () => {
							notes = '';
						}
					},
					{
						id: 'copy',
						label: 'Copy notes',
						icon: iconClone,
						run: () => {
							void navigator.clipboard?.writeText(notes).catch(() => {});
							return null;
						}
					}
				]
			}
		]
	};
</script>

<ComponentPage name="CommandPalette">
	<Example title="Root">
		<SearchExample />
	</Example>

	<Example title="Pages">
		<TriggerRow status={ran(pagesRun)}>
			<CommandPalette.Root
				root={pagesRoot}
				shortcut={false}
				onRun={(item) => (pagesRun = item.label)}
			>
				<CommandPalette.Trigger />
				<CommandPalette.Content />
			</CommandPalette.Root>
		</TriggerRow>
	</Example>

	<Example title="Loading">
		<div class="delay">
			<label for="{uid}-delay">Delay</label>
			<input
				id="{uid}-delay"
				type="range"
				min="100"
				max="2000"
				step="100"
				bind:value={loading.delay}
			/>
			<span class="value">{loading.delay} ms</span>
		</div>
		<Field label="Hold answers">
			{#snippet child({ props })}
				<Checkbox {...props} bind:checked={loading.hold} />
			{/snippet}
		</Field>
		<TriggerRow status={`${loading.aborted} aborted`}>
			<CommandPalette.Root root={filesRoot} shortcut={false}>
				<CommandPalette.Trigger />
				<CommandPalette.Content />
			</CommandPalette.Root>
		</TriggerRow>
	</Example>

	<Example title="Fit">
		<SearchExample height="fit" shortcut={false} />
	</Example>

	<Example title="Focus after run">
		<div class="notes">
			<Field label="Notes">
				{#snippet child({ props })}
					<Input {...props} bind:value={notes} bind:ref={notesField} />
				{/snippet}
			</Field>
		</div>
		<TriggerRow status={ran(notesRun)}>
			<CommandPalette.Root
				root={notesRoot}
				shortcut="mod+j"
				onRun={(item) => (notesRun = item.label)}
			>
				<CommandPalette.Trigger />
				<CommandPalette.Content />
			</CommandPalette.Root>
		</TriggerRow>
	</Example>

	<Example title="Inside a dialog">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Edit session</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Header>
					<Dialog.Title>Edit session</Dialog.Title>
				</Dialog.Header>
				<Dialog.Body>
					<Field label="Title">
						{#snippet child({ props })}
							<Input {...props} value="Fix login redirect" />
						{/snippet}
					</Field>
				</Dialog.Body>
				<Dialog.Footer>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props}>Done</Button>
						{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Right to left">
		<Config dir="rtl">
			<div class="rtl" dir="rtl">
				<SearchExample shortcut={false} />
			</div>
		</Config>
	</Example>
</ComponentPage>

<style>
	.delay {
		display: flex;
		align-items: center;
		gap: var(--palta-space-2);
		color: var(--palta-color-content-secondary);
	}

	.delay input {
		inline-size: 10rem;
		max-inline-size: 100%;
	}

	.value {
		min-inline-size: 4rem;
		font-variant-numeric: tabular-nums;
	}

	.notes {
		inline-size: 100%;
		max-inline-size: 24rem;
	}

	.rtl {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}
</style>
