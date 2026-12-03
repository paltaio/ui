# Combobox

`Combobox` picks one value, or several with `multiple`, from a list that the user narrows by typing into a text field. Its parts are `Combobox.Root`, `Combobox.Input`, `Combobox.Content`, `Combobox.Item`, `Combobox.Group`, `Combobox.Label`, `Combobox.Separator`, and `Combobox.Empty`.

```js
import { Button, Combobox, Field, Icon, Select, Spinner } from '@paltaio/ui';
import { iconChip, iconGpu } from '@paltaio/ui/icons';
```

## Examples

Render the combobox from a `Field` and spread `props` onto `Combobox.Input`, so the label names it and the description and error are read with it. `Combobox.Empty` shows while no item matches:

```svelte
<script>
	let country = $state('');
</script>

<Field label="Country">
	{#snippet child({ props })}
		<Combobox.Root bind:value={country} name="country">
			<Combobox.Input {...props} placeholder="Search countries" />
			<Combobox.Content>
				<Combobox.Item value="ci">Côte d'Ivoire</Combobox.Item>
				<Combobox.Item value="cw">Curaçao</Combobox.Item>
				<Combobox.Item value="tr">Türkiye</Combobox.Item>
				<Combobox.Empty>No country matches.</Combobox.Empty>
			</Combobox.Content>
		</Combobox.Root>
	{/snippet}
</Field>
```

Several values with `multiple`, shown as chips in the field in the order the user picked them. Each airport has its code in `detail` and in `keywords`, so typing `kef` finds Reykjavík:

```svelte
<script>
	const airports = [
		{ value: 'LIS', label: 'Lisbon' },
		{ value: 'KEF', label: 'Reykjavík' },
		{ value: 'ZRH', label: 'Zürich' }
	];
	let stops = $state([]);
</script>

<Field label="Stops" description="In travel order.">
	{#snippet child({ props })}
		<Combobox.Root multiple bind:value={stops} items={airports}>
			<Combobox.Input {...props} placeholder="Add a stop" />
			<Combobox.Content>
				{#each airports as airport (airport.value)}
					<Combobox.Item
						value={airport.value}
						label={airport.label}
						detail={airport.value}
						keywords={[airport.value]}
					/>
				{/each}
				<Combobox.Empty>No airport matches.</Combobox.Empty>
			</Combobox.Content>
		</Combobox.Root>
	{/snippet}
</Field>
```

Groups with a label each, and a separator between them. While the text filters the list, a group with no matching item hides, and so do the separators:

```svelte
<Combobox.Content>
	<Combobox.Group>
		<Combobox.Label>Europe</Combobox.Label>
		<Combobox.Item value="Europe/Lisbon">Lisbon</Combobox.Item>
		<Combobox.Item value="Europe/Zurich">Zürich</Combobox.Item>
	</Combobox.Group>
	<Combobox.Separator />
	<Combobox.Group>
		<Combobox.Label>Americas</Combobox.Label>
		<Combobox.Item value="America/Bogota">Bogotá</Combobox.Item>
		<Combobox.Item value="America/Sao_Paulo">São Paulo</Combobox.Item>
	</Combobox.Group>
	<Combobox.Empty>No city matches.</Combobox.Empty>
</Combobox.Content>
```

Rows with an icon, and a `detail` in a column at the end. An `Icon` first in the row takes the icon spacing:

```svelte
<Combobox.Item value="general-m" detail="4 vCPU, 16 GB">
	<Icon icon={iconChip} />General medium
</Combobox.Item>
<Combobox.Item value="gpu-1" detail="8 vCPU, 1 GPU">
	<Icon icon={iconGpu} />GPU single
</Combobox.Item>
```

A value set from the start, with `items`, so the field shows its label before the list first opens and in server-rendered markup:

```svelte
<script>
	const zones = [
		{ value: 'Europe/Lisbon', label: 'Lisbon' },
		{ value: 'Asia/Tokyo', label: 'Tokyo' }
	];
</script>

<Combobox.Root value="Europe/Lisbon" items={zones} name="timezone">
	<Combobox.Input aria-label="Time zone" />
	<Combobox.Content>
		{#each zones as zone (zone.value)}
			<Combobox.Item value={zone.value}>{zone.label}</Combobox.Item>
		{/each}
	</Combobox.Content>
</Combobox.Root>
```

A long list renders every item; the list is at most 20rem tall and scrolls, and opening it scrolls to the selected item. Typing narrows it down.

Results from a server. With `filter={false}` the combobox hides no item: load results for the text in `onInputValueChange` and render what comes back. While the request runs, a `Combobox.Empty` shows a spinner. Only the latest request sets the results:

```svelte
<script>
	let owner = $state('');
	let text = $state('');
	let results = $state.raw([]);
	let loading = $state(false);
	let latest = 0;

	async function search(next) {
		const request = ++latest;
		loading = true;
		const found = await findMembers(next);
		if (request !== latest) return;
		results = found;
		loading = false;
	}
</script>

<Combobox.Root
	bind:value={owner}
	bind:inputValue={text}
	onInputValueChange={search}
	filter={false}
	name="owner"
>
	<Combobox.Input aria-label="Owner" placeholder="Search members" />
	<Combobox.Content>
		{#if loading}
			<Combobox.Empty><Spinner aria-hidden="true" />Searching</Combobox.Empty>
		{:else}
			{#each results as member (member.value)}
				<Combobox.Item value={member.value} detail={member.team}>{member.label}</Combobox.Item>
			{/each}
			<Combobox.Empty>{text ? 'No member matches.' : 'Type a name to search.'}</Combobox.Empty>
		{/if}
	</Combobox.Content>
</Combobox.Root>
```

A small field in a row with a `Select` and a `Button` of the same size:

```svelte
<Combobox.Root items={hosts} name="worker-host">
	<Combobox.Input size="sm" aria-label="Worker host" placeholder="Search" />
	<Combobox.Content>...</Combobox.Content>
</Combobox.Root>
<Select.Root value="primary" items={roles} name="worker-role">
	<Select.Trigger size="sm" aria-label="Worker role" />
	<Select.Content>...</Select.Content>
</Select.Root>
<Button size="sm">Add</Button>
```

Text written to `inputValue` shows in the field and filters the list, such as a button that clears the text, until the user chooses an item or leaves the field:

```svelte
<script>
	let text = $state('');
</script>

<Combobox.Root bind:inputValue={text}>...</Combobox.Root>
<Button onclick={() => (text = '')}>Clear</Button>
```

Your own input element, from the `child` snippet. Spread `props` onto an `<input>`; a press on it opens and closes the list:

```svelte
<Combobox.Input>
	{#snippet child({ props })}
		<input {...props} class="search" aria-label="Host" />
	{/snippet}
</Combobox.Input>
```

## Combobox.Root

Renders a visually hidden status region after its children, and no other element.

| Prop                 | Type                                       | Default | Notes                                                                                                                                                       |
| -------------------- | ------------------------------------------ | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `multiple`           | `boolean`                                  | `false` | Picks several values. Read once, when the root starts                                                                                                       |
| `value`              | `string`                                   |         | Bindable. The `value` of the selected item; `''` or `undefined` while none is                                                                               |
| `onValueChange`      | `(value: string) => void`                  |         | Called when the user chooses an item with another value, or leaves the field empty                                                                          |
| `inputValue`         | `string`                                   |         | Bindable. The text in the field                                                                                                                             |
| `onInputValueChange` | `(inputValue: string) => void`             |         | Called when the user types, and when choosing, leaving the field, or Escape resets the field to the label of the value, or to empty while there is no value |
| `open`               | `boolean`                                  | `false` | Bindable                                                                                                                                                    |
| `onOpenChange`       | `(open: boolean) => void`                  |         | Called when typing, a key, the field, an item, or a press outside opens or closes it, and when `disabled` closes it                                         |
| `filter`             | `((item, inputValue) => boolean) \| false` |         | Whether an item shows for the text. `false` shows every item                                                                                                |
| `name`               | `string`                                   |         | Submits the value with the form under this name                                                                                                             |
| `required`           | `boolean`                                  | `false` | Blocks the form submit while no item is selected                                                                                                            |
| `disabled`           | `boolean`                                  | `false` | Disables the field, which then never opens the list                                                                                                         |
| `dir`                | `'ltr' \| 'rtl'`                           |         | Defaults to the direction set on `Config`                                                                                                                   |
| `items`              | `{ value: string; label: string }[]`       |         | The label of each value, for the field                                                                                                                      |

`onValueChange` and `onInputValueChange` are not called when `value` or `inputValue` changes from your code, or when a form reset puts back the first value.

`inputValue` starts as the label of the value, or as the text you pass while there is no value. It takes the label of the value again when the user chooses an item, presses Escape while the list is closed, or leaves the field, and when `value` or its label changes from outside while the user is not typing. In between it holds what the user types or your code writes.

Without `items`, a value set from the start shows as the value itself until its item first mounts, which happens when the list opens.

With `multiple`, the props that differ are:

| Prop                 | Type                           | Default | Notes                                                                                                                                                |
| -------------------- | ------------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`              | `string[]`                     |         | Bindable. The picked values, in the order the user picked them; `[]` or `undefined` while none is                                                    |
| `onValueChange`      | `(value: string[]) => void`    |         | Called with a new array when the user picks or unpicks an item, or removes a chip; not when the user leaves the field                                |
| `inputValue`         | `string`                       |         | Bindable. The typed text, `''` or `undefined` while there is none. It empties after a pick, on leaving the field, and on Escape with the list closed |
| `onInputValueChange` | `(inputValue: string) => void` |         | Called when the user types, and when a pick, leaving the field, or Escape empties the text                                                           |

`name` and `required` are not accepted. Each chip shows the label of its value from `items` (also before the list first opens and in server-rendered markup), else from its item once mounted, else the value itself. A `value` that holds a value more than once shows it once, and the next `onValueChange` gets the list without the repeats. The combobox never changes the array you pass.

## Combobox.Input

| Prop          | Type                   | Default | Notes                                                                          |
| ------------- | ---------------------- | ------- | ------------------------------------------------------------------------------ |
| `size`        | `'sm' \| 'md'`         | `'md'`  | The heights of the `Input` and `Button` sizes                                  |
| `placeholder` | `string`               |         | Shown while the field is empty                                                 |
| `id`          | `string`               |         | Defaults to an id of its own. A `Field` sets it                                |
| `required`    | `boolean`              | `false` | Same as `required` on the root. A `Field` with `required` sets it              |
| `child`       | `Snippet<[{ props }]>` |         | Renders your own `<input>`; spread `props` onto it. Other attributes go unused |
| `class`       | `ClassValue`           |         | Goes to the box                                                                |
| `ref`         | `HTMLInputElement`     |         | Bindable. The text field, with or without `child`                              |

Renders an `<input type="text" role="combobox">` in a box with the look of an `Input` of the same size: fill, edge, hover, focus ring, and disabled. A ghost icon `Button` with a chevron sits at the end of the box; it is out of the tab order and hidden from assistive technology, and a press on it, or on the box, opens and closes the list while focus stays in the field. `aria-invalid="true"` adds a danger edge. The field fills the width of its container. Other attributes, such as `aria-describedby` and `aria-invalid` from a `Field`, or `aria-label` without one, go to the `<input>`.

`props` holds `id`, `type`, `role`, `value`, `defaultValue`, `autocomplete`, `spellcheck`, `aria-autocomplete`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `aria-required`, `disabled`, `data-state`, and an attachment that adds the event listeners.

With `name` or `required` on the root, or `required` on the input, it also renders a hidden `<input>` that the form reads.

With `multiple` on the root the box is a `<div>` that shows a chip per value before the field, in value order, and grows a line at a time as the chips wrap; with one line it is as tall as a `Button` of its size. Each chip is a soft neutral `Badge` with the label, cut with an ellipsis when it is wider than the box, and a remove button. The chevron stays at the end of the first line. `placeholder` shows only while no value is picked, `required` sets only `aria-required="true"`, no form input renders, and `child` is ignored.

## Combobox.Content

| Prop         | Type                                     | Default    | Notes                                                   |
| ------------ | ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `side`       | `'top' \| 'right' \| 'bottom' \| 'left'` | `'bottom'` | Flips to the opposite side when there is no room        |
| `align`      | `'start' \| 'center' \| 'end'`           | `'start'`  | Alignment along the side                                |
| `sideOffset` | `number`                                 | `4`        | Distance from the field in pixels                       |
| `duration`   | `number`                                 |            | Milliseconds of the open and close animations           |
| `easing`     | `string`                                 |            | CSS easing function of the open and close animations    |
| `to`         | `HTMLElement \| string`                  |            | Element, or selector, the content renders at the end of |
| `ref`        | `HTMLDivElement`                         |            | Bindable                                                |

Renders a `<div>` while the list is open or closing, with `role="listbox"`, and `aria-multiselectable="true"` with `multiple`, while an item shows. Without `to`, it renders at the end of the open `Dialog.Content` it is in, or else at the end of `document.body`. Content rendered into `document.body` takes the theme and font of the page; set `to` to an element inside a `data-theme` subtree to keep that subtree's. `start` and `end` follow the direction of the root.

The list stays 8px inside the viewport: it flips to the opposite side when its own side has no room and shifts along its side. It is at least as wide as the field, and exactly as wide with `multiple`, never wider or taller than the room it has, at most 20rem tall, and scrolls inside when its items do not fit. With `multiple` it moves with the field's bottom edge as the chips take or give up a line.

Without `duration` and `easing` the list opens over `--palta-duration-menu` with `--palta-ease-enter` and closes over `--palta-duration-fast` with `--palta-ease-standard`. Set, each applies to opening and closing. Closing content runs the empty `palta-list-exit` animation for as long as it closes, and leaves the DOM when it ends. An `animation` set on the content replaces it, and closed content then stays in the DOM: on `[data-state='closed']`, add `palta-list-exit` to your list with the closing duration, as in `animation: my-exit 150ms, palta-list-exit 150ms`.

## Combobox.Item

| Prop       | Type             | Default | Notes                                                                                                                          |
| ---------- | ---------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `value`    | `string`         |         | Required                                                                                                                       |
| `label`    | `string`         |         | Shown in the field, or on its chip with `multiple`, while selected, and matched by the filter. Defaults to the text of the row |
| `detail`   | `string`         |         | Secondary text in a column at the end of the row, before the check                                                             |
| `keywords` | `string[]`       |         | More text the filter matches, such as a code the label does not contain                                                        |
| `disabled` | `boolean`        | `false` | Shown, but skipped by the keys and never chosen                                                                                |
| `children` | `Snippet`        |         | The row. Without it the row shows `label`                                                                                      |
| `ref`      | `HTMLDivElement` |         | Bindable                                                                                                                       |

Renders a `<div role="option">` with `aria-selected`, and a check at the end while selected, or with `multiple` while its value is picked. Rows look like those of `Select`: every row keeps room for the check, so labels and details line up, and the detail is in the tertiary color with tabular digits. The check ends as far from the end of the row as the label starts from its start. The detail is part of the name of the option but not of its `label`, so the filter does not match it. An item the filter leaves out stays in the DOM with `hidden`.

## Combobox.Group, Combobox.Label, Combobox.Separator, and Combobox.Empty

`Combobox.Group` renders a `<div role="group">` around items that belong together, hidden while the filter leaves out all its items. `Combobox.Label` renders a `<div>` with a heading for the items after it; inside a `Group` it names the group through `aria-labelledby`. `Combobox.Separator` renders a line between groups, hidden from assistive technology and hidden while the text filters the list. The keys skip labels and separators.

`Combobox.Empty` renders its children in a row while the list shows no item: when nothing matches the text, or, with `filter={false}`, when you render no item.

## Keyboard

Focus stays in the field while the list is open, and the field takes every key.

| Key                       | Closed                                                                    | Open                                                                           |
| ------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Printable keys, Backspace | Edits the text, opens the list, and highlights the first match            | Edits the text, filters the list, and highlights the first match               |
| Arrow Down                | Opens the list with the selected item, or else the first one, highlighted | Moves the highlight to the next item, and stops at the end                     |
| Arrow Up                  | Opens the list with the selected item, or else the last one, highlighted  | Moves the highlight to the previous item, and stops at the start               |
| Alt+Arrow Down            | Opens the list with nothing highlighted                                   | Moves the highlight to the next item                                           |
| Enter                     | Submits the form, as in any text field                                    | Chooses the highlighted item, closes the list, and puts its label in the field |
| Escape                    | Puts the label of the value back in the field                             | Closes the list and keeps the text                                             |
| Tab, Shift+Tab            | Moves focus on                                                            | Closes the list without changing the value, and moves focus on                 |
| Home, End                 | Moves the caret in the field                                              | Moves the caret in the field                                                   |

Keys that confirm or cancel an input method composition are left to the input method.

The keys skip disabled items and items the filter hides. The list, and only the list, scrolls to the highlighted item. Enter with nothing highlighted keeps the list open.

With `multiple`, the keys in the field that differ from the table above:

| Key                                                    | Closed                                                | Open                                                                                                  |
| ------------------------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Arrow Down                                             | Opens the list with the first item highlighted        | As above                                                                                              |
| Arrow Up                                               | Opens the list with the last item highlighted         | As above                                                                                              |
| Enter                                                  | As above                                              | Picks the highlighted item, or unpicks it when it is picked; the list stays open and the text empties |
| Escape                                                 | Empties the text; with no text it is left to the page | As above                                                                                              |
| Backspace, empty field                                 | Removes the last chip                                 | Removes the last chip; the list stays open                                                            |
| Arrow Left (Arrow Right in right-to-left), empty field | Focuses the remove button of the last chip            | Closes the list and focuses the remove button of the last chip                                        |

A held Enter picks or unpicks the item once. A held Backspace stops at the empty field and removes no chip. With text in the field, Backspace edits the text, and Arrow Left and Arrow Right move the caret. Arrow Left and Arrow Right with Alt, Ctrl, or Meta are left to the browser, in the field and on a remove button.

On a chip's remove button:

| Key                     | Does                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| Enter, Space            | Removes the chip and focuses the field                                                                          |
| Arrow Left, Arrow Right | Focuses the remove button of the chip before or after, or the field after the last chip; swapped right to left  |
| Backspace               | Removes the chip and focuses the remove button of the chip before it, else of the chip after it, else the field |
| Delete                  | Removes the chip and focuses the remove button of the chip after it, else the field                             |

A held Backspace or Delete removes one chip. Tab and Shift+Tab move focus as on any button; the remove buttons are out of the tab order, so the field is the combobox's one Tab stop. Right to left is the root's `dir`, else the `Config` direction.

## Filtering

By default an item shows when its `label`, or one of its `keywords`, contains the text in the field, ignoring case and diacritics: typing `sao` finds São Paulo. While the field shows the label of the value, opening the list shows every item; the filter applies once the text changes.

`filter` takes a function of the item, `{ value, label, keywords }`, and the text, and returns whether the item shows. `keywords` is empty for an item without them:

```svelte
<script>
	const startsWith = (item, text) => item.label.toLowerCase().startsWith(text.toLowerCase());
</script>

<Combobox.Root filter={startsWith}>...</Combobox.Root>
```

With `filter={false}` the combobox shows every item it has, for a list you build from `inputValue`, such as results from a server. The label of a chosen item stays known after its item unmounts, so the field keeps showing it while the results change. Pass `items` to show the label of a value set before any result has loaded.

## Behavior

- A press on the field or the chevron opens the list, and a second press closes it. Without `multiple`, opened by a press, the list highlights the selected item, and nothing while none is selected.
- The pointer over an item highlights it, so the keys go on from there. Without `multiple`, a click on an item chooses it and closes the list.
- Without `multiple`, the field always ends up showing the label of the selected item, or nothing: leaving it, by Tab or a press outside, closes the list and puts the label back. Leaving it empty clears the value.
- A click on the `Field` label focuses the field without opening the list.
- Inside a `Dialog` or a `Popover`, Escape closes the list and leaves the dialog or popover open, and a press on a dialog's backdrop closes only the list.
- A disabled root never opens.
- A dialog that opens with the combobox first in it focuses the field.
- With `multiple`, a pick by Enter or a click toggles the item, keeps the list open, empties the text so every item shows again, and leaves the item highlighted and in view. A double click on an item picks it once. When a pick adds a line of chips, the list moves down with the field, and a second click at the same point picks nothing until the pointer moves. Opened by a press, the list highlights nothing and starts at its top.
- A press on a remove button keeps focus in the field, and the open list and the typed text stay as they are; its click removes the chip. A press elsewhere on a chip opens and closes the list, as a press on the box does. While a mouse or pen is over the chips, a removed chip keeps its space and nothing else moves, so a second click in the same place removes nothing; the chips close up once the pointer leaves them. A disabled item cannot be picked or unpicked from the list, and its chip still removes. While disabled, the field, the chevron and every remove button are disabled, and the chips show in the disabled tone, in forced colors with `GrayText` text and edges.
- On a coarse pointer, items are as tall as `--palta-row-h`, and the field text is 16px. The field also takes taps over a band 44px tall, as an `Input` does, and the chevron takes the band's height over its own width. A field with chips keeps its box.
- With `multiple`, a remove button takes clicks and taps 24px each way, on every pointer, without changing its size: 2px past its chip, half the space to the next one.
- Opening fades the list in and grows it a little out of the field's side; closing reverses it, faster. While closing the list takes no presses. Under reduced motion both are instant, also with `duration` set.
- With `multiple`, a new chip fades in and settles into place while the typed text fades out where it showed. A removed chip fades out where it was while the chips after it and the field slide to their new places, and the box grows or shrinks to its new height over the same time, `--palta-duration-fast`. When the last chip goes, the placeholder fades in after it. Under reduced motion nothing fades or slides: chips, the typed text and the placeholder appear and go at once.
- In Firefox, only the first blocked submit moves focus to the field; a second one leaves focus where it is.

## Forms

A multiple combobox submits nothing with a form; read its `value`. With `name`, the value, not the label, submits with the form under that name, and `form.reset()` puts back the value the root had when it mounted, with its label in the field. With `required`, the browser blocks the submit while no item is selected and moves focus to the field; text typed without choosing an item is no value. Without `name` nothing submits, and `required` still blocks the submit.

```svelte
<form {onsubmit}>
	<Field label="Country" required>
		{#snippet child({ props })}
			<Combobox.Root name="billing-country">
				<Combobox.Input {...props} placeholder="Search countries" />
				<Combobox.Content>
					{#each countries as item (item.value)}
						<Combobox.Item value={item.value}>{item.label}</Combobox.Item>
					{/each}
					<Combobox.Empty>No country matches.</Combobox.Empty>
				</Combobox.Content>
			</Combobox.Root>
		{/snippet}
	</Field>
	<Button type="reset">Reset</Button>
	<Button type="submit" variant="primary">Save</Button>
</form>
```

## Accessibility

The field has `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` pointing at the list while it is in the DOM, and `aria-activedescendant` pointing at the highlighted item while the list is open. The list has `role="listbox"` and the name of the field's label: `aria-labelledby` with the field's own `aria-labelledby`, or else with the ids of its `<label>` elements, such as the label of a `Field`, or else the field's `aria-label`. A field outside a `Field` needs an `aria-label`. While no item shows, the list is not a listbox: it has no role and no name, and the status region reads the `Combobox.Empty` text. Items have `role="option"` and `aria-selected`; disabled items have `aria-disabled`.

Focus stays in the field while the list shows `Combobox.Empty`, so the root keeps a visually hidden `role="status"` region that announces it. Once typing pauses and the Empty that shows stops changing, while the list is open and the field has focus, the region takes the text of `Combobox.Empty`. It empties at once on each of those changes, and when the list closes or the field loses focus, so the same message is read again after more typing. The announcement is the Empty's own text, such as "No country matches." or "Searching"; the number of items is not announced.

With `multiple`, the region also announces each pick and removal at once, with the `tagsAdded` and `tagRemoved` messages and the item's label, such as "Added Lisbon" and "Removed Lisbon". The region holds the newest message. Each message goes in a new text node, also the same one twice in a row. Typing empties it; the list closing and the field losing focus empty only the Empty text. The chips are a `<ul role="list">` after the field in the page, shown before it. Each remove button is named by the `removeTag` message, such as "Remove Lisbon". While there are chips, a hidden element holds their labels, joined as a list in the `Config` locale, and the field's `aria-describedby` names it first, before the ids you pass, such as a `Field`'s description and error.

## Styling hooks

- Field: the box has `data-slot="combobox"` and `data-size`, and `data-multiple` with `multiple`; the `<input>` has `data-slot="combobox-input"` and `data-state="open"` or `"closed"`; the chevron end has `data-slot="combobox-end"` and its button `data-slot="combobox-toggle"`. The form input has `data-slot="combobox-form-input"`; with `child`, it renders with your input in a `data-slot="combobox-control"` wrapper.
- Chips: the `<ul>` has `data-slot="combobox-chips"`, each `<li>` `data-slot="combobox-chip"` around its `Badge`, with `data-leaving` while it fades out, and the label and the remove button inside have `data-slot="combobox-chip-text"` and `"combobox-chip-remove"`. The hidden labels have `data-slot="combobox-values-text"`.
- Content: `data-slot="combobox-content"`, `data-state`, `data-size` with the size of the field, `data-multiple` with `multiple`, and `data-side` and `data-align` with the placement after flipping. It is on `--palta-color-surface-overlay` with `--palta-shadow-popover` and `--palta-radius-lg`, and stacks at `--palta-layer-popover`. In forced colors it has a 1px `CanvasText` edge inside its box.
- Items: `data-slot="combobox-item"`, `data-value`, `data-state="checked"` or `"unchecked"`, `data-highlighted`, and `data-disabled`. The highlighted item is on `--palta-color-state-selected`. The text, detail, and check inside have `data-slot="combobox-item-text"`, `"combobox-item-detail"`, and `"combobox-item-indicator"`.
- Group, label, separator, and empty row: `data-slot="combobox-group"`, `"combobox-label"`, `"combobox-separator"`, and `"combobox-empty"`.
- Status region: `data-slot="combobox-status"`.
