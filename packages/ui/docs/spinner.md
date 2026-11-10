# Spinner

`Spinner` is a turning icon inside a status region that screen readers announce.

```js
import { Spinner } from '@paltaio/ui';
```

```svelte
<Spinner />
<Spinner label="Saving" />
```

| Prop    | Type              | Default     | Notes                                                 |
| ------- | ----------------- | ----------- | ----------------------------------------------------- |
| `label` | `string`          | `'Loading'` | Text of the status region, from the `loading` message |
| `ref`   | `HTMLSpanElement` |             | Bindable                                              |

The spinner is `1em` square, so it follows the surrounding font size. Screen readers announce changes to a mounted region: keep the spinner mounted, or change the text of a region that stays mounted. Under reduced motion it stops turning.

`Button` has its own `loading` prop; use that instead of a `Spinner` inside a button.
