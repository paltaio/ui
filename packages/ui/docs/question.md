# Question

`Question` is a form in an agent transcript that asks the reader one or more questions and sends the answers with one button. Each question is single choice, multiple choice, or free text. A choice question can add an "Other" choice with a text field, and a notes field; an option can carry a description, a "Recommended" mark, and a preview. Once the question is settled, a record of the answers replaces the form.

```js
import { Question, questionHotkeys } from '@paltaio/ui';
```

The app maps its events to `questions` and `status`, sends the answers, and announces arrivals and outcomes. The component owns the form, its keyboard, validation, the shape of the answers, the record, and where focus goes when the form leaves.

## Examples

```svelte
<script lang="ts">
	const items = $derived(
		ask.questions.map((q) => ({
			id: q.id,
			prompt: q.prompt,
			kind: q.freeform ? 'text' : q.multi ? 'multiple' : 'single',
			options: q.options?.map((o) => ({ label: o.label, description: o.detail })),
			other: q.allow_other,
			notes: q.notes
		}))
	);
</script>

<Question
	questions={items}
	status={ask.status}
	bind:value={drafts[ask.id]}
	answers={ask.answers}
	source={ask.agentId === turn.agentId ? undefined : agentName(ask.agentId)}
	submitting={ask.sending}
	error={ask.error}
	onSubmit={(answers) => send(ask, answers)}
	data-message={ask.id}
/>
```

Bound to state that outlives the component, `value` keeps a half-filled form when the reader leaves the view and comes back.

### Sending

`onSubmit` is called with the answers once every question that is not `optional` has one. Set `submitting` while the answers are on their way; the send button shows a spinner and further sends are ignored. If the send fails, set `error` to say so; the form keeps every answer. When it succeeds, set `status` to `answered` and `answers` to what was sent.

### Answered elsewhere

When another device answered first, set `status` to `answered` without `answers`, and say so in the status text:

```svelte
<Question questions={items} status="answered" statusLabel="Answered on another device" />
```

### Previews

An option's `preview` shows under it while the option is checked, in a `CodeBlock` by default. Render it yourself with the `preview` snippet:

```svelte
<Question questions={items} status="pending" onSubmit={send}>
	{#snippet preview(option)}
		<Prose size="small"><p>{option.preview}</p></Prose>
	{/snippet}
</Question>
```

### Header and actions

The `header` snippet adds content to the header row before the status text, such as a link to the agent that asks or a fixed expiry time. A part of the header that does not fit on its line moves whole to a new line, and the status ends at the inline end of the line it is on. The title and the status wrap so that the last line does not hold one word alone where the browser has `text-wrap-style: pretty` or `balance`. The `actions` snippet adds buttons before the send button while the question is pending:

```svelte
<Question questions={items} status={ask.status} source="test-runner" onSubmit={send}>
	{#snippet header()}
		<a href={childView}>Open test-runner</a>
	{/snippet}
	{#snippet actions()}
		<Button size="sm" variant="ghost" onclick={skip}>Skip</Button>
	{/snippet}
</Question>
```

### In a transcript

Put the question in a `Message.Body` between text blocks, beside `ToolCall` approvals, or as its own row in `MessageScroller.Viewport`, with `data-message`. The component announces nothing: announce a question that arrives, such as "test-runner asks a question", and one that ends elsewhere, through the MessageScroller `status`, once each.

The root sizes its layout from its own width, so in a box that shrinks to fit its content, such as an inline-block or a flex item without a width, give it a width.

## Question

Renders a `<div role="group">`, which gets the attributes it does not name.

| Prop            | Type                                                        | Default | Notes                                                                           |
| --------------- | ----------------------------------------------------------- | ------- | ------------------------------------------------------------------------------- |
| `questions`     | `QuestionItem[]`                                            |         | Required, at least one                                                          |
| `status`        | `'pending' \| 'answered' \| 'expired' \| 'canceled'`        |         | Required                                                                        |
| `value`         | `QuestionAnswers`                                           | `{}`    | Bindable. The form's answers, in the shape `onSubmit` sends                     |
| `onValueChange` | `(value: QuestionAnswers) => void`                          |         | Called when the reader changes an answer                                        |
| `onSubmit`      | `(answers: QuestionAnswers) => void`                        |         | Called with the cleaned answers when a send passes validation                   |
| `submitting`    | `boolean`                                                   | `false` | Shows a spinner on the send button and ignores further sends                    |
| `error`         | `string`                                                    |         | A send failure, shown beside the send button                                    |
| `answers`       | `QuestionAnswers`                                           |         | The answers the record shows once `status` is `answered`                        |
| `source`        | `string`                                                    |         | The agent that asks, when it is not the turn's author: "Question from {source}" |
| `statusLabel`   | `string`                                                    |         | Replaces the status text from `Config` messages                                 |
| `header`        | `Snippet`                                                   |         | Added to the header row, before the status text                                 |
| `actions`       | `Snippet`                                                   |         | Buttons before the send button while pending                                    |
| `preview`       | `Snippet<[option: QuestionOption, question: QuestionItem]>` |         | Renders an option's `preview`. Defaults to a `CodeBlock`                        |
| `shortcuts`     | `boolean`                                                   | `true`  | Digits 1 to 9 pick options; `false` binds none and shows no numbers             |
| `active`        | `boolean`                                                   | `false` | Digits pick with focus outside the Question too                                 |
| `ref`           | `HTMLDivElement`                                            |         | Bindable                                                                        |

The statuses: `pending`, waiting for the reader, which shows the form; `answered`, which shows the record of `answers`, or only the prompts without them; `expired`, ended unanswered by a deadline; `canceled`, withdrawn, or the turn that asked ended.

### QuestionItem

| Field      | Type                               | Notes                                                         |
| ---------- | ---------------------------------- | ------------------------------------------------------------- |
| `id`       | `string`                           | Required. Unique within the form; the answers are keyed by it |
| `prompt`   | `string`                           | Required. Plain text                                          |
| `kind`     | `'single' \| 'multiple' \| 'text'` | Required                                                      |
| `options`  | `QuestionOption[]`                 | Required for `single` and `multiple`, at least one            |
| `other`    | `boolean`                          | Adds an "Other" choice with a text field                      |
| `notes`    | `boolean`                          | Adds a notes field                                            |
| `optional` | `boolean`                          | The form sends without an answer to it                        |

### QuestionOption

| Field         | Type      | Notes                                        |
| ------------- | --------- | -------------------------------------------- |
| `label`       | `string`  | Required                                     |
| `value`       | `string`  | What the answer carries. Defaults to `label` |
| `description` | `string`  | Shown under the label                        |
| `recommended` | `boolean` | Shows a "Recommended" mark after the label   |
| `disabled`    | `boolean` |                                              |
| `preview`     | `string`  | Shown under the option while it is checked   |

## The answers

`QuestionAnswers` maps each question's `id` to its answer:

- `single`: `{ selected: [value] }`, or `{ other: text }` with Other checked.
- `multiple`: `{ selected: [...], other?: text }`, with `selected` in option order.
- `text`: `{ text }`.
- `notes` is added to a choice answer while the notes field has text.

In `value`, a question the reader has not touched has no key, and `other` is there while Other is checked, even empty. `onSubmit` gets the answers cleaned: text trimmed at both ends, empty text and empty selections left out, and a question with nothing left out too.

## Keyboard

| Key                   | On a radio or checkbox                         | In a text field                           |
| --------------------- | ---------------------------------------------- | ----------------------------------------- |
| Arrow keys            | On radios: move and select, as in `RadioGroup` | Move the caret                            |
| Space                 | Selects the radio or toggles the checkbox      | Types a space                             |
| Enter                 | Sends                                          | Sends. On a touch screen, breaks the line |
| Shift+Enter           |                                                | Breaks the line                           |
| Ctrl+Enter, Cmd+Enter | Sends                                          | Sends                                     |
| Escape                | Left to your app                               | Left to your app                          |
| 1 to 9                | Picks that option of its question              | Types the digit                           |

On a button, such as send, a digit picks in the form's only choice question, and does nothing with two or more.

Tab moves through each question in order: its radio group as one stop, or each checkbox, or the text field, with the controls of a shown preview right after their option, then its Other field and its notes field; after the last question, the `actions` buttons, then send. Keys that confirm or cancel an input method composition never send. A keydown your app prevented does not send.

## Digits

While a question is pending and focus is in it, digit N picks row N of the question: its options in order, then Other. In single choice it checks that radio, in multiple choice it toggles that checkbox, and focus moves to it; Other is checked and focus moves into its field, to type the answer. Nothing sends: Enter does. A number past the last row, or a disabled row, does nothing. Rows past 9 have no digit. Each row shows its number at the end of its first line while a radio or checkbox of its question has keyboard focus, and its radio or checkbox has `aria-keyshortcuts`.

With `active`, the digits also work with focus outside the Question, in its only choice question, and that question shows its numbers. Focus in a text field, an editing host or another modal dialog keeps them out. Set it on one Question at a time, such as the oldest one waiting. A digit that works across the page is a character key shortcut under WCAG 2.1.4, so the app needs a setting that turns character keys off, passed to `Config` as `hotkeys.characterKeys`; without one it warns in development.

The digits are [hotkeys](hotkeys.md) with the ids `question.option.1` to `question.option.9`, exported as `questionHotkeys` for a list of shortcuts or a settings screen. `Config` `hotkeys.characterKeys: false` turns them off, and `remap` gives them other keys:

```svelte
<Config hotkeys={{ remap: { 'question.option.1': 'alt+1' } }}>
	<Question {questions} status="pending" />
</Config>
```

The `questionPickOption` message ("Pick option {n}") names them in the app's locale: read it from `getConfig().messages` in a component inside `Config`, and replace `{n}` with the number. Shortcuts bound in the `header`, `actions` and `preview` snippets belong to the app's scope, not the Question's.

## Behavior

- A click or tap anywhere on an option row checks it. Typing in an Other field checks Other; in single choice, that unchecks the option that was checked. Picking another option or unchecking Other keeps the typed text in the field, and checking Other again brings it back into the answer.
- A send checks every question. A question that is not `optional` needs a checked option, Other with text, or text; Other checked with an empty field needs text even on an optional question. Notes with no option or Other checked ask for one, even on an optional question. Each question that fails shows its error under it, focus moves to the first one, and `onSubmit` is not called. An error goes as soon as its question has an answer.
- The send button reads "Send answer" with one question and "Send answers" with more. It is never disabled.
- When `status` leaves `pending` while focus is in the form, the root takes focus without scrolling, and its name reads the outcome. Focus elsewhere stays where it is.
- When `status` leaves `pending`, the form becomes inert and gives way to the record. Text typed in an Other field and the errors stay in the form until it is gone, and clear when `status` goes back to `pending`.
- The record lists each prompt with its answer: the selected labels in option order, then "Other: {text}", then "Notes: {text}" on a line of its own; free text as written. A value with no matching option shows as it is. A question without an answer reads "No answer".
- Showing a preview or an error is instant. Showing the record is instant too, unless the question is in a `MessageScroller.Root` with `motion`: there a question that arrives at the end unfolds below its header, and a question that settles folds its form while its record unfolds and fades in, over `--palta-duration-panel`. Under reduced motion both are instant.

## Accessibility

The root is a `group` named by its title and status text, such as "Question from test-runner Waiting for an answer". Each question is a `radiogroup` or a `group` named by its prompt. Each option is a native radio or checkbox named by its label and described by "Recommended" and its description. A preview is not part of the description; a screen reader reaches it by reading on after the option. The Other field is named "Other answer" and described by the prompt.

While a question has an error, the error is in the description of its controls, and the radio group, the text field, or each checkbox of a multiple choice question has `aria-invalid="true"`. The errors and the send error are polite live regions, which speak after the reader's own send. Nothing else in the component is live: the app announces what arrives and how it ends.

In forced colors the question has a `CanvasText` edge, which the focus ring replaces while it has focus, and a hovered option that is not checked or disabled a `Highlight` line inside its box.

## Styling hooks

- Root: `data-slot="question"`, `data-status`, `data-submitting`, `data-shortcuts="active"` while `active` digits work, and `data-entering` while it arrives in a `MessageScroller` with `motion`: empty while it fades and unfolds, `unfold` when it only unfolds inside a part that fades.
- Body: `data-slot="question-body"`, after the header, holding the form and the record, each in a Collapsible `data-slot="collapsible-content"`.
- Header: `data-slot="question-header"`, holding `question-icon` (with `data-status`), `question-title`, and `question-status`.
- Form: `data-slot="question-form"`; each question `data-slot="question-item"` with `data-kind`; each option row `data-slot="question-option"`, holding `question-option-label`, `question-option-description` and the digit, `question-option-key`; each preview `data-slot="question-preview"`.
- Footer: `data-slot="question-footer"`, holding `question-error` and the send button, `data-slot="question-submit"`. A 1px `--palta-color-border-subtle` line above it runs the full width of the question, `--palta-space-3` above the footer's row; in forced colors the line is `CanvasText`.
- Record: `data-slot="question-record"`, a `<dl>` with a `<dt>` and a `<dd>` per question.
- No surface of its own: a 1px ring inside its box in `--palta-color-border-subtle`, `--palta-color-border-default` while pending, with the warning color on the header icon only. The root has `--palta-space-1` padding and a radius of `--palta-radius-md` plus `--palta-space-1`, so the option rows, which have `--palta-radius-md`, nest in it. A checked option row has the selected state color. Under a coarse pointer each option row is at least 44px tall, with a one-line row centered in it, and the send button takes taps at least 44px tall and wide. Under 28rem of its own width, the footer stacks and the buttons take the full width.
