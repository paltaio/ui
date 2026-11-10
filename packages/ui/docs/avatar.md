# Avatar

`Avatar` shows a person, an agent or a project as its image once the image loads, else as initials from its name, else as an icon. `AvatarGroup` stacks avatars in a row, with a "+N" chip for the ones it leaves out.

```js
import {
	Avatar,
	AvatarGroup,
	Button,
	CountAnchor,
	CountDot,
	DropdownMenu,
	ListRow
} from '@paltaio/ui';
```

## Examples

```svelte
<Avatar name="Ana Morales" src="/people/ana.jpg" />
<Avatar name="Marta Ruiz" size="lg" />
<Avatar name="Build agent" shape="square" variant="outline" />
```

Beside the same name in a row, hidden so the name is read once:

```svelte
<ListRow href="/members/ana" title="Ana Morales" meta="Member">
	{#snippet icon()}
		<Avatar name="Ana Morales" src="/people/ana.jpg" size="sm" decorative />
	{/snippet}
</ListRow>
```

As a menu trigger, in a ghost icon-only `Button` that keeps its own name and focus ring:

```svelte
<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="ghost" aria-label="Account">
				{#snippet icon()}
					<Avatar name="Ana Morales" src="/people/ana.jpg" size="sm" decorative />
				{/snippet}
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content>...</DropdownMenu.Content>
</DropdownMenu.Root>
```

With a presence dot, which sits on the edge of a circle and on the corner of a square:

```svelte
<CountAnchor>
	<Avatar name="Ana Morales" src="/people/ana.jpg" />
	{#snippet mark()}<CountDot />{/snippet}
</CountAnchor>
```

A group, on a card:

```svelte
<AvatarGroup
	more={12}
	aria-label="Participants"
	style="--palta-avatar-ring: var(--palta-color-surface-card)"
>
	{#each shown as person (person.id)}
		<Avatar name={person.name} src={person.photo} />
	{/each}
</AvatarGroup>
```

## Avatar

| Prop             | Type                                                           | Default    | Notes                                                             |
| ---------------- | -------------------------------------------------------------- | ---------- | ----------------------------------------------------------------- |
| `name`           | `string`                                                       |            | Required. The accessible name, and the source of the initials     |
| `src`            | `string`                                                       |            | The image URL                                                     |
| `initials`       | `string`                                                       |            | Replaces the initials from `name`. An empty string shows the icon |
| `icon`           | icon data                                                      |            | Shown when there are no initials. Defaults to `iconUser`          |
| `size`           | `'xs' \| 'sm' \| 'md' \| 'lg'`                                 | `'md'`     | 16, 20, 32 and 40px. Inside a group, the group's size applies     |
| `shape`          | `'circle' \| 'square'`                                         | `'circle'` | `square` for agents, projects and organizations                   |
| `variant`        | `'soft' \| 'outline'`                                          | `'soft'`   | Inside a group, the group's variant applies                       |
| `decorative`     | `boolean`                                                      | `false`    | Hidden from assistive technology                                  |
| `onStatusChange` | `(status: 'loading' \| 'loaded' \| 'error' \| 'none') => void` |            | Called with each status, the first one included                   |
| `ref`            | `HTMLSpanElement`                                              |            | Bindable                                                          |

`srcset`, `sizes`, `crossorigin`, `referrerpolicy`, `loading` and `decoding` go to the `<img>`. Renders a `<span>`, which gets the attributes it does not name.

The initials are the first letter or digit of the first and the last word of `name`, uppercased in the `Config` locale; one word gives one letter. Emoji and other symbols are skipped; pass one in `initials` to show it. `xs` shows the first character of the initials, a whole emoji included. A name with no letters or digits shows the icon.

`soft` puts the initials and the icon on a neutral tint, in primary text. `outline` has no fill, a hairline edge around every avatar, and secondary text. An image has a hairline edge in both.

### Loading

With `src` the image loads behind the initials and replaces them once it has loaded, with `data-status="loaded"`. If it fails, the `<img>` is removed and the initials or the icon stay, with `data-status="error"`. A new `src` starts over at `loading`. An image already in the cache shows at once.

## AvatarGroup

| Prop      | Type                           | Default  | Notes                                                                           |
| --------- | ------------------------------ | -------- | ------------------------------------------------------------------------------- |
| `more`    | `number`                       |          | Rounded down. From 1 up, a last chip shows "+N" in the `Config` locale's digits |
| `size`    | `'xs' \| 'sm' \| 'md' \| 'lg'` | `'md'`   | Applies to every avatar inside and to the chip                                  |
| `variant` | `'soft' \| 'outline'`          | `'soft'` | Applies to every avatar inside and to the chip                                  |
| `ref`     | `HTMLDivElement`               |          | Bindable                                                                        |

Renders a `<div role="group">`, which gets the attributes it does not name; name it with `aria-label`, such as "Participants". Each avatar covers the end quarter of the one before it, from the right under `dir="rtl"`. Each avatar and the chip have a 2px ring and an opaque base in `--palta-avatar-ring`, which defaults to the canvas color; on another surface, set it to that surface's color. The chip grows with its count, and after a square avatar it is square too.

## Accessibility

An avatar is an image named `name`; its picture, initials and icon are hidden, so the name is read once. A `decorative` avatar, and one whose `name` is blank, such as a record still loading, is hidden with no role. The chip is an image named by the `avatarMore` message of `Config` ("{count} more"). A presence dot is hidden: say the status in text beside the avatar. An avatar has no focus or click; wrap it in a `Button` or a link for one.

## Styling hooks

- `data-slot`: `avatar` (with `data-status`, `data-size`, `data-shape`, `data-variant`), `avatar-group` (with `data-size`, `data-variant`), `avatar-group-more`.
- `--palta-avatar-ring`: the ring and the base under each avatar in a group, the surface the group sits on. Defaults to `--palta-color-surface-canvas`.
- In forced colors the initials and the icon are `CanvasText` on `Canvas`, every avatar has a `CanvasText` edge, images included, and the ring is `Canvas`.
