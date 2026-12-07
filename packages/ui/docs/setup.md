# Setup

Install `@paltaio/ui` with its peers, import the base stylesheet once, and use the components in Svelte 5.

## Install

```sh
bun add @paltaio/ui@alpha @paltaio/ui-tokens@alpha svelte
```

## Styles

Import `base.css` once, at the root of the app. It holds the tokens, the default fonts, a reset, and base element styles. Each component imports its own stylesheet.

```js
import '@paltaio/ui/base.css';
```

`styles.css` loads `base.css` and the stylesheet of every component at once, for builds that do not process the CSS imports of the component modules. Its `@import` rules name package exports, and the font files are referenced with relative `url()`, so the bundler must resolve package exports in CSS `@import` and rebase `url()` to the imported file.

All palta styles sit in the cascade layers `palta.reset`, `palta.tokens`, `palta.base`, and `palta.components`, so unlayered app CSS overrides them, except the declarations palta marks `!important`.

## Appearance

Tokens are `--palta-*` custom properties. The `data-theme`, `data-accent`, `data-density`, and `data-font` attributes switch a context for an element and its descendants; the defaults apply on `:root`. Themes are `carbon` (default) and `graphite`, both dark, and `paper`, light. Accents are `neutral` (default), `indigo`, `blue`, `violet`, and `amber`.

```js
import { applyAppearance, readAppearance } from '@paltaio/ui-tokens/appearance';

applyAppearance(document.documentElement, readAppearance('myapp.appearance'), {
	fontsHref: '/palta/css/fonts'
});
```

On a theme or accent change `applyAppearance` adds the `palta-theme-swap` class to the root element for two frames, and `base.css` turns off transitions while it is there, so colors change at once.

`@paltaio/ui-tokens/tokens.json` holds every resolved token value for every combination of contexts.

## Config

`Config` sets the locale, direction, built-in strings (`messages`), keyboard shortcut settings (`hotkeys`, see [hotkeys](hotkeys.md)), the current time (`now`), and which Fields show a required or optional mark (`fieldMarks`, see [field](field.md)), for the components inside it. Relative times read against `now`, calendars and date pickers take today from it, and `DateRangePicker` checks a custom range with no end day against it. Calendars and date pickers read the clock with no `now`, or for a `now` whose day in the browser's time zone (UTC on the server) is not in the years 0001 to 9999. `Config` renders nothing and writes nothing to the DOM, so the app sets `dir` and `lang` on the DOM itself, and CSS logical properties follow them. Components read `dir` and `locale` from `Config` only for behavior computed in JavaScript, such as arrow keys, placement, and `Intl` formatting.

```svelte
<script>
	import { Config } from '@paltaio/ui';
</script>

<Config locale="es" messages={{ loading: 'Cargando' }}>
	<App />
</Config>
```

## Conventions

- Every part renders `data-slot` with its name, such as `data-slot="button"`, and state as `data-*` attributes.
- `class` takes a string, an array, or an object, as Svelte's `class` attribute does.
- `ref` is bindable and holds the rendered element. `Icon` has no `ref`.
- Attributes a component does not name go to its root element.
- Icons come from `@paltaio/ui/icons` as `icon<Name>` exports.

### Open state

`open` works as any Svelte prop does. With `bind:open`, your state and the component change together. Passed without `bind:`, `open` sets the state each time your value changes, and in between the component opens and closes on its own. `onOpenChange` is called when the component changes `open`, not when your code does.

To refuse or adjust a change, bind `open` to a getter and a setter. The component hands each change to the setter and shows what the getter returns, so a setter that leaves your state as it is refuses the change:

```svelte
<script>
	import { Collapsible } from '@paltaio/ui';

	let open = $state(true);
	let saved = $state(true);
</script>

<Collapsible.Root
	bind:open={
		() => open,
		(value) => {
			if (saved) open = value;
		}
	}
>
	...
</Collapsible.Root>
```
