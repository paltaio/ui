# Pager

`Pager` is the row of paging buttons under a list that the app pages itself, such as a `Table` of rows fetched by cursor. In `replace` mode it shows Next page and First page, and the app swaps the rows for the page it loads; in `append` mode it shows Show more, and the app adds the next page below the rows shown. The app keeps the cursor, the fetch, the rows, the URL and the error display; the Pager knows only whether a next page exists and whether the list is past its first page.

```js
import { Button, Callout, Collapsible, Pager, Table } from '@paltaio/ui';
```

## Examples

A list paged in place. Only the newest request applies: its rows, `next`, `offset` and `status` are set in the same update as `loading = false`, and a failure shows an alert above the table. The table keeps the height of a full page of 20 rows, so a short last page leaves the Pager where it was:

```svelte
<script>
	import { onMount } from 'svelte';

	let rows = $state.raw([]);
	let next = $state(null);
	let offset = $state(0);
	let loading = $state(false);
	let status = $state('');
	let failed = $state(false);
	let request = 0;

	async function show(cursor, start) {
		const id = ++request;
		loading = true;
		try {
			const page = await fetchHosts(cursor);
			if (id !== request) return;
			rows = page.rows;
			next = page.next;
			offset = start;
			status = page.rows.length ? `Rows ${start + 1} to ${start + page.rows.length}` : 'No rows';
			failed = false;
		} catch {
			if (id !== request) return;
			status = '';
			failed = true;
		} finally {
			if (id === request) loading = false;
		}
	}

	onMount(() => {
		show(null, 0);
	});
</script>

<div class="list">
	<div>
		<Collapsible.Root open={failed}>
			<Collapsible.Content hiddenUntilFound={false}>
				<div class="error"><Callout tone="danger" alert>Could not load hosts.</Callout></div>
			</Collapsible.Content>
		</Collapsible.Root>
		<Table.Root aria-label="Hosts" containerClass="page">
			<Table.Header>
				<Table.Row>
					<Table.Head>Name</Table.Head>
					<Table.Head>Region</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each rows as host (host.name)}
					<Table.Row>
						<Table.Cell>{host.name}</Table.Cell>
						<Table.Cell>{host.region}</Table.Cell>
					</Table.Row>
				{:else}
					<Table.Empty><p>No hosts</p></Table.Empty>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
	<Pager
		hasNext={next !== null}
		hasFirst={offset > 0}
		onNext={() => show(next, offset + rows.length)}
		onFirst={() => show(null, 0)}
		{loading}
		{status}
		aria-label="Pages of hosts"
	/>
</div>

<style>
	.list {
		display: grid;
		gap: var(--palta-space-3);
	}

	/* The gap to the table opens with the error. */
	.error {
		padding-block-end: var(--palta-space-3);
	}

	/* The header row, 20 body rows and the card's padding around them. */
	.list :global(.page) {
		min-block-size: calc(
			var(--palta-control-md) + 20 * var(--palta-table-body-row-h) + 2 * var(--palta-space-1)
		);
	}
</style>
```

A list that grows. The rows of each load after the first have `enter`: they grow in from no height and fade in, and the Pager moves down with them. After the last page Show more stays, disabled. A failed load shows its error above the table and clears the status:

```svelte
<script>
	import { onMount } from 'svelte';

	let events = $state.raw([]);
	let next = $state(null);
	let initial = $state(0);
	let loading = $state(false);
	let status = $state('');
	let failed = $state(false);

	async function more() {
		loading = true;
		try {
			const page = await fetchEvents(next);
			const first = events.length === 0;
			if (first) initial = page.rows.length;
			events = [...events, ...page.rows];
			next = page.next;
			status = first ? '' : `${page.rows.length} more loaded`;
			failed = false;
		} catch {
			status = '';
			failed = true;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		more();
	});
</script>

<div class="list">
	<div>
		<Collapsible.Root open={failed}>
			<Collapsible.Content hiddenUntilFound={false}>
				<div class="error"><Callout tone="danger" alert>Could not load more events.</Callout></div>
			</Collapsible.Content>
		</Collapsible.Root>
		<Table.Root aria-label="Events">
			<Table.Header>
				<Table.Row>
					<Table.Head>Message</Table.Head>
					<Table.Head actions>Actions</Table.Head>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each events as event, index (event.id)}
					<Table.Row enter={index >= initial}>
						<Table.Cell>{event.message}</Table.Cell>
						<Table.Cell actions>
							<Button size="sm" variant="ghost">Details</Button>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
	<Pager
		mode="append"
		hasNext={next !== null}
		onNext={more}
		{loading}
		{status}
		aria-label="Pages of events"
	/>
</div>

<style>
	.list {
		display: grid;
		gap: var(--palta-space-3);
	}

	/* The gap to the table opens with the error. */
	.error {
		padding-block-end: var(--palta-space-3);
	}
</style>
```

## Props

| Prop       | Type                     | Default     | Notes                                                                              |
| ---------- | ------------------------ | ----------- | ---------------------------------------------------------------------------------- |
| `mode`     | `'replace' \| 'append'`  | `'replace'` | Next page and First page, or Show more                                             |
| `hasNext`  | `boolean`                |             | Required. A next page exists: Next page, or Show more, is enabled                  |
| `onNext`   | `() => void`             |             | Required. Called when Next page or Show more is pressed                            |
| `hasFirst` | `boolean`                | `false`     | `replace` only. The list is past its first page: First page is enabled             |
| `onFirst`  | `() => void`             |             | `replace` only. Called when First page is pressed. First page renders only with it |
| `loading`  | `boolean`                | `false`     | The button pressed last shows the loading state of `Button`                        |
| `status`   | `string`                 |             | Read by screen readers, see Status                                                 |
| `class`    | `ClassValue`             |             | Goes to the group, after `palta-pager`                                             |
| `ref`      | `HTMLDivElement \| null` |             | Bindable. The group                                                                |

Renders a `<div role="group">` holding a visually hidden `<span role="status">` and the buttons: Next page, then First page; or Show more. A button with no page to go to stays in place, disabled: it has `aria-disabled="true"` and stays in the tab order (`Button`'s `focusableWhenDisabled`). Other attributes, such as `aria-label`, go to the group; `role` and `children` are not accepted. With `mode="append"`, `hasFirst` and `onFirst` are type errors.

The buttons are `Button` at `size="sm"` in the default variant.

## Behavior

- A click, a tap, Enter or Space on an enabled button calls `onNext` or `onFirst` once. A press on a disabled button calls nothing.
- While `loading`, the button pressed last has the loading state of `Button`: a spinner, `aria-busy`, the `loading` message in its description, presses ignored, and focus kept. Before any press, it is Next page, or Show more in `append` mode. When the button pressed last is not rendered, no button shows the spinner.
- The other button keeps its state during a load. A press on it starts a second load while the first is in flight, and the app decides which one wins.
- Set the new rows, `hasNext`, `hasFirst` and `status` in the same update that sets `loading` to false, or before it, and pass `loading` for a load that does not finish inside the handler.

## Focus

Each button is its own Tab stop, Next page before First page, also while disabled. The arrow keys do nothing.

The Pager never moves focus. A button with no page to go to stays, disabled, so focus stays where the press left it. Next page pressed on the page before the last keeps focus and turns disabled; a second press does nothing, and Tab reaches First page. First page pressed keeps focus and turns disabled. Show more keeps focus after every load, and after the last one it is disabled.

A router that resets focus after a navigation moves focus to the body although the button stays. An app that keeps the cursor in the URL navigates without the reset; in SvelteKit 3, with `goto(url, { reset: false })`, which leaves scroll and focus where they are.

## Status

- The status is a visually hidden `role="status"` region, polite, at the start of the group.
- It holds `status`. While `loading` it is empty, and each time `loading` turns false the text is rendered again, so a screen reader reads it after every load, also when it is the same text as before. Without a load, it is read when `status` changes.
- Write the text from the app's own messages: the position when the app knows the offset, such as "Rows 101 to 200", or the number of new rows in `append` mode, such as "50 more loaded".
- After a failed load, clear `status` or set it to the failure. Show the error in the page's own alert, such as a `Callout` with `alert`.

## Layout

The group is a row of buttons from the start edge, `--palta-space-2` apart, that wraps when it runs out of room. It has no margin, fill or edge; put the list and the Pager in a column with `--palta-space-3` between them. The status is absolutely positioned, so it takes no room in the row. Under `dir="rtl"` the buttons run from the right.

In `replace` mode, give the list a full page's height, so a short last page or an empty page leaves the Pager in place. On a `Table`, set a `min-block-size` on the container through `containerClass`: `--palta-table-body-row-h` there is the height of a body row, as in the first example. Give its columns widths that do not follow the rows, such as `table-layout: fixed` on the table with widths on its heads, so a page change moves no column. In `append` mode, give the rows of every load after the first `Table.Row`'s `enter`, so the Pager moves down with them as they grow in. An error that shows above the list moves the list and the Pager; render it in a `Collapsible.Content` with `hiddenUntilFound={false}`, open while the error shows, and they move with its height.

## Accessibility

The group has `role="group"`. Name it with `aria-label` or `aria-labelledby` by what it pages, such as "Pages of hosts"; in development a Pager without a name logs a warning. The button texts are the `pagerNext`, `pagerFirst` and `pagerMore` messages of `Config`.

## Styling hooks

- `data-slot` on each part: `pager` on the group, `pager-next`, `pager-first` and `pager-more` on the buttons, `pager-status` on the status.
- Group: the class `palta-pager` and `data-mode`. Status: the class `palta-pager-status`.
