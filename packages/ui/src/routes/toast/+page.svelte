<script lang="ts">
	import { Button, Dialog, Field, Input, Popover, toast } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';
	import RenameForm from './RenameForm.svelte';

	let renameOpen = $state(false);

	function showFour() {
		for (let index = 1; index <= 4; index++) toast(`Toast ${index}`);
	}
</script>

<ComponentPage name="Toast" imports={['Toaster', 'toast']}>
	<Example title="Kinds">
		<Button onclick={() => toast('Saved')}>Show success</Button>
		<Button
			onclick={() => toast('Settings saved', { description: 'Changes apply on the next sign-in.' })}
		>
			Show with description
		</Button>
		<Button
			onclick={() =>
				toast('2 of 5 files were not stored: quarterly-report-final-version-2026.pdf, notes.txt', {
					kind: 'warning',
					description:
						'quarterly-report-final-version-2026.pdf is larger than the 25 MB limit; notes.txt has a name that is already taken. Rename the files or pick smaller ones, then try again.'
				})}
		>
			Show warning
		</Button>
	</Example>

	<Example title="Stack">
		<Button onclick={showFour}>Show four</Button>
	</Example>

	<Example title="Over a popover">
		<Popover.Root>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Open popover</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content aria-label="Quick actions">
				<Button size="sm" onclick={() => toast('Shown over the popover')}>Show toast</Button>
			</Popover.Content>
		</Popover.Root>
	</Example>

	<Example title="In a dialog">
		<Dialog.Root>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Open dialog</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<Dialog.Title>Edit name</Dialog.Title>
				<Field label="Name">
					{#snippet child({ props })}
						<Input {...props} name="name" value="web-01" />
					{/snippet}
				</Field>
				<div class="actions">
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props}>Close</Button>
						{/snippet}
					</Dialog.Close>
					<Button variant="primary" onclick={() => toast('Name saved')}>Save</Button>
				</div>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="After the form closes">
		<Dialog.Root bind:open={renameOpen}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props}>Open form</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<RenameForm onclose={() => (renameOpen = false)} />
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Across pages" align="start">
		<p class="note">A toast stays after a sidebar link opens another page.</p>
	</Example>
</ComponentPage>

<style>
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	.note {
		color: var(--palta-color-content-secondary);
	}
</style>
