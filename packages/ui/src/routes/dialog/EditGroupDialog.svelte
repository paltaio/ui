<!--
@component
A form in the body of a dialog, between a header and a footer that stay in view. Save is in the
footer, outside the form, and submits it through its `form` attribute.
-->
<script lang="ts">
	import { Button, Dialog, Field, Input, Textarea } from '#lib';
	import { iconMembers } from '#lib/icons/index.js';
	import NativeSelect from './NativeSelect.svelte';

	let open = $state(false);
	const uid = $props.id();
	const formId = `${uid}-form`;
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} icon={iconMembers}>Edit group</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content closeButton>
		<Dialog.Header>
			<Dialog.Title>Edit group</Dialog.Title>
			<Dialog.Description>Changes apply to the 6 hosts in web.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Body label="Group settings">
			<form
				id={formId}
				class="form"
				onsubmit={(event) => {
					event.preventDefault();
					open = false;
				}}
			>
				<Field label="Name" required>
					{#snippet child({ props })}
						<Input {...props} name="name" value="web" />
					{/snippet}
				</Field>
				<Field label="Description" optional>
					{#snippet child({ props })}
						<Textarea
							{...props}
							name="description"
							rows={2}
							value="Public web servers behind the load balancer."
						/>
					{/snippet}
				</Field>
				<Field label="Owner">
					{#snippet child({ props })}
						<Input {...props} name="owner" value="Platform team" />
					{/snippet}
				</Field>
				<Field label="Labels" description="Separate labels with commas.">
					{#snippet child({ props })}
						<Input {...props} name="labels" value="production, eu-west" />
					{/snippet}
				</Field>
				<Field label="Update window">
					{#snippet child({ props })}
						<NativeSelect
							{props}
							name="window"
							options={['Sunday 02:00 to 04:00', 'Saturday 22:00 to 24:00', 'Any night']}
						/>
					{/snippet}
				</Field>
				<Field label="Time zone">
					{#snippet child({ props })}
						<NativeSelect
							{props}
							name="zone"
							options={['UTC', 'Europe/Madrid', 'America/Santiago']}
						/>
					{/snippet}
				</Field>
				<Field label="Restart order">
					{#snippet child({ props })}
						<NativeSelect
							{props}
							name="order"
							options={['One host at a time', 'Half the group at a time']}
						/>
					{/snippet}
				</Field>
				<Field label="Pause updates">
					{#snippet child({ props })}
						<NativeSelect
							{props}
							name="pause"
							options={['Do not pause', 'For 1 week', 'For 2 weeks']}
						/>
					{/snippet}
				</Field>
				<Field label="Health check URL">
					{#snippet child({ props })}
						<Input {...props} name="check" type="url" value="https://web.internal/healthz" />
					{/snippet}
				</Field>
				<Field label="Health check timeout" description="Seconds before a check counts as failed.">
					{#snippet child({ props })}
						<Input {...props} name="timeout" type="number" min="1" value={10} />
					{/snippet}
				</Field>
				<Field label="Checks before a rollback">
					{#snippet child({ props })}
						<Input {...props} name="retries" type="number" min="1" value={3} />
					{/snippet}
				</Field>
				<Field label="Take a snapshot before each update">
					{#snippet child({ props })}
						<input {...props} type="checkbox" class="palta-checkbox" name="snapshot" checked />
					{/snippet}
				</Field>
				<Field label="Roll back a host that fails its health checks">
					{#snippet child({ props })}
						<input {...props} type="checkbox" class="palta-checkbox" name="rollback" checked />
					{/snippet}
				</Field>
				<Field label="Notify members when the window starts">
					{#snippet child({ props })}
						<input {...props} type="checkbox" class="palta-checkbox" name="notify" />
					{/snippet}
				</Field>
			</form>
		</Dialog.Body>
		<Dialog.Footer>
			<Dialog.Close>
				{#snippet child({ props })}
					<Button {...props}>Cancel</Button>
				{/snippet}
			</Dialog.Close>
			<Button type="submit" form={formId} variant="primary">Save</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<style>
	.form {
		display: grid;
		gap: var(--palta-space-4);
	}
</style>
