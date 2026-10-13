<script lang="ts">
	import { Button, CodeInput, Dialog, Field, Input } from '#lib';
	import { iconClose, iconServer } from '#lib/icons/index.js';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	const pair = $state({ open: false, code: '', error: '' });
	let verifyCode = $state('');

	function reset(open: boolean) {
		if (!open) return;
		pair.code = '';
		pair.error = '';
	}
</script>

<ComponentPage name="CodeInput" doc="code-input" imports={['CodeInput', 'Field']}>
	<Example title="Pairing code">
		<Dialog.Root bind:open={pair.open} onOpenChange={reset}>
			<Dialog.Trigger>
				{#snippet child({ props })}
					<Button {...props} icon={iconServer}>Pair a server</Button>
				{/snippet}
			</Dialog.Trigger>
			<Dialog.Content>
				<div class="heading">
					<Dialog.Title>Pair a server</Dialog.Title>
					<Dialog.Description>
						Run the pair command on the server, then enter the code it prints.
					</Dialog.Description>
				</div>
				<form
					class="form"
					onsubmit={(event) => {
						event.preventDefault();
						pair.error = 'The code was already used or has expired.';
					}}
				>
					<Field label="Server address" required>
						{#snippet child({ props })}
							<Input
								{...props}
								name="address"
								inputmode="url"
								autocomplete="url"
								value="https://build-02.example.net"
							/>
						{/snippet}
					</Field>
					<Field
						label="Pairing code"
						description="8 characters, from the pair command on the server"
						error={pair.error}
						required
					>
						{#snippet child({ props })}
							<CodeInput
								{...props}
								bind:value={pair.code}
								onValueChange={() => (pair.error = '')}
								name="code"
								charset="base32"
								length={8}
								group={4}
								autocomplete="off"
							/>
						{/snippet}
					</Field>
					<div class="actions">
						<Dialog.Close>
							{#snippet child({ props })}
								<Button {...props}>Cancel</Button>
							{/snippet}
						</Dialog.Close>
						<Button type="submit" variant="primary" disabled={pair.code.length < 8}>Pair</Button>
					</div>
				</form>
				<div class="corner">
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="sm" icon={iconClose} aria-label="Close" />
						{/snippet}
					</Dialog.Close>
				</div>
			</Dialog.Content>
		</Dialog.Root>
	</Example>

	<Example title="Verification code">
		<Field label="Verification code" description="The 6 digits in the text message.">
			{#snippet child({ props })}
				<CodeInput {...props} bind:value={verifyCode} length={6} group={3} placeholder="000000" />
			{/snippet}
		</Field>
	</Example>

	<Example title="States">
		<div class="states">
			<Field label="Disabled">
				{#snippet child({ props })}
					<CodeInput {...props} value="7K2M9QAB" charset="base32" length={8} group={4} disabled />
				{/snippet}
			</Field>
			<Field label="Read-only">
				{#snippet child({ props })}
					<CodeInput {...props} value="482913" length={6} group={3} readonly />
				{/snippet}
			</Field>
			<Field label="Invalid" error="The code was already used or has expired.">
				{#snippet child({ props })}
					<CodeInput {...props} value="7K2M9QAB" charset="base32" length={8} group={4} />
				{/snippet}
			</Field>
		</div>
	</Example>
</ComponentPage>

<style>
	.heading {
		display: grid;
		gap: var(--palta-space-1);
		/* Room for the close button in the corner. */
		padding-inline-end: var(--palta-space-8);
	}

	.corner {
		position: absolute;
		inset-block-start: var(--palta-space-4);
		inset-inline-end: var(--palta-space-4);
	}

	.form {
		display: grid;
		gap: var(--palta-space-4);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--palta-space-2);
	}

	.states {
		display: flex;
		flex-wrap: wrap;
		gap: var(--palta-space-8);
	}
</style>
