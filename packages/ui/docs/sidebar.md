# Sidebar

`Sidebar` is an app's left navigation beside the page, holding groups of rows such as projects and their sessions. It collapses to its icons, and below a breakpoint opens over the page as a sheet. Its parts are `Sidebar.Root`, `Sidebar.Panel`, `Sidebar.Header`, `Sidebar.Content`, `Sidebar.Footer`, `Sidebar.Group`, `Sidebar.Menu`, `Sidebar.Item`, `Sidebar.Button`, `Sidebar.Action`, `Sidebar.Trigger`, `Sidebar.Inset`, and `Sidebar.SkipLink`.

```js
import {
	Avatar,
	Badge,
	Button,
	CountBadge,
	CountDot,
	DropdownMenu,
	EmptyState,
	Icon,
	ListRowContent,
	Sidebar,
	Time,
	formatCount
} from '@paltaio/ui';
import {
	iconCompose,
	iconHome,
	iconInbox,
	iconMore,
	iconRuns,
	iconUpdown
} from '@paltaio/ui/icons';
```

## Examples

An app shell: the panel, then the page in `Sidebar.Inset` with a trigger in its top bar:

```svelte
<Sidebar.Root>
	<Sidebar.Panel label="Projects">
		<Sidebar.Header>
			<Sidebar.Menu>
				<Sidebar.Item>
					<Sidebar.Button href="/" icon={iconHome} active={path === '/'}>Overview</Sidebar.Button>
				</Sidebar.Item>
			</Sidebar.Menu>
		</Sidebar.Header>
		<Sidebar.Content>
			{#each projects as project (project.id)}
				<Sidebar.Group label={project.name} collapsible>
					<Sidebar.Menu>
						{#each project.sessions as session (session.id)}
							<Sidebar.Item>
								<Sidebar.Button
									href={`/sessions/${session.id}`}
									icon={iconRuns}
									active={path === `/sessions/${session.id}`}
								>
									{session.title}
								</Sidebar.Button>
							</Sidebar.Item>
						{/each}
					</Sidebar.Menu>
				</Sidebar.Group>
			{/each}
		</Sidebar.Content>
		<Sidebar.Footer>...</Sidebar.Footer>
	</Sidebar.Panel>
	<Sidebar.Inset>
		<header><Sidebar.Trigger /></header>
		<main>...</main>
	</Sidebar.Inset>
</Sidebar.Root>
```

A status or a count at the end of a row goes in the `badge` snippet, and a control that shows over the end of the row goes in `Sidebar.Action`:

```svelte
<Sidebar.Item>
	<Sidebar.Button href="/runs/r5" icon={iconRuns}>
		Migrate the invoices table
		{#snippet badge()}
			<Badge tone="danger">Failed</Badge>
		{/snippet}
	</Sidebar.Button>
	<Sidebar.Action>
		<Button
			size="sm"
			variant="ghost"
			icon={iconMore}
			aria-label="More for the invoices migration"
		/>
	</Sidebar.Action>
</Sidebar.Item>
```

A session row with a status, a second line, a time and an unread count holds a `ListRowContent` with `size="sm"` as its label. The row sets the content's colors as it is hovered, active or disabled; two lines make it 46px tall, or 50px at the default size `md`. Collapsed, the row is as tall as the others, also on a coarse pointer, and shows the content's status icon in the icon column and nothing else, so leave out `icon`, and pass the title to `tooltip`, since the tooltip would otherwise show the whole content:

```svelte
<Sidebar.Item>
	<Sidebar.Button href="/s/41" active={id === '41'} tooltip="Fix the tooltip gap">
		<ListRowContent
			size="sm"
			title="Fix the tooltip gap"
			description="web"
			status="warning"
			statusLabel="Waiting for you"
			unread={3}
		>
			{#snippet meta()}<Time value={updatedAt} relative exact={false} />{/snippet}
		</ListRowContent>
	</Sidebar.Button>
	<Sidebar.Action>
		<Button
			size="sm"
			variant="ghost"
			icon={iconMore}
			aria-label="Actions for Fix the tooltip gap"
		/>
	</Sidebar.Action>
</Sidebar.Item>
```

On a two-line row, `badge` sits at the middle of the row, where a `Sidebar.Action` shows; a time or count for the title's line goes in the content's `meta`.

See [ListRow](list-row.md) for the content's parts.

A row that keeps its count in view while the panel is collapsed puts a `CountBadge` or `CountDot` in `indicator`, which shows on the corner of the icon only while collapsed. The indicator is hidden from screen readers, so pass the formatted count to `badge` as text, or say it in the label. Pass `max={9}` to a count in `indicator`:

```svelte
<Sidebar.Item>
	<Sidebar.Button href="/runs" icon={iconRuns}>
		Runs
		{#snippet badge()}{formatCount(runs, locale)}{/snippet}
		{#snippet indicator()}<CountBadge count={runs} max={9} />{/snippet}
	</Sidebar.Button>
</Sidebar.Item>
<Sidebar.Item>
	<Sidebar.Button href="/inbox" icon={iconInbox}>
		Inbox
		{#snippet badge()}{formatCount(unread, locale)}{/snippet}
		{#snippet indicator()}<CountDot />{/snippet}
	</Sidebar.Button>
</Sidebar.Item>
```

A group with a control at the end of its label, and a small `EmptyState` when it has no rows:

```svelte
<Sidebar.Group label="edge-cache" collapsible>
	{#snippet action()}
		<Button size="sm" variant="ghost" icon={iconCompose} aria-label="New session in edge-cache" />
	{/snippet}
	<EmptyState size="sm" title="No sessions yet" />
</Sidebar.Group>
```

A group with a mark at the end of its label, such as a dot while one of its hosts is down. The mark shows while the group is open and while it is closed; a `CountDot` needs words beside it for screen readers, as on rows. To show it only while the group is closed, bind `open` and render the mark under `{#if !open}`:

```svelte
<Sidebar.Group label="Admin" collapsible bind:open={adminOpen}>
	{#snippet badge()}
		{#if !adminOpen}
			<CountDot tone="danger" />
			<span class="visually-hidden">1 host down</span>
		{/if}
	{/snippet}
	<Sidebar.Menu>...</Sidebar.Menu>
</Sidebar.Group>
```

The signed-in user in the footer: a row that opens a menu. Its `Sidebar.Button` is the `child` of a `DropdownMenu.Trigger`, with an `Avatar` as its icon and the name and role as a `ListRowContent`. Collapsed, the row is the avatar; pass the name to `tooltip`. Up and Down on the row open the menu, as on any menu button:

```svelte
<Sidebar.Footer>
	<Sidebar.Menu>
		<Sidebar.Item>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Sidebar.Button {...props} tooltip={user.name}>
							{#snippet icon()}<Avatar name={user.name} size="xs" decorative />{/snippet}
							<ListRowContent size="sm" title={user.name} description={user.role} />
							{#snippet badge()}<Icon icon={iconUpdown} />{/snippet}
						</Sidebar.Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content side="top" align="start">
					<DropdownMenu.Item onSelect={openAccount}>Account</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={openKeys}>API keys</DropdownMenu.Item>
					<DropdownMenu.Separator />
					<DropdownMenu.Item onSelect={signOut}>Sign out</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</Sidebar.Item>
	</Sidebar.Menu>
</Sidebar.Footer>
```

A link past the panel to the page, first in the root:

```svelte
<Sidebar.Root>
	<Sidebar.SkipLink />
	<Sidebar.Panel>...</Sidebar.Panel>
	<Sidebar.Inset>
		<header>...</header>
		<main>...</main>
	</Sidebar.Inset>
</Sidebar.Root>
```

A mark of your own, such as an avatar, goes in an `icon` snippet. Give it a 16px footprint, the size of an icon, so it stays on the icons' center line; a larger mark can take a negative inline margin to keep that footprint:

```svelte
<Sidebar.Button href="/account">
	{#snippet icon()}
		<span class="avatar" aria-hidden="true">AP</span>
	{/snippet}
	Ada Park
</Sidebar.Button>
```

A link component of your own renders from the `child` snippet. Spread `props` onto it and render `content` inside it:

```svelte
<Sidebar.Button icon={iconHome} active>
	{#snippet child({ props, content })}
		<Link {...props} to="/">{@render content()}</Link>
	{/snippet}
	Overview
</Sidebar.Button>
```

The sidebar keeps no state between visits. To keep the collapsed state, store it from `onOpenChange` and pass it back as `open` on load, from a cookie when the page renders on the server:

```svelte
<Sidebar.Root
	open={data.sidebarOpen}
	onOpenChange={(open) => (document.cookie = `sidebar=${open}; path=/`)}
>
	...
</Sidebar.Root>
```

A different shortcut, or none, and a different timing:

```svelte
<Sidebar.Root shortcut="alt+s">...</Sidebar.Root>
<Sidebar.Root shortcut={false}>...</Sidebar.Root>
<Sidebar.Panel duration={300} easing="cubic-bezier(0.05, 0.7, 0.1, 1)">...</Sidebar.Panel>
```

## Sidebar.Root

Renders a `<div>` that lays out the panel and the page in a row, as tall as the viewport (`100dvh`). Give it a `block-size` to fit it in a page of your own. Attributes it does not name go to the `<div>`.

| Prop                | Type                                  | Default   | Notes                                                                                                                                                                                          |
| ------------------- | ------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`              | `boolean`                             | `true`    | Bindable. Expanded beside the page, or collapsed to icons                                                                                                                                      |
| `onOpenChange`      | `(open: boolean) => void`             |           | Called when the trigger or the shortcut expands or collapses the panel                                                                                                                         |
| `sheetOpen`         | `boolean`                             | `false`   | Bindable. Whether the sheet is open, below the breakpoint                                                                                                                                      |
| `onSheetOpenChange` | `(open: boolean) => void`             |           | Called when the trigger or the shortcut opens the sheet, or Escape, the backdrop, a link, the shortcut, a trigger inside the panel, or a viewport at least as wide as the breakpoint closes it |
| `shortcut`          | `string \| HotkeyDefinition \| false` | `'mod+b'` | Keys that toggle the panel; `false` turns them off                                                                                                                                             |
| `breakpoint`        | `string`                              |           | A breakpoint token's name or a CSS length: below this viewport width the panel is a sheet                                                                                                      |
| `ref`               | `HTMLDivElement`                      |           | Bindable                                                                                                                                                                                       |

`shortcut` takes the key syntax of [hotkeys](hotkeys.md): modifiers, then one key, joined by `+`, such as `mod+b`, `alt+shift+s` or `mod+arrowleft`. `mod` is Control or Command, so `mod+b` is Ctrl+B and Cmd+B; in a text field it is the platform's key alone (see Behavior). A hotkey definition from `defineHotkey` can be remapped or turned off by its id in `Config`. In development, a shortcut it cannot read logs a warning and does nothing.

`breakpoint` takes what `Breakpoint` takes, such as `'panel'` or `'48rem'`, and defaults to the `breakpoint.sidebar` token (768px) from `@paltaio/tokens/breakpoints`. Setting `--palta-breakpoint-sidebar` in CSS does not move it; pass `breakpoint` instead. The root adds a `<style>` to the page head with a media query on the breakpoint.

## Sidebar.Panel

| Prop       | Type          | Default     | Notes                                                         |
| ---------- | ------------- | ----------- | ------------------------------------------------------------- |
| `label`    | `string`      | `'Sidebar'` | Names the navigation landmark and the sheet                   |
| `duration` | `number`      |             | Milliseconds of the width animation, and of the sheet's slide |
| `easing`   | `string`      |             | CSS easing function of the same animations                    |
| `ref`      | `HTMLElement` |             | Bindable                                                      |

Renders a `<nav>`, which gets the attributes it does not name. Beside the page it is `--palta-measure-sidebar` (256px) wide, and `--palta-measure-sidebar-collapsed` (48px) collapsed. Below the breakpoint it renders inside a `Dialog.Content` with `side="start"` while the sheet is open, and nothing while it is closed. On a page rendered on the server it stays in place, hidden, until the page hydrates. `label` defaults to the `sidebar` message of `Config`.

Without `duration` and `easing` the width animates over `--palta-duration-panel` with `--palta-ease-standard`, and the sheet slides as a `Dialog` sheet does.

## Sidebar.Header, Sidebar.Content, Sidebar.Footer

The three parts of the panel, top to bottom. `Sidebar.Header` and `Sidebar.Footer` render a `<div>` that keeps its height; put a `Sidebar.Menu` in them, such as a workspace row or the signed-in user. `Sidebar.Footer` has a 1px `--palta-color-border-default` line across the panel at its top. `Sidebar.Content` takes the height left and scrolls through a `ScrollArea` that fades its edges. Where the browser has scroll-driven animations, each fade is as deep as the content beyond it, up to 24px, so a few pixels of overflow barely fade. The `ScrollArea` stays out of the tab order: each row scrolls into view as it takes focus. Put `Sidebar.Group`s and `Sidebar.Menu`s in it.

Beside the page, `Sidebar.Header` has `--palta-gap-canvas` plus `--palta-space-4` (26px) above its first row, so a row `--palta-control-md` (32px) tall centers on the first line of a `PageHeader` 32rem wide or wider at the top of `Sidebar.Inset`. Make a custom header row, such as a brand or a switcher, 32px tall with its items centered. In the sheet the header has `--palta-space-2` above it, as on its other sides.

## Sidebar.Group

| Prop           | Type                      | Default | Notes                                                             |
| -------------- | ------------------------- | ------- | ----------------------------------------------------------------- |
| `label`        | `string`                  |         | Required. Names the group                                         |
| `collapsible`  | `boolean`                 | `false` | Makes the label a button that opens and closes the rows           |
| `open`         | `boolean`                 | `true`  | Bindable. Whether a collapsible group shows its rows              |
| `onOpenChange` | `(open: boolean) => void` |         | Called when the label opens or closes it, or page search opens it |
| `badge`        | `Snippet`                 |         | Text at the end of the label row, such as a count                 |
| `action`       | `Snippet`                 |         | Controls at the end of the label row                              |
| `ref`          | `HTMLDivElement`          |         | Bindable                                                          |

Renders a `<div role="group">` named by its label, which gets the attributes it does not name. A collapsible group is a `Collapsible`: its rows stay in the DOM while closed, and page search opens it.

`badge` sits at the end of the label row, where the rows' badges end, before `action`, open and closed. In a collapsible group it is inside the label's button, so the button's name is the label, then the badge's text, such as "Admin 1 host down"; the group's own name stays the label. Collapsed to icons, it leaves with the label.

## Sidebar.Menu and Sidebar.Item

`Sidebar.Menu` renders a `<ul>` and `Sidebar.Item` an `<li>`. An item holds one `Sidebar.Button` and an optional `Sidebar.Action`.

Each menu is one Tab stop, with the arrow keys between its rows, and in `Sidebar.Content` on through the other menus and group labels; Behavior lists the keys.

A focused row or group trigger draws the focus ring 2px inside its edge.

## Sidebar.Button

| Prop        | Type                            | Default | Notes                                                                           |
| ----------- | ------------------------------- | ------- | ------------------------------------------------------------------------------- |
| `href`      | `string`                        |         | Renders an `<a>`; without it a `<button type="button">`                         |
| `icon`      | icon data or `Snippet`          |         | Shown before the label, and alone while the panel is collapsed                  |
| `active`    | `boolean`                       | `false` | The current row: `aria-current="page"` on a link, and `data-active`             |
| `disabled`  | `boolean`                       | `false` | A link drops its `href`, a button its clicks; see below                         |
| `badge`     | `Snippet`                       |         | A count, a time, or a `Badge` at the end of the row                             |
| `indicator` | `Snippet`                       |         | A `CountBadge` or `CountDot` on the icon's corner while collapsed. Needs `icon` |
| `tooltip`   | `string`                        |         | Tooltip text while the panel is collapsed. Defaults to the children             |
| `child`     | `Snippet<[{ props, content }]>` |         | Renders your own element; spread `props` onto it and render `content` inside it |
| `ref`       | `HTMLElement`                   |         | Bindable                                                                        |

The children are the label, which ends in an ellipsis when it does not fit. Attributes it does not name go to the `<a>` or `<button>`, such as `onclick`, or `aria-pressed` on a row that toggles a filter. `props` from `child` holds the class, `data-slot`, `data-active`, `data-disabled`, `aria-current` when active, and the tooltip's attributes and listeners; a disabled row from `child` needs its own `aria-disabled`.

A disabled row in a `Sidebar.Menu` still takes focus (Behavior): a button gets `aria-disabled="true"` in place of `disabled` and does not call `onclick`, and a link keeps the menu's `tabindex`. Outside a menu a disabled link leaves the tab order and a button is `disabled`.

A label that holds a `ListRowContent` stays in place while collapsed, and the content's parts other than its start column fade out. On a row with a `Sidebar.Action`, the content fades its meta and unread mark under the action and keeps its text clear of it, as the badge and label do.

## Sidebar.Action

Renders a `<div>` over the end of the row; put a small ghost `Button` inside it, or a menu trigger. It takes no room in the row, and its controls are out of the tab order while focus is outside the row. It shows while the pointer is over the row, while the row or the control has focus, and while a control inside has `aria-expanded="true"` or `data-state="open"`; on screens without hover, also on the active row. Shown, it covers the end of the row: the badge fades out under it, and a label that runs to the end fades where the action covers it. The label keeps its width and its ellipsis. On a coarse pointer a row's action takes taps over the row's height.

## Sidebar.Trigger

| Prop    | Type                   | Default | Notes                                                                        |
| ------- | ---------------------- | ------- | ---------------------------------------------------------------------------- |
| `child` | `Snippet<[{ props }]>` |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`   | `HTMLElement`          |         | Bindable. The trigger element, with or without `child`                       |

Renders a small ghost icon button named by the `toggleSidebar` message of `Config` ("Toggle sidebar"). It expands and collapses the panel, and below the breakpoint opens and closes the sheet. `props` holds `aria-expanded`, `aria-controls`, `aria-keyshortcuts`, `data-state` (`expanded` or `collapsed`), and an attachment that adds the click listener. The default icon mirrors under `dir="rtl"`; mirror one of your own with `:dir(rtl) { scale: -1 1 }`.

On a coarse pointer it takes taps 44px each way without changing its size, as a small icon `Button` does: keep 8px between it and other targets.

## Sidebar.Inset

Renders a `<div>` for the page beside the panel, after `Sidebar.Panel` in `Sidebar.Root`. It takes the width left, scrolls, and sits on `--palta-color-surface-canvas` with `--palta-shadow-canvas`, `--palta-gap-canvas` from the window edges. Put a `<main>` inside it. Below the breakpoint it fills the root, with no gap, radius, or shadow. Without an `id` of its own it gets one, which `Sidebar.SkipLink` points at. With its own `id`, the skip link points at it once the page hydrates; give the link that id as `target` so a page rendered on the server links to it too. In forced colors, outside the sheet layout, the inset has a 1px `CanvasText` border; its content and scrollbar sit inside it, so a sticky bar at the bottom of the inset does not cover it.

## Sidebar.SkipLink

| Prop       | Type                | Default             | Notes                                                                                               |
| ---------- | ------------------- | ------------------- | --------------------------------------------------------------------------------------------------- |
| `target`   | `string`            |                     | The id of the element that takes focus. Defaults to the first `<main>` in the inset, else the inset |
| `children` | `Snippet`           | `'Skip to content'` | The link's text, the `skipToContent` message of `Config` by default                                 |
| `ref`      | `HTMLAnchorElement` |                     | Bindable                                                                                            |

Renders a link `Button`. Put it first in `Sidebar.Root`, so it is the first stop of the page. It is hidden until it has focus, then shows over the top of the panel on the opaque surface of a menu, or at the top of the page in the sheet layout. Activated, it moves focus to `target`, else the first `<main>` in `Sidebar.Inset`, else the inset, scrolls it into view, and leaves the address as it is. An element that does not take focus by itself gets `tabindex="-1"` until focus leaves it, and shows no focus ring; Tab from it goes to the first control inside. A click with a modifier key is the browser's. Attributes it does not name go to the `<a>`.

## Behavior

- The trigger and the shortcut collapse the panel to its icons and expand it again, and the width animates. The page beside it narrows and widens with the panel on every frame. Under reduced motion the change is instant, also with `duration` set.
- The shortcut works anywhere on the page outside a modal dialog other than its own sheet, also in an `<input>` that takes text and a `<textarea>`, which keep their focus and value. There `mod` is only Command on Apple platforms and only Control elsewhere, so Control+B still moves the caret back in a macOS text field. In a `contenteditable` element, `plaintext-only` included, the editor keeps the key, for example for bold. It ignores held keys, keys pressed during text composition, and keys the page has already handled with `preventDefault()`.
- Collapsed, each row shows its icon on the same line as when expanded. A row with two lines shrinks to the height of the others with the panel, its icon centered where it was. Its label stays in the DOM as its accessible name, and a tooltip with the label opens on hover and on keyboard focus. Badges and actions give way, and so does everything in the header, the footer, the content, and a group other than menus, groups, and `Sidebar.Trigger`: it fades out and leaves the tab order. A row's `indicator` shows on the corner of its icon. A group label turns into a hairline that fades in once the width animation ends and fades out while the panel widens. A group that comes first in `Sidebar.Footer` draws none.
- Below the breakpoint the panel is a sheet: a modal `Dialog.Content` that slides in from the start edge, with the full panel whatever `open` is. The panel ends `--palta-dialog-safe-bottom` above the bottom of the sheet, clear of the device's bottom inset, while the sheet's fill runs on under it. Focus moves into it on open. Escape, a press on the backdrop, the shortcut, a trigger inside the panel, and following a link inside it close it; the rest of the page, with a trigger outside the panel, is inert while it is open. Focus then goes back to the element that had it before, such as the trigger. A link opened in a new tab or window leaves it open. Growing to the breakpoint closes the sheet and puts the panel back beside the page.
- A page rendered on the server lays out for the window's width from the first paint. Below the breakpoint the panel is hidden and the page fills the root; the trigger opens the sheet once the page hydrates.
- Each `Sidebar.Menu` is one Tab stop, so Tab goes from a menu's rows to the next group's label or the next menu. One row's button is in the tab order: the row focused last, else the active row, else the first row. In `Sidebar.Content`, Up and Down move through every row and every collapsible group's label in order, across menus and groups, skipping the rows of closed groups, and Home and End go to the first and last row or group label of the content; collapsed, group labels are skipped. In `Sidebar.Header` and `Sidebar.Footer`, Up and Down move within one menu and Home and End go to its first and last row. There is nothing at the ends, while collapsed and in the sheet too. A row that opens a menu takes Up and Down to open it. A disabled row takes focus and can be the Tab stop. A row's `Sidebar.Action` controls are in the tab order only while focus is in that row, so Tab from a row goes to its action, then out of the menu. A control added later inside a `Sidebar.Action` that is already rendered stays in the tab order until focus next leaves its row, so render it always and turn an action button off with `disabled`. Keep a link action rendered and enabled: a link `Button` that is disabled and enabled again is back in the tab order.

## Accessibility

The panel is a navigation landmark named by `label`. Give it a name that says what it lists, such as "Projects", when the page has other navigation. Rows are links or buttons in lists; an active link has `aria-current="page"`. A collapsible group's label is a button with `aria-expanded`, and each group is a `group` named by its label. The trigger has `aria-expanded`, `aria-controls` pointing at the panel while it is in the DOM, and `aria-keyshortcuts` with the shortcut.

`Sidebar.SkipLink` lets keyboard users go past the panel to the page. A collapsible group's badge is part of its label button's name.

A row's accessible name is its label, then its badge, such as "Migrate the invoices table Failed", so put text in a badge, not only a color. An indicator is not in the name. An icon-only `Button` in an action or a group action needs an `aria-label` that names its row, such as "Pin Deploy 4f2a1c to production".

## Styling hooks

- Root: `data-slot="sidebar-root"` and `data-state` (`expanded` or `collapsed`).
- Panel: `data-slot="sidebar-panel"` and `data-state`. In the sheet the `Dialog.Content` has the class `palta-sidebar-sheet`.
- `data-sheet` is on the root and the panel while the panel is a sheet, from hydration on. To style the sheet layout, use the container query below, which also applies before hydration.
- `data-slot` on the other parts: `sidebar-header`, `sidebar-content`, `sidebar-footer`, `sidebar-group` (with `data-collapsible`), `sidebar-group-label`, `sidebar-group-badge`, `sidebar-group-action`, `sidebar-menu`, `sidebar-item`, `sidebar-button` (with `data-active` and `data-disabled`), `sidebar-badge`, `sidebar-action`, `sidebar-trigger` (with `data-state`), `sidebar-inset`, and `sidebar-skip-link`. The skip link's target has `data-sidebar-skip-target` while it holds the link's `tabindex`.
- The panel sits on `--palta-color-surface-base`. Rows are `--palta-control-md` tall, and `--palta-row-h` on a coarse pointer (40px, or 34px with `data-density="compact"`), with `--palta-text-small` labels in `--palta-color-content-secondary`; the active row takes `--palta-color-state-selected`, a lit top edge, and primary text at `--palta-weight-medium`, and hover `--palta-color-state-hover` on devices with hover, also while a row that opens a popup (`aria-haspopup` set and not `"false"`) has `aria-expanded="true"`. A row that expands content in place, without `aria-haspopup`, keeps the plain row's fill. Group labels are `--palta-text-caption` in `--palta-color-content-tertiary`.
- In forced colors an open or hovered row and a hovered group trigger are outlined in `Highlight`, the active row has a 3px `Highlight` bar at its start, a disabled row is `GrayText`, and a collapsed group's line and the footer's line are `CanvasText`. Outside the sheet layout the inset has a 1px `CanvasText` border; its content and scrollbar sit inside it, so a sticky bar at the bottom of the inset does not cover it.
- For a `ListRowContent` in its label, the row sets `--palta-list-row-icon` on hover and when active, `--palta-list-row-detail` when active, and `--palta-list-row-disabled` when disabled; a row with an action sets `--palta-list-row-reach` and `--palta-list-row-cover`.
- With an `indicator`, the icon sits in a `CountAnchor` (`data-slot="count-anchor"`). The row sets `--palta-count-badge-ring` to `--palta-color-surface-base`, `--palta-count-badge-tint` to its hover or selected fill, and `--palta-count-badge-pull` to 3px.

### The sheet layout

Below the breakpoint the root is a query container named `palta-sidebar-narrow`. Rules for the sheet layout go in a container query on it, and apply from the first paint, also on a page rendered on the server. A top bar in the page that only shows while the panel is a sheet:

```css
.top-bar {
	display: none;
}

@container palta-sidebar-narrow (width >= 0) {
	.top-bar {
		display: flex;
	}
}
```

`(width >= 0)` always holds. Keep it: a named container query with no condition does not work in every browser.

In the sheet layout the root has inline-size containment: its width comes from where it sits, such as a block or a stretched flex item, and not from its content. Inside it, `cqi` units and container queries without a name measure the root unless a closer container is set. Browsers that also apply layout containment with `container-type`, such as Chrome before 129 and Safari before 18.4, make the root in the sheet layout the containing block for absolutely and fixed-positioned content inside it, and a stacking context.

A query matches the nearest root in the sheet layout. In a root inside another root's page, the rules also apply while the outer root is in the sheet layout and the inner one is beside its page.
