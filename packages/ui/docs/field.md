# Field

`Field` gives one form control a label, an optional description, and an optional error message, and wires them to it. The control is yours: render it from the `child` snippet and spread `props` onto it, whether it is an `Input`, a `Textarea`, a `Select.Trigger`, a `Combobox.Input`, a native `<select>`, or an `<input type="checkbox">`. Put a native select in a `<span class="palta-select">` and give a checkbox the `palta-checkbox` class, and they take the edge, fill, and states of `Input`.

```js
import { Field, Input } from '@palta/ui';
```

## Examples

```svelte
<Field label="Email" description="Where alerts are sent." error={errors.email} required>
	{#snippet child({ props })}
		<Input {...props} type="email" bind:value={email} />
	{/snippet}
</Field>

<Field label="Update window">
	{#snippet child({ props })}
		<span class="palta-select">
			<select {...props} name="window">
				<option>Sunday 02:00 to 04:00</option>
				<option>Any night</option>
			</select>
		</span>
	{/snippet}
</Field>

<Field label="Roll back on failure">
	{#snippet child({ props })}
		<input {...props} type="checkbox" name="rollback" class="palta-checkbox" />
	{/snippet}
</Field>
```

| Prop          | Type                   | Default | Notes                                                     |
| ------------- | ---------------------- | ------- | --------------------------------------------------------- |
| `label`       | `string`               |         | Required                                                  |
| `description` | `string`               |         | Shown under the control                                   |
| `error`       | `string`               |         | Shown under the control, which is invalid while it is set |
| `required`    | `boolean`              | `false` | Marks the label and sets `required` on the control        |
| `child`       | `Snippet<[{ props }]>` |         | Renders the control; spread `props` onto it               |
| `ref`         | `HTMLDivElement`       |         | Bindable                                                  |

`props` holds `id`, `aria-describedby`, `aria-invalid`, and `required`. Other attributes go to the root `<div>`.

## Validation

Field shows the error you pass; when to check is up to the form. One pattern:

- On blur, check a field that has a value. Check empty fields on submit only.
- Skip the blur check when focus moves to the submit button. While a pointer is down, run it when the pointer is released.
- Once a field shows an error, check it again on each input. The error goes once the value is valid.
- On submit, check every field. If any fails, prevent the submit, keep the values, and move focus to the first invalid control.
- Add `novalidate` to the form to turn off the browser's own messages.

```svelte
<script>
	import { onDestroy, tick } from 'svelte';
	import { on } from 'svelte/events';

	const check = (value) => (value ? undefined : 'Enter your email address.');
	let email = $state('');
	let error = $state();
	let form;
	let pressing = false;
	let stopWaiting;

	function onblur(event) {
		const to = event.relatedTarget;
		if (!email || (to instanceof HTMLButtonElement && to.type === 'submit')) return;
		const run = () => (error = check(email));
		stopWaiting?.();
		if (pressing) stopWaiting = on(window, 'pointerup', run, { once: true });
		else run();
	}

	onDestroy(() => stopWaiting?.());

	async function onsubmit(event) {
		event.preventDefault();
		error = check(email);
		if (!error) return save();
		await tick();
		form.querySelector('[aria-invalid="true"]')?.focus();
	}
</script>

<svelte:window
	onpointerdown={() => (pressing = true)}
	onpointerup={() => (pressing = false)}
	onpointercancel={() => (pressing = false)}
/>

<form novalidate bind:this={form} {onsubmit}>
	<Field label="Email" {error} required>
		{#snippet child({ props })}
			<Input
				{...props}
				type="email"
				bind:value={email}
				{onblur}
				oninput={() => error && (error = check(email))}
			/>
		{/snippet}
	</Field>
	<Button type="submit" variant="primary">Save</Button>
</form>
```

## Accessibility

- The `<label>` points at the control with `for`, so the label names the control and a click on it focuses or toggles it.
- `aria-describedby` lists the description and, while it is set, the error, so both are read when the control takes focus.
- While `error` is set the control has `aria-invalid="true"`, and the error shows as text with an icon, in the danger color.
- The error sits in an `aria-live="polite"` region that is always in the page. A screen reader announces an error when it appears, after what it is reading, such as the next field that took focus on blur, and focus stays where it is.
- `required` puts an asterisk after the label, hidden from assistive technology, and sets `required` on the control, which screen readers announce.

## Layout

The label sits above the control, with the description and the error under it. A checkbox sits before its label, with the description and the error under the label.

## Styling hooks

`data-slot="field"`, with `data-invalid` while there is an error, and `data-slot="field-label"`, `"field-description"`, and `"field-error"` on the parts.

A `palta-select` box draws the native `<select>` in it as a medium `Input`, with a chevron, at 16px text on a coarse pointer. `palta-checkbox` draws a checkbox as a 16px box with a 4px radius; when checked, the fill and the edge take `--palta-color-action`, with a check mark in `--palta-color-on-action`. Both have the fill, edge, hover, focus ring, and `aria-invalid` and `disabled` looks of `Input`. A disabled checked checkbox has a `--palta-color-state-selected` fill and a check mark in the disabled text color.
