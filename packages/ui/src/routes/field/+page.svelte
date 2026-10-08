<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { on } from 'svelte/events';
	import { Button, Field, Input } from '#lib';
	import ComponentPage from '../ComponentPage.svelte';
	import Example from '../Example.svelte';

	type Name = 'email' | 'password';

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
					: undefined
	};

	const values: Record<Name, string> = $state({ email: '', password: '' });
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

<ComponentPage name="Field" imports={['Field', 'Input']}>
	<Example title="Validation on blur and submit">
		<form class="column" novalidate bind:this={form} {onsubmit}>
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
			<Field label="Stay signed in on this device">
				{#snippet child({ props })}
					<input {...props} type="checkbox" class="palta-checkbox" name="remember" />
				{/snippet}
			</Field>
			<div class="actions">
				<p class="status" role="status">{signedIn ? `Signed in as ${signedIn}.` : ''}</p>
				<Button type="submit" variant="primary">Sign in</Button>
			</div>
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
					<input {...props} type="checkbox" class="palta-checkbox" name="rollback" checked />
				{/snippet}
			</Field>
		</div>
	</Example>
</ComponentPage>

<style>
	.column {
		display: grid;
		gap: var(--palta-space-4);
		inline-size: min(100%, 22rem);
	}

	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--palta-space-4);
	}

	.status {
		color: var(--palta-color-content-secondary);
	}
</style>
