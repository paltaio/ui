<script lang="ts">
	import {
		Button,
		Checkbox,
		Config,
		Dialog,
		DropdownMenu,
		Field,
		Input,
		Kbd,
		Popover,
		RadioGroup,
		type HotkeySettings
	} from '#lib';
	import { iconMore } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import Region from './Region.svelte';
	import Scopes from './Scopes.svelte';
	import ShortcutButton from './ShortcutButton.svelte';
	import {
		clear,
		closePanel,
		deploy,
		deselect,
		duplicate,
		inner,
		outer,
		rename,
		save,
		send,
		tabs,
		toggleLog
	} from './keys.js';

	/** The last shortcut that fired in each example. */
	const fired: Record<string, string> = $state({});
	const fire = (example: string) => (id: string) => {
		fired[example] = id;
	};

	let logShown = $state(true);
	let pass = $state(false);
	let editOpen = $state(false);

	const form = $state({ characterKeys: true, altSend: false, platform: 'detected' });
	const settings: HotkeySettings = $derived({
		characterKeys: form.characterKeys,
		remap: form.altSend ? { [send.id]: 'alt+enter' } : {},
		platform: form.platform === 'apple' || form.platform === 'other' ? form.platform : undefined
	});
	const help = [send, clear, closePanel, ...tabs, toggleLog];
</script>

{#snippet log(example: string)}
	<p class="log" data-testid="hotkeys-log" aria-live="polite">
		{fired[example] ? `Fired: ${fired[example]}` : 'Nothing fired yet'}
	</p>
{/snippet}

<ComponentPage
	name="Hotkeys"
	lines={["import { defineHotkey, hotkey, hotkeyScope, Kbd } from '@paltaio/ui';"]}
>
	<Example title="Scopes">
		<div class="example">
			<Scopes onFire={fire('scopes')} log onToggleLog={() => (logShown = !logShown)} />
			{#if logShown}
				{@render log('scopes')}
			{/if}
		</div>
	</Example>

	<Example title="Nested">
		<div class="example">
			<Region title="Outer" onFire={fire('nested')} bindings={[{ definition: outer }]}>
				<Button size="sm">Outer button</Button>
				<Region
					title="Inner"
					onFire={fire('nested')}
					bindings={[{ definition: inner, run: () => (pass ? false : undefined) }]}
				>
					<Field label="Pass Escape on">
						{#snippet child({ props })}
							<Checkbox {...props} bind:checked={pass} />
						{/snippet}
					</Field>
					<Button size="sm">Inner button</Button>
				</Region>
			</Region>
			{@render log('nested')}
		</div>
	</Example>

	<Example title="Dialog and menu">
		<div class="example">
			<Region
				title="Hosts"
				onFire={fire('dialog')}
				bindings={[
					{ definition: deselect },
					{ definition: deploy },
					{ definition: rename },
					{ definition: duplicate }
				]}
			>
				{#snippet children([, deploying])}
					<div class="buttons">
						<ShortcutButton
							definition={deploy}
							binding={deploying}
							onclick={() => (fired.dialog = deploy.id)}
						/>
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props })}
									<Button {...props} size="sm" icon={iconMore} aria-label="Host actions" />
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content>
								<DropdownMenu.Item shortcut={rename} onSelect={() => (fired.dialog = rename.id)}>
									Rename
								</DropdownMenu.Item>
								<DropdownMenu.Item
									shortcut={duplicate}
									onSelect={() => (fired.dialog = duplicate.id)}
								>
									Duplicate
								</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
						<Dialog.Root bind:open={editOpen}>
							<Dialog.Trigger>
								{#snippet child({ props })}
									<Button {...props} size="sm">Edit host</Button>
								{/snippet}
							</Dialog.Trigger>
							<Dialog.Content>
								<Region
									title="Edit host"
									bare
									onFire={fire('dialog')}
									bindings={[{ definition: save, run: () => void (editOpen = false) }]}
								>
									{#snippet children([saving])}
										<Dialog.Header>
											<Dialog.Title>Edit web-01</Dialog.Title>
										</Dialog.Header>
										<Dialog.Body>
											<Field label="Name">
												{#snippet child({ props })}
													<Input {...props} value="web-01" />
												{/snippet}
											</Field>
										</Dialog.Body>
										<Dialog.Footer>
											<ShortcutButton
												definition={save}
												binding={saving}
												onclick={() => {
													editOpen = false;
													fired.dialog = save.id;
												}}
											/>
										</Dialog.Footer>
									{/snippet}
								</Region>
							</Dialog.Content>
						</Dialog.Root>
						<Popover.Root>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button {...props} size="sm">Status</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content aria-label="Status">
								<p class="text">web-01 is running. Escape closes this first.</p>
								<Popover.Footer>
									<Button size="sm">Restart</Button>
								</Popover.Footer>
							</Popover.Content>
						</Popover.Root>
					</div>
				{/snippet}
			</Region>
			{@render log('dialog')}
		</div>
	</Example>

	<Example title="Settings">
		<div class="example">
			<div class="controls">
				<Field label="Character keys">
					{#snippet child({ props })}
						<Checkbox {...props} bind:checked={form.characterKeys} />
					{/snippet}
				</Field>
				<Field label="Send with Alt+Enter">
					{#snippet child({ props })}
						<Checkbox {...props} bind:checked={form.altSend} />
					{/snippet}
				</Field>
				<Field label="Platform">
					{#snippet child({ props })}
						<RadioGroup.Root {...props} bind:value={form.platform} orientation="horizontal">
							<RadioGroup.Item value="apple">Apple</RadioGroup.Item>
							<RadioGroup.Item value="other">Other</RadioGroup.Item>
							<RadioGroup.Item value="detected">Detected</RadioGroup.Item>
						</RadioGroup.Root>
					{/snippet}
				</Field>
			</div>
			<Config hotkeys={settings}>
				<Scopes onFire={fire('settings')} />
				<ul class="help" data-testid="hotkeys-help" aria-label="Shortcuts">
					{#each help as definition (definition.id)}
						<li data-id={definition.id}>
							<span>{definition.label}</span>
							<Kbd hotkey={definition} />
						</li>
					{/each}
				</ul>
			</Config>
			{@render log('settings')}
		</div>
	</Example>

	<Example title="Editor">
		<div class="example">
			<Scopes onFire={fire('editor')} notes />
			{@render log('editor')}
		</div>
	</Example>
</ComponentPage>

<style>
	.example {
		display: grid;
		gap: var(--palta-space-3);
		inline-size: 100%;
	}

	.buttons,
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		gap: var(--palta-space-2) var(--palta-space-4);
	}

	.buttons {
		gap: var(--palta-space-2);
	}

	.help {
		display: grid;
		gap: var(--palta-space-1);
		max-inline-size: 20rem;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.help li {
		display: flex;
		justify-content: space-between;
		gap: var(--palta-space-3);
		color: var(--palta-color-content-secondary);
	}

	.text {
		margin: 0;
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}

	.log {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-family: var(--palta-font-mono);
		font-size: var(--palta-text-caption);
		line-height: var(--palta-leading-caption);
	}
</style>
