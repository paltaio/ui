# @palta/tokens

Design tokens: CSS custom properties, self-hosted fonts, every resolved value as JSON, and a pre-paint script.

`@palta/ui` lists this package as a peer dependency, so an app that uses `@palta/ui` installs both.

| Import                                | Contents                                                                                            |
| ------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `@palta/tokens/css/tokens.css`        | Every token as a `--palta-*` custom property in `@layer palta.tokens`                               |
| `@palta/tokens/css/fonts/<font>.css`  | `@font-face` rules for one font context: `instrument` (default), `onest`, or `figtree`              |
| `@palta/tokens/fonts/<family>/<file>` | WOFF2 files, latin and latin-ext subsets, and each family's `LICENSE` (SIL Open Font License 1.1)   |
| `@palta/tokens/tokens.json`           | Resolved and CSS values for every combination of contexts, and each modifier's contexts and default |
| `@palta/tokens/prepaint.js`           | `paltaPrepaint`, which applies a saved appearance before first paint                                |

## CSS

```js
import '@palta/tokens/css/tokens.css';
import '@palta/tokens/css/fonts/instrument.css';
```

The defaults apply on `:root`. The `data-theme`, `data-accent`, `data-density`, and `data-font` attributes switch a context for the element and its descendants:

```html
<section data-density="compact">...</section>
```

Under `prefers-reduced-motion: reduce`, and on an element with a `data-rm` attribute and its descendants, every duration token is `0ms`.

`instrument.css` holds the default sans and mono families and the display family. `onest.css` and `figtree.css` hold their sans and mono families; load one when its `data-font` value is in use. The stylesheets reference `../../fonts/`, so serve `css/fonts/` and `fonts/` with the package's layout.

## JSON

`tokens.json` has two keys. `modifiers` maps each modifier name to its `contexts` and `default`. A modifier whose contexts set a color scheme lists them in `schemes`. The font modifier has `stylesheets: true`: each of its contexts other than the default has a stylesheet at `css/fonts/<context>.css`.

`permutations` has one entry per combination of contexts. `input` names the context of each modifier, and `tokens` maps each token path to its resolved value:

```json
{
	"color.border.default": {
		"type": "color",
		"value": { "colorSpace": "oklch", "components": [0.95, 0.02, 80], "alpha": 0.1 },
		"css": { "name": "--palta-color-border-default", "value": "oklch(0.95 0.02 80 / 0.1)" }
	}
}
```

`value` is the DTCG value with aliases and color mixes resolved, and `unit` is set on numbers that carry one, such as `em` on tracking. `css.name` is the custom property in `tokens.css`, and `css.value` is the value in CSS syntax.

## Pre-paint

`prepaint.js` defines one function, `paltaPrepaint(storageKey, fontsHref)`. Inline the file in a `<script>` in the document head and call it:

```html
<script>
	/* contents of @palta/tokens/prepaint.js */
	paltaPrepaint('myapp.appearance', '/palta/css/fonts');
</script>
```

It reads a JSON object from `localStorage[storageKey]`:

```json
{
	"theme": "graphite",
	"accent": "neutral",
	"density": "compact",
	"font": "onest",
	"reducedMotion": true
}
```

Every field is optional. A missing or unknown value falls back to that attribute's default, and unreadable storage applies every default. The allowed values and defaults are the modifier contexts listed under `modifiers` in `tokens.json`.

On `<html>`, it sets `data-theme`, `data-accent`, `data-density`, and `data-font`, sets `color-scheme` to the theme's scheme, and adds an empty `data-rm` attribute when `reducedMotion` is `true`. For a font other than the default, it appends `<link rel="stylesheet" href="<fontsHref>/<font>.css">` to the head.

## Development

The sources in `src/` are DTCG 2025.10 token files and a resolver. `bun run build` writes `dist/`.
