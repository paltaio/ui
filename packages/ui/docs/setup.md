# Setup

Install `@palta/ui` with its peers, import the base stylesheet once, and use the components in Svelte 5.

## Install

```sh
bun add @palta/ui @palta/tokens svelte
```

## Styles

Import `base.css` once, at the root of the app. It holds the tokens, the default fonts, a reset, and base element styles. Each component imports its own stylesheet.

```js
import '@palta/ui/base.css';
```

All palta styles sit in the cascade layers `palta.reset`, `palta.tokens`, `palta.base`, and `palta.components`, so any unlayered app CSS overrides them.

## Appearance

Tokens are `--palta-*` custom properties. The `data-theme`, `data-accent`, `data-density`, and `data-font` attributes switch a context for an element and its descendants; the defaults apply on `:root`. Themes are `carbon` (default) and `graphite`, both dark.

```js
import { applyAppearance, readAppearance } from '@palta/tokens/appearance';

applyAppearance(document.documentElement, readAppearance('myapp.appearance'), {
	fontsHref: '/palta/css/fonts'
});
```

`@palta/tokens/tokens.json` holds every resolved token value for every combination of contexts.

## Config

`Config` sets the locale, direction, and built-in strings for the components inside it. It renders nothing, so set `dir` and `lang` on the DOM as well.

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
