# @palta/tokens

Design tokens. The sources in `src/` are DTCG 2025.10 token files and a resolver; `bun run build` writes `dist/`.

| Import                                | Contents                                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `@palta/tokens/css/tokens.css`        | Every token as a `--palta-*` custom property in `@layer palta.tokens`                             |
| `@palta/tokens/css/fonts/<font>.css`  | `@font-face` rules for one font context: `instrument` (default), `onest`, or `figtree`            |
| `@palta/tokens/fonts/<family>/<file>` | WOFF2 files, latin and latin-ext subsets, and each family's `LICENSE` (SIL Open Font License 1.1) |
| `@palta/tokens/tokens.json`           | Resolved values for every combination of contexts, and each modifier's contexts and default       |
| `@palta/tokens/prepaint.js`           | `paltaPrepaint`, which applies a saved appearance before first paint                              |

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
