# Setup

Install `@palta/ui` with its peers, import the base stylesheet once, and use the components in Svelte 5.

## Install

```sh
bun add @palta/ui @palta/tokens svelte
```

## Browser support

| Browser               | Minimum version |
| --------------------- | --------------- |
| Chrome and Edge       | 120             |
| Firefox               | 128             |
| Safari and iOS Safari | 17.4            |

Some details depend on newer versions:

- Opening animations of DropdownMenu, Select, Combobox, Popover, and Tooltip need `@starting-style`: Firefox 129, Safari 17.5. Before that the panels appear without one.
- Textarea grows with its content from Chrome 123, Firefox 152, and Safari 26.2. Before that it keeps its `rows` height and scrolls.
- Thin scrollbars in the floating lists and in Textarea need Chrome 121 and Safari 18.2, and their colors Safari 26.2. Before that the browser's default scrollbars show.
- Pressing a Select trigger or a Resizable handle focuses it without a focus ring from Chrome 145 and Safari 18.4. Before that the browser decides whether the ring shows.
- Page search finds text in closed Collapsible content from Firefox 139 and Safari 26.2. Before that it skips it.
- A floating list that does not overflow keeps a wheel or touch scroll from reaching the page from Chrome 144 and Firefox 150. Before that, and in Safari, the page scrolls.

## Styles

Import `base.css` once, at the root of the app. It holds the tokens, the default fonts, a reset, and base element styles. Each component imports its own stylesheet.

```js
import '@palta/ui/base.css';
```

`styles.css` loads `base.css` and the stylesheet of every component at once, for builds that do not process the CSS imports of the component modules. Its `@import` rules name package exports, and the font files are referenced with relative `url()`, so the bundler must resolve package exports in CSS `@import` and rebase `url()` to the imported file.

All palta styles sit in the cascade layers `palta.reset`, `palta.tokens`, `palta.base`, and `palta.components`, so any unlayered app CSS overrides them.

## Appearance

Tokens are `--palta-*` custom properties. The `data-theme`, `data-accent`, `data-density`, and `data-font` attributes switch a context for an element and its descendants; the defaults apply on `:root`. Themes are `carbon` (default) and `graphite`, both dark.

```js
import { applyAppearance, readAppearance } from '@palta/tokens/appearance';

applyAppearance(document.documentElement, readAppearance('myapp.appearance'), {
	fontsHref: '/palta/css/fonts'
});
```

On a theme change `applyAppearance` adds the `palta-theme-swap` class to the root element for two frames, and `base.css` turns off transitions while it is there, so colors change at once.

`@palta/tokens/tokens.json` holds every resolved token value for every combination of contexts.

## Config

`Config` sets the locale, direction, and built-in strings (`messages`) for the components inside it. It renders nothing and writes nothing to the DOM, so the app sets `dir` and `lang` on the DOM itself, and CSS logical properties follow them. Components read `dir` and `locale` from `Config` only for behavior computed in JavaScript, such as arrow keys, placement, and `Intl` formatting.

```svelte
<script>
	import { Config } from '@palta/ui';
</script>

<Config locale="es" messages={{ loading: 'Cargando' }}>
	<App />
</Config>
```

## Conventions

- Every part renders `data-slot` with its name, such as `data-slot="button"`, and state as `data-*` attributes.
- `class` takes a string, an array, or an object, as Svelte's `class` attribute does.
- `ref` is bindable and holds the rendered element.
- Attributes a component does not name go to its root element.
- Icons come from `@palta/ui/icons` as `icon<Name>` exports.
