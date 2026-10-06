# @palta/ui

Svelte 5 components, styled with the `--palta-*` custom properties from `@palta/tokens`.

| Import                           | Contents                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `@palta/ui`                      | Components, such as `Icon` and `Config`                                          |
| `@palta/ui/icons`                | Icon data: one `icon<Name>` export per icon, and `icons`, keyed by semantic name |
| `@palta/ui/icons/manifest.json`  | Name, iconify id, viewBox, and file of every icon                                |
| `@palta/ui/icons/svg/<name>.svg` | Each icon as a standalone SVG that fills with `currentColor`                     |
| `@palta/ui/base.css`             | Tokens, the default fonts, a reset, and base element styles                      |
| `@palta/ui/styles.css`           | `base.css` plus the stylesheet of every component                                |

## Styles

Import `base.css` once, at the root of the app:

```js
import '@palta/ui/base.css';
```

Each component imports its own stylesheet. `styles.css` loads all of them at once for builds that do not process the component modules' CSS imports. Its `@import` rules name package exports, and the font files are referenced with relative `url()`, so the bundler must resolve package exports in CSS `@import` and rebase `url()` to the imported file.

While switching theme, add the `palta-theme-swap` class to `<html>` for two frames. It turns off transitions, so colors change at once.

```js
document.documentElement.classList.add('palta-theme-swap');
document.documentElement.dataset.theme = theme;
requestAnimationFrame(() =>
	requestAnimationFrame(() => document.documentElement.classList.remove('palta-theme-swap'))
);
```
