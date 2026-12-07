# @paltaio/ui-tokens

Design tokens: CSS custom properties, self-hosted fonts, every resolved value as JSON, and a pre-paint script.

> [!WARNING]
> Early alpha. Tokens and APIs may change without notice.

`@paltaio/ui` lists this package as a peer dependency, so an app that uses `@paltaio/ui` installs both.

| Import                                     | Contents                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `@paltaio/ui-tokens/css/tokens.css`        | Every token as a `--palta-*` custom property in `@layer palta.tokens`                               |
| `@paltaio/ui-tokens/css/fonts/<font>.css`  | `@font-face` rules for one font context: `instrument` (default), `onest`, or `figtree`              |
| `@paltaio/ui-tokens/fonts/<family>/<file>` | WOFF2 files, latin and latin-ext subsets, and each family's `LICENSE` (SIL Open Font License 1.1)   |
| `@paltaio/ui-tokens/tokens.json`           | Resolved and CSS values for every combination of contexts, and each modifier's contexts and default |
| `@paltaio/ui-tokens/appearance`            | `applyAppearance`, `readAppearance`, `modifiers`, and the types of an appearance and `tokens.json`  |
| `@paltaio/ui-tokens/breakpoints`           | `breakpoints`: each breakpoint token as a CSS length, for media queries                             |
| `@paltaio/ui-tokens/motion`                | `durations` and `easings`: the motion tokens as numbers, for motion driven by script                |
| `@paltaio/ui-tokens/prepaint.js`           | `paltaPrepaint`, which applies a saved appearance before first paint                                |

## CSS

```js
import '@paltaio/ui-tokens/css/tokens.css';
import '@paltaio/ui-tokens/css/fonts/instrument.css';
```

The defaults apply on `:root`. The `data-theme`, `data-accent`, `data-density`, and `data-font` attributes switch a context for the element and its descendants:

```html
<section data-density="compact">...</section>
```

The themes are `carbon` (default) and `graphite`, both dark, and `paper`, light. The accents are `neutral` (default), `indigo`, `blue`, `violet`, and `amber`. A theme's `color.accent` is the accent's color for the theme's scheme, and `neutral` is the theme's primary text color.

A `data-theme` or `data-accent` on the root element works without `@scope`. A nested `data-theme` or `data-accent` works where `@scope` is supported, with or without attributes on the root. Without `@scope`, a nested `data-theme` gets the default accent unless it has its own `data-accent`, and a nested `data-accent` alone keeps the accent of its nearest `data-theme` ancestor, or of the root.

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

`value` is the Design Tokens Community Group (DTCG) value with aliases and color mixes resolved, and `unit` is set on numbers that carry one, such as `em` on tracking. `css.name` is the custom property in `tokens.css`, and `css.value` is the value in CSS syntax.

Each accent's pairs appear as `color.accent-for.dark` and `color.on-accent-for.dark`, and `color.accent-for.light` and `color.on-accent-for.light`: the accent color and the color drawn on it, for dark and light themes. Each accent also sets `color.focus-for.dark` and `color.focus-for.light`, the focus ring for dark and light themes.

`TokensFile`, `Permutation`, and `TokenEntry` from `@paltaio/ui-tokens/appearance` describe this file, and importing `@paltaio/ui-tokens/tokens.json` in TypeScript gives a `TokensFile`.

## Breakpoints

`@paltaio/ui-tokens/breakpoints` exports the `breakpoint.*` tokens as CSS lengths, named by the rest of their path, for media queries built in script:

```js
import { breakpoints } from '@paltaio/ui-tokens/breakpoints';

const narrow = matchMedia(`(width < ${breakpoints.sidebar})`);
```

| Token     | Value | Below it                                         |
| --------- | ----- | ------------------------------------------------ |
| `compact` | 600px | the page is one column and its panels are sheets |
| `sidebar` | 768px | a sidebar opens as a sheet over the page         |
| `panel`   | 960px | a panel beside the page opens as a sheet         |

A breakpoint has the same value in every context.

## Motion

`@paltaio/ui-tokens/motion` exports the `duration.*` tokens in milliseconds as `durations`, and the `ease.*` tokens as the four numbers of a `cubic-bezier()` as `easings`, named by the rest of their path, for motion that script drives:

```js
import { durations, easings } from '@paltaio/ui-tokens/motion';

const [x1, y1, x2, y2] = easings.standard; // 0.2, 0, 0, 1
const ms = durations.jump; // 400
```

Each has the same value in every context. These values do not follow reduced motion; check `prefers-reduced-motion` and a `data-rm` attribute on the element or an ancestor before animating.

## Appearance

An appearance is an object with a context for any modifier and a `reducedMotion` flag:

```json
{
	"theme": "graphite",
	"accent": "neutral",
	"density": "compact",
	"font": "onest",
	"reducedMotion": true
}
```

`@paltaio/ui-tokens/appearance` applies one to an element:

```js
import { applyAppearance, readAppearance } from '@paltaio/ui-tokens/appearance';

const appearance = applyAppearance(document.documentElement, readAppearance('myapp.appearance'), {
	fontsHref: '/palta/css/fonts'
});
localStorage.setItem('myapp.appearance', JSON.stringify(appearance));
```

`readAppearance(storageKey)` reads the JSON saved under `storageKey` in `localStorage`. A missing or unknown value gives that modifier's default, and unreadable storage gives every default.

`applyAppearance(root, appearance, { fontsHref })` sets `data-theme`, `data-accent`, `data-density`, and `data-font` on `root`, using the default for a missing or unknown value, and sets `color-scheme` to the theme's scheme. It adds an empty `data-rm` attribute when `reducedMotion` is `true` and removes it otherwise. For a font other than the default, it appends `<link rel="stylesheet">` with that font's stylesheet to the head, once per URL. When the theme or the accent changes, `root` gets the `palta-theme-swap` class for two frames. It returns the appearance it applied, with every default filled in.

`fontsHref` is either the URL of a directory holding `<font>.css` for each font, such as `css/fonts/` served with the package's layout, or an object that maps each font to its stylesheet URL.

`modifiers` is the `modifiers` object of `tokens.json`, typed with its contexts, so `Appearance` only accepts known contexts.

### Fonts in a Vite build

Import each font stylesheet the app offers with `?url`. Vite emits the stylesheet and the font files it references, and the import is the stylesheet's URL:

```js
import figtree from '@paltaio/ui-tokens/css/fonts/figtree.css?url';
import onest from '@paltaio/ui-tokens/css/fonts/onest.css?url';

applyAppearance(document.documentElement, readAppearance('myapp.appearance'), {
	fontsHref: { onest, figtree }
});
```

A font without an entry gets no stylesheet, and the page uses its fallback families.

## Pre-paint

`prepaint.js` defines one function, `paltaPrepaint(storageKey, fontsHref)`, which runs the same code as `applyAppearance(document.documentElement, readAppearance(storageKey), { fontsHref })`. Inline the file in a `<script>` in the document head and call it:

```html
<script>
	/* contents of @paltaio/ui-tokens/prepaint.js */
	paltaPrepaint('myapp.appearance', '/palta/css/fonts');
</script>
```

## Development

The sources in `src/` are DTCG 2025.10 token files and a resolver. `bun run build` writes `dist/`.

`palta.resolver.json` applies `base.tokens.json`, then one context of each modifier (theme, accent, density, font), then `derived.tokens.json`. Each token is defined once: when two files of one set or context, or two steps, define the same token, the build fails and names the token and both places.

Carbon reads `theme/dark.tokens.json`, the tokens it shares with graphite, then `theme/carbon.tokens.json`. Graphite reads `theme/dark.tokens.json`, then `theme/graphite.tokens.json`. Paper reads `theme/paper.tokens.json`.

A theme file sets colors and shadows only. Every theme gives each shadow the same layers, offsets, blur, spread and inset; only colors differ. Sizes, weights, radii and the focus ring's width and offset are in `base.tokens.json`, the same in every theme. `focus-offset-inside` is the ring's width as a negative offset, for an item that sits flush in a container. A dimension with `io.palta.scale` in `$extensions` is its value times that number: `tokens.css` writes a `calc()` and `tokens.json` the product.

The theme colors are roles: surfaces, content, borders, status colors, the lit edge and sheen, the accent for the theme's scheme, fills such as `color.well`, `color.raised` and `color.control-fill`, and a ramp for each status tone under `color.tone`. A tone has a `tint` fill, an `ink` for words on the tint and a quieter `ink-muted`, and a `solid` fill with `on-solid` for the text on it; `neutral` has a tint only. `derived.tokens.json` adds the steps on them. `fill`, `fill-hover` and `fill-press` move the tint toward the ink, and `edge` moves it further, for a ring on the tint. `tint-faded` is the tint at 65%. `solid-hover` moves the solid toward the primary text. `tone.neutral.ink` and `ink-muted` are the primary and secondary text colors. `tone.danger.card` and `tone.danger.border` mix the danger color into the card and the subtle border.

Derived shadows draw edges inside the box from these roles. `shadow.tone.<tone>.tint-edge` is the lit top with a ring in the tint, and `shadow.tone.<tone>.raised` the lit top with a ring in `edge`. `shadow.edge-subtle` is the lit top with a ring in the subtle border, and `shadow.tone.danger.card-edge` the same with the danger border. `shadow.solid-inset` is the lit top of a solid control with a ring in `color.edge.rim`, a theme role.
