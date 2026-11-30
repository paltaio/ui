# ToolCall

`ToolCall` is one tool invocation in an agent transcript: the tool's name, a line about its input, its status, how long it took, and on demand its input and output. It can ask the reader to approve the call before it runs. Its parts are `ToolCall.Root`, `ToolCall.Trigger`, `ToolCall.Content`, `ToolCall.Input`, `ToolCall.Output`, `ToolCall.Actions`, `ToolCall.Action`, and `ToolCall.Reason`.

```js
import { ToolCall } from '@paltaio/ui';
```

The app maps its own events onto the parts: which tool, what input, which status, and the duration. It formats the input and output, and decides what approving and denying do. The component owns the row's layout, the status icon and text, the duration's formatting, the open state, the call opening when it starts waiting for approval, the line limit on long code, the Deny control and its reason field, and where focus goes after an action or a denial.

## Examples

```svelte
<ToolCall.Root status={call.status} reason={call.reason} data-message={call.id}>
	<ToolCall.Trigger name={call.name} duration={call.duration}>{call.path}</ToolCall.Trigger>
	<ToolCall.Content>
		<ToolCall.Input code={JSON.stringify(call.input, null, 2)} language="json" />
		{#if call.output !== undefined}
			<ToolCall.Output code={call.output} error={call.status === 'failed'} wrap />
		{/if}
	</ToolCall.Content>
	{#if call.status === 'waiting'}
		<ToolCall.Actions>
			<ToolCall.Action onclick={() => approve(call)}>Approve</ToolCall.Action>
			<ToolCall.Reason onDeny={(reason) => deny(call, reason)} />
		</ToolCall.Actions>
	{/if}
</ToolCall.Root>
```

### Denying with a reason

`ToolCall.Reason` is the Deny button, with an optional field for the reason. Set `status="denied"` and `reason` on `ToolCall.Root` once the denial goes through. While the denial is in flight, `loading` keeps it from being sent twice:

```svelte
<ToolCall.Reason onDeny={(reason) => deny(call, reason)} loading={call.sending} />
```

`onDeny` gets `''` when the reader gives no reason; an app can stop the run then, and otherwise pass the reason on to the agent as what to do instead and let the run continue.

With `mode="inline"` the field is always there, before Deny:

```svelte
<ToolCall.Reason mode="inline" onDeny={(reason) => deny(call, reason)} />
```

### Long output

Given `code`, a section shows its first 16 lines and a "Show all 412 lines" button in its header. `lines` changes the limit:

```svelte
<ToolCall.Output code={log} lines={40} />
```

The copy button copies all of `code`, shown or not.

### Highlighted code

`highlight` renders markup for the text it is given. The section calls it once for the lines that show and once for the hidden rest:

```svelte
{#snippet highlight(text)}
	{@html highlighter.toHtml(text, 'json')}
{/snippet}

<ToolCall.Input code={input} language="json" {highlight} />
```

### Other content

Without `code`, a section renders its children, with no line limit:

```svelte
<ToolCall.Output>
	<img src={call.screenshot} alt="The settings page after the change" />
</ToolCall.Output>
```

### Open state you control

```svelte
<ToolCall.Root status={call.status} bind:open={call.open}>...</ToolCall.Root>
```

To refuse a change, bind `open` to a getter and a setter: see [Open state](setup.md#open-state).

### In a transcript

Put each call in a `Message.Body` between text blocks, or as its own row in `MessageScroller.Viewport` with `data-message`. The component announces nothing; announce the changes that matter, such as a call that needs approval or one that failed, through the MessageScroller `status`.

## ToolCall.Root

Renders a `<div>`, which gets the attributes it does not name.

| Prop           | Type                                                                                  | Default                      | Notes                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `status`       | `'pending' \| 'running' \| 'waiting' \| 'done' \| 'failed' \| 'canceled' \| 'denied'` |                              | Required                                                                                                                            |
| `reason`       | `string`                                                                              |                              | The reader's reason for a denial, shown under the row while `status` is `denied` and it is not empty, also while the call is closed |
| `open`         | `boolean`                                                                             | `true` if `waiting` at mount | Bindable                                                                                                                            |
| `onOpenChange` | `(open: boolean) => void`                                                             |                              | Called when the trigger or page search changes `open`, and when the call opens as it starts waiting                                 |
| `ref`          | `HTMLDivElement`                                                                      |                              | Bindable                                                                                                                            |

The statuses: `pending`, known but not started; `running`, started with no result yet; `waiting`, needs the reader's approval before it runs; `done`, finished with a result; `failed`, finished with an error; `canceled`, aborted or skipped; `denied`, refused by the reader.

## ToolCall.Trigger

Renders a `<button type="button">`, the whole header row, which gets the attributes it does not name. Its children are the summary: one line about the input, such as a path, a command, or a query.

| Prop          | Type                | Default | Notes                                           |
| ------------- | ------------------- | ------- | ----------------------------------------------- |
| `name`        | `string`            |         | Required. The tool's name, as it should show    |
| `duration`    | `number`            |         | Milliseconds the call took, shown at the end    |
| `statusLabel` | `string`            |         | Replaces the status text from `Config` messages |
| `ref`         | `HTMLButtonElement` |         | Bindable                                        |

## ToolCall.Content

Takes the props of `Collapsible.Content`: `hiddenUntilFound`, `ref`, and `duration` and `easing`, the milliseconds and the CSS easing function of the content's open and close animation. It holds the sections in one more `<div>`.

## ToolCall.Input and ToolCall.Output

Each renders a `<div role="group">` named by its label, which gets the attributes it does not name.

| Prop        | Type                | Default             | Notes                                                                              |
| ----------- | ------------------- | ------------------- | ---------------------------------------------------------------------------------- |
| `label`     | `string`            | "Input" or "Output" | From the `toolInput` and `toolOutput` messages; "Error" (`toolError`) with `error` |
| `code`      | `string`            |                     | Rendered in a `CodeBlock`                                                          |
| `language`  | `string`            |                     | Passed to the `CodeBlock`                                                          |
| `wrap`      | `boolean`           | `false`             | Passed to the `CodeBlock`                                                          |
| `lines`     | `number`            | `16`                | Lines of `code` that show before the rest is hidden, at least 1                    |
| `highlight` | `Snippet<[string]>` |                     | Markup for the shown lines and for the rest, each given as a plain string          |
| `error`     | `boolean`           | `false`             | Output only. Sets `data-error` and colors the label                                |
| `ref`       | `HTMLDivElement`    |                     | Bindable                                                                           |

## ToolCall.Actions

Renders a `<div role="group">` named by the tool's name, which gets the attributes it does not name. It sits outside `ToolCall.Content`, so it shows while the call is closed. Put `ToolCall.Action` buttons and a `ToolCall.Reason` in it.

## ToolCall.Action

A `Button` that renders a `<button>`, with the same props apart from `href`: `size="sm"` and `variant="soft"` by default. After its `onclick` runs, focus moves to the trigger, unless the handler called `event.preventDefault()`.

## ToolCall.Reason

Renders a `<div>`, which gets the attributes it does not name. Put it in `ToolCall.Actions` after Approve. It holds the Deny button and, when shown, the reason field and its buttons.

| Prop          | Type                                     | Default                      | Notes                                                                                                                                                                   |
| ------------- | ---------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onDeny`      | `(reason: string, event: Event) => void` |                              | Required. Called once per denial with the field's text, trimmed, or `''`, and the click or keydown that denied                                                          |
| `loading`     | `boolean`                                | `false`                      | A denial is in flight: the button that denies shows a spinner and ignores presses, Cancel is disabled, and in the field Enter does not deny and Escape does not go back |
| `mode`        | `'on-deny' \| 'inline'`                  | `'on-deny'`                  | `on-deny` shows the field after a press on Deny; `inline` always shows it                                                                                               |
| `label`       | `string`                                 | "Reason"                     | The field's visible label and name, from the `toolReason` message                                                                                                       |
| `placeholder` | `string`                                 | "What should it do instead?" | From the `toolReasonPlaceholder` message                                                                                                                                |
| `ref`         | `HTMLDivElement`                         |                              | Bindable                                                                                                                                                                |

With `mode="on-deny"`, Deny shows the field, a confirm button named "Deny", and Cancel in its place, with focus in the field. Cancel goes back to Deny with focus on it. Going back keeps the text, which shows again on the next press, with the caret at the end; the text is dropped when the component unmounts. After a denial the field stays with its text until the status changes, so a denial that fails can be sent again by clearing `loading` and leaving the call `waiting`.

| Key in the field | Action                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Enter            | Denies with the field's text, empty or not                                                                                                  |
| Escape           | `on-deny` only: back to Deny, keeping the text. The event is prevented and stopped, so an enclosing dialog stays open, also while `loading` |

Keys that end an input method composition are left to the input method.

## Behavior

- A click or tap anywhere on the row, or Enter or Space while it has focus, opens or closes the content, with Collapsible's height animation. Closed content stays in the DOM, hidden until page search finds text in it.
- When `status` changes to `waiting` and the reader has not opened or closed the call, it opens and calls `onOpenChange(true)`. A call mounted with `waiting` is open on the first render, with no animation. It never closes on its own. Focus stays where it is.
- The duration reads in the `Config` locale: tenths of a second under 10 seconds ("0.4 sec"), whole seconds under a minute ("12 sec"), then minutes and seconds ("1 min, 4 sec"), then hours and minutes ("1 hr, 5 min").
- Lines are counted from the string: `\r\n` is one break, and a break at the very end starts no line. With `wrap`, a long line that wraps on screen is still one line.
- While `code` has more lines than `lines`, the section shows the first `lines`, a "Show all N lines" button in its header, and a "Showing `lines` of N lines" note below the code. The button shows every line and turns into "Show fewer lines"; focus stays on it both ways. The section keeps the choice while it is mounted, also when the call closes and opens.
- Showing and hiding lines is instant. The button sits above the code, so away from the transcript's end the lines below it appear without moving it. At the end, while the transcript follows, the view goes to the end of the output.
- Output that streams in grows the code until it passes the limit; then the shown lines stay put, the rest grows hidden, and the count in the button and the note follows. The header keeps one height, so the button's arrival moves nothing.
- Page search finds text in the hidden lines where the browser supports `hidden="until-found"`, and the section shows all lines before the browser scrolls to the match. Elsewhere the hidden lines are skipped by page search.
- After an action's `onclick` or `onDeny` runs, focus moves to the trigger, whose name now reads the new status, unless the handler called `event.preventDefault()`. An approve or deny usually removes the actions.

## Accessibility

The trigger is a button with `aria-expanded` and `aria-controls`, following the WAI-ARIA disclosure pattern. It is not a heading. Its name is the tool's name, the summary, the status text, and the duration, such as "read_file src/app.ts Done 0.4 sec". The status icon has a shape of its own per status.

No part is a live region. The `CodeBlock` copy button keeps its own "Copied" announcement.

Each section is a group named "Input", "Output", or "Error". The show-all button says how many lines it shows and reports its state with `aria-expanded`; hidden lines are out of the accessibility tree until shown. The actions are a group named by the tool's name and follow the content in the tab order.

The reason field has a visible label that is also its name. A denied call's trigger reads "Denied" and is described by its reason.

In forced colors the call has a `CanvasText` edge and a hovered trigger a `Highlight` line inside its box.

## Styling hooks

- Root: `data-slot="tool-call"`, `data-status`, `data-state` (`open` or `closed`), and `data-entering` while it fades in, in a `MessageScroller` with `motion`.
- Trigger: `data-slot="tool-call-trigger"`, `data-state`. Inside it: `tool-call-chevron`, `tool-call-icon` (with `data-status`), `tool-call-name`, `tool-call-summary`, `tool-call-status` (visually hidden), and `tool-call-duration`.
- Content: Collapsible's `data-slot="collapsible-content"`, `data-state`, `data-animating`, `data-settled`, around `data-slot="tool-call-content"`.
- Sections: `data-slot="tool-call-input"` or `"tool-call-output"`, `data-error`, `data-capped` while `code` has more than `lines` lines, `data-expanded` while all of them show. Inside: `tool-call-section-header`, `tool-call-label`, `tool-call-show-all`, `tool-call-rest` (the hidden lines, inside the `<code>`), and `tool-call-more` (the note).
- Actions: `data-slot="tool-call-actions"`; each action `data-slot="tool-call-action"`.
- Reason: `data-slot="tool-call-reason"`, `data-mode`, and in `on-deny` mode `data-step` (`deny` or `reason`). Inside: `tool-call-deny` (Deny, and the button that denies inline), `tool-call-reason-field` (the label and the `Input`), `tool-call-deny-confirm` and `tool-call-deny-cancel`. While `loading`, the button that denies has `data-loading` and `aria-busy`, and Cancel is disabled.
- The denied call's line: `data-slot="tool-call-denial"`.
- With the field, the reason form takes the width beside Approve; while the actions are narrower than 30rem, Approve, the field, then the form's buttons take a line each.
- The row is `--palta-control-sm` tall, and at least 44px under a coarse pointer, where actions, the reason field's buttons and box, and the show-all button also take taps 44px tall. The status icon takes the status color of its status. The chevron turns over `--palta-duration-panel`.
- The root has no surface of its own, only a 1px `--palta-color-border-subtle` ring inside its box and `--palta-radius-md`. The `CodeBlock` of a section keeps its fill and draws no ring or edge of its own, also in forced colors.
