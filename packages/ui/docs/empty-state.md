# EmptyState

`EmptyState` says that a region has nothing to show and offers the next step: a title, a line of body text, and an action. It sits on the surface of the content it stands in for. `md` centers it in a main area; `sm` start-aligns it in a sidebar group or a panel.

```js
import { Button, EmptyState, Input, Sidebar, Table, Tree } from '@paltaio/ui';
import { iconCompose, iconRefresh, iconUpload, iconWarning } from '@paltaio/ui/icons';
```

## Examples

The title says what is empty, the body names the next step, and the `action` snippet holds the button for it:

```svelte
<EmptyState title="No sessions yet" icon={iconCompose}>
	Start one from a project, or press New session.
	{#snippet action()}
		<Button variant="primary" icon={iconCompose} onclick={create}>New session</Button>
	{/snippet}
</EmptyState>
```

The component does not stretch. To center it in a tall area, give the area its own layout:

```svelte
<main class="sessions">
	<EmptyState title="No sessions yet">...</EmptyState>
</main>

<style>
	.sessions {
		display: flex;
		align-items: center;
		justify-content: center;
		min-block-size: 100%;
	}
</style>
```

A search or filter that matches nothing repeats the query and offers to clear it. Inside a `Table`, put it in `Table.Empty`, which already pads the row:

```svelte
<Table.Body>
	{#each found as host (host.name)}
		<Table.Row>...</Table.Row>
	{:else}
		<Table.Empty>
			<EmptyState title={`No hosts match "${query}"`}>
				Check the spelling, or clear the search to see every host.
				{#snippet action()}
					<Button size="sm" onclick={() => (query = '')}>Clear search</Button>
				{/snippet}
			</EmptyState>
		</Table.Empty>
	{/each}
</Table.Body>
```

A list that failed to load says what did not load and how to retry:

```svelte
<EmptyState title="This list did not load" icon={iconWarning}>
	Check the connection, then try again.
	{#snippet action()}
		<Button icon={iconRefresh} onclick={reload}>Try again</Button>
	{/snippet}
</EmptyState>
```

Show it only once loading has finished. While the data loads, show a skeleton or a spinner in its place.

### Small

`size="sm"` for a sidebar group, a tree, or a narrow panel. Keep it to the title, or the title and a short body. Its buttons take `size="sm"`; the component does not resize them:

```svelte
<Sidebar.Group label="edge-cache">
	{#snippet action()}
		<Button size="sm" variant="ghost" icon={iconCompose} aria-label="New session in edge-cache" />
	{/snippet}
	<EmptyState size="sm" title="No sessions yet" />
</Sidebar.Group>
```

In `Sidebar.Content` or a `Sidebar.Group`, without an icon its text starts at the inset of the group labels; with an icon, the icon lines up with the row icons and the text with the row labels. While the sidebar is collapsed to icons it fades out with the group labels.

In the `empty` snippet of a `Tree.Item`:

```svelte
<Tree.Item value="assets" label="assets">
	{#snippet empty()}
		<EmptyState size="sm" title="Empty folder">
			{#snippet action()}
				<Button size="sm" icon={iconUpload} onclick={upload}>Upload</Button>
			{/snippet}
		</EmptyState>
	{/snippet}
</Tree.Item>
```

## Props

| Prop       | Type                    | Default | Notes                                                                                 |
| ---------- | ----------------------- | ------- | ------------------------------------------------------------------------------------- |
| `title`    | `string`                |         | Required. Says what is empty                                                          |
| `children` | `Snippet`               |         | The body text, naming the next step                                                   |
| `icon`     | icon data               |         | Shown above the title in `md` and beside it in `sm`, hidden from assistive technology |
| `action`   | `Snippet`               |         | The button or buttons for the next step                                               |
| `size`     | `'md' \| 'sm'`          | `'md'`  | `md` centers, `sm` start-aligns in smaller text                                       |
| `heading`  | `2 \| 3 \| 4 \| 5 \| 6` |         | Renders the title as a heading of that level. Without it, a `<p>`                     |
| `class`    | `ClassValue`            |         | Goes to the root, after `palta-empty-state`                                           |
| `ref`      | `HTMLDivElement`        |         | Bindable                                                                              |

Renders a `<div>` with the icon, the title, the body in a `<div>`, and the actions in a `<div>`; parts that are not given are not rendered. Other attributes go to the root.

`md` is a centered column with `--palta-space-8` above and below and `--palta-space-6` at the sides. The title is in the body size, the body in the small size and the secondary color, at most 60 characters wide; the actions wrap in a row. `sm` has `--palta-space-2` above and below and no side padding, the title in the small size and the secondary color, and the body in the caption size. Long titles and bodies wrap, a quoted query with no spaces included.

## Accessibility

The empty state is static content: it has no role and is not a live region. Its title is a heading only when `heading` is set, so an empty sidebar group adds nothing to the heading outline. Give a main area that has no other heading a `heading` at the level its place in the page calls for:

```svelte
<EmptyState heading={2} title="No sessions yet">...</EmptyState>
```

Screen readers do not reliably announce an `EmptyState` that mounts when a filter empties a list. Announce the result count from a status region that stays mounted, visually hidden, and update its text after the filter runs:

```svelte
<Input bind:value={query} type="search" aria-label="Search hosts" />
<p class="visually-hidden" role="status">
	{found.length === 1 ? '1 host' : `${found.length} hosts`}
</p>
```

## Writing the copy

- Say what is empty, in the words people use for it: "No sessions yet", "Nothing waits on you".
- Name the next step in the body, and give it one primary action. A second action, if any, is a quieter button.
- No "Oops" and no jokes.

## Styling hooks

- `data-slot` on each part: `empty-state`, `empty-state-title`, `empty-state-description`, `empty-state-actions`, and `icon` on the icon.
- Root: `data-size`, and `data-icon` while `icon` is set.
