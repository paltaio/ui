# Field

`Field` gives one form control a label, an optional description, and an optional error message, and wires them to it. The control is yours: render it from the `child` snippet and spread `props` onto it, whether it is an `Input`, a `Textarea`, a `Select.Trigger`, a `Combobox.Input`, a `Checkbox`, a `Switch`, a `RadioGroup.Root`, or a native `<select>` or `<input type="checkbox">`. Put a native select in a `<span class="palta-select">` to give it the look and states of `Input`, and give a native checkbox the `palta-checkbox` class to give it the look and states of `Checkbox`.

```js
import { Button, Checkbox, Config, Field, Input, RadioGroup, Select, Switch } from '@paltaio/ui';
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
		<Checkbox {...props} name="rollback" />
	{/snippet}
</Field>

<Field
	label="Automatic updates"
	description="Hosts install security updates inside the update window."
>
	{#snippet child({ props })}
		<Switch {...props} name="updates" checked />
	{/snippet}
</Field>

<Field label="Backups" required>
	{#snippet child({ props })}
		<RadioGroup.Root {...props} name="backups">
			<RadioGroup.Item value="daily">Daily</RadioGroup.Item>
			<RadioGroup.Item value="weekly">Weekly</RadioGroup.Item>
		</RadioGroup.Root>
	{/snippet}
</Field>
```

A native checkbox with the `palta-checkbox` class has the look of `Checkbox`, without its props:

```svelte
<Field label="Roll back on failure">
	{#snippet child({ props })}
		<input {...props} type="checkbox" name="rollback" class="palta-checkbox" />
	{/snippet}
</Field>
```

### A disabled control with its reason

```svelte
<Field label="Backup window" description="Turn on backups to choose a window.">
	{#snippet child({ props })}
		<Select.Root disabled>
			<Select.Trigger {...props} placeholder="Pick a window" />
			<Select.Content>
				<Select.Item value="sunday">Sunday 02:00 to 04:00</Select.Item>
			</Select.Content>
		</Select.Root>
	{/snippet}
</Field>
```

## Props

| Prop          | Type                   | Default | Notes                                                                                                                                                                                                                             |
| ------------- | ---------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`       | `string`               |         | Required                                                                                                                                                                                                                          |
| `description` | `string`               |         | Shown under the control                                                                                                                                                                                                           |
| `error`       | `string`               |         | Shown under the control, which is invalid while it is set                                                                                                                                                                         |
| `required`    | `boolean`              | `false` | Sets `required` on the control, and puts an asterisk after the label unless `fieldMarks` is `'optional'`                                                                                                                          |
| `optional`    | `boolean`              |         | Ends the label of a Field that is not required with the `optional` message, "Optional" by default, part of the control's name. With `fieldMarks`, see [Marking required or optional fields](#marking-required-or-optional-fields) |
| `child`       | `Snippet<[{ props }]>` |         | Renders the control; spread `props` onto it                                                                                                                                                                                       |
| `ref`         | `HTMLDivElement`       |         | Bindable                                                                                                                                                                                                                          |

`props` holds `id`, `aria-labelledby`, `aria-describedby`, `aria-invalid`, and `required`. Other attributes go to the root `<div>`.

## Marking required or optional fields

Mark whichever fields are fewer: wrap the form in a `Config` with `fieldMarks`. With `'required'`, required Fields get the asterisk and nothing else is marked; with `'optional'`, Fields without `required` end with "Optional", except those around a `Checkbox` or a `Switch`, and required Fields show no mark but are still announced as required. Say which convention the form uses in the text above the form when it is not obvious.

```svelte
<Config fieldMarks="optional">
	<form>
		<Field label="Project name" required>
			{#snippet child({ props })}
				<Input {...props} />
			{/snippet}
		</Field>
		<Field label="Team">
			{#snippet child({ props })}
				<Input {...props} />
			{/snippet}
		</Field>
	</form>
</Config>
```

## Validation

Field shows the error you pass; when to check is up to the form. One pattern:

- Write each message in the words of the form, such as "Enter a retention from 1 to 365 days.", and pass it to `error`. The browser's `validationMessage` is generic and in the browser's language.
- On leaving a field, check it if it has a value. Check empty fields on submit only.
- Skip the check when focus moves to the submit button. While a pointer is down, run it when the pointer is released.
- Once a field shows an error, check it again on each input. The error goes once the value is valid.
- On submit, check every field. If any fails, prevent the submit, keep the values, and move focus to the first invalid control: for a `RadioGroup`, its checked radio or its first.
- Add `novalidate` to the form to turn off the browser's own messages.
- A `url` Input completes a bare host when the field's `change` fires, before the form's `change`, `blur` and `focusout` listeners run, so a check on leaving the field sees the completed value. A capture-phase `change` listener on the form runs first and sees the value as typed.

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

- The control takes its name from the `<label>` through `aria-labelledby`, which also names a `RadioGroup.Root`. The label points at the control with `for`, so a click on it focuses or toggles a form control; on a `RadioGroup.Root`, which is not one, it does nothing.
- `aria-describedby` lists the description and, while it is set, the error, so both are read when the control takes focus.
- While `error` is set the control has `aria-invalid="true"`, and the error shows as text with an icon, in the danger color.
- The error sits in an `aria-live="polite"` region that is always in the page. A screen reader announces an error when it appears, after what it is reading, such as the next field that took focus on blur, and focus stays where it is.
- `required` sets `required` on the control, which screen readers announce, and puts an asterisk after the label, hidden from assistive technology, unless `fieldMarks` is `'optional'`.
- In a `ScrollArea`, such as a `Dialog.Body`, keyboard focus on the control brings the whole Field into view: the label, the control, and the description or error, with room for one line of an error that appears as the control takes focus. A Field taller than the area brings its label and the control into view.
- A disabled control is skipped by Tab. Say why it is disabled in `description`: it stays readable, and screen readers read it with the control.

## Layout

The label sits above the control, with the description and the error under it. A checkbox or a switch sits before its label, lined up with its first line, with the description and the error under the label. A radio group sits under its label, like an `Input`.

A checkbox or a switch takes clicks and taps 24px tall on every pointer, centered on the first line, from the field's start edge to its label, and the label takes the rest: the target is one row as wide as the field. A small checkbox's area is 24px wide and reaches 2px into its label. The control's area reaches 3px above and below the line, so keep Fields at least 4px apart. On a coarse pointer an `Input`, a `Combobox` without `multiple` or a `Select` takes taps 8px past an `sm` box and 6px past an `md` one, so keep the next target that far below a field without a description.

A description or an error uses `text-wrap: pretty`, or `text-wrap: balance` where `pretty` is missing, so a short note does not end on one word. Browsers balance only a few lines, ten at most in Firefox, so a longer note there wraps line by line, as it does in a browser with neither.

The error line opens and closes in `--palta-duration-quick`: when an error is set its height grows from 0 as it fades in, and when it is cleared the last error fades out as the height closes, and what sits under the field moves with it. It snaps under reduced motion. A new error that replaces a shown one takes its height at once.

## Styling hooks

The root has `data-slot="field"`, `data-invalid` while there is an error, and `data-focus-scroll`, which a `ScrollArea` reads to bring the whole Field into view. The parts have `data-slot="field-label"`, `"field-description"`, and `"field-error"`. The "Optional" mark in the label is `data-slot="field-optional"`, with `data-implicit` when it comes from `fieldMarks` rather than the Field's `optional`. The error sits in `data-slot="field-error-row"`, with `data-state` `open` or `closed`; while the row closes it shows the cleared error in `data-slot="field-error-leaving"`, which is hidden from assistive technology. While it shows no error, the root sets `--palta-focus-scroll-end` to the height of one error line and the space above it.

A `palta-select` box draws the native `<select>` in it as a medium `Input`, with a chevron, at 16px text on a coarse pointer, with the fill, edge, hover, focus ring, and `aria-invalid` and `disabled` looks of `Input`. `palta-checkbox` draws a native checkbox as a `Checkbox` draws it, with the same marks; `data-size="sm"` makes it the small one.
