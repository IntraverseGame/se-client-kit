# RFC-002 — A preview mode for the Playwright e2e suite

- Status: accepted, built, with one open question (Q11). The outcome is in
  [Testing and CI](../../specs/client-kit/testing-and-ci.md#the-e2e-harness) and
  [the preview e2e runbook](../../runbook/preview-e2e.md), which are canonical.

## Problem

The suite in `e2e/` is hard-wired to the in-repo fake Play API. Every test runs
the Wrapper's release bundle behind a context that refuses every request the
fake origins do not answer (Playwright routes and, in the browser,
`--host-resolver-rules` in Chromium, a dead proxy in Firefox and WebKit). That
is what makes `pnpm check` hermetic, and it must stay so. But AC1 asks for a
win, a loss, and a cash-out against a real stack, and the preview-stack run is
owned by a job in the backend repository that checks this repository out at a
pinned commit and runs the suite. It needs a mode of the suite that takes a real
launch URL. The backend needs three things from the kit: the project name, the
variable names, and the commit to pin.

## Proposal (as accepted)

A second, explicit, narrow mode, not a relaxation of the first: a `preview`
Playwright project that drives the unmodified release bundle through its public
surface (T-10, T-11, T-12 of the Wrapper's test plan).

- **Entry.** The project is `preview`, Chromium only, and **never the default**.
  The only way to run it is `pnpm test:e2e:preview`, whose launcher sets the
  marker `SE_E2E_PREVIEW_ENTRY=script` and starts
  `playwright test --project=preview`; `playwright.config.ts` defines the
  project only when the marker is set, and the generic routes
  (`SE_E2E_PROJECT=preview`, a bare `--project=preview`) fail with a message
  naming the script. The marker guards against an accidental run; it is not a
  security boundary and not a user-facing variable. The script has no wireit
  `files` or `output`, so it is never cached and `pnpm check` never reaches it.
- **Variables**, read once by a pure module (`preview-environment.ts`),
  validated before any browser starts, with messages that name the variable and
  never a value: `SE_E2E_PREVIEW_ORIGIN` (the origin that serves the Wrapper
  page and the environment document; the API URLs are read from the validated
  environment document, not derived), `SE_E2E_PREVIEW_LAUNCH_COMMAND` (the
  absolute path of an executable that prints one funded launch URL per call; a
  launch code is single use), `SE_E2E_PREVIEW_GAME_ORIGIN` (the one `https:`
  game origin both games run at, different from the preview origin, on the
  document's `gameOrigins`, W-37 not relaxed), and optionally
  `SE_E2E_PREVIEW_ALLOWED_ORIGINS` (comma-separated serialized origins the
  browser may reach besides the preview origin). There is no variable for a
  launch code, a token, a key, or a funding endpoint: funding happens only in
  the hook.
- **Environments.** The launch hook is a child process and receives the runner's
  environment plus `SE_E2E_PREVIEW_ORIGIN`. The browser receives a minimal,
  explicit `launchOptions.env` (`PATH`, `HOME`, `TMPDIR`, `LANG`): no
  `SE_E2E_*`, no proxy variable, no credential. The runner must not rely on any
  variable reaching the browser.
- **The game page.** The suite serves the kit's reference game build,
  generalized to any `steps` configuration, by a route at the one shared game
  origin, for both Coin Flip and Cash or Crash `[3,3,4]`.
- **Hermetic blocks lifted only for allowed hosts**; the secret scan stays on;
  the mode refuses a production environment document, and a `local` one unless
  the preview origin is loopback.
- **Layout.** `e2e/tests/preview/` holds only the preview specs (the fake
  projects ignore it by an anchored regular expression); `preview-support/`
  holds the modules the specs share and no harness module imports it;
  `preview-guard/` holds the hermetic tests of the support code, which run on
  every change.
- **Randomness and timing.** One per-test random action key from Node, never the
  public vector key. A per-test timeout of 2 minutes, a run timeout of 15
  minutes, no injected clock, no retries.
- **T-12** is the cash-out only against the stack; the last-surviving-move half
  runs in the fake projects.
- **Pin.** The runner hands the stack and the project the same commit pin; the
  hashed-asset comparison is best-effort and a mismatch does not fail the run.
  The pin and bump recipe is in the runbook.

## Open questions

- **Q11: release artifacts.** Once a release exists, the stack could serve the
  released Wrapper tar by digest with the suite commit-pinned (the recommended
  direction), or the suite could also be released (its own ADR), or neither.
