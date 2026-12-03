# Tabs

`Tabs` switches between panels in one place, such as the files, terminal, and events of a side panel, or the sections of a settings page. Its parts are `Tabs.Root`, `Tabs.List`, `Tabs.Trigger`, and `Tabs.Content`.

```js
import { Badge, Button, Icon, Tabs } from '@paltaio/ui';
import { iconConsole, iconFiles, iconPlus } from '@paltaio/ui/icons';
```

## Examples

Each `Tabs.Trigger` selects the `Tabs.Content` with the same `value`. Icons and badges go in the trigger's children:

```svelte
<script>
	let panel = $state('files');
</script>

<Tabs.Root bind:value={panel}>
	<Tabs.List size="sm" aria-label="Panel">
		<Tabs.Trigger value="files"><Icon icon={iconFiles} />Files</Tabs.Trigger>
		<Tabs.Trigger value="terminal"><Icon icon={iconConsole} />Terminal</Tabs.Trigger>
		<Tabs.Trigger value="events">
			Events
			<Badge>3<span class="hidden-text"> events</span></Badge>
		</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="files">...</Tabs.Content>
	<Tabs.Content value="terminal" keepMounted>...</Tabs.Content>
	<Tabs.Content value="events">...</Tabs.Content>
</Tabs.Root>
```

Sections of a settings page, in a list beside their panels:

```svelte
<Tabs.Root bind:value={section} orientation="vertical">
	<Tabs.List aria-label="Settings">
		<Tabs.Trigger value="general">General</Tabs.Trigger>
		<Tabs.Trigger value="snapshots">Snapshots</Tabs.Trigger>
		<Tabs.Trigger value="access">Access</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="general">...</Tabs.Content>
	<Tabs.Content value="snapshots">...</Tabs.Content>
	<Tabs.Content value="access">...</Tabs.Content>
</Tabs.Root>
```

Tabs in the segmented look, as tall as a `Button` of the same size:

```svelte
<Tabs.Root bind:value={range}>
	<Tabs.List variant="segmented" size="sm" aria-label="Range">
		<Tabs.Trigger value="day">Day</Tabs.Trigger>
		<Tabs.Trigger value="week">Week</Tabs.Trigger>
		<Tabs.Trigger value="month">Month</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="day">...</Tabs.Content>
	<Tabs.Content value="week">...</Tabs.Content>
	<Tabs.Content value="month">...</Tabs.Content>
</Tabs.Root>
```

A long row of tabs in the glide look, which slides the selected tab to the middle of its track:

```svelte
<Tabs.Root bind:value={section}>
	<Tabs.List variant="glide" size="sm" aria-label="Deployment">
		<Tabs.Trigger value="overview">Overview</Tabs.Trigger>
		<Tabs.Trigger value="deployments">Deployments</Tabs.Trigger>
		<Tabs.Trigger value="logs">Logs</Tabs.Trigger>
		<Tabs.Trigger value="snapshots">Snapshots</Tabs.Trigger>
		<Tabs.Trigger value="tokens">Access tokens</Tabs.Trigger>
		<Tabs.Trigger value="hooks">Webhooks</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value="overview">...</Tabs.Content>
	...
</Tabs.Root>
```

A vertical glide list scrolls a column the same way once the root has a height, such as `<Tabs.Root orientation="vertical" style="block-size: 240px">`.

With `activation="manual"` the arrow keys only move focus, and Enter or Space selects the focused tab:

```svelte
<Tabs.Root bind:value={panel} activation="manual">...</Tabs.Root>
```

To use a `Button`, or another button of your own, render it from the `child` snippet and spread `props` onto it:

```svelte
<Tabs.Trigger value="terminal">
	{#snippet child({ props })}
		<Button {...props} variant="ghost" icon={iconConsole}>Terminal</Button>
	{/snippet}
</Tabs.Trigger>
```

Tabs that close, and a button that adds one. `onClose` asks the app to close a tab; the tab closes when the app removes it, or stays, such as a terminal that asks first while its process runs. Render closable tabs in an `{#each}` keyed by value: a close is matched to the trigger that leaves, and an unkeyed `{#each}` would give the closed tab's element to the next tab.

```svelte
<script>
	let panel = $state('files');
	const terminals = $state([{ value: 'terminal-1', label: 'Terminal 1' }]);
	let opened = 1;

	function add() {
		opened += 1;
		const value = `terminal-${opened}`;
		terminals.push({ value, label: `Terminal ${opened}` });
		panel = value;
	}

	function close(value) {
		const index = terminals.findIndex((terminal) => terminal.value === value);
		if (index !== -1) terminals.splice(index, 1);
	}
</script>

{#snippet newTerminal()}
	<Button variant="ghost" size="sm" icon={iconPlus} aria-label="New terminal" onclick={add} />
{/snippet}

<Tabs.Root bind:value={panel} onClose={close}>
	<Tabs.List size="sm" end={newTerminal} aria-label="Panel">
		<Tabs.Trigger value="files">Files</Tabs.Trigger>
		{#each terminals as terminal (terminal.value)}
			<Tabs.Trigger value={terminal.value} closable>{terminal.label}</Tabs.Trigger>
		{/each}
	</Tabs.List>
	<Tabs.Content value="files">...</Tabs.Content>
	{#each terminals as terminal (terminal.value)}
		<Tabs.Content value={terminal.value}>...</Tabs.Content>
	{/each}
</Tabs.Root>
```

When the selected tab closes, the next enabled tab is selected, or the previous one when no enabled tab follows, and `onValueChange` is called. To pick another, such as the tab used before it, set `value` in `onClose`. When the only tab left closes with focus in it, focus moves to the first control in `end`; without one, move focus in `onClose`.

A closable trigger rendered from `child` also gets `closeMark`. Render it inside your element, after the label:

```svelte
<Tabs.Trigger value={terminal.value} closable>
	{#snippet child({ props, closeMark })}
		<button {...props} class="tab">
			<span class="label">{terminal.label}</span>
			{@render closeMark?.()}
		</button>
	{/snippet}
</Tabs.Trigger>
```

A different timing for the indicator:

```svelte
<Tabs.List duration={300} easing="cubic-bezier(0.05, 0.7, 0.1, 1)" aria-label="Panel">
	...
</Tabs.List>
```

The list draws no rule beside the tabs. Draw one on the element around it, such as a panel header. The border sits under the tabs, so the selected tab's line ends just above the rule:

```css
.panel-header {
	border-block-end: 1px solid var(--palta-color-border-default);
}
```

## Counts and dots

A tab can show how many items its panel holds, or a dot when something in it is new:

```svelte
<Tabs.Root bind:value={tab}>
	<Tabs.List aria-label="Run history">
		<Tabs.Trigger value="runs" count={runs.length}>Runs</Tabs.Trigger>
		<Tabs.Trigger value="queue" count={queued} markLabel={`${queued} waiting`}>Queue</Tabs.Trigger>
		<Tabs.Trigger value="logs" dot={logsNew}>Logs</Tabs.Trigger>
	</Tabs.List>
	...
</Tabs.Root>
```

- The count follows the label in the `Config` locale's digits, with tabular figures. Above `max`, 99 by default, it shows "99+".
- The count is part of the tab's name, after the label: "Runs, 12". The name holds the real number, so a tab showing "99+" is read "Runs, 1,204". `markLabel` replaces the number in the name when the number alone does not say what it counts: "Queue, 3 waiting". A dot is read as the `tabDot` message, "New", or as `markLabel`. A change to the count is not announced; announce what matters in a status region of your own.
- A count under 1, not finite or `undefined` shows nothing and adds nothing to the name. While a count loads, pass `undefined`: the tab widens once when it arrives.
- A count wins over a dot, so `count={unread} dot={changed}` shows one of them.
- Clear a dot or change a count in `onValueChange`, in the same update as the selection, so the indicator slides to the tab at its new size. A size change that lands while the indicator slides moves it to the tab at once.
- A disabled tab keeps its count, in the disabled color, and never shows its dot.
- The count is `--palta-color-content-tertiary` on an idle `line` or `segmented` tab, and `--palta-color-content-secondary` on an idle `glide` tab, the selected tab and a hovered one. It sits 8px after the label and never changes the tab's height. In a vertical list counts line up at the end of the column.
- On a closable tab the count sits between the label and the close mark, and a long label is cut before the count is.

A trigger rendered from `child` also gets `countMark`, set while a count or a dot shows. Render it inside your element, after the label:

```svelte
<Tabs.Trigger value="runs" count={runs.length}>
	{#snippet child({ props, countMark })}
		<Button {...props} variant="ghost">Runs{@render countMark?.()}</Button>
	{/snippet}
</Tabs.Trigger>
```

A tab whose panel has nothing to show is kept, left out or disabled, by the reason:

- Kept, with no count: the panel can hold items and holds none now, such as a Failed tab of a run with no failures. Pass `count={0}`, or leave it out, and say so in the panel. The row keeps its shape as the data changes, and a link to the tab keeps working.

  ```svelte
  <Tabs.Trigger value="failed" count={failed.length}>Failed</Tabs.Trigger>
  ...
  <Tabs.Content value="failed">
  	{#if failed.length === 0}<p>No failed runs.</p>{/if}
  </Tabs.Content>
  ```

- Left out: the tab cannot apply to what the page shows, such as Artifacts for a run that finished with none. Leave out its `Tabs.Trigger` and `Tabs.Content`, and when it was the selected tab, select another in the same update; while `value` names no tab, the indicator hides.

- Disabled: the panel holds something the reader may not open now, for a permission or a prerequisite, such as Metrics before a monitoring agent is installed. Say why where the reader can find it, such as in the first panel. The arrow keys skip a disabled tab, and its text is exempt from contrast rules, so keep it for these cases, not for a panel with no items.

## Selected tab in the URL hash

The app can keep the selected tab in the URL hash, so a link, a reload or Back opens the same tab:

```svelte
<script>
	import { Tabs } from '@paltaio/ui';

	const tabs = [
		{ value: 'overview', label: 'Overview' },
		{ value: 'logs', label: 'Logs' },
		{ value: 'settings', label: 'Settings' }
	];
	const aliases = { output: 'logs' };

	const read = () => (typeof location === 'undefined' ? '' : location.hash.slice(1));
	let hash = $state(read());

	const has = (value) => tabs.some((tab) => tab.value === value);
	const value = $derived(has(hash) ? hash : has(aliases[hash]) ? aliases[hash] : tabs[0].value);

	function select(next) {
		hash = next;
		history.replaceState(history.state, '', '#' + next);
	}
</script>

<svelte:window onhashchange={() => (hash = read())} />

<Tabs.Root {value} onValueChange={select}>
	<Tabs.List aria-label="Deployment">
		{#each tabs as tab (tab.value)}
			<Tabs.Trigger value={tab.value}>{tab.label}</Tabs.Trigger>
		{/each}
	</Tabs.List>
	<Tabs.Content value="overview">...</Tabs.Content>
	<Tabs.Content value="logs" keepMounted>...</Tabs.Content>
	<Tabs.Content value="settings">...</Tabs.Content>
</Tabs.Root>
```

- `hash` is read from `location.hash` when the component is created, so the first render already shows the tab it names. A page rendered on the server has no hash there, so its first render shows the tab for an empty hash until it hydrates.
- `value` is derived: the hash when a tab has that value, else the tab an alias maps it to, else the first tab, so it is passed, not bound. The hash stays as it was, so `#output` stays in the URL while Logs shows. `value` comes from the tabs that exist, so when the selected tab goes away the first tab shows, and `onValueChange` is not called.
- `select` adds no history entry and keeps the path, the query and the history state.
- `<svelte:window onhashchange>` reads the hash again, so Back to an entry with a hash, or an in-page link the browser follows, such as one to `#logs`, selects its tab. `history.replaceState` fires no `hashchange`, so `select` sets `hash` itself. A router that handles in-page links itself does not see a hash written with `history.replaceState`, and may cancel a link to the hash it saw last.
- Tab values are ids that need no escaping in a URL, such as `logs` or `access-tokens`.
- A panel that must keep running while hidden, such as a live log, takes `keepMounted`.

In SvelteKit, `select` writes the hash with `goto` from `$app/navigation`. The rest of the example stays as it is, `onhashchange` reader included:

```svelte
<script>
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	function select(next) {
		hash = next;
		goto('#' + next, { replace: true, reset: false, state: page.state });
	}
</script>
```

The call replaces the current entry, keeps the path, the query and `page.state`, and with `reset: false` leaves scroll and focus where they are. In-page links keep selecting their tab, including one to the hash the page loaded with. It is a client navigation, so `beforeNavigate`, `onNavigate` and `afterNavigate` run with `type: 'goto'`, and no `load` runs, since only the hash changes.

## Tabs.Root

Renders a `<div>`, which gets the attributes it does not name.

| Prop            | Type                         | Default        | Notes                                                                       |
| --------------- | ---------------------------- | -------------- | --------------------------------------------------------------------------- |
| `value`         | `string`                     |                | Required. Bindable. The `value` of the selected tab                         |
| `onValueChange` | `(value: string) => void`    |                | Called when a click, a key, or closing the selected tab selects another tab |
| `orientation`   | `'horizontal' \| 'vertical'` | `'horizontal'` | A vertical list moves with Up and Down and sits beside the panels           |
| `activation`    | `'automatic' \| 'manual'`    | `'automatic'`  | Whether the arrow keys select the tab they reach, or only focus it          |
| `onClose`       | `(value: string) => void`    |                | Called when a closable tab asks to close. Remove the tab to close it        |
| `ref`           | `HTMLDivElement`             |                | Bindable                                                                    |

## Tabs.List

| Prop       | Type                               | Default  | Notes                                                                                                                                                      |
| ---------- | ---------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variant`  | `'line' \| 'segmented' \| 'glide'` | `'line'` | A line under the selected tab, a raised pill in a track, or a pill in a track that slides                                                                  |
| `size`     | `'sm' \| 'md'`                     | `'md'`   | Tabs 28px and 32px tall, the `Button` heights                                                                                                              |
| `duration` | `number`                           |          | Milliseconds the indicator slides to a newly selected tab. In `glide`, the base the pill and the slide scale from, in place of `--palta-duration-moderate` |
| `easing`   | `string`                           |          | CSS easing function of the slide. Not used by `glide`                                                                                                      |
| `end`      | `Snippet`                          |          | Content after the tabs, outside the tab list, such as an add button. Horizontal `line` and `glide` lists only                                              |
| `ref`      | `HTMLDivElement`                   |          | Bindable. The `role="tablist"` element                                                                                                                     |

Attributes it does not name, such as `aria-label` and `class`, go to the `role="tablist"` element. A horizontal `line` list renders inside a `ScrollArea` that fills the width of its container, and a `glide` list renders inside one in either orientation.

A horizontal `line` or `glide` list renders in a bar that fills the width of its container and holds the `end` content after the list. With `end`, the scroll area is as wide as its tabs, so the content follows the last tab, and stays at the end of the bar once the tabs scroll. Setting `end` or clearing it keeps the tabs mounted. A `segmented` list and a vertical list ignore `end` and warn in development.

## Tabs.Trigger

| Prop        | Type                                         | Default | Notes                                                                                           |
| ----------- | -------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------- |
| `value`     | `string`                                     |         | Required. The `value` of the panel it selects                                                   |
| `disabled`  | `boolean`                                    | `false` | Skipped by the arrow keys and not selected by a click                                           |
| `closable`  | `boolean`                                    | `false` | Shows a close mark; Delete, Backspace, the mark and the middle button ask `onClose` to close it |
| `count`     | `number`                                     |         | Items in the panel, shown after the label. Nothing below 1                                      |
| `max`       | `number`                                     | `99`    | The largest count shown; above it the tab shows "99+"                                           |
| `dot`       | `boolean`                                    | `false` | A dot after the label. Ignored while a count shows, and on a disabled tab                       |
| `markLabel` | `string`                                     |         | Read after the label in place of the number or "New", such as "3 waiting"                       |
| `child`     | `Snippet<[{ props, countMark, closeMark }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused                    |
| `ref`       | `HTMLElement`                                |         | Bindable. The trigger element, with or without `child`                                          |

`props` holds `id`, `role`, `aria-selected`, `aria-controls`, `tabindex`, `disabled`, `data-state`, `data-disabled`, `data-closable`, `aria-keyshortcuts`, `aria-actions`, and an attachment that adds the click, key, mouse and pointer listeners. Your element keeps its own event handlers. Spread `props` onto a `<button>`, or a component that renders one, so Enter and Space work. `countMark` is the count or the dot with the words for the tab's name while one shows, and `undefined` otherwise. `closeMark` is the close mark while the tab is closable, and `undefined` otherwise.

`closable` works only with `onClose` on the root, and has no effect on a disabled tab or in a `segmented` list. In development, `closable` without `onClose` on the root, or in a `segmented` list, warns once. A closable default trigger's label is one line, cut with an ellipsis once the trigger reaches `--palta-tabs-trigger-max`, 192px by default; its name keeps the whole text. An element from `child` gets no maximum width or ellipsis; the app styles its own label.

## Tabs.Content

| Prop          | Type             | Default | Notes                                                             |
| ------------- | ---------------- | ------- | ----------------------------------------------------------------- |
| `value`       | `string`         |         | Required. The `value` of the tab that shows it                    |
| `keepMounted` | `boolean`        | `false` | Keeps the panel in the DOM, hidden, while another tab is selected |
| `ref`         | `HTMLDivElement` |         | Bindable                                                          |

Attributes it does not name go to the panel `<div>`, except `id`, `role`, `tabindex`, and `hidden`, which it sets.

## Behavior

- A click selects a tab. Enter and Space click the focused tab, so they select it too.
- The list is one stop in the tab order: Tab moves to the selected tab, and Tab again moves into its panel. When the selected tab is disabled or missing, the first enabled tab takes the stop.
- Arrow Right and Arrow Left move to the next and previous tab, Arrow Down and Arrow Up in a vertical list, and both wrap around at the ends. Home and End move to the first and last tab. Disabled tabs are skipped. With Alt, Control, or Meta held, the keys are left to the browser.
- In right-to-left text Arrow Left moves to the next tab, which is laid out to the left. The direction comes from the `dir` attribute on the list or an ancestor.
- With `automatic` activation, the tab the arrow keys reach is selected. With `manual`, it only takes focus.
- `onValueChange` is called when a click, a key, or closing the selected tab selects another tab. Setting `value` from outside does not call it.
- Only the selected tab's panel is in the DOM, so state inside a panel, such as a typed value or a scroll position, resets each time it shows. A panel with `keepMounted` stays in the DOM with `hidden` and keeps its state.
- A panel that holds nothing Tab stops on has `tabindex="0"`, so Tab reaches it. A panel that holds a link, a button, a field, or other tabbable content has no `tabindex`, and Tab goes to that content. The panel updates this as its content changes.
- The indicator is a 2px line under the selected tab in `line`, beside it at the inline start in a vertical list, and a pill behind it in `segmented`, filled with `--palta-color-raised` and edged with `--palta-shadow-raised`. It slides to a newly selected tab over `--palta-duration-quick` with `--palta-ease-standard`; `duration` and `easing` on `Tabs.List` change them. A change during the slide continues from where the indicator is.
- Hover, on a pointer that can hover, gives a tab primary text, and in `segmented`, a tab that is not selected also takes `--palta-color-state-hover`, as an item of `ToggleGroup` does.
- The line slides by `translate` and `scale` only. The pill slides by `translate` and takes the size of the segment, so its corners and edge keep their shape.
- In `glide`, a raised pill springs to the selected tab: the edge facing it moves first and passes it a little, and the other edge follows, so the pill stretches across the gap and settles on the tab. The row, or the column of a vertical list, slides at the same time until the selected tab sits in the middle of the track, as near as the ends allow, and each end of the track fades while tabs go on past it. A change during the slide carries on from where the pill and the row are.
- Pressing another tab in `glide` reaches the pill a few pixels toward it. Releasing on the tab selects it; Escape, or a release elsewhere, takes the pill back. The keys select without the reach, and the tab that takes focus slides to the middle.
- The timing of `glide` follows `--palta-duration-moderate`. `duration` replaces it and scales the pill and the slide alike, and the curves keep their shape. Under reduced motion the pill and the row move at once, and a press does not reach.
- A `glide` track shows no scrollbar. Touch and a trackpad still scroll it, as does the wheel in a vertical list and Shift with the wheel in a horizontal one.
- When the list or a tab changes size, from a resized container, a font that loads, or a label or a count that changes, the indicator moves to the tab at once; in `glide`, a slide under way goes on to the tab's new place. Under reduced motion it always moves at once. It is out of the flow, so it moves no tab and no panel, and the first render shows it in place.
- Delete or Backspace on a focused closable tab asks to close it. With Alt, Control, or Meta held, the keys are left to the browser.
- A click or a tap on a tab's close mark asks to close it, without selecting the tab or moving focus.
- The middle button pressed and released on a closable tab asks to close it; pressed on one tab and released elsewhere, it closes nothing. A closable tab cancels the middle button's autoscroll and paste.
- After a close by key, focus moves to the next enabled tab, or the previous one when no enabled tab follows; when the selected tab closed and `onClose` set `value`, it moves to that tab. After a close by the mark or the middle button, focus stays where it is, unless it was in the closed tab or its panel, then it moves to the selected tab. Focus moves only if nothing took it while the tab was closing, so a confirmation dialog opened from `onClose` keeps it.
- A request the app does not carry out is dropped when a click or a key next selects a tab, or at the next close request.
- With a mouse, the close mark shows on the selected tab and on a tab under the pointer or focused from the keyboard, and takes its space on every closable tab, so showing it moves nothing. On a device with a touch screen every mark shows.
- When the selected tab closes, the indicator, the pill and the row move at once to the tab selected after it. Closing or adding another tab moves the indicator with its tab at once. A tab added and selected slides the indicator to it as any selection does.
- On a coarse pointer, `line` tabs, the `glide` track and the Buttons in `end` are as tall as `--palta-row-h`, 40px at the default density, and `glide` tabs are that height less twice the track's inset. Segmented tabs keep their height.
- `segmented` and `glide` tabs in a horizontal list take clicks and taps over the track's height, 28px at `sm` and 32px at `md`, and `--palta-row-h` for `glide` on a coarse pointer (40px at the default density, 34px compact), without changing their size.
- On a coarse pointer keep the first targets under a tab row at least 8px below it: Buttons and fields take taps up to 8px past their box, and the panel starts right under the tabs.
- A horizontal `line` list scrolls sideways when its tabs do not fit, with the fades of a `ScrollArea`, 36px long, or 24px in a list with closable tabs, and its scrollbar at 8px, below the labels. The viewport stays out of the tab order. A tab that the arrow keys, Home, or End reach scrolls into view clear of the edge fade. The selected tab scrolls into view the same way when it is selected, and when it or a tab before it changes size, or the list's container does, such as when a count arrives. Only the list scrolls, never the page. Segmented lists and vertical `line` lists do not scroll.

## Accessibility

The parts follow the WAI-ARIA Tabs pattern. The list has `role="tablist"`, and `aria-orientation="vertical"` when vertical; give it an `aria-label` that names what the tabs switch. Each trigger has `role="tab"`, `aria-selected`, and `aria-controls` pointing at its panel while the panel is in the DOM. Each panel has `role="tabpanel"` and `aria-labelledby` pointing at its tab, which names it. The ids come from the root and the encoded `value`, so a value may hold spaces.

A count or a dot from `count` or `dot` is hidden from assistive technology and read through hidden text after the label (Counts and dots). Any other badge or mark you put in a trigger is part of the tab's name: give a count hidden text that says what it counts, such as "3 events", and give a status dot hidden text that names the state, since its color alone says nothing to a screen reader.

Disabled tabs have the `disabled` attribute. They stay in the list for screen readers, which announce them as unavailable.

Tab text is `--palta-color-content-secondary`, and the primary text color when selected; the line indicator is the accent color. The segmented list and the `glide` track are the recessed `--palta-color-well` with no edge. Both pills are `--palta-color-raised`: the segmented pill with `--palta-shadow-raised`, the `glide` pill with a lit top edge only. In every theme and accent, idle and selected tab text is at least 4.5:1 on the surface, the track and the pill, and the line at least 4.5:1 on the surface.

Keyboard focus draws the focus ring 2px inside the edge of a `segmented` or `glide` tab, and of a Button in `end`. In a `line` list the ring is drawn 2px inside a box on the tab's `::before`, which stops 4px short of the tab's top and bottom, clear of the line; in a vertical `line` list the box also stops 4px short of the line at the start. The tab's layout does not change. A tab rendered from `child` draws the ring 2px inside its own edge, in every variant. A focused panel has the ring 2px inside its edge.

In forced colors a segmented list and a `glide` track have a `CanvasText` edge, the selected tab in either is `Highlight` with `HighlightText`, a disabled selected tab is `GrayText`, the line under or beside a selected `line` tab is `Highlight`, and the focus ring is `CanvasText`, or `HighlightText` on a selected segmented or `glide` tab. A count, a dot and a close mark take the tab's text color, and the close mark under the pointer has a 1px edge. A hovered tab that is not disabled has a `Highlight` line, which the focus ring replaces: inside the edge of a segmented or `glide` tab that is not selected, and on the focus ring's box of a `line` tab.

A tab's children are presentational, so the close mark is hidden from assistive technology and takes no focus. A closable tab has `aria-keyshortcuts="Delete"`. While the selected tab is closable, a visually hidden button after the tab list closes it. Tab skips it; screen readers reach it by swiping and in browse mode. Its name is the `closeTab` message, "Close {tab}", with the selected tab's label in place of `{tab}`, without its count or dot. A trigger from `child` gives its whole name. The selected tab's `aria-actions` names it, which screen readers that support the attribute announce on the tab.

The close mark is `--palta-color-content-tertiary`, at least 3:1 on every surface, on the `glide` track and on its pill. Its target reaches the tab's end edge and is at least 24px either way.

## Styling hooks

- Root: `data-slot="tabs"`, `data-orientation`. It is a flex column, or a row when vertical, and each panel grows to fill the rest of it. The list keeps its size whatever the panels hold.
- List: `data-slot="tabs-list"`, `data-variant`, `data-size`, `data-orientation`.
- Indicator: `data-slot="tabs-indicator"`, and `data-instant` before its first placement and from a jump to its tab without sliding, as on a resize, until the selected tab changes.
- Bar, around a horizontal `line` or `glide` list: `data-slot="tabs-bar"`, the list's `data-variant`, and `data-end` while `end` is set; the end content: `data-slot="tabs-end"`.
- Trigger: `data-state` (`active` or `inactive`), `data-disabled`, `data-closable`; the default `<button>` has `data-slot="tabs-trigger"`; in a `line` list it draws the focus ring on its `::before`. A closable default trigger holds its children in `data-slot="tabs-label"`, then the count or dot, then the mark, `data-slot="tabs-close"`.
- Count or dot: `data-slot="tabs-mark"` with `data-mark` (`count` or `dot`), holding a `CountBadge` or a `CountDot`, and after it the hidden words, `data-slot="tabs-mark-text"`.
- Close button for screen readers: `data-slot="tabs-close-button"`.
- `--palta-tabs-trigger-max` on the root: the widest a closable default trigger grows.
- Content: `data-slot="tabs-content"`, `data-state`. A `display` set on a panel does not show it while another tab is selected.
- The default trigger inherits the font family and has no background or border; its height, inline padding, and font size follow `size`. Disabled, it takes `--palta-color-content-disabled`.
