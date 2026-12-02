# AlertDialog

`AlertDialog` asks the user to confirm an action before it runs, such as deleting a snapshot. It stays open until the user picks an answer or presses Escape. Its parts are `AlertDialog.Root`, `AlertDialog.Trigger`, `AlertDialog.Content`, `AlertDialog.Header`, `AlertDialog.Body`, `AlertDialog.Footer`, `AlertDialog.Title`, `AlertDialog.Description`, `AlertDialog.Cancel`, and `AlertDialog.Action`.

```js
import { AlertDialog, Button } from '@paltaio/ui';
```

## Examples

```svelte
<AlertDialog.Root>
	<AlertDialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost">Delete</Button>
		{/snippet}
	</AlertDialog.Trigger>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete nightly-0412?</AlertDialog.Title>
			<AlertDialog.Description>
				The snapshot and its 3 incremental backups are removed.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>
				{#snippet child({ props })}
					<Button {...props}>Keep snapshot</Button>
				{/snippet}
			</AlertDialog.Cancel>
			<AlertDialog.Action>
				{#snippet child({ props })}
					<Button {...props} variant="danger" onclick={remove}>Delete</Button>
				{/snippet}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
```

A dialog removed from the page along with its trigger cannot return focus: the element it would return to is gone, and focus drops to the page. To confirm deleting a row of a list, keep one `AlertDialog.Root` outside the rows and open it from each row's button. Remove the row once the dialog has closed, then move focus to the next row, the previous one, or the list. An attachment on `AlertDialog.Content` runs its cleanup at that point, after focus went back to the row's button:

```svelte
<script>
	import { tick } from 'svelte';

	let snapshots = $state(['nightly-0412', 'nightly-0411', 'weekly-14']);
	let open = $state(false);
	let target = $state('');
	let confirmed = false;
	let list;
	const deleteButtons = {};

	function deleteButton(name) {
		return (node) => {
			deleteButtons[name] = node;
			return () => delete deleteButtons[name];
		};
	}

	function ask(name) {
		target = name;
		confirmed = false;
		open = true;
	}

	function removeOnClose() {
		return async () => {
			if (!confirmed) return;
			const index = snapshots.indexOf(target);
			snapshots = snapshots.filter((snapshot) => snapshot !== target);
			await tick();
			const next = snapshots[index] ?? snapshots[index - 1];
			(next ? deleteButtons[next] : list)?.focus();
		};
	}
</script>

<ul bind:this={list} tabindex="-1" aria-label="Snapshots">
	{#each snapshots as name (name)}
		<li>
			{name}
			<Button
				{@attach deleteButton(name)}
				aria-label="Delete {name}"
				aria-haspopup="dialog"
				onclick={() => ask(name)}
			>
				Delete
			</Button>
		</li>
	{/each}
</ul>

<AlertDialog.Root bind:open>
	<AlertDialog.Content {@attach removeOnClose}>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete {target}?</AlertDialog.Title>
			<AlertDialog.Description>
				The snapshot and its 3 incremental backups are removed.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>...</AlertDialog.Cancel>
			<AlertDialog.Action>
				{#snippet child({ props })}
					<Button {...props} variant="danger" onclick={() => (confirmed = true)}>Delete</Button>
				{/snippet}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
```

To keep the dialog open while the action runs, call `event.preventDefault()` in the click handler and close it yourself once the action succeeds. While it runs, Cancel is disabled and Escape does nothing. A failure shows in the dialog, and Action tries again. A browser can still close the dialog on Escape while a request runs. Each request takes a number, and opening or closing the dialog moves the count on, so an earlier request does not close a dialog opened again:

```svelte
<script>
	let open = $state(false);
	let removing = $state(false);
	let error = $state('');
	let request = 0;

	function reset() {
		request++;
		removing = false;
		error = '';
	}

	async function removeAll(event) {
		event.preventDefault();
		const id = ++request;
		removing = true;
		error = '';
		try {
			await api.removeSnapshots();
			if (id === request) open = false;
		} catch {
			if (id === request) error = 'The snapshots were not deleted. Try again.';
		} finally {
			if (id === request) removing = false;
		}
	}
</script>

<AlertDialog.Root bind:open onOpenChange={reset}>
	...
	<AlertDialog.Content escapeKeydownBehavior={removing ? 'ignore' : 'close'}>
		<AlertDialog.Header>...</AlertDialog.Header>
		{#if error}
			<AlertDialog.Body>
				<p role="alert">{error}</p>
			</AlertDialog.Body>
		{/if}
		<AlertDialog.Footer>
			<AlertDialog.Cancel>
				{#snippet child({ props })}
					<Button {...props} disabled={removing}>Cancel</Button>
				{/snippet}
			</AlertDialog.Cancel>
			<AlertDialog.Action>
				{#snippet child({ props })}
					<Button {...props} variant="danger" loading={removing} onclick={removeAll}>
						Delete all
					</Button>
				{/snippet}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
```

## AlertDialog.Root

Renders no element.

| Prop           | Type                      | Default | Notes                                                                                                |
| -------------- | ------------------------- | ------- | ---------------------------------------------------------------------------------------------------- |
| `open`         | `boolean`                 | `false` | Bindable                                                                                             |
| `onOpenChange` | `(open: boolean) => void` |         | Called when the trigger opens it, or Cancel, Action, Escape, or a `<form method="dialog">` closes it |

## AlertDialog.Trigger, AlertDialog.Title, AlertDialog.Description

The same parts as `Dialog.Trigger`, `Dialog.Title`, and `Dialog.Description`, with `alert-dialog` in their `data-slot`. The description is required, and so is the title unless the content has an `aria-label`: in development the content logs a warning for each one that is missing.

## AlertDialog.Header, AlertDialog.Body, AlertDialog.Footer

`Dialog.Header`, `Dialog.Body`, and `Dialog.Footer`, with the same props, spacing, and `data-slot` values: the title and description go in the header, any longer text in the body, and Cancel and Action in the footer, whose line sets the actions apart from the header or the body above it.

## AlertDialog.Content

| Prop                    | Type                     | Default   | Notes                                                                                                                   |
| ----------------------- | ------------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `escapeKeydownBehavior` | `'close' \| 'ignore'`    | `'close'` | What Escape does                                                                                                        |
| `duration`              | `number`                 |           | Milliseconds of the open and close animations                                                                           |
| `easing`                | `string`                 |           | CSS easing function of the open and close animations                                                                    |
| `onCloseAutoFocus`      | `(event: Event) => void` |           | Called once the dialog has closed, before it returns focus. `event.preventDefault()` keeps the dialog from moving focus |
| `ref`                   | `HTMLDialogElement`      |           | Bindable                                                                                                                |

Renders a `<dialog>` with `role="alertdialog"`, sized and animated as a `Dialog.Content`. It has no `side` and no `interactOutsideBehavior`: a press on the backdrop does nothing. It also takes no `size`, `height`, `sheetBelow`, or `closeButton`.

## AlertDialog.Cancel, AlertDialog.Action

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The button element, with or without `child`                        |

Each renders a `<button type="button">` that closes the dialog after the click handlers on it run. A handler that calls `event.preventDefault()` keeps the dialog open. `AlertDialog.Cancel` has focus when the dialog opens: its `props` hold `autofocus`.

## Behavior

- The Behavior section of `Dialog` applies, except that an alert dialog has no sheet and a press on the backdrop does not close it.
- Escape closes it, as Cancel does, unless `escapeKeydownBehavior` is `'ignore'`.
- Focus starts on Cancel, so pressing Enter right after the dialog opens takes the safe answer.
- It keeps its bottom edge where it opened, as `Dialog`'s Behavior describes, so an error shown in `AlertDialog.Body` moves only its top edge.

## Accessibility

The content has `role="alertdialog"`, with `aria-labelledby` pointing at the title and `aria-describedby` at the description, so screen readers read both when the dialog opens.

Name the action in the title and on the Action button, such as "Delete nightly-0412?" and "Delete", and say in the description what happens and what does not. Label Cancel with what it keeps, such as "Keep snapshot", when "Cancel" would be unclear.

## Styling hooks

- Content: `data-slot="alert-dialog-content"`, `data-state`, and `data-anchored`; its other styles are those of `Dialog.Content`.
- Title, description, buttons, and the default trigger: `data-slot="alert-dialog-title"`, `"alert-dialog-description"`, `"alert-dialog-cancel"`, `"alert-dialog-action"`, and `"alert-dialog-trigger"`.
- Header, body, and footer: `data-slot="dialog-header"`, `"dialog-body"`, and `"dialog-footer"`, with the spacing and lines of the `Dialog` parts.
- The default trigger, Cancel, and Action buttons have no look of their own: no margin, padding, border, or fill, and the font and color of their parent. Disabled, their text is `--palta-color-content-disabled`.
