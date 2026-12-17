# Specs

Current behavior and contracts: the source of truth. Implementation follows a
spec, and a behavior change updates its spec in the same pull request
([ADR-002](../decisions/ADR-002-spec-driven-development.md)).

## Conventions

- One file per contract, named for the concern (`wrapper.md`, not `notes.md`).
  Start from [the spec template](../.ai/templates/spec.md): purpose, scope,
  boundary, contract, errors, security, observability, references.
- A long section of a spec's contract lives in its own file, in a directory
  named for the spec and named for the section's heading
  (`wrapper/rendering-from-the-snapshot.md`). The spec keeps the section's
  heading, so its anchor still resolves, with a one-paragraph summary and a
  relative link to the file. The file opens with its title and a link back to
  the spec; its text is part of the spec, under the same rules.
- A spec describes accepted behavior, not wishes; proposals live in
  [`rfcs/`](../rfcs/). Unknowns are `<!-- TODO -->` markers, never invented.
- Contracts owned by the backend (the Play API at `/play/v1`, the Snapshot
  schema bundle, the signed-action specification, the signing vectors, the
  key-delegation contract `key-delegation/v1`) are referred to by name. The Play
  API document, the Snapshot schema bundle, the signing vectors, the public
  vector bundle of the SuperEngine fairness kernel, and `key-delegation/v1`'s
  notices and their vectors are used as copies pinned in a lock file; the
  signed-action specification is not copied, and its vectors are. They are not
  redefined here, and no private source is linked.
- Public: no secrets, internal hostnames, or personal data.

## Index

- [`client-kit.md`](./client-kit.md) — the repository, its packages, contract
  copies, supply chain, tests and CI.
- [`wrapper.md`](./wrapper.md) — the Wrapper's behavior: sessions, key custody,
  the transcript, checks, the UI.
- [`verify-page.md`](./verify-page.md) — the verify page: a round id in, the
  round recomputed in the browser (specified; only the fairness kernel's
  derivations of checks 5 and 7 are built).
- [`signing-page.md`](./signing-page.md) — the wallet signing page: the one page
  that talks to a browser wallet, on its own origin, opened by the Wrapper as a
  popup (RFC-006, ADR-012).

## Table of contents

Every section of every spec, in order. A section in its own file links to that
file; the others link to their heading in the spec. Keep this list in step with
the specs' headings.

### [Client kit](./client-kit.md)

- [Purpose](./client-kit.md#purpose) · [Scope](./client-kit.md#scope) ·
  [Boundary](./client-kit.md#boundary)
- [Contract](./client-kit.md#contract)
  - [Repository layout](./client-kit.md#repository-layout) — the directory tree
    and each workspace's scripts
  - [Packages](./client-kit/packages.md) — the package table, the README rules,
    the dependency direction, the lint, code-style, and CSS rules
  - [The `contracts` package](./client-kit/the-contracts-package.md) — data
    only, the two entry points, the source layout, keeping vectors out of
    bundles and tarballs
  - [The `snapshot` package](./client-kit/the-snapshot-package.md) — validators,
    the keyword profile, narrowing, amounts
  - [The `play-client` request layer](./client-kit/the-play-client-request-layer.md)
    — request options, errors, retry classes, the token schedule, and
    [the operations](./client-kit/the-play-client-request-layer.md#operations)
  - [The `shell` package](./client-kit/the-shell-package.md) — redaction, the
    logger, key custody, the signer lock, the transcript state, the player-seed
    rule set
  - [The cryptography](./client-kit/the-cryptography.md) — EIP-712 types, keys,
    `SigningError`, the transcript helper, the vectors
  - [How the kit gets its contracts](./client-kit/how-the-kit-gets-its-contracts.md)
    — vendoring, the lock file, verification, drift
  - [The contracts drift job](./client-kit/the-contracts-drift-job.md) — the
    scheduled comparison of the lock with what each environment serves
  - [Versioning and compatibility](./client-kit.md#versioning-and-compatibility)
  - [Supply chain](./client-kit/supply-chain.md) — install policy, the
    dependency allow-list, provenance, the reproducible build
  - [How the Wrapper reaches the SuperEngine origin](./client-kit.md#how-the-wrapper-reaches-the-superengine-origin)
  - [Never in the public repository](./client-kit.md#never-in-the-public-repository)
  - [The reference game](./client-kit/the-reference-game.md) — the type-only
    controller subpath, the game's message checks, Coin Flip
  - [Testing and CI](./client-kit/testing-and-ci.md) — test levels, CI jobs, and
    [task orchestration and caching](./client-kit/testing-and-ci.md#task-orchestration-and-caching)
  - [Environment configuration](./client-kit.md#environment-configuration)
  - [Bootstrap](./client-kit.md#bootstrap)
- [Errors and edge cases](./client-kit.md#errors-and-edge-cases) ·
  [Security](./client-kit.md#security) ·
  [Observability](./client-kit.md#observability) ·
  [Open items](./client-kit.md#open-items) ·
  [References](./client-kit.md#references)

### [Wrapper](./wrapper.md)

- [Purpose](./wrapper.md#purpose) · [Scope](./wrapper.md#scope) ·
  [Boundary](./wrapper.md#boundary)
- [Contract](./wrapper.md#contract)
  - [Vocabulary](./wrapper.md#vocabulary)
  - [Requirements and traceability](./wrapper.md#requirements-and-traceability)
    — the product requirements and acceptance criteria, mapped to W- and T-
    numbers
  - [Session open and the play token](./wrapper/session-open-and-the-play-token.md)
    — W-1 to W-8
  - [The action key and what may be stored](./wrapper/the-action-key-and-what-may-be-stored.md)
    — W-9 to W-13 (with a wallet's delegation to the key)
  - [Two tabs](./wrapper.md#two-tabs) — W-14
  - [The transcript](./wrapper.md#the-transcript) — W-15 to W-19
  - [Signing start, move, cash-out, and cancel](./wrapper/signing-start-move-cash-out-and-cancel.md)
    — W-20 to W-27 (W-25, W-26, W-26a, W-26b withdrawn)
  - [Rendering from the Snapshot](./wrapper/rendering-from-the-snapshot.md) —
    W-28 to W-36
  - [The game iframe and the controller boundary](./wrapper/the-game-iframe-and-the-controller-boundary.md)
    — W-37 to W-40
  - [Book playback](./wrapper/book-playback.md) — W-50 to W-56 (#146, decided
    2026-10-28): a book round's base-mode playback, nothing signed, its checks,
    the RTP
  - [The signed start](./wrapper/the-signed-start.md) — W-75 to W-90 and W-97 to
    W-99 (RFC-008, RFC-009; ADR-015): the `player-seed` rule set for every game
    (W-82 to W-90; the `block` rule set's W-76 to W-80 and W-97 are withdrawn;
    W-75 pins the draw registry domain): the seed before the bet, the commitment
    check, the evidence store, the start and its resend, the reveal check, the
    failed-round state, the session-ended page, the new-launch resend, the
    verify link's evidence, and the round rules
  - [Overlapping book rounds](./wrapper/overlapping-book-rounds.md) — W-100
    (RFC-011, ADR-018): the `overlap` capability and the `rounds` message,
    manual bets beside the rounds in flight, results in bet order
  - [The game-owned HUD](./wrapper/the-game-owned-hud.md) — W-104 to W-112
    (RFC-013, accepted 2026-12-17; ADR-022 to ADR-026): the grant from the
    redeem answer in two phases, the commands and their checks, check then
    consume, what a granted game is sent, the armed-stake chip and the menu, a
    granted game's frame input, the SDK version gate, autoplay asked by the
    game, free bets
  - [The single screen](./wrapper/the-single-screen.md) — W-57 to W-61, W-74,
    and W-101 (RFC-004, decided 2026-10-30; RFC-005's control bar, version 2,
    decided 2026-11-30; ADR-019): the stage over one control bar, every state's
    place in it, the height and the floating bar, when the frame takes input,
    the round receipt (W-59), the result held while the game reveals it (W-101),
    autoplay (W-61), the free-bet picker (W-74)
  - [Error and degraded states](./wrapper.md#error-and-degraded-states) — W-41
    to W-44
  - [Accessibility](./wrapper.md#accessibility) — W-45 to W-48
  - [Operator embedding](./wrapper/operator-embedding.md) — W-49 to W-49h: the
    framing check, the `se.operator/1` handshake, `resize`, the lobby and
    deposit navigations, the embedding page's opener policy (W-49g), the
    embedding iframe's `allow` attribute (W-49h), the operator guidance, and
    T-9a's test plan
  - [The wallet delegation](./wrapper/the-wallet-delegation.md) — W-62 to W-73
    (#220, RFC-006, accepted 2026-11-20): the opt-in and production's gating,
    the notice, the menu entry and the consent dialog, the signing window,
    `se.delegation/1`, the states, every start carrying it, a refused delegated
    start, and the delegation check
  - [The consent look](./wrapper/the-consent-look.md) — W-91 to W-96 (#256; the
    consent dialog and the menu's wallet entry)
  - [Configuration](./wrapper.md#configuration)
- [Errors and edge cases](./wrapper.md#errors-and-edge-cases) ·
  [Security](./wrapper.md#security) ·
  [Observability](./wrapper.md#observability) ·
  [Test plan](./wrapper.md#test-plan) (T-1 to T-69) ·
  [What this spec does not own](./wrapper.md#what-this-spec-does-not-own) ·
  [Decided questions](./wrapper.md#decided-questions) (OQ-1 to OQ-24) ·
  [References](./wrapper.md#references)

### [Verify page](./verify-page.md)

- [Purpose](./verify-page.md#purpose) · [Scope](./verify-page.md#scope) ·
  [Boundary](./verify-page.md#boundary)
- [Contract](./verify-page.md#contract)
  - [Vocabulary](./verify-page.md#vocabulary)
  - [The URL and where the page is served](./verify-page.md#the-url-and-where-the-page-is-served-v-1-v-2)
    — V-1, V-2
  - [Configuration](./verify-page.md#configuration-v-3) — V-3
  - [The page's states](./verify-page.md#the-pages-states-v-4-to-v-11) — V-4 to
    V-11
  - [What the page recomputes](./verify-page.md#what-the-page-recomputes-v-12-v-13)
    — V-12, V-12a, V-13
  - [Book rounds](./verify-page.md#book-rounds-v-18-to-v-21) — V-18 to V-21
  - [The key delegation](./verify-page.md#the-key-delegation-v-22) — V-22, check
    9
  - [The signed actions](./verify-page/the-signed-actions.md) — V-23, check 10
    (#292; items 1 to 10 built, item 8 over the closing-rules sentence the
    document carries, item 10 over the engine's signed close statement; six
    decisions of 2026-11-30, two settled by the backend with its text vendored
    at the synced version, fifteen open questions)
  - [The look](./verify-page/the-look.md) — V-25 to V-35 (#256; specified from
    the design; built on 2026-12-04; eleven decisions of 2026-12-04, no open
    question)
  - [The player-seed rule set](./verify-page/the-player-seed-rule-set.md) — V-36
    to V-40 and D-11 (RFC-009; ADR-015): the link's evidence, the rule-set
    table, the checks of a `player-seed` round, the contract record, and the
    record endpoint's configuration
  - [What is built](./verify-page.md#what-is-built)
  - [Accessibility](./verify-page.md#accessibility-v-14) — V-14
  - [Build and release](./verify-page.md#build-and-release-v-15-to-v-17) — V-15
    to V-17
- [Errors and edge cases](./verify-page.md#errors-and-edge-cases) ·
  [Security](./verify-page.md#security) ·
  [Observability](./verify-page.md#observability) ·
  [Test plan](./verify-page.md#test-plan) (VT-1 to VT-25) ·
  [Decisions](./verify-page.md#decisions) (D-1 to D-11) ·
  [References](./verify-page.md#references)

### [Signing page](./signing-page.md)

- [Purpose](./signing-page.md#purpose) · [Scope](./signing-page.md#scope) ·
  [Boundary](./signing-page.md#boundary)
- [Vocabulary](./signing-page.md#vocabulary)
- [Contract](./signing-page.md#contract)
  - [The app and its origin](./signing-page.md#the-app-and-its-origin-sp-1-sp-2)
    — SP-1, SP-2
  - [Its configuration](./signing-page.md#its-configuration-sp-3) — SP-3
  - [The protocol, its side](./signing-page.md#the-protocol-its-side-sp-4-to-sp-6)
    — SP-4 to SP-6
  - [The notice it signs](./signing-page.md#the-notice-it-signs-sp-7) — SP-7
  - [The wallet](./signing-page.md#the-wallet-sp-8-sp-9) — SP-8, SP-9
  - [States and texts](./signing-page.md#states-and-texts-sp-10-sp-11) — SP-10,
    SP-11
  - [What it keeps, and its headers](./signing-page.md#what-it-keeps-and-its-headers-sp-12-sp-13)
    — SP-12, SP-13
  - [Build, release, and deploy](./signing-page.md#build-release-and-deploy-sp-14-sp-15)
    — SP-14, SP-15
  - [The look](./signing-page/the-look.md) — SP-16 to SP-23 (#256)
- [Errors and edge cases](./signing-page.md#errors-and-edge-cases) ·
  [Security](./signing-page.md#security) ·
  [Observability](./signing-page.md#observability) ·
  [Test plan](./signing-page.md#test-plan) ·
  [References](./signing-page.md#references)
