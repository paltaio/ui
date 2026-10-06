# @palta/ui

Svelte 5 components, styled with the `--palta-*` custom properties from `@palta/tokens`.

`@palta/tokens` and `svelte` are peer dependencies, so the app installs them next to `@palta/ui`:

```sh
bun add @palta/ui @palta/tokens svelte
```

| Import                           | Contents                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `@palta/ui`                      | Components, such as `Icon` and `Config`                                          |
| `@palta/ui/icons`                | Icon data: one `icon<Name>` export per icon, and `icons`, keyed by semantic name |
| `@palta/ui/icons/manifest.json`  | Name, iconify id, viewBox, and file of every icon                                |
| `@palta/ui/icons/svg/<name>.svg` | Each icon as a standalone SVG that fills with `currentColor`                     |
| `@palta/ui/base.css`             | Tokens, the default fonts, a reset, and base element styles                      |
| `@palta/ui/styles.css`           | `base.css` plus the stylesheet of every component                                |

Each component has a markdown reference in `docs/`.

## Styles

Import `base.css` once, at the root of the app:

```js
import '@palta/ui/base.css';
```

Each component imports its own stylesheet. `styles.css` loads all of them at once for builds that do not process the component modules' CSS imports. Its `@import` rules name package exports, and the font files are referenced with relative `url()`, so the bundler must resolve package exports in CSS `@import` and rebase `url()` to the imported file.

Switch the appearance with `applyAppearance` from `@palta/tokens/appearance`. On a theme change it adds the `palta-theme-swap` class to `<html>` for two frames, which turns off transitions so colors change at once.

```js
import { applyAppearance } from '@palta/tokens/appearance';

appearance = applyAppearance(document.documentElement, { ...appearance, theme }, { fontsHref });
```

## Config

`Config` sets the locale, direction, and messages for the components inside it. It renders nothing and writes nothing to the DOM, so the app sets `dir` and `lang` on the DOM itself, and CSS logical properties follow them. Components read `dir` and `locale` from `Config` only for behavior computed in JavaScript, such as arrow keys, placement, and `Intl` formatting.

```svelte
<Config locale="ar" dir="rtl">
	<div dir="rtl" lang="ar">...</div>
</Config>
```

## Development

`bun run watch` rebuilds `dist/` on change. Its declarations keep each component's CSS import, so a linked app with `skipLibCheck: false` needs Vite client types or a `*.css` module declaration. `bun run build` removes those imports.
