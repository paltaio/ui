# palta-ui

Svelte 5 components and design tokens.

## Development

Needs Node 22.17 or later and bun.

```sh
bun install
bun run build
bun run lint
bun run check
bun run test
```

`check` and `test` read the packages' `dist` output, so run `build` first and again after changing a package.

`test` runs the component tests in Chromium, and the suites in the `engines` project of `packages/ui/vite.config.ts` in Firefox and WebKit as well. Install the three browsers from `packages/ui`:

```sh
bunx playwright install --with-deps chromium firefox webkit
```

`bun run format` rewrites files with oxfmt. `bun run lint` checks formatting, then runs oxlint, then ESLint for the Svelte template rules.
