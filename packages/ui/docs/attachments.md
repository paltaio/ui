# Attachments

`DropZone`, `FileTrigger`, and `Attachment` attach files to a form, such as a message composer: `DropZone` takes files dropped onto it or pasted into it, `FileTrigger` opens the system file picker, and `Attachment` shows one file as a chip with its upload progress or error. The app uploads the files and keeps the list; the components only hand over files and show what they are given.

```js
import { Attachment, Button, DropZone, FileTrigger, Textarea } from '@paltaio/ui';
import { iconAttach, iconSend } from '@paltaio/ui/icons';
```

## Examples

### Composer

A `DropZone` around the composer takes drops and pastes, a `FileTrigger` on a `Button` opens the picker, and each file shows as an `Attachment` above the field. Both send their files to the same function, which starts the uploads:

```svelte
<script>
	let files = $state([]);
	let nextId = 1;

	function add(picked) {
		for (const file of picked) {
			files.push({ id: nextId++, file, status: 'uploading' });
			// The pushed item, through the state proxy, so its changes show.
			upload(files.at(-1));
		}
	}

	async function upload(item) {
		item.status = 'uploading';
		item.error = undefined;
		try {
			// The app's upload, which reports progress from 0 to 1.
			await send(item.file, (progress) => (item.progress = progress));
			item.status = 'ready';
		} catch {
			item.status = 'error';
			item.error = 'Connection lost';
		}
	}

	const remove = (id) => (files = files.filter((item) => item.id !== id));

	function submit(event) {
		event.preventDefault();
		// The app's send of the message and its files.
		sendMessage(files);
	}
</script>

<DropZone onFiles={add} class="composer">
	<form onsubmit={submit}>
		<ul aria-label="Attachments to send">
			{#each files as item (item.id)}
				<li>
					<Attachment
						name={item.file.name}
						size={item.file.size}
						type={item.file.type}
						src={item.file}
						status={item.status}
						progress={item.progress}
						error={item.error}
						onRetry={() => upload(item)}
						onRemove={() => remove(item.id)}
					/>
				</li>
			{/each}
		</ul>
		<div class="row">
			<FileTrigger onFiles={add}>
				{#snippet child({ props })}
					<Button {...props} variant="ghost" icon={iconAttach} aria-label="Attach files" />
				{/snippet}
			</FileTrigger>
			<Textarea rows={1} maxRows={6} aria-label="Message" />
			<Button type="submit" variant="primary" icon={iconSend} aria-label="Send message" />
		</div>
	</form>
</DropZone>
```

The overlay covers the zone and takes its `border-radius`. Give the zone some padding, so the overlay clears the edges of the field and the chips.

### Sent files

In a message that is already sent, pass the server URL as `href`, so the name opens or downloads the file, and leave out `onRemove`:

```svelte
<Attachment name="weekly-traffic.png" size={48_200} src={thumbnailUrl} href={fileUrl} />
```

### One image

`accept` and `multiple={false}` take a single image. Files that `accept` turns away go to `onReject`. The default `FileTrigger` renders a bare `<button>` that fits inside a sentence:

```svelte
<DropZone accept="image/*" multiple={false} onFiles={([file]) => (avatar = file)} onReject={reject}>
	<p>
		Drop an image here, or
		<FileTrigger
			accept="image/*"
			multiple={false}
			onFiles={([file]) => (avatar = file)}
			onReject={reject}>choose one</FileTrigger
		>.
	</p>
</DropZone>
```

## DropZone

Renders a `<div>` around its children, which gets the attributes it does not name.

| Prop       | Type                      | Default | Notes                                                              |
| ---------- | ------------------------- | ------- | ------------------------------------------------------------------ |
| `onFiles`  | `(files: File[]) => void` |         | Called with the dropped or pasted files that `accept` lets through |
| `onReject` | `(files: File[]) => void` |         | Called with the dropped or pasted files that `accept` turns away   |
| `accept`   | `string`                  |         | As on `<input accept>`: extensions, MIME types, and `image/*`      |
| `multiple` | `boolean`                 | `true`  | With `false`, only the first accepted file goes to `onFiles`       |
| `paste`    | `boolean`                 | `true`  | Takes files pasted while focus is inside the zone                  |
| `disabled` | `boolean`                 | `false` | Ignores drops and pastes, and shows no overlay                     |
| `ref`      | `HTMLDivElement`          |         | Bindable                                                           |

## FileTrigger

Renders a `<button type="button">` that opens the system file picker, and a hidden `<input type="file">` after it that does the picking.

| Prop       | Type                      | Default | Notes                                                                        |
| ---------- | ------------------------- | ------- | ---------------------------------------------------------------------------- |
| `onFiles`  | `(files: File[]) => void` |         | Called with the picked files that `accept` lets through                      |
| `onReject` | `(files: File[]) => void` |         | Called with the picked files that `accept` turns away                        |
| `accept`   | `string`                  |         | Goes on the input, so the picker offers those types, and filters the picks   |
| `multiple` | `boolean`                 | `true`  | With `false`, the picker takes one file                                      |
| `disabled` | `boolean`                 | `false` | Disables the button and the input                                            |
| `child`    | `Snippet<[{ props }]>`    |         | Renders your own element; spread `props` onto it. Other attributes go unused |
| `ref`      | `HTMLElement`             |         | Bindable. The trigger element, with or without `child`                       |

`props` holds `disabled` and an attachment that adds the click listener. A click handler that calls `event.preventDefault()` keeps the picker closed, as a loading `Button` does.

## Attachment

Renders a `<div>`, which gets the attributes it does not name.

| Prop       | Type                                | Default   | Notes                                                                 |
| ---------- | ----------------------------------- | --------- | --------------------------------------------------------------------- |
| `name`     | `string`                            |           | The file name                                                         |
| `size`     | `number`                            |           | In bytes, shown in the units of `Intl.NumberFormat`, such as `1.2 MB` |
| `type`     | `string`                            |           | MIME type. With the extension of `name`, it picks the icon            |
| `src`      | `string \| Blob`                    |           | The thumbnail: an image URL, or a Blob such as a picked `File`        |
| `href`     | `string`                            |           | Makes the name a link that opens or downloads the file                |
| `status`   | `'ready' \| 'uploading' \| 'error'` | `'ready'` |                                                                       |
| `progress` | `number`                            |           | Upload progress from 0 to 1. Unset while uploading, the bar sweeps    |
| `error`    | `string`                            |           | Shown in the `error` status, in place of the `uploadFailed` message   |
| `onRemove` | `() => void`                        |           | Shows a remove button                                                 |
| `onRetry`  | `() => void`                        |           | Shows a retry button in the `error` status                            |
| `ref`      | `HTMLDivElement`                    |           | Bindable                                                              |

## Behavior

- `DropZone` reacts only to drags that carry files. Text and link drags pass through to the content, as do pastes without files.
- While files are dragged over the zone, an overlay covers it with the `dropFiles` message. It stays while the drag crosses the children, and clears on drop, when the drag leaves, and when the drag ends elsewhere or Escape cancels it. Drag events pass through the overlay to the content.
- A drop on the zone never opens the file in the browser, even while it is disabled.
- Files pasted while focus is inside the zone go to `onFiles`, and the paste does nothing else. A pasted image without a name, such as a screenshot, gets the `pastedImage` message and its type as a name: `Pasted image.png`.
- `accept` applies the same way to drops, pastes, and picks. Rejected files go to `onReject` and never to `onFiles`. With `multiple={false}`, only the first accepted file goes to `onFiles`.
- `FileTrigger` clears the input after each pick, so picking the same file again calls `onFiles` again.
- `Attachment` shows a square thumbnail for `src`, and an icon from the type or extension without it, or when the image fails to load. For a Blob whose type is empty or `image/*` it creates an object URL and revokes it when `src` changes and when the chip unmounts; any other Blob shows the icon.
- A chip is as tall as a medium control and at most 20rem wide. A long name ends in an ellipsis, with the full name in `title`.
- While uploading, a thin bar just above the bottom edge shows `progress`, or sweeps while `progress` is unset. The size gives way to the error message in the `error` status.
- Under reduced motion the overlay shows without a fade, and the bar of an unset `progress` rests in the middle of the track.

## Accessibility

The remove and retry buttons are named with the file, from the `removeFile` and `retryUpload` messages: "Remove report.pdf", "Retry upload of report.pdf". While uploading, the chip has a `progressbar` named from the `uploading` message, with `aria-valuenow` in percent while `progress` is set and no value while it is unset. The error shows as text with an icon, not as color alone.

Name an icon-only `FileTrigger` with `aria-label`. Drag and drop has a keyboard path through the `FileTrigger` and through paste, so keep a `FileTrigger` next to every `DropZone`.

In forced colors an attachment chip has a `CanvasText` edge, its upload progress is `CanvasText`, and a hovered button in it has a `Highlight` line inside its box.

## Styling hooks

- `DropZone`: `data-slot="drop-zone"`, `data-dragging` while files are over it, `data-disabled`. The overlay has `data-slot="drop-zone-overlay"` and takes the zone's `border-radius`.
- `FileTrigger`: `data-slot="file-trigger"` on the default button and `data-slot="file-trigger-input"` on the input. The default button has no look of its own: no margin, padding, border, or fill, and the font and color of its parent. Disabled, its text is `--palta-color-content-disabled`.
- `Attachment`: `data-slot="attachment"` with `data-status`, and `attachment-media`, `attachment-thumbnail`, `attachment-name`, `attachment-size`, `attachment-error`, `attachment-progress`, `attachment-retry`, and `attachment-remove` on its parts. The progress bar has `data-indeterminate` while `progress` is unset.
- The bar fills with `--palta-color-progress`. The error status puts `--palta-color-status-danger` on the edge, the icon, and the message.
