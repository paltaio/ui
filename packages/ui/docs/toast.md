# Toast

`toast()` raises a short note over the page that an action finished, such as "Saved" or "ID copied", and `Toaster`, placed once in the root layout, shows it. A success leaves after 4 seconds by default. A warning, for an action that partly failed, stays until it is dismissed.

```js
import { toast, Toaster } from '@paltaio/ui';
```

## Setup

Place one `Toaster` as the last child of the root layout, after the routed content:

```svelte
<!-- src/routes/+layout.svelte -->
<script>
	import { Toaster } from '@paltaio/ui';

	let { children } = $props();
</script>

{@render children()}
<Toaster />
```

Then call `toast()` from any code. It works before the `Toaster` mounts and after the component that called it has unmounted, and the toast stays when the route changes. On the server it does nothing.

```js
async function rename(id, name) {
	await api.rename(id, name);
	toast('Renamed');
}
```

## Examples

A second line goes in `description`:

```js
toast('Settings saved', { description: 'Changes apply on the next sign-in.' });
```

A warning names what failed in its title and what to do next in its description:

```js
toast('2 of 5 files were not stored: report.pdf, notes.txt', {
	kind: 'warning',
	description:
		'report.pdf is larger than the 25 MB limit; notes.txt has a name that is already taken. Rename the files or pick smaller ones, then try again.'
});
```

A failure that blocks the task is not a toast: show it where the reader acts on it, with a `Callout` or the error of a `Field`.

## toast()

`toast(title: string, options?: ToastOptions): void` adds a toast to the default queue, the one a `Toaster` shows unless it is given another.

| Option        | Type                     | Default     | Notes                                        |
| ------------- | ------------------------ | ----------- | -------------------------------------------- |
| `description` | `string`                 |             | A second line under the title                |
| `kind`        | `'success' \| 'warning'` | `'success'` | A success leaves on its own; a warning stays |

Title and description render as text, never as HTML.

## Toaster

| Prop       | Type          | Default         | Notes                                                                                                                       |
| ---------- | ------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `queue`    | `ToastQueue`  | the default one | The queue to show, read once when the `Toaster` is created                                                                  |
| `duration` | `number`      | `4000`          | Milliseconds a success shows, at least 1. A given value that is not a finite number is 4000, with a warning in development. |
| `class`    | `ClassValue`  |                 | Goes to the region, after `palta-toaster`                                                                                   |
| `ref`      | `HTMLElement` |                 | Bindable. The region, the same element wherever it renders                                                                  |

Renders a `<section>` region named by the `notifications` message, which holds an `<ol>` of the toasts while there are any, and a status element. Other attributes go to the region. The region renders in the browser only, from the `Toaster`'s mount on; the server HTML has none. A second `Toaster` on a queue that already has one renders nothing, and in development logs a warning.

## ToastQueue

`toast()` adds to a queue the package creates. For a separate set of toasts, such as in a test or an app mounted on its own, create a `ToastQueue`, pass it to a `Toaster` with `queue`, and call its `add`:

```svelte
<script>
	import { ToastQueue, Toaster } from '@paltaio/ui';

	const queue = new ToastQueue();
</script>

<button onclick={() => queue.add('Saved')}>Save</button>
<Toaster {queue} />
```

| Member                 | Notes                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `add(title, options?)` | As `toast()`, on this queue                                                                            |
| `toasts`               | Read only and reactive: each toast's `id`, `title`, `description`, `kind`, and `closing`, oldest first |

`id` grows by one with each toast added. `closing` is set once the toast starts to leave; it stays in the list until its exit ends. The queue keeps at most four closing toasts; older ones leave at once, without their exit.

## Behavior

- Toasts stack at the bottom end corner of the viewport as a deck: the newest in front, each older one behind it, `--palta-space-3` higher and 5% narrower per step, its text hidden, the deck as tall as the front toast. While the pointer is over the deck, or keyboard focus is in it, the deck fans out to a list, oldest at the top and newest at the bottom, `--palta-space-2` apart, and folds back when both leave; a click on a close button does not keep it open. On a touch screen a tap on the deck fans it out until a tap elsewhere. The stack ends `--palta-space-4` from the bottom and end edges, `--palta-measure-toast` (320px) wide. Below 600px wide it spans the viewport less `--palta-space-4` on each side. In right-to-left text the end edge is the left one.
- At most three toasts are open. A fourth closes the oldest success, or the oldest warning when all three are warnings.
- A success leaves after `duration`. Its countdown pauses while the pointer is over the stack, the gaps between toasts included, and while focus is in it, and goes on when both end. The hover holds the countdown only where the main pointer can hover, so a tapped toast still leaves on time.
- A new toast rises from below the stack, its height plus the gap, as it fades in, and the toasts above it move up with it, or in a folded deck move back one step behind it, over `--palta-duration-toast` with `--palta-ease-standard`, the fade too.
- A closing toast takes no presses and is inert. The toasts above it move down into its place over `--palta-duration-slow` with `--palta-ease-standard`, and it moves down with them as it fades with `--palta-ease-exit`, under the toast below it; the newest slides down out of the stack. A toast closed during its arrival leaves from where it is.
- The newest toast, and one that a fourth one closes, leave over `--palta-duration-toast` instead, so the stack moves once: in a folded deck the next toast unfolds into the front as the newest slides out.
- Fanning out and folding take `--palta-duration-toast` with `--palta-ease-standard`.
- On a touch screen the front toast, or any toast of a fanned-out deck, follows a finger sideways toward the end edge, and a few pixels at most toward the start edge. Released past a quarter of its width, or flicked toward the end edge, it closes and slides on at the finger's speed past the edge; otherwise it goes back. A press on the close button, or a finger that first moves up or down, does not swipe. The countdowns hold while a finger drags a toast. A mouse drag selects text.
- Under reduced motion nothing moves: toasts take their places at once, and toasts and their text fade in and out over 200ms. A swiped toast still follows the finger, and fades out from where it is let go.
- The animations are `!important` in `@layer palta.components`, so an app's rule that shortens every animation, such as `* { animation-duration: 0.01ms !important }`, does not end a toast's countdown early.
- A stack taller than the viewport less `--palta-space-4` at the top and bottom scrolls inside itself, so it never reaches past `--palta-space-4` from the top edge. Each new toast scrolls into view once it has arrived, and Tab scrolls each close button into view as it takes focus. Where the browser supports `scrollbar-width`, the stack shows no scrollbar. A wheel over the toasts scrolls it in Chromium and Firefox; in WebKit it does not. In Firefox the stack is a tab stop while it scrolls.
- The region takes presses only on the toast list. Elsewhere, and everywhere with no toast, the page under it takes them.
- While a `Dialog.Content`, `AlertDialog.Content` or sheet is open, the region renders at the end of the topmost one. The toasts show above the dialog and its backdrop, take presses and Tab, and are announced. When that dialog closes, the region goes back to the next dialog down, or to its place. A move changes nothing on screen with the Popover API: toasts stay where they are, arrivals and exits go on, and a success's countdown goes on from where it was. A dialog the browser closes itself, with an Escape the page cannot prevent or `<form method="dialog">`, starts the countdowns of the toasts in it again. A `<dialog>` the app opens with `showModal()` itself does not take the region.
- Where the browser has the Popover API, the region is a manual popover in the top layer, above the library's popovers, menus, lists and tooltips. Without it the region is `position: fixed` at `--palta-layer-toast`, above popovers, menus and lists and under tooltips; inside a dialog it then moves with the dialog while the dialog animates, or while a sheet is dragged.
- The region sets its own font size, line height, weight, letter spacing, color, alignment and white space. It takes the direction of the element it is in.

## Accessibility

The region is a landmark named "Notifications", from the `notifications` message of `Config`. Each toast starts its title with a visually hidden word for its kind, from the `toastSuccess` and `toastWarning` messages ("Success", "Warning"); the icon, a filled check circle or a filled warning triangle in the kind's status color, is hidden from assistive technology.

A new toast is announced once, politely, as its kind word, title and description, by a status element (`role="status"`, `aria-atomic="false"`) in the region. It is there, empty, from the region's mount, and gets one entry per toast it announces, which stays until that toast leaves the queue or the region moves; after a move a new status element, empty, takes its place. The visible toasts have no live role, so nothing is read twice as it arrives. A toast added while its region is inert, during a dialog's closing animation, is announced once the region has moved out of that dialog; one added before the `Toaster` mounts is announced once it arrives. A toast that starts closing before its arrival ends is not announced.

A new toast never takes focus. Tab and Shift+Tab reach the close buttons in order, oldest first, where the region is: after the page, or at the end of the open dialog, whose Tab cycle includes them. The list is not a tab stop, and the region is one only in Firefox while the stack scrolls; with no toast, Tab passes nothing there. Each close button is named by the `dismiss` message and described by the toast's title, and Enter, Space, a click or a tap closes the toast. Escape does nothing of its own; in a dialog it stays the dialog's.

When a toast with focus closes, by its close button or because a newer toast pushed it out, focus moves to the close button of the next open toast, else the previous one, else the element that had focus before focus entered the toasts, else the nearest element around the region that takes focus. A toast that closes without focus moves no focus.

## Writing the copy

- The title says what happened, in the past tense: "Saved", "Name changed", "ID copied".
- A warning names what failed and why, and its description says what to do next.
- Keep a title short. Long names wrap; nothing is cut.

## Styling hooks

- `data-slot` on each part: `toaster` (the region), `toast-list`, `toast` (a row of the list), `toast-frame`, `toast-fold`, `toast-body`, `toast-content` (the toast's box), `toast-icon`, `toast-text`, `toast-title`, `toast-kind`, `toast-description`, `toast-close`, `toaster-status`.
- Toast: `data-kind` (`success` or `warning`), `data-state` (`open` or `closed`), `data-depth` (the open toasts newer than it, `0` for the front; also `--palta-toast-depth` inline), `data-folded` while the deck holds it folded behind the front, `data-front-close` when it closed as the newest open toast, `data-arrived` once its arrival ended, `data-evicted` when a newer toast closed it, `data-unseen` on one closed before it showed, and `data-swipe` (`drag` while a finger drags it, `out` once a swipe closed it). The region has `data-swiping` while a finger drags a toast.
- The region sets `--palta-toast-duration` inline from `duration`.
- A toast's box is `--palta-color-surface-overlay` with `--palta-shadow-popover`, and its radius is `--palta-radius-md` plus `--palta-space-2`. A card behind the front of a folded deck mixes its fill toward `--palta-color-surface-base`, 35% per step. The title is the body size in `--palta-color-content-primary`, medium weight; the description is the small size in `--palta-color-content-secondary`. Long words break inside the toast, and the title and the description wrap so that the last line does not hold one word alone where the browser has `text-wrap: pretty` or `balance`. The close button is a ghost `Button` of size `sm`, `--palta-space-2` from the top and end edges; a coarse pointer gets a 40px hit area around it. In forced colors each toast's box has a 1px `CanvasText` outline inside its edge, and the icon is `CanvasText`.
