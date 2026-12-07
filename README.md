# Palta UI

Svelte 5 components and design tokens.

> [!WARNING]
> Early alpha. Components, tokens, and APIs may change without notice.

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

`test` runs the token tests, the Node unit tests, the component tests in Chromium (plus the `engines` suites in Firefox and WebKit), and the `motion-*` projects of `packages/ui/vite.config.ts` in all three engines. `bun run --filter @paltaio/ui test:e2e` runs the Playwright suite. Install the three browsers from `packages/ui`:

```sh
bunx playwright install --with-deps chromium firefox webkit
```

`bun run format` rewrites files with oxfmt. `bun run lint` checks formatting, then runs oxlint, then ESLint for the Svelte template rules.

## License

[MIT](LICENSE).
