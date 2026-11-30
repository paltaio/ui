<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { on } from 'svelte/events';
	import { Button, Card, Checkbox, Config, Field, Input, Select, Switch } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	type Name = 'email' | 'password' | 'status';

	let statusField: HTMLInputElement | null = $state(null);

	const checks: Record<Name, (value: string) => string | undefined> = {
		email: (value) =>
			!value
				? 'Enter your email address.'
				: /^[^\s@]+@[^\s@]+$/.test(value)
					? undefined
					: 'Enter an email address such as ops@example.com.',
		password: (value) =>
			!value
				? 'Enter your password.'
				: value.length < 12
					? 'Use at least 12 characters.'
					: undefined,
		status: () =>
			statusField?.validity.typeMismatch
				? 'Enter a web address such as status.example.com.'
				: undefined
	};

	const values: Record<Name, string> = $state({ email: '', password: '', status: '' });
	const errors: Partial<Record<Name, string>> = $state({});
	let signedIn = $state('');
	let form: HTMLFormElement;

	let pressing = false;
	let stopWaiting: (() => void) | undefined;

	/**
	 * Leaving a field checks it, unless it is empty: empty fields are checked on submit. Focus
	 * moving to the submit button skips the check, which the submit makes. While a pointer is down
	 * the check waits for its release, so an error does not move the button from under the press.
	 */
	function onblur(name: Name, event: FocusEvent) {
		const to = event.relatedTarget;
		if (!values[name] || (to instanceof HTMLButtonElement && to.type === 'submit')) return;
		const check = () => (errors[name] = checks[name](values[name]));
		stopWaiting?.();
		if (pressing) stopWaiting = on(window, 'pointerup', check, { once: true });
		else check();
	}

	onDestroy(() => stopWaiting?.());

	/** Once a field shows an error, each change checks it again, so the error goes when fixed. */
	function oninput(name: Name) {
		if (errors[name]) errors[name] = checks[name](values[name]);
	}

	async function onsubmit(event: SubmitEvent) {
		event.preventDefault();
		signedIn = '';
		for (const name of Object.keys(checks) as Name[]) errors[name] = checks[name](values[name]);
		if (Object.values(errors).some(Boolean)) {
			await tick();
			form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
			return;
		}
		signedIn = values.email;
	}
</script>

<svelte:window
	onpointerdown={() => (pressing = true)}
	onpointerup={() => (pressing = false)}
	onpointercancel={() => (pressing = false)}
/>

{#snippet markedForm()}
	<form class="column">
		<Field label="Project name" required>
			{#snippet child({ props })}
				<Input {...props} value="nightly-backups" />
			{/snippet}
		</Field>
		<Field label="On-call contact" required>
			{#snippet child({ props })}
				<Input {...props} type="email" autocomplete="email" placeholder="ops@example.com" />
			{/snippet}
		</Field>
		<Field label="Team">
			{#snippet child({ props })}
				<Input {...props} placeholder="Platform" />
			{/snippet}
		</Field>
		<Field label="Retention in days" required>
			{#snippet child({ props })}
				<Input {...props} type="number" min="1" max="365" value={30} />
			{/snippet}
		</Field>
		<Field label="Notify on failure">
			{#snippet child({ props })}
				<Checkbox {...props} checked />
			{/snippet}
		</Field>
	</form>
{/snippet}

{#snippet disabledReasons()}
	<div class="column">
		<Field label="Backup window" description="Turn on backups to choose a window.">
			{#snippet child({ props })}
				<Select.Root disabled>
					<Select.Trigger {...props} placeholder="Pick a window" />
					<Select.Content>
						<Select.Item value="sunday">Sunday 02:00 to 04:00</Select.Item>
						<Select.Item value="saturday">Saturday 22:00 to 24:00</Select.Item>
					</Select.Content>
				</Select.Root>
			{/snippet}
		</Field>
		<Field label="Retry failed runs" description="Runs on this plan stop at the first failure.">
			{#snippet child({ props })}
				<Switch {...props} disabled />
			{/snippet}
		</Field>
	</div>
{/snippet}

<ComponentPage
	name="Field"
	imports={['Card', 'Checkbox', 'Config', 'Field', 'Input', 'Select', 'Switch']}
>
	<Example title="Validation on blur and submit">
		<form class="form" novalidate bind:this={form} {onsubmit}>
			<Card.Root>
				<Card.Section>
					<div class="column">
						<Field label="Email" error={errors.email} required>
							{#snippet child({ props })}
								<Input
									{...props}
									type="email"
									autocomplete="email"
									bind:value={values.email}
									onblur={(event) => onblur('email', event)}
									oninput={() => oninput('email')}
								/>
							{/snippet}
						</Field>
						<Field
							label="Password"
							description="At least 12 characters."
							error={errors.password}
							required
						>
							{#snippet child({ props })}
								<Input
									{...props}
									type="password"
									autocomplete="current-password"
									bind:value={values.password}
									onblur={(event) => onblur('password', event)}
									oninput={() => oninput('password')}
								/>
							{/snippet}
						</Field>
						<Field label="Status page" error={errors.status}>
							{#snippet child({ props })}
								<Input
									{...props}
									bind:ref={statusField}
									type="url"
									autocomplete="url"
									placeholder="status.example.com"
									bind:value={values.status}
									onblur={(event) => onblur('status', event)}
									oninput={() => oninput('status')}
								/>
							{/snippet}
						</Field>
						<Field label="Stay signed in on this device">
							{#snippet child({ props })}
								<Checkbox {...props} name="remember" />
							{/snippet}
						</Field>
					</div>
				</Card.Section>
				<Card.Footer>
					<p class="status" role="status">{signedIn ? `Signed in as ${signedIn}.` : ''}</p>
					<Button size="sm" type="submit" variant="primary">Sign in</Button>
				</Card.Footer>
			</Card.Root>
		</form>
	</Example>

	<Example title="Select and checkbox">
		<div class="column">
			<Field label="Update window" description="Hosts restart once inside the window.">
				{#snippet child({ props })}
					<span class="palta-select">
						<select {...props} name="window">
							<option>Sunday 02:00 to 04:00</option>
							<option>Saturday 22:00 to 24:00</option>
							<option>Any night</option>
						</select>
					</span>
				{/snippet}
			</Field>
			<Field
				label="Roll back on failure"
				description="A host that fails its health checks returns to its last snapshot."
			>
				{#snippet child({ props })}
					<Checkbox {...props} name="rollback" checked />
				{/snippet}
			</Field>
		</div>
	</Example>

	<Example title="Marks">
		<div class="surfaces">
			<div class="surface">
				<p class="caption">Required marked</p>
				<Config fieldMarks="required">
					<Card.Root>
						<Card.Section>{@render markedForm()}</Card.Section>
					</Card.Root>
				</Config>
			</div>
			<div class="surface">
				<p class="caption">Optional marked</p>
				<Config fieldMarks="optional">
					<Card.Root>
						<Card.Section>{@render markedForm()}</Card.Section>
					</Card.Root>
				</Config>
			</div>
		</div>
	</Example>

	<Example title="Disabled with a reason">
		<div class="surfaces">
			<div class="surface">
				<p class="caption">Page</p>
				{@render disabledReasons()}
			</div>
			<div class="surface">
				<p class="caption">Card</p>
				<Card.Root>
					<Card.Section>{@render disabledReasons()}</Card.Section>
				</Card.Root>
			</div>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 22rem);
	}

	.form {
		inline-size: min(100%, 22rem);
	}

	/* The note starts the footer and the button keeps to its end, also on a row of its own. */
	.status {
		margin-inline-end: auto;
		color: var(--palta-color-content-secondary);
	}

	/* Side by side in the gallery's column, one under the other on a phone. */
	.surfaces {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
		align-items: start;
		gap: var(--palta-space-6);
		inline-size: 100%;
	}

	.surface {
		display: flex;
		flex-direction: column;
		gap: var(--palta-space-3);
		min-inline-size: 0;
	}

	.surface .column {
		inline-size: 100%;
	}

	.caption {
		margin: 0;
		color: var(--palta-color-content-tertiary);
		font-size: var(--palta-text-small);
		line-height: var(--palta-leading-small);
	}
</style>
