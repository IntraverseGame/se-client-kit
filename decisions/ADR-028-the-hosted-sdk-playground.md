# ADR-028 — The hosted SDK playground

- Status: accepted (by the human, 2026-12-18, the challenger answers D3 and F1
  of [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  decision 121)
- Date: 2026-12-18
- Relates to: [ADR-025](./ADR-025-game-sdk-docs-and-examples.md) (the
  playground, item 4); RFC-013 decisions 46 and 111 (the playground and its
  exception to the `contracts` test-only entry rule);
  [the `contracts` package](../specs/client-kit/the-contracts-package.md)

## Context

The SDK playground (`apps/wrapper/playground/`) runs the real Wrapper UI over a
scripted stand-in play session whose rounds are `contracts`' test vectors
(RFC-013 decision 46). Until now it was serve-only: `pnpm dev:playground`, a
Vite config that refused a build, the same exception to the test-only entry rule
as the design page (decision 111). A studio had to clone the kit to use it. The
human asked for a hosted page a studio can open to frame its own `localhost`
game (D3), and decided that the hosted page may carry the vectors on an origin
of its own (F1). The vectors are public test data, but once a build may contain
them the rule "no vector reaches a built output" has an exception that must stay
narrow; hence this record.

## Decision

1. **One build, one target.** The playground has exactly one build,
   `pnpm build:playground`
   (`vite build --config apps/wrapper/playground/vite.config.ts --mode hosted`),
   which writes only `apps/wrapper/playground/dist/`. The playground's Vite
   config refuses every other build mode. It is the only build output allowed to
   contain the vectors.
2. **Every other build still refuses the vectors.** The Wrapper's own Vite
   config, with `tools/test-only-entry-guard.ts`, refuses them in every other
   build; the release, `check:build-output`, and `check:size-budget` read
   `apps/*/dist/` only, never `apps/wrapper/playground/dist/`; and
   `check:contracts` exempts the sources under `apps/wrapper/dev/` and
   `apps/wrapper/playground/` alone (`isDevPage` in
   `tools/check-contracts-chains.ts`).
3. **Its own origin, nothing real behind it.** The output is deployed to its own
   Cloudflare Pages project, served at `/playground/`, by
   `.github/workflows/pages-playground.yml`, from `main`, in the `pages-stage`
   environment, with the existing Pages credential. The project's name is the
   environment secret `PAGES_PLAYGROUND_PROJECT`, as for the other Pages sites
   ([ADR-008](./ADR-008-pages-deploy-with-wrangler.md)); the deploy job refuses
   a name that is not a valid Pages project name, or that equals any of the
   other sites' (`PAGES_WRAPPER_PROJECT`, `PAGES_VERIFIER_PROJECT`,
   `PAGES_GAME_PROJECT`, `PAGES_SIGNER_PROJECT`). The site has no Play API, no
   key, no worker, and no configuration document, and every page shows the
   banner "Test vectors, not real play."
4. **Its headers** (`apps/wrapper/playground/hosted-site.ts`): a CSP of
   `default-src 'none'`; `script-src`, `style-src`, `img-src`, and `font-src`
   `'self'`; `connect-src 'none'`;
   `frame-src http://localhost:* http://127.0.0.1:*` (a studio's own game);
   `frame-ancestors 'none'`; `base-uri 'none'`; `form-action 'self'`;
   `object-src 'none'`; Trusted Types required. `Permissions-Policy` is the
   Wrapper's own. `Referrer-Policy: no-referrer`, `nosniff`, HSTS, and
   `Cross-Origin-Opener-Policy: same-origin`.

## Alternatives considered

- **Serve-only, as before.** Keeps the rule whole, but a studio must clone and
  run the kit; the human chose the hosted page (D3).
- **A hosted page without the vectors** (a stub with made-up rounds). Its rounds
  would not pass the Wrapper's commitment checks (W-84), so the page would not
  run the real Wrapper UI the playground exists to show.
- **Hosting it on the Wrapper's origin.** It would put test vectors and a page
  that frames `localhost` beside the real Wrapper; rejected for an origin of its
  own (F1).

## Consequences / tradeoffs

- The test-only entry rule has one built exception, held by the playground
  config's mode check and by the release and size checks reading `apps/*/dist/`
  only; a second hosted target needs a new ADR.
- The vectors become reachable on a public URL. They are public test data, and
  the site holds nothing real: no Play API, no key, no configuration, and a
  `connect-src 'none'` policy.
- The Pages project must be created by the Pages administrator, and its name set
  as `PAGES_PLAYGROUND_PROJECT` in the `pages-stage` environment, before the
  workflow's first run.
- Reversing it means deleting the Pages project and the workflow; the vectors
  already served cannot be unpublished, which is why this is an ADR.

## References

- [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  decisions 46, 111, and 121
- [ADR-025](./ADR-025-game-sdk-docs-and-examples.md)
- [The `contracts` package](../specs/client-kit/the-contracts-package.md)
