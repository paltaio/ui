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

`bun run format` rewrites files with oxfmt. `bun run lint` checks formatting, then runs oxlint, then ESLint for the Svelte template rules.
