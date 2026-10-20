# @palta/ui

Svelte 5 components, styled with the `--palta-*` custom properties from `@palta/tokens`.

`@palta/tokens` and `svelte` are peer dependencies, so the app installs them next to `@palta/ui`:

```sh
bun add @palta/ui @palta/tokens svelte
```

| Import                           | Contents                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `@palta/ui`                      | Components, such as `Icon` and `Config`                                          |
| `@palta/ui/composer`             | `Composer`, the chat input with inline labels, built on ProseMirror              |
| `@palta/ui/icons`                | Icon data: one `icon<Name>` export per icon, and `icons`, keyed by semantic name |
| `@palta/ui/icons/manifest.json`  | Name, iconify id, viewBox, and file of every icon                                |
| `@palta/ui/icons/svg/<name>.svg` | Each icon as a standalone SVG that fills with `currentColor`                     |
| `@palta/ui/base.css`             | Tokens, the default fonts, a reset, and base element styles                      |
| `@palta/ui/styles.css`           | `base.css` plus the stylesheet of every component                                |

Each component has a markdown reference in `docs/`. [`docs/setup.md`](docs/setup.md) covers the stylesheets, switching the appearance, `Config`, and the conventions every component follows.

## Development

`bun run watch` rebuilds `dist/` on change. Its declarations keep each component's CSS import, so a linked app with `skipLibCheck: false` needs Vite client types or a `*.css` module declaration. `bun run build` removes those imports.
