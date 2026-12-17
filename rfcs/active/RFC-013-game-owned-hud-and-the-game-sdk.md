# RFC-013 — A game-owned HUD and the TypeScript game SDK

- Status: draft (proposed 2026-12-17; decisions 1 to 38 taken by the human on
  2026-12-17; decisions 39 to 56, the correction of decision 16, and decisions
  57 to 78 (from the reviews of 2026-12-17) chosen under the human's delegation
  on 2026-12-17, to be confirmed in review; decisions 79 to 87 (the SDK version
  gate, ADR-026) taken by the human on 2026-12-17, replacing decision 34's
  update notice and the floor of decision 48; decisions 88 to 96 (the pull
  request's review threads) chosen under the human's delegation on 2026-12-17,
  to be confirmed in review; human decisions the review challenged are listed
  under "Challenged in review (2026-12-17)" and stand until the human confirms;
  all recorded below; not yet accepted)
- Author: se-client-kit maintainers
- Created: 2026-12-17
- Relates to: W-37 and W-38 of
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  (`se.controller/1`, its closed schema, the Snapshot allow-list, the hold);
  W-23 (the pick checks); W-31 (the stepper's stakes); W-57 (the bar and the
  menu), W-58 (when the frame takes input), W-59 (the receipt), W-61 (autoplay),
  W-74 (the free-bet picker), and W-101 (the reveal hold in the bar) of
  [the single screen](../../specs/wrapper/the-single-screen.md); W-102 (demo) of
  [the Wrapper](../../specs/wrapper.md);
  [the reference game](../../specs/client-kit/the-reference-game.md) ("Split
  later"); [the packages](../../specs/client-kit/packages.md);
  [ADR-001](../../decisions/ADR-001-toolchain-and-signing.md) (the allow-list),
  [ADR-005](../../decisions/ADR-005-release-attestation-and-artifact-upload.md)
  (provenance),
  [ADR-014](../../decisions/ADR-014-controller-capabilities-and-layout.md),
  whose pattern it follows, and ADR-017 to ADR-020 (`turbo`, `overlap`,
  `reveal`, `sound`); [RFC-010](./RFC-010-play-controls-part-2.md),
  [RFC-011](../archived/RFC-011-overlapping-book-rounds.md), and
  [RFC-012](./RFC-012-sound.md), on which it builds as they stand;
  [ADR-022](../../decisions/ADR-022-amounts-to-a-granted-game.md),
  [ADR-023](../../decisions/ADR-023-the-hud-grant-in-the-redeem-answer.md),
  [ADR-024](../../decisions/ADR-024-the-game-sdk-package.md),
  [ADR-025](../../decisions/ADR-025-game-sdk-docs-and-examples.md), and
  [ADR-026](../../decisions/ADR-026-the-game-sdk-version-gate.md) (all
  proposed), which record its hard-to-reverse choices
- Amends, once accepted: W-38 (the capability list, the message table, the
  message rules, and what of the session reaches a granted game), W-57 (the bar
  hidden for a granted game; the menu's new items), W-58 (when a granted game's
  frame takes input), W-61 (autoplay asked by the game), W-74 (the free-bet
  picker moves to the menu for a granted game), the reference game's spec (its
  run-time dependency and its custom-HUD mode), the packages' spec and
  AGENTS.md's architecture rules (a new leaf package), and the e2e suite (the
  playground and the walkthrough). Also amended: W-38's "plain `hello`, once"
  (the fallback comes in tiers: the same `hello` minus `controls` and every
  capability no released Wrapper knows, then a plain `hello`, decisions 66 and
  89); W-38's "when the `hello` arrives, the latest Snapshot is sent" and
  [ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md)'s
  message order (a granted game gets `controls` and `money` first, section B);
  W-49f's states now also gate a game's `navigate` (decision 61); the single
  screen's "Game not compatible" row (bar empty, no cash-out) for a granted game
  whose bridge closes with a round open, and the "This game needs an update"
  cover with a round open: the menu's "Cash out" stays (decisions 62, 94); and
  [ADR-001](../../decisions/ADR-001-toolchain-and-signing.md)'s package naming
  rule (`@intraverse/se-client-<name>`) and the packages spec's README install
  line (`pnpm add @intraverse/se-client-<name>`), which the SDK's name departs
  from (decision 25,
  [ADR-024](../../decisions/ADR-024-the-game-sdk-package.md)); and the Wrapper's
  [configuration](../../specs/wrapper.md#configuration), which gains the SDK
  version gate's policy floor and blocked versions beside `gameOrigins`
  (decision 79, [ADR-026](../../decisions/ADR-026-the-game-sdk-version-gate.md))

## Summary

A game studio may ask for its own HUD: its own stake control, bet button,
cash-out, autoplay settings, and balance, in its own art, with the Wrapper's
control bar switched off. The backend grants it per game in the
`sessions:redeem` answer. A granted game sends **intents** over
`se.controller/1` (a new `controls` capability and new messages); the Wrapper
checks each intent, applies the shell's own use cases, and answers. The Wrapper
keeps every part that fairness, evidence, and errors need: the receipt and its
check, the burger menu, the demo badge, every blocking cover, and its own
autoplay dialog. A public TypeScript package, `@intraverse/se-game-sdk-ts`,
holds the protocol's types and a game-side client, with docs, a playground, and
examples in PixiJS, Phaser, React, and plain TypeScript.

## Problem

Today the Wrapper owns every control (W-57). A game's frame is inert outside an
`active`, checked round (W-58); a book game never takes input; a game learns no
amount at all (W-38's allow-list carries none). A studio cannot ship its own
stake picker, bet button, or balance: it would have nothing to show and no way
to ask. Studios that brought games from other hosts already have that HUD and
art, and the bar sits over it.

## Motivation

- **Studios want their own look.** A HUD in the game's art is a large part of
  what makes the game theirs; the bar makes every game look alike.
- **Security first.** Studios are third parties (decision 1). Handing them the
  bet button must not let a game, or whoever compromised its origin, bet without
  the player, change a stake, hide a cash-out, or pass itself off as the
  Wrapper. The existing invariants hold: the key and the play token never cross
  the boundary; only the shell builds and signs; the game sends intents, never
  actions; every intent is re-checked by the shell's use cases.
- **Developer experience is half the work.** A protocol nobody can use safely is
  no gain. The SDK, its public docs, a local playground, and examples come with
  the feature, not after it (decisions 27 to 36).

## Decisions

Decisions 1 to 38 were taken by the human on 2026-12-17, in a structured
question and answer on a draft of this proposal. Decisions 39 to 56, and the
correction of decision 16, were chosen on 2026-12-17 under the human's
delegation ("choose the best options on your own"), each the draft's recommended
option unless it says otherwise; decisions 57 to 70, and the amendments to
decisions 41, 42, 43, and 46, answer the first review of 2026-12-17, and
decisions 71 to 76, and the amendments to decisions 47, 57, 58, and 69, the
second; decisions 77 and 78, and the amendments to decisions 57 and 71 and to
section G's reading of decision 19, the pull request's review, all under the
same delegation. All of these are to be confirmed by the human in review. Where
the review challenged a human decision, the decision stands and the challenge is
listed under "Challenged in review (2026-12-17)". Decisions 79 to 87, the SDK
version gate, were taken by the human on 2026-12-17 in a second structured
question and answer; they replace decision 34's update notice and the floor of
decision 48. Decisions 88 to 96 answer the pull request's review threads, under
the same delegation, to be confirmed by the human in review. How each lands in
the specs is the proposed solution below.

1. **Users and trust.** The HUD is for third-party studios, and the kit treats
   them as hostile code: it stays safe if a studio, or an attacker who
   compromised a studio's origin, is malicious.
2. **Game kinds.** Both `steps` and `book` (playback) games, overlapping book
   rounds included.
3. **Who grants the HUD.** The backend, in the `sessions:redeem` answer, as it
   does `gameOrigin`; the backend approves each game; the operator cannot set
   it. This is a Play API contract change the backend owns: this RFC proposes it
   by contract name only, and the kit's side is blocked until the vendored
   document carries it. A game that asks in its `hello` without a grant gets
   nothing.
4. **The hide.** The whole bar is hidden for a granted game. What stays the
   Wrapper's, and cannot be hidden or covered: the receipt or verify button with
   its check state (checking, checked, and the rest), the burger menu,
   everything fairness, the checks, and evidence need, and every error cover.
   The game cannot paint over the Wrapper's document; it can only fake a copy
   inside its own frame (a residual risk, stated in the threat model).
5. **Status toasts.** The game picks one mode when it asks for the grant:
   **game-rendered** (the Wrapper sends typed status events, such as preparing,
   settling, move not confirmed, offline, and the game draws them) or
   **wrapper-rendered** (the Wrapper keeps its own toasts over the frame). The
   game can never send text for the Wrapper to show.
6. **Blocking covers** (verification failed, out of sync, Snapshot rejected,
   session ended, changed, or lapsed, other tab, round cannot be played here,
   game not compatible, the check scrim) are always the Wrapper's; only
   non-blocking statuses go to the game.
7. **Balance.** The game shows it from values the Wrapper sends; the burger menu
   also shows the true balance.
8. **Cash-out safety net.** A "Cash out" item in the burger menu while a
   cash-out is open.
9. **Bet consent, in layers.** (a) `setStake` arms a stake; (b) `start` must
   echo the armed stake exactly, else it is rejected as `stale`; (c) the Wrapper
   requires transient user activation at the moment it accepts the game's
   `start`; (d) one start in flight, and a minimum gap between starts; (e) the
   stake must be on the allowed ladder and at most the balance, re-checked by
   the shell. What (c) proves, and its browser support, are stated plainly in
   the threat model.
10. **Stake source.** The same source the bar's stepper uses today (W-31); the
    Wrapper sends the allowed stakes and accepts only those.
11. **Money to a granted game.** Balance, the allowed stakes, the armed stake,
    the payout, and `bankedAmount` reach a granted game (an ADR reversing part
    of W-38, for granted games only: ADR-022). Never a JavaScript `number`.
12. **Amount format.** Each amount is sent both as base units (a decimal string,
    with its unit and decimals) and as the Wrapper's `formatted` text.
13. **Free bets.** Not offered through the HUD in v1. While a free-bet grant is
    on offer, the player picks it in the Wrapper's menu, and the game's `start`
    spends it as the armed stake.
14. **Frame input (W-58)** for a granted game: live in every state **except**
    the blocking covers, the check scrim, a failed or out-of-sync round, an
    unconfirmed move, and a cash-out in flight.
15. **Autoplay** is in v1, configured by the game: the game sends an autoplay
    request (count, stops, limits); the Wrapper runs it under the server's
    policy (W-61) and shows its own dialog over the frame with the rounds, the
    stake, the stops, and the loss limit (`requireLossLimit` from the policy
    decides whether one is required); the run starts only from the Wrapper's
    button; stop stays in the Wrapper's menu.
16. **Turbo and sound.** The game owns both in its own HUD, with no protocol
    message; for a granted game the menu's Sound switch (RFC-012) is hidden and
    the game owns sound entirely. (Corrected under the human's delegation,
    2026-12-17, to be confirmed in review, decision 52: the draft said "the
    Wrapper's own sound is off", but the Wrapper makes no sound of its own.)
17. **Lobby and deposit** stay in the menu; the game may also ask
    `navigate: "lobby" | "deposit"`, with no URL; the Wrapper uses its own URLs.
18. **Demo.** A Wrapper-owned demo badge the game cannot hide, and `mode` sent
    to a granted game for its own badge.
19. **Reveal.** A granted game must declare `reveal` and send `revealed`; the 10
    s cap stays (ADR-019).
20. **The minimum gap between game-sent starts** is the server's autoplay
    `minIntervalMs` when the Snapshot carries one, else a fixed floor of 500 ms.
21. **Outside a round**, the earlier-round note (W-40a), the session-ended page
    with its evidence (W-89), wallet delegation and consent (the signing page),
    and the receipt popover all stay the Wrapper's, unchanged, and the game is
    not told of them.
22. **Accessibility** of the game's HUD is the studio's responsibility; the SDK
    docs carry a checklist (labels, keyboard, focus, target size, reduced
    motion); the Wrapper's own parts still pass `pnpm check:a11y`.
23. **Protocol.** Stay on `se.controller/1` with a new `controls` capability and
    new messages (ADR-014's pattern, compatible one way). The grant's answer is
    one `controls` message: granted or not, with the stakes, the money, the
    toast mode, and the SDK version gate's answer (decision 86).
24. **Package shape.** One new public leaf package with no kit dependency. The
    protocol's types move into it from `shell`'s `./controller` subpath (the
    reference game's "split later"); `shell` imports them as types only. It
    holds the game-side client. The Wrapper's parser of game messages stays in
    `shell`, as the security gate. The dependency direction in AGENTS.md's
    architecture rules, the packages' spec, and the lint rules change with it
    (in this RFC's plan; the RFC edits no code).
25. **Name:** `@intraverse/se-game-sdk-ts`. The `-ts` suffix leaves room for
    SDKs in other languages or engines, all speaking `se.controller/1`; the
    protocol document is the shared contract, this package one implementation.
26. **Distribution.** No runtime dependencies; tree-shakeable ESM and `.d.ts` on
    npm with provenance (ADR-005); no CDN or UMD build.
27. **API style.** `const sdk = await connect({ capabilities, debug? })`;
    commands return promises that settle on the Wrapper's answer: `setStake`,
    `start`, `cashOut`, `pick`, `revealed`, `autoplay`, `navigate`; a refusal
    rejects with a typed error whose reason is from a closed list; typed
    subscriptions, `sdk.on("snapshot" | "money" | "status" | "layout" | …)`,
    return an unsubscribe. No framework adapters in v1. Commands carry a
    correlation `id`, and the Wrapper answers each one (designed in section B).
28. **Docs** live in this repository: the package README is a five-minute quick
    start; `docs/game-sdk/` holds the guides (concepts, the HUD lifecycle, the
    security model and threats, "what we enforce, what you must do", money
    rules, autoplay, fallback, the accessibility checklist, the certification
    checklist, troubleshooting). Plain Markdown on GitHub; no docs-site tooling
    in v1.
29. **API reference.** Thorough TSDoc on every export, and a hand-written
    reference page that CI checks against the exports. No TypeDoc.
30. **Examples.** `examples/vanilla-ts` (a minimal HUD, about 150 lines, Vite);
    the reference game moved onto the SDK, with a custom-HUD mode the e2e suite
    drives; and examples in PixiJS, Phaser, and React. They live under
    `examples/` as private workspace apps, never published; an ADR adds
    `pixi.js`, `phaser`, `react`, and `react-dom` to the allow-list as
    example-only development dependencies, lifecycle scripts off; CI builds each
    example and runs one e2e smoke per example (grant, stake, bet) in the
    playground. The reference game's rule "depends on no package at run time"
    becomes "only the SDK".
31. **Local dev loop: the SDK playground.** A development Wrapper with the
    in-repo fake Play API that a studio points at its own `localhost` game URL;
    a panel shows every message both ways; it can force states (grant refused,
    offline, verification failed, reveal timeout) and step a round. Serve-only,
    never shipped, like `pnpm dev:design`.
32. **Testing helpers.** A `/testing` subpath with a fake parent Wrapper for
    studios' unit tests (Vitest or Jest), kept out of production bundles by a
    build-output check (like `contracts`' test-only entry).
33. **Errors during development.** `debug: true` on `connect` logs every message
    both ways and explains each refusal (for example, "start rejected: stake
    2.00 is not the armed stake 1.00; call setStake first"); off by default;
    every rejection reason has a documented code with a docs anchor.
34. **Versioning.** Semver; a published compatibility table (which Wrapper
    releases support which SDK features); a changesets changelog; a migration
    guide per major. The SDK detects an older Wrapper (no `controls` answer
    before its timeout) and falls back. The SDK never contacts npm or any other
    origin. Its update notice is replaced by decision 83, the human's,
    2026-12-17, and the version field of the `controls` answer by decision 86,
    the human's, 2026-12-17.
35. **Fallback.** A game not granted (or on an older Wrapper) gets the normal
    bar; the SDK reports "controls not granted"; every SDK game must support
    that mode (hide its HUD, play as an ordinary game).
36. **Onboarding target.** A studio developer gets from `npm i` to a bet placed
    with their own button in the playground in 30 minutes or less, measured by a
    written walkthrough that CI runs as an e2e test.
37. **RFC-010, RFC-011, RFC-012.** RFC-013 builds on them as they stand
    (`turbo`, `overlap`, `reveal`, `sound`) and states how each behaves for a
    granted game (section G).
38. **Priority.** Top priority: built as soon as this RFC is accepted, in
    PR-sized slices (section J).

Decisions 39 to 56 below were chosen under the human's delegation on 2026-12-17
and are to be confirmed in review. Decisions 39 to 51 answer the draft's open
questions Q1 to Q13 in order; 52 to 56 settle the conflicts and additions the
draft flagged.

39. **The grant's place in the redeem answer** (was Q1). An optional object
    beside `gameOrigin` in the `sessions:redeem` answer; absent means no grant.
    Whether it also names the allowed toast modes is the backend's call; the SDK
    floor is the Wrapper's (decision 79). Its contract name and shape stay open
    (Unresolved questions); the kit's side is blocked on them (decision 3).
40. **The answer to each command** (was Q2). A generic `ok` or `reject` with the
    command's `id` for every command; the state follows in `snapshot` and
    `money`. No typed answer per command.
41. **An engine that does not propagate activation** from a cross-origin frame
    (was Q3). Propagation cannot be feature-detected at run time, so the rule
    is: no grant where `navigator.userActivation` is missing, and no grant on an
    engine outside the list the slice-0 e2e matrix (Chromium, Firefox, WebKit)
    proves (decision 69; amended in review); the game falls back to the bar. A
    start is never accepted without activation.
42. **Activation on other commands** (was Q4). Required for `cashout`,
    `navigate`, and (amended in review, decision 58) `autoplay`, which is also
    guarded by the Wrapper's own dialog; not for `stake`, `action` (a pick), or
    `revealed`.
43. **The rate bound** (was Q5). At most 20 game messages a second and 8 pending
    commands; the excess is ignored. After 5 seconds of sustained flooding over
    the bound, the bridge closes as "not compatible". The rate is counted before
    parsing, on every message from the frame's source (amended in review,
    decision 62).
44. **`inset`, `turbo`, and `sound` beside `controls`** (was Q6). They may be
    declared in the same `hello`, so one build serves the fallback. While
    granted, no `settings` and no `sound` is sent, and `layout` is
    `insetBottom: 0` (there is no bar); they take effect only when the grant is
    refused.
45. **`overlap` and the start rules** (was Q7). A granted `overlap` game may
    have up to `rounds.depth` starts in flight, each still meeting the minimum
    gap (decision 20) and activation.
46. **The playground's packaging** (was Q8; amended in review: the draft's
    `apps/game-sdk-playground` would have been an app-to-app edge, and the e2e
    fake Play API is Playwright route code). A serve-only entry inside
    `apps/wrapper`, like `apps/wrapper/dev/`: `pnpm dev:playground`, a Vite
    config that refuses a build, so nothing of it ships and no new app-to-app
    edge exists. Its fake Play API runs in the browser as a `fetch` stub, not as
    Playwright routes. For its rounds to pass the commitment checks (W-84) it
    needs the vectors of `contracts`' test-only entry, exactly as the design
    page does; whether a second serve-only entry may reach the test-only entry
    is **the human's decision**, not taken here (Unresolved questions;
    "Challenged in review").
47. **The walkthrough in CI** (was Q9). A Playwright project packs the SDK,
    scaffolds the walkthrough's game from the Markdown's code blocks in a
    temporary folder, installs the tarball, serves it, and places a bet in the
    playground; it fails past a time budget. It runs as its own CI job, not part
    of `pnpm check`. (Amended in review, decision 72: how it installs.)
48. **The SDK's identity in `hello`** (was Q10). `hello`'s `controls.sdk` is
    `{ name, version }`. An SDK in another language sends its own name and
    version under the same rule. Its floor (the Wrapper refusing the grant below
    the oldest version it supports) is replaced by decisions 79 and 80, the
    human's, 2026-12-17.
49. **How the SDK learns the parent origin** (was Q11; this **replaces** the
    draft's recommendation, which trusted the first parsing message and could be
    won by a stray frame). The SDK takes the parent origin from the frame URL's
    `parentOrigin` parameter (W-37). Where `location.ancestorOrigins` exists, it
    must equal `ancestorOrigins[0]`, else the SDK talks to nobody. Every message
    is accepted only when `event.source === window.parent` and
    `event.origin === parentOrigin`; the SDK posts only with
    `targetOrigin = parentOrigin`. The reference game does the same, except that
    it uses the report when the parameter is absent. (Amended in review,
    decision 88: an `ancestorOrigins[0]` of exactly `"null"` counts as no
    report, the reference game's rule; `parentOrigin` is required, a D choice
    stricter than the reference game.)
50. **Free bets later** (was Q12). Free bets stay in the Wrapper's menu
    (decision 13); a `freeBet` flag on `money` is added only when a studio asks.
51. **New status codes** (was Q13). A new code is a spec change, sent only to a
    game whose `controls.sdk` version knows it; both sides keep a closed schema.
    (Keyed by the SDK's name in review, decision 90.)
52. **No Wrapper sound** (conflict C1). The Wrapper makes no sound of its own;
    for a granted game the menu's Sound switch (RFC-012) is hidden and the game
    owns sound entirely. Decision 16 is reworded to say so.
53. **The free-bet picker** (conflict C2). W-74's picker moves into the menu for
    granted games only; unchanged for every other game.
54. **The `./controller` cutover** (conflict C3). Clean cutover: `shell`'s
    `./controller` type subpath is removed and every importer moves to the SDK's
    types; no re-export shim; `shell` takes a major changeset when this is
    built.
55. **Autoplay dialog and input** (addition). The frame is inert while the
    Wrapper's autoplay dialog is open.
56. **The reject list** (addition). The closed list of reject reasons gains
    `stale`, `no_activation`, `too_soon`, `not_on_ladder`, `insufficient`,
    `not_granted`, `not_now`, `cancelled`, and `failed`.

Decisions 57 to 70 below answer the first review of 2026-12-17, decisions 71 to
76 the second, and decisions 77 and 78 the pull request's review. They were
chosen under the human's delegation on 2026-12-17 and are to be confirmed in
review. These change or constrain a human decision, and each is listed under
"Challenged in review" for the human's confirmation: decision 52 rewrites H
decision 16 (the Wrapper has no sound of its own to turn off); decision 64
narrows H decision 15; decision 68 moves how H decision 36's target is measured;
decisions 71 and 77 space a granted game's starts by a whole idle activation
window, which overrides the gap of H decision 20 and the starts in flight of
decision 45, and through it H decision 2's overlapping rounds. No other changes
a human decision.

57. **Activation, hardened** (review finding 1; amended in review, decisions 71
    and 77). The Wrapper accepts a game's `start`, `cashout`, or `navigate` only
    when all hold: (a) `navigator.userActivation.isActive` in the Wrapper's
    document; (b) the game iframe is the Wrapper's `document.activeElement`; (c)
    no trusted `pointerdown` or `keydown` reached the Wrapper's own document
    within the engine's measured activation window, whatever the focus order (a
    game can take focus by script after a Wrapper press); (d) at most one such
    command per activation: after one is accepted, the next needs a fresh press,
    and the only fresh-press signal is decision 71's. Focus leaving and
    re-entering the frame proves nothing: the game can call `parent.focus()` and
    then `self.focus()`. Else `no_activation`. With `overlap`, each start needs
    its own activation. What the Wrapper can observe cross-origin: its own
    `document.activeElement` and `focus`/`blur` on its window, trusted events in
    its own document, and `navigator.userActivation.isActive` and
    `hasBeenActive`. What it cannot: any event inside the frame, the time of the
    press, and a second press inside a frame that keeps focus while the first
    activation is still live (`isActive` stays true), and whether focus moved by
    a press or by script. So (d) is strict: a second command within one
    activation window, whatever the focus does, is answered `no_activation` (the
    menu's own controls are unaffected). Whether (d) can be observed reliably in
    each engine, or needs another fresh-press signal, is a gate of the slice-0
    proof (decision 69); an engine where it cannot gets no grant.
58. **The autoplay dialog resists clickjacking** (finding 2; amends decision 42;
    amended in review, decision 73). `autoplay` needs activation (decision 57's
    (a) to (c)); the dialog's Start ignores input under decision 73's guard;
    focus starts on Cancel; at most one dialog request per 10 s, else
    `too_soon`; `not_now` while a dialog or a run is open. The game's values are
    suggestions the player confirms: a loss limit is never preselected above the
    dialog's own default.
59. **What needs the grant** (finding 3). Only the new messages `stake`,
    `start`, `cashout`, `autoplay`, and `navigate` need a granted game; `action`
    stays as W-38 defines it for every game, and `hello` and `revealed` as
    today.
60. **`not_granted`** (finding 4). One of decision 59's messages from a game
    without a grant, if it is a well-formed envelope with a valid `id`, is
    answered `reject` with `not_granted`; anything else is ignored, as W-38
    says.
61. **`navigate` and W-49f** (finding 5). `navigate` is honoured only in the
    states [W-49f](../../specs/wrapper/operator-embedding.md) allows for the
    menu's lobby and deposit (never while a start or cash-out is in flight,
    during an autoplay run, or in `starting`, `active`, or `resolving`), and
    `deposit` never in demo; else `not_now`.
62. **Floods and the close** (finding 9). The rate of decision 43 is counted
    before parsing, on every message from the frame's source. After the bridge
    closes on a flood, or for any other incompatibility, an open round stays
    cash-out-able from the Wrapper: the menu's "Cash out" stays, and the cover
    says the game was closed.
63. **One `id` rule** (finding 15). `id` is 1 to 64 characters from
    `[A-Za-z0-9_-]`, W-38's rule for `action`, for every command.
64. **`autoplay`'s fields and the run** (finding 16). `rounds` is one of the
    policy's `counts`; `lossLimit` and `winLimit` are amounts' base-unit strings
    (section B); `stopOnWin` is a boolean. A steps game, or a session whose
    policy has autoplay off, gets `not_now` (until RFC-010's steps autoplay
    lands). `start`, `stake`, and `autoplay` during a Wrapper run get `not_now`.
65. **`controls` without `reveal`** (finding 18). A `hello` declaring `controls`
    but not `reveal` is answered `controls` with `granted: false`.
66. **The fallback `hello`** (finding 19). On an older Wrapper, the SDK's
    fallback is the same `hello` minus `controls` (so `inset`, `turbo`, and the
    rest stay), amending W-38's "plain `hello`, once". (Amended in review,
    decision 89: the fallback comes in tiers.)
67. **`controls.sdk` is advisory** (finding 22). The game declares it, so a
    hostile game can claim any version: the SDK version gate (decisions 79
    to 86) and the status gating of decision 51 help honest studios and are not
    security.
68. **The walkthrough's time budget** (finding 27). The scripted CI run must
    finish in under 5 minutes; the 30-minute human target is checked by a person
    following the walkthrough before each SDK minor release.
69. **Slice 0: the activation proof** (finding 30; amended in review, decision
    76). The cross-engine activation e2e proof (propagation, decision 57's
    observability, each engine's window) is slice 0, before any other slice;
    decision 38's priority holds for the rest.
70. **The example dependencies** (finding 26). Exact pinned versions in
    ADR-001's version table when added, and their lifecycle scripts denied
    through `allowBuilds` in `pnpm-workspace.yaml`, as ADR-001 does today.

Decisions 71 to 76 answer the second review of 2026-12-17 (its items C1 to C7
and O1 to O9).

71. **The only fresh-press signal** (C2; amended in review, decision 77). After
    an accepted `start`, `cashout`, or `navigate`, the Wrapper polls
    `navigator.userActivation.isActive` on a timer driven by the injected clock;
    the next such command is accepted only once the Wrapper has seen
    `isActive === false` since the last accepted one and decision 57's (a) to
    (c) hold again. So one command per activation window, at most; focus
    re-entry is not a signal.
72. **The walkthrough's install** (C3; amends decision 47). The walkthrough job
    installs with the repository's pnpm under its policy: lifecycle scripts
    denied through `allowBuilds` (`strictDepBuilds` on), the minimum release
    age, and the walkthrough's dependencies pinned to exact versions. It
    installs offline from the workspace store where it can (the SDK tarball and
    the dependencies the workspace already holds); any package it fetches is
    named, with its network use stated, as `contracts:drift`'s job states its
    own (its own CI job, not part of `pnpm check`). Never `npm i`: where the
    walkthrough's text says `npm i` (decision 36), CI substitutes the
    repository's pnpm. The scaffold is a temporary workspace member, so
    `pnpm-workspace.yaml`'s policy applies to it, and the walkthrough uses only
    packages ADR-001 allows everywhere (not decision 70's example-only ones).
73. **The autoplay dialog's guard** (C7; amends decision 58). Start ignores any
    press whose `pointerdown` began before the guard ends, and every press
    inside the dialog restarts the 1 s guard: only a press after a 1 s pause
    counts. A fast tapper on the game's art never lands on Start.
74. **Autoplay and an armed free bet** (O5). `autoplay` gets `not_now` while a
    free bet is armed in the menu (as W-61 turns autoplay off while W-74's
    free-bet switch is on). Once the player picks a free bet, `money.armed`
    holds the grant's stake (the free bet's stake), and the game's `start` must
    echo it; that is the behaviour challenged under decision 13.
75. **The playground's frame allow-list** (O6). The playground frames a studio's
    `localhost` URL from its own dev-only frame and CSP allow-list, in its
    serve-only Vite config; the production Wrapper's allow-list is unchanged.
76. **Slice 0's reach** (O2, C2; amends decision 69). Slice 0 also runs with
    touch emulation and on a real iOS Safari 18 device (Playwright's WebKit is
    not iOS Safari; RFC-012 names Safari 18 and iOS 18), tests that a tap moves
    `document.activeElement` to the frame, and tests the scripted
    `parent.focus()`/`self.focus()` attack and the stolen-focus order (a Wrapper
    press, then the game taking focus by script), both answered `no_activation`.

Decisions 77 and 78 answer the pull request's review of 2026-12-17.

77. **What decision 71 costs, and which commands it counts** (amends decisions
    57 and 71). `isActive` turns false only once a whole activation window
    passed with no press anywhere in the page: every press renews it. So under
    decision 71, two game `start`s are at least one idle window apart (about 5 s
    in Chromium, other engines measured in slice 0) counted from the player's
    last press, whatever decision 20's gap says; a granted `overlap` game gets
    one start per idle window, not `rounds.depth` in flight (decision 45); and a
    player who keeps pressing never frees the next `start`. The count applies to
    `start` and `navigate` only. `cashout` still needs decision 57's (a) to (c)
    but is not counted: a cash-out only settles a round already at stake, and a
    script can already end a round early through picks, so a player who keeps
    tapping can always cash out with the game's own button. Slice 0 also looks
    for a fresh-press signal that does not need the player to stop, so that
    decisions 20 and 45 hold as the human decided wherever one works: the
    Wrapper consuming the activation itself, after it has checked decision 57's
    (a) to (c) and accepted a `start`, through an activation-consuming API with
    no visible effect, if any exists. A capability-delegating `postMessage`
    (WICG Capability Delegation) cannot serve: it consumes the sender's
    activation across the frame tree inside the send, so the Wrapper's handler
    reads `isActive === false` and decision 57 (a) refuses the very `start` it
    carries; it also names only `payment`, `fullscreen`, or `display-capture`,
    and the receiver cannot tell a delegated message apart. Not verified here;
    slice 0 tests it. An engine with such a signal counts one `start` per press
    and keeps the gap of decision 20 and the depth of decision 45; an engine
    without one keeps the idle-window rule. Listed under "Challenged in review".
78. **The reveal hold and the Wrapper's checks** (corrects section G's earlier
    reading, a D choice). For a granted game the reveal hold (ADR-019, W-101)
    does not apply to the menu's balance or to the receipt's result: the bar the
    hold was made for is hidden, and the menu and the receipt open only on the
    player's own press, so a player who opens them chooses to see the result
    before the game shows it. The hold still paces autoplay (W-61) and the
    game's own reveal. So the true balance and the checked result are one press
    away at every moment, a reveal included. ADR-019 already limits the hold to
    the bar, which a granted game does not have; this decision states it for the
    menu and the receipt.

Decisions 79 to 87 below were taken by the human on 2026-12-17, in a structured
question and answer on the SDK's versioning, and are recorded in
[ADR-026](../../decisions/ADR-026-the-game-sdk-version-gate.md). The context the
human gave: the Wrapper and the kit's apps ship continuously, and operators run
the latest release almost at once; games ship slowly, and updating a game's SDK
means rebuilding and republishing the game (in regulated markets possibly
certifying it again), which is expensive. So the kit needs a real gate that
refuses an SDK version it must not run, and must not nag studios: only a
necessary update is announced and forced. They replace decision 34's update
notice and the floor of decision 48.

79. **Where the floor lives: two floors, the stricter wins.** (a) A **protocol
    floor** compiled into each Wrapper release: the oldest SDK version this
    Wrapper's code can still speak to. (b) A **policy floor and a list of
    known-bad SDK versions** in the Wrapper's environment configuration, beside
    `gameOrigins`, raised by a configuration deploy with no release, per
    environment. The effective floor is the higher of (a) and (b).
80. **Below the floor or on a blocked version, the game does not launch.** The
    Wrapper checks the gate when it accepts the `hello`, before the grant
    (section C), and shows its own cover, "This game needs an update", with no
    detail (section D). The `controls` answer tells the SDK `blocked`, so the
    studio sees why in its console; nothing else is sent, and nothing else is
    accepted from the frame. (This replaces decision 34's "the Wrapper may then
    refuse the grant, and the game falls back to the bar".)
81. **Scope.** Only a game that sends `controls.sdk` (an SDK or HUD game). A
    game that speaks the plain protocol without the SDK (the reference game
    today) is governed by the protocol's rules alone.
82. **When a floor may rise or a version be blocked.** Only for (a) a **security
    fix** in the SDK that protects the player or the protocol's integrity, or
    (b) a **protocol change** the Wrapper can no longer support. Never for
    features, performance, or cosmetics. Patch and minor releases are never
    forced.
83. **The announcement.** Two steps: the version is marked `deprecated` with a
    `requiredFrom` date (the SDK prints one console warning per page, production
    included, saying it must be updated by that date; the playground shows a
    banner; studios are told out of band through the changelog and a security
    advisory); on that date it becomes `blocked`. In an **emergency** (a flaw
    actively exploited), the version is blocked at once and studios are
    notified. Neither the SDK nor the Wrapper ever says that a later SDK version
    exists.
84. **The notice period** for a forced update that is not an emergency is **60
    days** by default.
85. **The support promise.** Each SDK major is supported for at least **12
    months** after the next major ships, unless a security case under decision
    82 (a) forces it out sooner; the compatibility table publishes it.
86. **The `controls` answer's `sdk` field** is
    `{ status: "ok" | "deprecated" | "blocked", requiredFrom?, advisory? }`;
    `advisory` is a public advisory id or a path on the kit's docs, never free
    text from the configuration. It names no SDK version of its own. (This
    replaces the draft's pair of version bounds in the answer, decision 34.)
87. **The record.** These decisions are recorded as a new proposed ADR,
    [ADR-026](../../decisions/ADR-026-the-game-sdk-version-gate.md), "The game
    SDK version gate", in this RFC's pull request; they replace decision 34's
    update notice and the floor of decision 48.

Decisions 88 to 96 below answer the pull request's review threads of 2026-12-17.
They were chosen under the human's delegation on 2026-12-17 and are to be
confirmed in review. Five change or constrain a human decision, and each is
listed under "Challenged in review" for the human's confirmation: decision 90
keys H decision 79's floors by SDK name and gives a name with no entry `ok`, so
an SDK the Wrapper has no entry for skips H decisions 80 and 81's gate; decision
91 settles an ungranted game's `pick` on a `snapshot`, not on the Wrapper's
answer that H decision 27 names; decision 94 settles the open round under H
decision 80's cover, which this RFC had left to the human; decision 95 lets a
careless game skip H decisions 80 and 81's gate; decision 96 hides the bar only
once the game acknowledges the grant (H decision 4), makes the first message,
not the timeout, decide the fallback (H decision 34), adds a second, withdrawing
`controls` (H decision 23), and so requires a granted game to drop its HUD
during the session as well (H decision 35). No other changes a human decision.

88. **The parent origin** (amends decision 49). `parentOrigin` must appear once
    and be a serialized origin (`https://host[:port]`, or `http:` on a loopback
    host; lowercase, no path; never `*` or `null`).
    `location.ancestorOrigins[0]`, where the browser has it, must equal it,
    except that exactly `"null"` (a masked report, for example under the
    Wrapper's `no-referrer` policy) counts as no report. A parameter that is not
    a serialized origin, a repeated parameter, a report that is any other value
    and not a serialized origin, or a report that differs leaves the SDK talking
    to nobody. This matches the reference game's accepted rule
    ([the reference game](../../specs/client-kit/the-reference-game.md), "The
    parent's origin", decided in human review, 2026-10-17): a correction, not a
    new choice. The one difference: `parentOrigin` is **required**, a D choice,
    stricter than the reference game, which uses the report when the parameter
    is absent. W-37's mount always appends the parameter, so a frame without it
    was not mounted by the Wrapper.
89. **The fallback in tiers** (amends decision 66). A Wrapper older than
    `controls` may also predate a capability the full `hello` declares, and
    would then ignore the `hello` minus `controls` too. So the SDK falls back in
    tiers, each after its own timeout: (1) the full `hello`; (2) the same
    `hello` minus `controls` and minus every capability not in the closed list
    of a released Wrapper the SDK knows (today `inset`, `turbo`, `overlap`, and
    `reveal`; `sound` is not built, RFC-012); (3) a plain `hello`. Any message
    from the Wrapper after a `hello`, a `snapshot` included, stops the chain, as
    does a `blocked` answer (decision 80, ADR-026). A later tier never undoes an
    earlier `hello` the Wrapper may have accepted (W-38: it counts only the
    first valid `hello`, and an ignored `hello` is not the first one): the SDK
    keeps honouring the capabilities of every fallback `hello` it sent, so it
    keeps posting `revealed` and still takes a late `layout`, `settings`, or
    `rounds`, as W-38 says.
90. **Compatibility per SDK identity** (amends decision 51). The floors and the
    blocked and deprecated lists are keyed by `controls.sdk.name`; an SDK name
    the Wrapper has no entry for, compiled or configured, gets `ok` from the
    gate. The status-code gating of decision 51 is keyed by name too, from the
    Wrapper's compiled table alone (which SDK names and versions know which
    code; the configuration has no say in it): a new code goes only to a game
    whose name and version that table lists as knowing it; any other game gets
    only the status codes of the first release (section B's `status` list).
91. **`pick` and `revealed` when not granted.** W-38 answers a pick only with a
    `reject`, and `revealed` not at all (ADR-019). So when not granted (the
    fallback, or an older Wrapper), `pick(step, option)` records the `roundId`
    of the latest `snapshot` the SDK holds when it sends the pick (amended in
    review), and resolves only on a `snapshot` of that same round that shows
    that step's `selectedIndex` equal to `option` (or that round moved past the
    step with it); it rejects with `"superseded"` on a `snapshot` of that round
    showing another option (a pick from another tab, or an earlier `pick` for
    the same step) or on a `snapshot` of another round, rejects on a `reject`
    with its reason, and rejects with `"timeout"` otherwise; `"superseded"`,
    like `"timeout"`, is the SDK's own reason, never sent on the wire.
    `revealed` resolves once posted. When granted, both settle on `ok` or
    `reject` as section B says. W-16 sets no fixed window for a move not yet
    confirmed (it settles by a read or by the round's expiry), so a `"timeout"`
    is not a refusal: the pick may still land, and the game takes the result
    from the next `snapshot`.
92. **The autoplay counts for a granted game.** A granted game must send
    `autoplay`'s `rounds` from the policy's `counts` (decision 64), and could
    not learn them. A new Wrapper-to-game message, only to a granted game:
    `{ schema, type: "autoplayPolicy", counts, requireLossLimit }`, exactly
    these fields. `counts` is the session policy's list of round counts (whole
    numbers, never money), or `null` when autoplay is off in this session (the
    policy off, a steps game until RFC-010's section D lands, or a free bet
    armed in the menu); `requireLossLimit` is the policy's, `false` with `null`.
    It is sent when the grant takes effect (the Wrapper accepting `controlsAck`,
    decision 96), right after `money`, from the latest validated Snapshot
    (amended in review; with no Snapshot yet, after the first validated one),
    and again only on a change, with exactly the values the shell enforces
    (W-61). It is session data but not an amount; ADR-022 lists it beside
    `money`.
93. **How `shell` depends on the SDK, unproven until slice 2** (amends ADR-024's
    decision 2, within H decision 24). The aim: `shell` takes the SDK as a
    **development** dependency only, and its declaration build inlines the
    protocol's types, so `shell`'s published `.d.ts` imports nothing from the
    SDK and `shell` gains no published dependency; the type-only build-output
    check asserts it. The intended mechanism is tsdown's `deps.dts.alwaysBundle`
    naming the SDK for `shell`'s declarations alone. That needs an exception to
    `tsdown.base.ts`'s rule
    `deps: { neverBundle: [/^@intraverse\//u], onlyBundle: [] }`, whose comment
    says a kit package is never bundled and a devDependency that would be
    inlined fails the build; `shell`'s JavaScript imports nothing from the SDK
    (types only), so the exception reaches its declarations alone. None of this
    is proven: whether `alwaysBundle` gets past `neverBundle` and
    `onlyBundle: []`, with the `oxc` declaration generator, is untested. Slice 2
    proves it or not; if not, the alternative, the SDK in `shell`'s
    `dependencies` and named in ADR-001's list, goes to the human.
94. **An open round under "This game needs an update"** (closes that point of
    the Unresolved questions). The round stays cash-out-able: while a round is
    open, the Wrapper's menu gains "Cash out" under that cover too, though the
    blocked game is not granted (section D, items 3 and 5), as decision 62 rules
    for a closed bridge, and the cover says so.
95. **A version that is not semver.** A `controls.sdk.version` that is not
    semver fails the `hello`'s schema, so the SDK lands on its fallback
    (decision 89), never on the gate. A careless game can skip the gate this
    way, which is acceptable for a hygiene control (decision 67).
96. **The grant in two phases** (amends decisions 35 and 89). A `controls`
    answer accepted after the SDK's timeout would leave the two sides
    disagreeing: the Wrapper hiding its bar, the game hiding its HUD. So both
    sides settle on the same message:
    - **The SDK.** A tier's timeout only sends the next tier's `hello` (decision
      89). `connect` settles on the Wrapper's **first message** after any
      `hello`: a `controls` settles as it says (granted, not granted, or
      blocked); any other first message (`snapshot`, `layout`, `settings`, or
      `rounds`) means not granted. If nothing arrives by `connect`'s overall
      deadline (the last tier's timeout), `connect` resolves with
      `granted: false` (decision 35), since W-38 may send nothing while the
      bridge has no Snapshot or holds an `active` one; the SDK keeps taking
      W-38's messages and honouring every fallback `hello` it sent (decision
      89). Once settled, it never sends `controlsAck`, and it ignores any later
      `controls` but a withdrawal (below).
    - **The acknowledgement.** On a `controls` with `granted: true`, the SDK
      sends a new game-to-Wrapper message, `{ schema, type: "controlsAck" }`,
      exactly these fields, **before** `connect` resolves granted.
    - **The Wrapper.** After a granted `controls` it keeps its own bar and sends
      nothing more until it accepts `controlsAck`; only then does it hide the
      bar, the grant take effect, and section B's order follow. Before the ack,
      the game's commands of decision 59 get `not_granted`. With no ack within
      its deadline (recommended: 5 s on the injected clock), it keeps its bar
      for the session and plays the game as not granted (W-38's messages,
      nothing of decision 11). A `controlsAck` that arrives after that deadline
      passed with none accepted is answered, once, with `controls` carrying
      `granted: false`: the grant is withdrawn, and the bar stays for the
      session. Any `controlsAck` after an accepted one is ignored.
    - **The withdrawal.** On a `controls` with `granted: false` after `connect`
      resolved granted, the SDK emits `sdk.on("grantWithdrawn")`, rejects every
      HUD command still pending with `not_granted`, and the game hides its HUD
      and plays as an ungranted game (decision 35).

    So a late or lost `controls` never leaves the player with neither HUD: the
    game shows its HUD only after it acknowledged the grant, and the Wrapper
    hides its bar only on that acknowledgement.

## Proposed solution

### A. The threat model

Studios are hostile (decision 1). The table names each threat, what the kit
does, and what remains. "The gate" is `shell`'s parser of game messages (W-38's
source, origin, and closed-schema checks), which stays in `shell` (decision 24).

| Threat                                                                          | Mitigation                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Residual risk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bets without the player's intent (a script loop calling `start`)                | Transient user activation in the Wrapper's document when it accepts a `start` (decision 9c), with the game frame focused, no press in the Wrapper's own document within the activation window, and at most one start or navigation per activation window, a cash-out not counted (decisions 57, 71, 77); one start in flight; a minimum gap between starts (decision 20); the frame inert in every state of decision 14's list; the grant only for a game the backend approved (decision 3). Autoplay is never started by a message: only the Wrapper's own dialog button starts a run (decision 15), and the dialog resists a timed press (decision 58).                                                                                                                                                                                                                                                                                                                          | Activation proves a recent real press somewhere in the page's frames (the frame included), not what was pressed: a game may turn any press inside its frame (a "close" or "spin" art) into a bet at the stake the player armed. With decisions 57, 71, and 77, that is at most one bet per idle activation window in an engine with no fresh-press signal, and one bet per press (each meeting decision 20's gap, up to decision 45's depth with `overlap`) in an engine with one, so there a game can turn every tap in its frame into a bet (10 taps in 5 s, 10 bets at a 500 ms gap); without decision 71, one press would allow a bet every gap for the whole activation window (about 5 s in Chromium, so about 10 starts at a 500 ms gap, or up to `rounds.depth` at once with `overlap`; other engines' windows are measured in slice 0). Whether decision 71's fresh-press signal is observable in every engine, and that scripted focus moves do not pass, is slice 0's gate (decisions 69, 76). An engine that does not propagate activation from a cross-origin frame gets no grant (decision 41). |
| Stake swap (the game shows €1 and sends €100)                                   | `start` must echo the armed stake exactly, else `stale` (decision 9b); the stake must be on the ladder the Wrapper sent and at most the balance, re-checked by the shell's start use case (decision 9e); the menu shows the true balance (decision 7); the receipt names the stake.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The game draws the stake it likes in its own frame; it can arm €100 and draw €1. The player has no Wrapper-side check before a bet: the menu, the receipt, and the operator's own history all show the stake only after it is placed (a Wrapper-owned check is proposed under "Challenged in review"). Stated in the security guide; a certification checklist item.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Swallowing or delaying a cash-out (Cash or Crash)                               | A "Cash out" item in the burger menu while a cash-out is open (decision 8); the menu cannot be hidden or covered (decision 4); `cashOut` is checked by the shell as any cash-out is; the menu's "Cash out" stays after the bridge closes, flood or not (decision 62).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | A player who trusts only the game's button may cash out late if the game delays it; the menu is the safety net, not a guard. The game cannot cash out without the player's activation either (decision 42).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Lying about results or balance (the game becomes the main screen)               | The receipt and its check state, the verify link, the burger menu with the true balance, and every blocking cover stay the Wrapper's (decisions 4, 6, 7), never held by a reveal for a granted game (decision 78); the result is checked by the shell before the game is sent it (W-84, the hold), and the reveal cap bounds a delay (decision 19).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The game can draw any number inside its frame. The receipt and menu are always one press away, never covered. Stated in the security guide.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Amounts and balance reaching a third-party origin (reverses W-38's "no amount") | Only to a granted game, only the five values of decision 11, sent only to D after an accepted `hello` declaring `controls` and a granted answer (ADR-022); never a JavaScript `number`; never the key, token, signature, commitment, header, player id, or grant id.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | A granted studio learns the player's balance and stakes for the session. That is the price of the HUD, accepted in ADR-022; the backend's approval of each game and the operator's contract with the studio govern it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Picks by script (a loop calling `action` in Cash or Crash)                      | W-38's pick checks (W-23); the round's own rules; the menu's "Cash out" while a cash-out is open (decision 8).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | A pick needs no activation (decision 42), so a script can keep picking until the round crashes and the cash-out is gone; true for every game under W-38 today. Requiring activation for a granted game's `action` is proposed under "Challenged in review".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Spoofing the Wrapper's trusted UI with game-supplied text                       | No message carries text from the game to the Wrapper (decision 5): statuses are a closed list of codes, reasons are a closed list, `navigate` names a destination, not a URL. The Wrapper's own parts (receipt, menu, badge, covers, autoplay dialog) sit in the Wrapper's document, outside the frame.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Inside its own frame the game can fake a copy of the receipt, the menu, or a cover (decision 4). The real ones stay visible and on top; the security guide tells players where they are.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Spoofed messages and message floods                                             | W-38's checks are unchanged (`event.source` is the frame's `contentWindow`, `event.origin` is D, a closed schema); every new message is exact, with bounds on every field; a rate bound counted before parsing on every message from the frame's source, and the bridge closed after a sustained flood (section B, the message rules; decisions 43, 62). `controls.sdk` is declared by the game: the SDK version gate (decisions 79 to 81) and the status gating it drives are a compatibility and hygiene control, not security (decision 67); every rule in this table holds whatever version the game claims.                                                                                                                                                                                                                                                                                                                                                                   | A flood within the bound costs the page parsing time; the bound sizes it. A game can trip the flood close on purpose; an open round stays cash-out-able from the menu (decision 62). A game can claim any SDK version.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Open redirect or phishing through navigation                                    | `navigate` carries only `"lobby"` or `"deposit"`, never a URL; the Wrapper uses its own URLs and honours it only in the states W-49f allows, never deposit in demo (decision 61); the frame's sandbox is unchanged (no top navigation, no popups).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | A game can still send the player to the lobby or the deposit page at a moment W-49f allows; both need activation (decisions 42, 57). Dropping `navigate` is proposed under "Challenged in review".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The SDK as a supply-chain vector inside studios' builds                         | No runtime dependencies; npm provenance (ADR-005); release through changesets on `main` only (ADR-009); no network access of its own, no CDN build (decision 26); the allow-list and lifecycle-scripts rule for the examples (ADR-025).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | A compromised release of the SDK would run in every studio's game. Provenance lets a studio check what it installs; the kit's own release controls are the guard.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| An SDK version with a known flaw, or one the Wrapper no longer speaks to        | The SDK version gate (decisions 79 to 86, ADR-026): a protocol floor compiled into the Wrapper and a policy floor and a list of blocked versions in its configuration, the stricter winning; below the floor or on a blocked version the game does not launch, and gets nothing but the `controls` answer saying `blocked`; a floor rises, or a version is blocked, only for a security fix or a protocol change (decision 82).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | The game declares its version (decision 67): a hostile game claims a good one, or leaves the SDK out and speaks the plain protocol (decision 81). The gate is hygiene, not security: every other row holds whatever version the game claims.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The SDK accepting forged parent messages                                        | The SDK requires the frame URL's `parentOrigin` parameter (W-37), once and as a serialized origin (`https://host[:port]`, or `http:` on a loopback host; lowercase, no path; never `*` or `null`), else it talks to nobody, as the reference game does; requiring it is stricter than the reference game (decision 88, D); it takes the parent origin from it; where the browser has `location.ancestorOrigins`, its first entry must equal it, except that exactly `"null"` (a masked report, for example under the Wrapper's `no-referrer` policy) counts as no report; any other value that is not a serialized origin, or that differs, leaves the SDK talking to nobody (decisions 49, 88: the `"null"` rule is the reference game's accepted rule); it takes a message only when `event.source === window.parent` and `event.origin === parentOrigin`; it posts only with that `targetOrigin`; it parses every Wrapper message against the same closed schema (decision 49). | Where `ancestorOrigins` is missing (Firefox) or masked as `"null"`, the `parentOrigin` parameter is trusted as given: a page that frames the game with a forged parameter naming itself can lie to the game about its own HUD state, but nothing the game sends is acted on by anyone but that page, which holds no key or token. A stray frame cannot win the origin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**What activation proves.** Under the HTML standard's user activation model
(User Activation v2), a real press inside the game frame gives transient
activation to that frame and to its ancestors, the Wrapper's document included,
whatever their origins. The Wrapper reads `navigator.userActivation.isActive`
when it accepts a `start` (decision 9c). That alone proves a recent real press
(within the browser's activation window) somewhere in the page, the Wrapper's
own controls included, not what was pressed, nor that the press was meant as a
bet; reading it does not consume it. In Chromium the window is about 5 s; other
engines' windows are not verified here and are measured in slice 0. Decision 57
narrows it: the frame must hold focus, no press may have reached the Wrapper's
own document within the activation window, and one activation window allows one
`start` or `navigate` (decision 71), a cash-out not counted, or one per press
where slice 0 finds a fresh-press signal (decision 77). The propagation across
origins, and whether decision 71's fresh-press signal is observable, must be
proven in Chromium, Firefox, and WebKit by e2e tests (Playwright's clicks are
trusted input) in slice 0, before any other slice (decision 69); an engine that
fails gets no grant (decision 41). Context: WebKit bug 318749 (activation
leaking to unrelated same-origin frames) is fixed; it affects WebKit builds
before the fix, where it widens, not narrows, what activation accepts.

**Unchanged invariants.** The key and the play token never cross the boundary;
only the shell builds and signs; every intent is re-checked by the shell's use
cases (start, move, cash-out, autoplay); the game sends intents, never actions.

### B. The protocol

The addition stays on `se.controller/1` (decision 23). The closed capability
list grows by `"controls"`:
`["inset", "turbo", "overlap", "reveal", "sound", "controls"]`. A `hello` that
declares `controls` must also declare `reveal` (decision 19), else it is
answered `controls { granted: false }` (decision 65), and carries one new field,
`controls` (below); a `hello` with `controls` and no grant in the session's
redeem answer is answered `controls { granted: false }` and played as an
ordinary game (decisions 3, 35).

**New and changed messages** (a proposal for W-38's table; every message is
exact, as W-38's message rules say):

| Direction       | `type`           | Fields                                                                                                                  | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| game to Wrapper | `hello`          | as today, plus `controls` (only with the `controls` capability): `{ toasts, sdk }`                                      | Asks for the HUD grant. `toasts` is `"game"` or `"wrapper"` (decision 5); `sdk` is `{ name, version }`, the SDK's package name and semver version, each at most 32 characters (decision 48).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| game to Wrapper | `stake`          | `id`, `amount`                                                                                                          | Arms a stake (decision 9a). `amount` is base units, a decimal string on the ladder last sent.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| game to Wrapper | `start`          | `id`, `amount`                                                                                                          | Asks to start a round at the armed stake (decision 9). `amount` must equal the armed stake.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| game to Wrapper | `cashout`        | `id`                                                                                                                    | Asks to cash out the open round (`steps`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| game to Wrapper | `action`         | as today (`id`, `verb`, `args`)                                                                                         | A pick request, unchanged; for a granted game it is answered by `ok` or `reject`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| game to Wrapper | `revealed`       | `roundId` (optional), `id` (optional, only from a granted game)                                                         | As ADR-019; with `id`, answered by `ok`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| game to Wrapper | `autoplay`       | `id`, `rounds`, `lossLimit` (optional), `winLimit` (optional), `stopOnWin` (optional)                                   | Asks the Wrapper to open its autoplay dialog prefilled with these values (decision 15). Limits are base-unit strings.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| game to Wrapper | `navigate`       | `id`, `to`                                                                                                              | `to` is `"lobby"` or `"deposit"` (decision 17); no URL.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| game to Wrapper | `controlsAck`    | none                                                                                                                    | Acknowledges a `controls` answer with `granted: true` (decision 96); the grant takes effect only when the Wrapper accepts it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Wrapper to game | `controls`       | `granted`, and when granted: `toasts`, `mode`, `unit`, `decimals`; always `sdk`: `{ status, requiredFrom?, advisory? }` | The answer to the `hello` (decisions 23, 86): sent once, right after the accepted `hello`, before any other message, and a second time only to withdraw a grant whose `controlsAck` came late; a granted answer takes effect only on the game's `controlsAck` (decision 96). `mode` is `"real"` or `"demo"` (decision 18). `sdk.status` is `"ok"`, `"deprecated"`, or `"blocked"`; `requiredFrom` (with `"deprecated"` only) is a date, `YYYY-MM-DD`, in UTC; `advisory` (optional, never with `"ok"`) is a public advisory id or a path on the kit's docs, never free text: a closed, bounded shape, checked by the configuration validator and by the SDK's parser (decisions 49, 80, 83, 86; the patterns are open, Unresolved questions). |
| Wrapper to game | `money`          | `balance`, `stakes`, `armed`, `payout`, `banked`                                                                        | Only to a granted game (decision 11): each an amount (below) or `null`; `stakes` a non-empty array of amounts, ascending. Sent after `controls` and on every change, never twice with the same values.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Wrapper to game | `status`         | `status`                                                                                                                | Only to a granted game with `toasts: "game"` (decision 5): a closed list, `none`, `preparing`, `settling`, `unconfirmed`, `offline`, `autoplay` (a run in progress). Never text. Blocking states are never sent (decision 6).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Wrapper to game | `autoplayPolicy` | `counts`, `requireLossLimit`                                                                                            | Only to a granted game (decision 92): `counts` the session policy's round counts, whole numbers, ascending, never money, or `null` when autoplay is off in this session (the policy off, a steps game until RFC-010's section D lands, or a free bet armed in the menu); `requireLossLimit` the policy's boolean, `false` with `null`. Sent when the grant takes effect, right after `money`, from the latest validated Snapshot (or after the first validated one), and again only on a change; exactly the values the shell enforces (W-61).                                                                                                                                                                                                |
| Wrapper to game | `ok`             | `id`                                                                                                                    | The command with that `id` was accepted (decision 40). For `start` and `cashout`, accepted means the shell's call returned; the round's state comes in the `snapshot` and `money` that follow. For `autoplay`, the player started the run in the Wrapper's dialog.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Wrapper to game | `reject`         | `id`, `reason`                                                                                                          | As today, for any command. `reason` grows (decision 56): `stale`, `no_activation`, `too_soon`, `not_on_ladder`, `insufficient`, `not_granted`, `not_now` (the frame inert, decisions 14, 55), `cancelled` (the player closed the autoplay dialog), `failed` (the shell's call failed; the Wrapper shows the status). Never a server message.                                                                                                                                                                                                                                                                                                                                                                                                  |

**An amount** is `{ value, formatted }`, exactly these fields: `value` a string
of base units matching `^(0|[1-9][0-9]{0,29})$`, in the unit and decimals of the
`controls` answer; `formatted` the Wrapper's own text for it (decision 12), at
most 32 characters. A game computes nothing from `formatted` and shows nothing
it computed from `value` but that amount.

**The message rules** (proposed, in W-38's style):

- `stake`, `start`, `cashout`, `autoplay`, and `navigate` are accepted only from
  a game whose accepted `hello` declared `controls`, whose `controls` answer was
  granted, and whose `controlsAck` the Wrapper accepted (decisions 59, 96); from
  any other game, a well-formed one with a valid `id` is answered `reject` with
  `not_granted`, anything else ignored (decision 60). `action` stays as W-38
  defines it for every game.
- `controlsAck` is accepted once, only after a `controls` with `granted: true`
  and within the Wrapper's deadline (recommended: 5 s on the injected clock).
  With no ack by the deadline, the Wrapper keeps its bar for the session and
  plays the game as not granted. A `controlsAck` that arrives after the deadline
  passed with none accepted is answered, once, with `controls` carrying
  `granted: false`; any `controlsAck` after an accepted one, or after that
  answer, is ignored (decision 96).
- `controls` comes a second time only to withdraw a grant, once, in that case
  (decision 96). The SDK ignores a second `controls` that is not a withdrawal of
  the grant it resolved.
- `id` is a string of 1 to 64 characters from `[A-Za-z0-9_-]`, W-38's rule for
  `action`, for every command (decision 63). An `id` already pending is a schema
  failure. At most 8 commands are pending at once; a ninth is ignored and gets
  no answer, so the SDK rejects it with `"timeout"` (decision 43).
- `autoplay` is checked in this order: first the off state (a steps game, a
  session whose policy has autoplay off, or a free bet armed in the menu) gets
  `not_now` (decisions 64, 74); then `rounds` is one of the policy's `counts`,
  `lossLimit` and `winLimit` match an amount's `value`, and `stopOnWin` is a
  boolean, else a schema failure. It needs activation (decision 58); a second
  request within 10 s gets `too_soon`; one while a dialog or a run is open,
  `not_now`.
- During a Wrapper autoplay run, `start`, `stake`, and `autoplay` get `not_now`
  (decision 64).
- Every command gets exactly one `ok` or `reject`, never both, unless the bridge
  closes first; a command ignored by the schema or the rate bound, or a ninth
  pending one, gets nothing.
- `start` is checked in this order, the first failure answering: granted and the
  frame live (decision 14) else `not_now`; `amount` equals the armed stake else
  `stale`; on the current ladder else `not_on_ladder`; at most the balance else
  `insufficient` (a free bet armed in the menu is spent instead, decision 13);
  no start in flight (up to `rounds.depth` for an `overlap` game, decision 45)
  and the gap of decision 20 passed else `too_soon`; activation as decision 57
  defines it ((a) to (d)) else `no_activation`. Only then does the Wrapper call
  the shell's start, which re-checks the stake against the Snapshot as it does
  for the bar.
- `cashout` and `navigate` require activation too, as decision 57 defines it
  (decision 42); `stake`, `action`, and `revealed` do not. `navigate` is
  honoured only in the states W-49f allows, and `deposit` never in demo, else
  `not_now` (decision 61).
- At most 20 game messages a second, counted by the bridge before parsing, on
  every message from the frame's source; over it, the excess is ignored. After 5
  seconds of sustained flooding over the bound, the bridge closes as "not
  compatible" (decisions 43, 62). After any close, an open round stays
  cash-out-able from the menu's "Cash out", and the cover says the game was
  closed (decision 62).
- While granted, no `settings` and no `sound` is sent, and `layout` carries
  `insetBottom: 0` (decision 44).
- A new `status` code is sent only to a game whose `controls.sdk` name and
  version the Wrapper's compiled table lists as knowing it; any other game gets
  only the first release's codes (decisions 51, 90).
- **The SDK version gate** (decisions 79 to 86, ADR-026) is checked on a `hello`
  whose `controls` carries `sdk`, before the grant; a `hello` without it skips
  the gate (decision 81). For `controls.sdk.name`, the effective floor is the
  higher of the floor compiled into the Wrapper and the configuration's, and
  versions compare by semver precedence. The status is `blocked` when the
  version is below the floor, on the configuration's blocked list, or deprecated
  with its `requiredFrom` date reached (the clock is open, Unresolved questions;
  recommended: the Wrapper's injected clock corrected by W-6's server offset,
  compared as a UTC date); then the answer is `controls` with `granted: false`
  and `sdk.status: "blocked"` (with the entry's `advisory`, if it has one),
  nothing else is sent, every later message from the frame is ignored, and the
  Wrapper shows section D's cover (decision 80). It is `deprecated` when the
  version is on the configuration's deprecated list with its date not reached;
  the grant is then decided as usual. Else it is `ok`; an SDK name with no
  entry, compiled or configured, gets `ok` (decision 90). A
  `controls.sdk.version` that is not semver fails the `hello`'s schema, so the
  SDK lands on its fallback (decision 89), never on the gate, which is
  acceptable for a hygiene control (decision 95). Every floor and list is keyed
  by `controls.sdk.name` (decision 90); the configuration's exact shape is open
  (Unresolved questions).
- The order after an accepted `hello` from a granted game is `controls`, then,
  once the Wrapper accepts the game's `controlsAck` (decision 96), `money`,
  `autoplayPolicy` (from the latest validated Snapshot, if there is one;
  decision 92), `snapshot` (if due), `layout` (if `inset`), `status` (if
  `toasts` is `"game"`), then `rounds` by its own rules and `autoplayPolicy`
  again only on a change. With no ack by the Wrapper's deadline, W-38's messages
  for an ungranted game start from the deadline, not from the `hello`. This
  changes W-38's "when the `hello` arrives, the latest Snapshot is sent" and
  ADR-018's order, for a granted game only (listed under Amends).

### C. The grant flow

```mermaid
sequenceDiagram
  participant Op as Operator page
  participant W as Wrapper (shell)
  participant API as Play API
  participant G as Game frame (SDK)
  Op->>W: launch
  W->>API: sessions:redeem
  API-->>W: gameOrigin, the HUD grant (ADR-023)
  W->>G: mount frame at D (bar shown until the answer)
  G->>W: hello { capabilities: [..., reveal, controls], controls: { toasts, sdk } }
  W->>W: the SDK version gate (decisions 79 to 81), before the grant
  alt sdk below the floor, or blocked
    W-->>G: controls { granted: false, sdk: { status: "blocked", advisory? } }
    Note over W: cover "This game needs an update"; nothing else sent or accepted
  else granted
    W-->>G: controls { granted: true, toasts, mode, unit, decimals, sdk: { status, requiredFrom?, advisory? } }
    alt the SDK still waits for its first answer
      G->>W: controlsAck
      Note over G: connect resolves granted
      Note over W: only now: bar hidden; receipt, menu, demo badge, covers stay
      W-->>G: money { balance, stakes, armed, payout, banked }
      W-->>G: snapshot (if due)
    else no controlsAck within 5 s (connect already settled as not granted)
      Note over W: bar kept for the session; played as not granted
    else first controlsAck after 5 s, none accepted
      G->>W: controlsAck
      W-->>G: controls { granted: false } (once; the grant withdrawn)
      Note over G: grantWithdrawn; pending HUD commands reject not_granted; game hides its HUD
      Note over W: bar kept for the session; played as not granted
    end
  else not granted
    W-->>G: controls { granted: false, sdk: { status, requiredFrom?, advisory? } }
    Note over G: SDK reports "controls not granted"; game hides its HUD
  end
  G->>W: stake { id, amount }
  W-->>G: ok { id } and money { armed }
  G->>W: start { id, amount } (after a real press)
  W->>W: checks of section B, then the shell's start
  W->>API: start (signed by the shell)
  W-->>G: ok { id }, then snapshot, money
```

On an older Wrapper, the `hello` with `controls` is ignored (ADR-014 decision
3); after its timeout the SDK falls back in tiers, each after its own timeout:
the same `hello` minus `controls` and minus every capability not in a released
Wrapper's closed list (today `inset`, `turbo`, `overlap`, and `reveal`), then a
plain `hello`. A timeout settles nothing: `connect` settles on the Wrapper's
first message after any `hello`, a `controls` as it says and anything else (a
`snapshot` from an older Wrapper) as not granted, and the SDK reports "controls
not granted" (decisions 34, 35, 96). That message stops the chain, and the SDK
keeps honouring the capabilities of every fallback `hello` it sent (decisions
66, 89). With no message by the last tier's timeout, `connect` resolves with
`granted: false` and the SDK keeps taking W-38's messages, but never sends
`controlsAck` once settled, so a granted `controls` arriving later is ignored
and the Wrapper keeps its bar. A `controlsAck` that reaches the Wrapper after
its deadline passed with none accepted is answered, once, with a second
`controls`, `granted: false`; the SDK then emits `grantWithdrawn`, rejects its
pending HUD commands with `not_granted`, and the game plays as an ungranted game
(decisions 35, 96). Any ack after an accepted one is ignored.

The version gate comes first (decision 80): a blocked SDK gets no grant,
whatever the redeem answer says, and the game does not launch. The SDK does not
fall back to the `hello` minus `controls` on `blocked`; the Wrapper, which
accepts nothing more from the frame, would ignore it. A `deprecated` SDK is
granted, or not, as any other.

### D. What the Wrapper shows for a granted game

1. The bar (W-57) is hidden; the frame takes the whole stage. `inset` is
   meaningless then and is answered `insetBottom: 0` (decision 44).
2. Always the Wrapper's, over the frame and never covered: the receipt button
   with its check state (W-59), the burger menu, the demo badge (decision 18),
   every blocking cover and the check scrim (decision 6), and the autoplay
   dialog (decision 15). Their place is design work, under
   [Design work](../../AGENTS.md#design-work).
3. The menu gains, for a granted game: the balance (decision 7); "Cash out"
   while a cash-out is open (decision 8), and under item 5's "This game needs an
   update" cover while a round is open (decision 94); the free-bet picker
   (decisions 13 and 53, moving W-74's picker from the bar for a granted game
   only); "Stop autoplay" during a run; lobby and deposit as today (decision
   17). The menu's Sound switch (RFC-012) is hidden: the Wrapper makes no sound,
   and the game owns sound entirely (decision 52).
4. Toasts: with `toasts: "wrapper"`, the Wrapper's non-blocking statuses show
   over the frame as today; with `"game"`, they go as `status` and the Wrapper
   shows none.
5. **The SDK needs an update** (decision 80). When the version gate answers
   `blocked`, the game is not launched: the frame stays inert behind the
   Wrapper's own cover, "This game needs an update", with no detail, as for
   "Game not compatible". A round left open (from an earlier load) stays
   cash-out-able: the menu gains "Cash out" under this cover while a round is
   open, though the game is not granted (item 3), as decision 62 rules for a
   closed bridge, and the cover says so (decision 94). Its exact words and
   accessibility are open (Unresolved questions).

### E. The W-58 change

For a granted game, W-58's rule turns around: the frame is **live** in every
state **except** these, where it is `inert` (decision 14):

- a blocking state of the UI (`WrapperState.blocking`, W-58's list);
- the game not compatible (W-58 lists it apart from `WrapperState.blocking`);
- the check scrim (a round being checked, W-84);
- the round's verdict `failed` (W-88) or the round out of sync (W-19);
- a move or cash-out not confirmed (`RoundState.unconfirmed`, W-16);
- a cash-out in flight;
- the Wrapper's autoplay dialog open (decision 55).

So a granted game takes input in `idle`, between rounds, during a book round's
playback, and in an `active` round. A game that is not granted keeps W-58 as it
stands.

### F. The SDK

The package `@intraverse/se-game-sdk-ts` (decision 25; ADR-024) holds the
protocol's types (moved from `shell`'s `./controller` subpath), the game-side
client, and a `/testing` subpath. A sketch of its signatures:

```ts
export type Capability =
  | "inset"
  | "turbo"
  | "overlap"
  | "reveal"
  | "sound"
  | "controls";

export type Amount = {
  readonly value: string; // base units, decimal string
  readonly formatted: string; // the Wrapper's text
};

export type Money = {
  readonly balance: Amount | null;
  readonly stakes: readonly Amount[];
  readonly armed: Amount | null;
  readonly payout: Amount | null;
  readonly banked: Amount | null;
};

export type Status =
  | "none"
  | "preparing"
  | "settling"
  | "unconfirmed"
  | "offline"
  | "autoplay";

export type RejectReason =
  | "not_legal"
  | "not_active"
  | "busy"
  | "invalid"
  | "stale"
  | "no_activation"
  | "too_soon"
  | "not_on_ladder"
  | "insufficient"
  | "not_granted"
  | "not_now"
  | "cancelled"
  | "failed";

export class ControllerError extends Error {
  // "timeout" and "superseded" are the SDK's own, never sent on the wire
  readonly reason: RejectReason | "timeout" | "closed" | "superseded";
  readonly docs: string; // the docs anchor of the reason
}

export type ConnectOptions = {
  readonly capabilities: readonly Capability[];
  readonly presentations: readonly ("steps" | "playback")[];
  readonly statuses: readonly RoundStatus[];
  readonly toasts?: "game" | "wrapper"; // with "controls"; default "wrapper"
  readonly timeoutMs?: number; // each fallback tier's timeout
  readonly debug?: boolean;
};

export type SdkGate = {
  readonly status: "ok" | "deprecated" | "blocked";
  readonly requiredFrom: string | null; // YYYY-MM-DD, UTC; with "deprecated"
  readonly advisory: string | null; // a GHSA id or a docs path, closed pattern
};

export type Grant = {
  readonly granted: boolean;
  readonly mode: "real" | "demo" | null;
  readonly unit: string | null;
  readonly decimals: number | null;
  readonly sdk: SdkGate | null; // null when no `controls` answer came
};

export type AutoplayRequest = {
  readonly rounds: number; // one of the policy's counts
  readonly lossLimit?: string;
  readonly winLimit?: string;
  readonly stopOnWin?: boolean;
};

export type AutoplayPolicy = {
  readonly counts: readonly number[] | null; // null: autoplay off here
  readonly requireLossLimit: boolean;
};

export type Events = {
  readonly snapshot: GameSnapshot;
  readonly money: Money;
  readonly status: Status;
  readonly layout: number; // insetBottom, with "inset"; 0 while granted
  readonly settings: boolean; // turbo, with "turbo"; never while granted
  readonly rounds: number; // depth, with "overlap"
  readonly autoplayPolicy: AutoplayPolicy; // granted only
  readonly grantWithdrawn: void; // a late ack refused (decision 96)
};

export type GameSdk = {
  readonly grant: Grant;
  readonly setStake: (amount: string) => Promise<void>;
  readonly start: (amount: string) => Promise<void>;
  readonly cashOut: () => Promise<void>;
  /**
   * Granted: settles on `ok` or `reject`. Not granted: resolves when a
   * `snapshot` of the round current at the pick shows the step's
   * `selectedIndex` equal to `option` (or that round past the step with it),
   * rejects with `"superseded"` when that round shows another option or a
   * `snapshot` of another round comes, on `reject`, else with `"timeout"`.
   */
  readonly pick: (step: number, option: number) => Promise<void>;
  /** Granted: settles on `ok`. Not granted: resolves once posted. */
  readonly revealed: (roundId?: RoundId) => Promise<void>;
  readonly autoplay: (request: AutoplayRequest) => Promise<void>;
  readonly navigate: (to: "lobby" | "deposit") => Promise<void>;
  readonly on: <E extends keyof Events>(
    event: E,
    listener: (value: Events[E]) => void,
  ) => () => void;
  readonly close: () => void;
};

export const connect = (options: ConnectOptions): Promise<GameSdk> => …;
```

**The parent origin** (decisions 49, 88). `connect` requires the frame URL's
`parentOrigin` parameter (W-37), once, as a serialized origin
(`https://host[:port]`, or `http:` on a loopback host; lowercase, no path; never
`*` or `null`). Where `location.ancestorOrigins` exists, its first entry must
equal it, except that exactly `"null"` (a masked report, for example under the
Wrapper's `no-referrer` policy) counts as no report. Where the parameter is
missing, repeated, or not a serialized origin, or the report is any other value
that is not a serialized origin or that differs, the SDK talks to nobody and
`connect` settles with `grant.granted` `false`. Every message is accepted only
when `event.source === window.parent` and `event.origin === parentOrigin`, and
every post uses `targetOrigin = parentOrigin`. The reference game does the same,
except that it uses the report when the parameter is absent; requiring the
parameter is decision 88's D choice. `hello` carries
`controls.sdk = { name, version }` from the package's own name and version
(decision 48).

`connect` settles on the Wrapper's first message after any `hello` (decision
96). A tier's timeout only sends the next tier's `hello` (decision 89: the same
`hello` minus `controls` and every capability no released Wrapper knows, then a
plain `hello`). A `controls` settles as it says; with `granted: true`, the SDK
first posts `controlsAck`, then resolves granted. Any other first message (a
`snapshot`, `layout`, `settings`, or `rounds`) settles `grant.granted` `false`
(decision 35). That first message stops the chain, and the SDK keeps honouring
the capabilities of every fallback `hello` it sent, still posting `revealed` and
taking a late `layout`, `settings`, or `rounds`. With no message by the last
tier's timeout, `connect` resolves with `grant.granted` `false` (decision 35);
the SDK keeps taking W-38's messages and honouring every fallback `hello`, and
never sends `controlsAck` once settled, ignoring a later granted `controls`. A
`controls` with `granted: false` after `connect` resolved granted withdraws the
grant (any other second `controls` is ignored): the SDK emits
`sdk.on("grantWithdrawn")`, rejects every pending HUD command with
`not_granted`, and the game hides its HUD and plays as an ungranted game
(decisions 35, 96). On `sdk.status` `"deprecated"`, the SDK prints one console
warning per page, production included, naming the `requiredFrom` date and the
advisory; on `"blocked"`, one console error naming the advisory, and `connect`
settles with `grant.granted` `false` and sends no fallback `hello` (decisions
80, 83). It never says that a later SDK version exists. Every command rejects
with `ControllerError` on `reject`, on the bridge's close, or with `"timeout"`
when no answer arrives. When not granted (the fallback, or an older Wrapper),
W-38 answers a pick only with a `reject` and `revealed` not at all, so
`pick(step, option)` records the `roundId` of the latest `snapshot` it holds and
resolves only on a `snapshot` of that round showing that step's `selectedIndex`
equal to `option` (or that round moved past the step with it); it rejects with
the SDK's own `"superseded"` on a `snapshot` of that round showing another
option or on a `snapshot` of another round, rejects on a `reject` with its
reason, and rejects with `"timeout"` otherwise, and `revealed` resolves once
posted (decision 91). `pick`'s argument names follow `action`'s `args`; the
snapshot type is the allow-listed copy W-38 defines. A granted game hears the
session's autoplay counts through `sdk.on("autoplayPolicy")`, first when the
grant takes effect (decision 92). A game in the fallback hears W-38's `layout`
(`insetBottom`), `settings` (`turbo`), and `rounds` (`depth`) through
`sdk.on("layout" | "settings" | "rounds")` when it declared `inset`, `turbo`, or
`overlap`, so it can honour the bar's inset, turbo, and depth; while granted, no
`settings` comes and `layout` is `0` (decision 44).

`@intraverse/se-game-sdk-ts/testing` exports a fake parent
(`createFakeWrapper()`) that answers `hello`, grants or refuses, sends money and
Snapshots, and records commands, for a studio's Vitest or Jest tests (decision
32).

### G. Interaction with RFC-010, RFC-011, RFC-012, and ADR-019

- **`turbo` (RFC-010, ADR-017).** The game owns turbo in its HUD (decision 16);
  the Wrapper shows no Turbo toggle for a granted game. Turbo never shortens the
  gap of decision 20. A granted game may still declare `turbo` for the fallback;
  no `settings` is sent while granted (decision 44).
- **Autoplay (RFC-010).** The request of section B opens the Wrapper's dialog,
  which applies RFC-010's loss and win limits and the server's policy (W-61);
  every round of the run is the Wrapper's own start, not the game's.
- **`overlap` (RFC-011, ADR-018).** A granted book game may declare it; the "one
  start in flight" of decision 9d becomes "the depth of `rounds`", and the gap
  of decision 20 and activation still apply to each start (decision 45). In an
  engine without a fresh-press signal, decision 77 limits it to one start per
  idle activation window.
- **`reveal` (ADR-019).** Required (decision 19); the 10 s cap stays. The bar is
  hidden, and the hold does not govern the menu's balance or the receipt's
  result, which open only on the player's press (decision 78); it still paces
  autoplay and the game's reveal.
- **`sound` (RFC-012, ADR-020).** The Wrapper makes no sound of its own; the
  game owns sound entirely, and the menu's Sound switch is hidden for a granted
  game (decisions 16, 52). A granted game may still declare `sound` for the
  fallback; no `sound` message is sent while granted (decision 44).
- **Free bets (W-74).** The picker moves into the menu for a granted game only
  (decision 53).

### H. Developer experience, docs, and examples

- **Docs** (decisions 28, 29, 33; ADR-025): the package README (a five-minute
  quick start); `docs/game-sdk/` with `concepts.md`, `hud-lifecycle.md`,
  `security.md` (section A's table, as "what we enforce, what you must do"),
  `money.md`, `autoplay.md`, `fallback.md`, `accessibility.md`,
  `certification.md`, `troubleshooting.md`, and `errors.md` (one anchor per
  reject reason, the anchors `ControllerError.docs` points to);
  `docs/game-sdk/reference.md`, checked against the package's exports in CI.
- **The playground** (decision 31): a development Wrapper with a fake Play API,
  pointed at a studio's `localhost` game URL; a message panel; forced states;
  round stepping; a banner when the `controls` answer's `sdk.status` is
  `deprecated` or `blocked` (decision 83). It frames the studio's URL from its
  own dev-only frame and CSP allow-list; the production Wrapper's is unchanged
  (decision 75). It is a serve-only entry inside `apps/wrapper`, like
  `apps/wrapper/dev/` (`pnpm dev:playground`, a Vite config that refuses a
  build), with a fake Play API that runs in the browser as a `fetch` stub
  (decision 46). It needs `contracts`' test-only entry as the design page does,
  which waits on the human (Unresolved questions).
- **Examples** (decision 30): `examples/vanilla-ts`, `examples/pixi`,
  `examples/phaser`, `examples/react`, each a private workspace app with one e2e
  smoke (grant, stake, bet) in the playground; the reference game moved onto the
  SDK with a custom-HUD mode.
- **The walkthrough** (decision 36): `docs/game-sdk/walkthrough.md`, run by CI
  as an e2e test from install to a bet, in its own CI job outside `pnpm check`
  (decision 47), installing with the repository's pnpm under its policy
  (decision 72), failing past 5 minutes; a person follows it before each SDK
  minor release to check the 30-minute target (decision 68).

### I. Compatibility

- Compatibility runs one way, as in ADR-014: Wrapper releases that accept
  `controls` ship before any game sends it; an SDK game on an older Wrapper
  falls back in tiers: the same `hello` minus `controls` and every capability no
  released Wrapper knows, then a plain `hello`, until any message from the
  Wrapper stops the chain; it keeps honouring every fallback `hello` it sent
  (decisions 34, 35, 66, 89). `connect` settles on that first message, so an
  older Wrapper's `snapshot` means not granted; a Wrapper with `controls` hides
  its bar only on the game's `controlsAck`, so a `controls` that comes too late
  for the SDK leaves the bar in place (decision 96).
- **The SDK version gate** (decisions 79 to 81, ADR-026). Two floors, the
  stricter winning: a protocol floor compiled into each Wrapper release, the
  oldest SDK version its code can still speak to, and a policy floor and a list
  of blocked versions in the environment configuration beside `gameOrigins`,
  raised by a configuration deploy with no release, per environment. Below the
  floor or on a blocked version, the game does not launch. It applies only to a
  game that sends `controls.sdk`, and every floor and list is keyed by its name
  (decision 90). Nothing comes from the network: the floors are the Wrapper's
  build and its configuration. The game declares its version, so the gate is a
  compatibility and hygiene control, not security (decision 67).
- **When an update is forced** (decision 82): only for a security fix in the SDK
  that protects the player or the protocol's integrity, or a protocol change the
  Wrapper can no longer support; never for features, performance, or cosmetics;
  patch and minor releases are never forced. A Wrapper release that raises the
  compiled floor is such a forced update, so it ships only after the versions it
  drops were `deprecated` through the configuration for the notice period.
- **The announcement** (decisions 83, 84): `deprecated` with a `requiredFrom`
  date, 60 days ahead by default (one console warning per page from the SDK,
  production included; a banner in the playground; the changelog and a security
  advisory out of band), then `blocked` on that date; a flaw actively exploited
  is blocked at once, and studios are notified. Nothing ever says that a later
  SDK version exists.
- **The support promise** (decision 85): each SDK major is supported for at
  least 12 months after the next major ships, unless a security case forces it
  out sooner.
- A new `status` code is a spec change, sent only to a game whose `controls.sdk`
  name and version the Wrapper's compiled table lists as knowing it, any other
  game getting the first release's codes; both sides keep a closed schema
  (decisions 51, 90).
- `shell`'s `./controller` subpath is removed with no re-export shim; `shell`
  takes a major changeset (decision 54).
- The SDK is versioned by semver with changesets; a compatibility table in
  `docs/game-sdk/` lists which Wrapper release supports which SDK feature, and
  each major's supported period (decision 85).
- A protocol change that is not one-way compatible needs `se.controller/2` and a
  superseding ADR.

### J. Implementation slices

Each a PR, in this order; slices 3 to 7 wait on slice 1, every slice waits on
slice 0, and the Wrapper's grant waits on the vendored Play API document
(decision 3).

0. **The activation proof** (decisions 69, 76). E2e tests in Chromium, Firefox,
   and WebKit, with mouse and with touch emulation, and on a real iOS Safari 18
   device: a press or tap in a cross-origin frame activates the Wrapper's
   document and moves `document.activeElement` to the frame; decision 71's
   fresh-press signal is observable; the scripted `parent.focus()`/
   `self.focus()` attack and the stolen-focus order are answered
   `no_activation`; each engine's activation window, measured; and, per engine,
   whether a fresh-press signal that does not need the player to stop works
   (decision 77). Its result is the engine list of decision 41 and, per engine,
   which start rule of decision 77 applies.
1. **Protocol and the shell's gate.** W-38's amendments in the spec; the
   `controls` capability and the messages of section B in `shell`'s parser and
   bridge; the rate bound and the flood close (decision 43); the SDK version
   gate's check at `hello` and the `controls` answer's `sdk` field, with the
   compiled protocol floor (decisions 79 to 81, 86); unit tests of every field
   rule and reject order.
2. **The SDK package.** `packages/game-sdk-ts` per
   [add-a-package](../../.ai/skills/add-a-package/SKILL.md): the types moved
   from `shell`'s `./controller` (shell imports them type-only), `connect`, the
   `/testing` subpath and its build-output check, TSDoc; the deprecation warning
   and the blocked error (decision 83); every importer of `./controller` moved,
   no shim, a major changeset for `shell` (decision 54); the proof of decision
   93, unproven until here: `shell` taking the SDK as a development dependency
   only, its published `.d.ts` inlining the protocol's types through tsdown's
   `deps.dts.alwaysBundle`, with an exception to `tsdown.base.ts`'s
   `neverBundle` and `onlyBundle: []` for its declarations alone, and importing
   nothing from the SDK, asserted by the type-only build-output check (if the
   inlining cannot be done, the human decides); AGENTS.md's architecture rules,
   the packages' spec, and the lint import rules.
3. **The Wrapper's UI.** The grant from the redeem answer; the hidden bar; the
   menu's items (balance, cash-out, the free-bet picker, no Sound switch); the
   autoplay dialog for a game's request; the W-58 change, the frame inert while
   the dialog is open; the demo badge; toasts by mode; the configuration's
   policy floor and blocked versions in an optional `gameSdk` field keyed by SDK
   name (decision 90), validated at boot with issue codes that name the field,
   never the value (absent: the compiled floor only, nothing blocked or
   deprecated), by the verify page too under the same rule, unused there (V-3),
   with `tools/config-parity.test.ts` and the Pages configuration job
   ([client-kit.md](../../specs/client-kit.md#the-pages-sites-configuration))
   changed with it; and the "This game needs an update" cover, the menu's "Cash
   out" staying for an open round (decisions 79, 80, 94); `pnpm check:a11y`.
4. **The playground** (`pnpm dev:playground` inside `apps/wrapper`, decision
   46), with its banner for a `deprecated` or `blocked` SDK (decision 83), once
   the human decides its use of `contracts`' test-only entry.
5. **Docs**, the reference page's CI check, and the walkthrough e2e in its own
   CI job (decision 47); the compatibility table with the support promise and
   the deprecation policy (decisions 82 to 85).
6. **Examples** and ADR-025's allow-list entries (pinned, lifecycle scripts
   denied through `allowBuilds`, decision 70), with their smoke e2e.
7. **The reference game** on the SDK, with its custom-HUD mode.

## Alternatives

- **`se.controller/2`.** A clean schema for the HUD, at the cost of a second
  protocol and a negotiation. ADR-014's pattern carries it one way. Rejected
  (decision 23).
- **The operator grants the HUD**, or the game self-declares. Neither is a party
  the kit can hold to the backend's approval of each game. Rejected (decision
  3).
- **Hide only part of the bar.** Leaves two stake controls that can disagree.
  Rejected (decision 4).
- **Game-supplied toast text.** A spoofing channel into trusted UI. Rejected
  (decision 5).
- **Amounts as `number`.** Loses precision past 2^53 base units and invites
  arithmetic. Rejected (decision 11).
- **No activation check, relying on the gap alone.** A loop could bet at the gap
  rate with no press. Rejected (decision 9c).
- **Protocol types stay in `shell`.** A studio would install the Wrapper's
  headless core to get types. Rejected (decision 24).
- **A docs site or TypeDoc.** More tooling for v1 than plain Markdown and a
  checked reference page. Deferred (decisions 28, 29).
- **Decision 34's first update notice**: a console warning whenever a later SDK
  version exists, and below the oldest supported version only a refused grant,
  the game falling back to the bar. It nags studios and players' consoles for
  updates nobody needs, and lets a flawed SDK keep running. Rejected by the
  human (decisions 80, 83; ADR-026).
- **One floor only**, compiled into the Wrapper (blocking a known-bad version
  would need a release) or in the configuration (it could admit a version the
  Wrapper's code no longer speaks to). Rejected (decision 79).

## Tradeoffs

- A granted studio learns the player's balance and stakes (ADR-022).
- A game can fake the Wrapper's UI inside its own frame; the real one is always
  on top and reachable (decision 4).
- Activation proves a press, not intent: a game can make any press inside its
  frame a bet at the armed stake. Bounded, not prevented: one bet per idle
  activation window where no fresh-press signal works, one bet per press (with
  the gap and the depth) where one does (decisions 57, 71, 77).
- Without a fresh-press signal (decision 77), a granted game's next `start` or
  `navigate` waits until the player has stopped pressing for a whole activation
  window (about 5 s in Chromium), which overrides the gap of decision 20 and the
  depth of decision 45; a player who keeps tapping never frees it. `cashout` is
  not counted, so the game's own cash-out button answers a tapping player.
- Decision 57 (c) means any press on a Wrapper control (picking a free bet in
  the menu, closing the receipt, "Stop autoplay") blocks the game's `start`,
  `cashout`, and `navigate` for one activation window.
- The frame is live far more often for a granted game, so a hostile game's own
  press-handling runs more; every intent still meets the gate.
- More public surface to keep compatible: the SDK, its docs, its compatibility
  table, and four examples with their dependencies.
- A blocked SDK makes its game unplayable until the studio ships an update,
  possibly after a new certification. Decisions 82, 84, and 85 bound how often
  and how suddenly; only a flaw actively exploited is blocked at once (decision
  83).
- The SDK version gate rests on a version the game declares (decision 67): it
  keeps honest and careless studios off a known-bad SDK, and stops no hostile
  one; every security rule stays in the shell's gate and the Wrapper's checks.
- `requiredFrom` is compared on a clock in the player's browser (the rule is
  open; recommended: the injected clock corrected by W-6's server offset,
  compared as a UTC date). On the raw device clock, a clock set back delays the
  switch to `blocked`, and a clock set ahead shows a compliant game "This game
  needs an update" before its date; the server offset removes both, and listing
  the version as blocked in the configuration on that date makes the block firm.

## Impact

- **Specs:** W-38, W-57, W-58, W-61, W-74, the reference game's spec, the
  packages' spec, the shell package's spec; the e2e suite's spec (the
  playground, the example smokes, the walkthrough); the Wrapper's configuration
  (decision 79): an optional `gameSdk` field, absent meaning the compiled floor
  only with nothing blocked or deprecated, so documents written before it stay
  valid; issue codes that name the field, never the value; the verify page
  validates it by the same rule and does not use it (V-3), so
  `tools/config-parity.test.ts` changes with it; and the Pages configuration job
  ([client-kit.md](../../specs/client-kit.md#the-pages-sites-configuration)),
  which writes none until an environment sets one.
- **Contracts:** the Play API's `sessions:redeem` answer (backend-owned,
  ADR-023); the kit's side waits on the vendored document.
- **Packages:** a new leaf, `@intraverse/se-game-sdk-ts`; `shell`'s
  `./controller` subpath removed in a clean cutover (ADR-024).
- **Apps:** the Wrapper; the reference game; the playground; `examples/*`, added
  to `pnpm-workspace.yaml`'s `packages`.
- **Supply chain:** four example-only development dependencies (ADR-025), with
  `check:deps` scoped so they are allowed in `examples/*` only; the
  walkthrough's install under the repository's pnpm policy (decision 72).
- **Docs:** `docs/game-sdk/`, its compatibility table with the support promise
  and the deprecation policy (decisions 82 to 85).

## Migration considerations

- Ship the Wrapper and shell that accept `controls` before any SDK release that
  asks for it (section I).
- `shell`'s `./controller` subpath goes when the SDK ships, with no re-export
  shim and a major changeset for `shell` (decision 54); every importer in this
  repository, the reference game included, moves in the same change.
- Games that do not use the SDK are unaffected.

## Unresolved questions

The draft's Q1 to Q13 are answered by decisions 39 to 51. What stays open:

- **The grant field's name and shape** (backend). Decision 39 fixes its place
  (an optional object beside `gameOrigin`); the name, the shape, and whether it
  names toast modes are the backend's (the SDK floor is the Wrapper's, decision
  79). The kit's side is blocked on it.
  <!-- TODO: the backend's contract name and shape. -->
- **Activation propagation across engines** (slice 0, decision 69). That a press
  in a cross-origin frame gives the Wrapper's document transient activation,
  that decision 71's fresh-press signal is observable, that the scripted focus
  attacks fail, and each engine's window must be proven by e2e tests in
  Chromium, Firefox, WebKit, touch emulation, and real iOS Safari 18 before any
  other slice (decision 76); an engine that fails gets no grant (decision 41).
  <!-- TODO: the e2e proof per engine. -->
- **The playground and `contracts`' test-only entry** (needs the human). The
  playground's rounds pass W-84 only with the vectors of the test-only entry.
  AGENTS.md allows a served page to reach it only through `apps/wrapper/dev/`,
  the human's exception. Whether `pnpm dev:playground` may do the same is the
  human's decision (decision 46; "Challenged in review").
  <!-- TODO: the human's decision on the playground's use of the test-only entry. -->
- **The configuration's exact shape** (decisions 79, 90). Recommended: an
  optional
  `gameSdk: { [sdkName]: { minimum?: string | { [major]: string }, blocked?: { range: { from?: string, below: string }[], advisory?: string }[], deprecated?: { range: { from?: string, below: string }[], requiredFrom: string, advisory?: string }[] } }`,
  keyed by SDK name (decision 90), absent meaning the compiled floor only,
  nothing blocked or deprecated. No range-string grammar: `range` is a list of
  bounds `{ from?: string, below: string }` (semver versions, `from` inclusive,
  `below` exclusive), and `minimum` is one version or a floor per major
  `{ [major]: version }`, so an older major may keep its own floor; a major with
  no entry has no floor beyond the compiled one, and a list of bounds matches a
  version inside any of them (a union). Versions are compared by plain semver
  precedence, **pre-releases included** (so `1.4.2-rc.1` is below `1.4.3`, and
  `{ below: "2.0.0" }` also covers `2.0.0-rc.*`), build metadata ignored, by a
  hand-written comparator of a few dozen lines in the configuration loader and
  the verify page's validator, with no new dependency. `requiredFrom` a date
  `YYYY-MM-DD`; `advisory` a GitHub-style advisory id,
  `^GHSA(-[23456789cfghjmpqrvwx]{4}){3}$`, or a docs path,
  `^/docs/game-sdk/[a-z0-9/-]{1,120}$`, enforced by the configuration validator
  (which refuses the document) and by the SDK's parser; validated by the
  configuration loader with the rest of the document, and by the verify page
  under the same rule (V-3), each issue naming the field, never the value. With
  a floor per major, decision 79's "the higher of the two" becomes: a version
  must satisfy both the compiled floor and the configured `minimum`.
  <!-- TODO: the configuration's shape. -->
- **The backend's registry** (decision 79). Whether it should also record each
  approved game's SDK version. Recommended: later, as defense in depth; not
  needed for v1. <!-- TODO: the backend's registry and SDK versions. -->
- **The "needs an update" cover** (decision 80). Its exact words and its
  accessibility. Recommended: the cover pattern of W-57's other covers, one
  alert, the round line absent. A round left open stays cash-out-able from the
  menu (decision 94, "Challenged in review").
  <!-- TODO: the cover's words and accessibility. -->
- **The clock** (decision 83). Recommended: `requiredFrom` is compared on the
  Wrapper's injected clock corrected by the server offset W-6 measures from the
  redeem's `Date` header (taken before the frame mounts, so known at `hello`),
  as a UTC date. On the raw device clock, a clock set ahead would block a
  compliant game early, and one set back would block it late.
  <!-- TODO: confirm the clock rule. -->
- **"Patch and minor releases are never forced", beside a security fix**
  (decision 82). A security fix under decision 82 (a) may ship in a patch.
  Recommended: read the rule as "a release is never forced for anything but
  decision 82's (a) or (b)", so a security fix shipped in a patch may be forced.
  **Needs the human's confirmation.**
  <!-- TODO: the human's reading of decision 82's last sentence. -->

## Challenged in review (2026-12-17)

The reviews challenged these decisions (human ones, and the D decisions marked
so). Each stands as recorded until the human confirms or amends it; the
recommendation is ours, chosen under the human's delegation, and is not applied.

- **Decisions 2 and 20 (and 45, D), through decisions 71 and 77 (D), the pace of
  starts** (pull request review). Risk: with decision 71's only fresh-press
  signal, a granted game's starts are a whole idle activation window apart
  (about 5 s in Chromium), so the 500 ms gap of decision 20 never applies, an
  `overlap` game gets one start per idle window instead of the depth (decision
  45, and through it decision 2's overlapping rounds), and a tapping player
  never frees the next start. Proposed: decision 77 (count `start` and
  `navigate` only; slice 0 looks for a fresh-press signal that keeps decisions
  20 and 45 where it works; the idle-window rule elsewhere). The alternative is
  a looser bound (several starts per window, so one press could place up to that
  many bets). Recommended: decision 77. **Needs the human's confirmation**;
  decisions 2, 20, and 45 stand as written until then.
- **Decision 16, through decision 52 (D), sound** (pull request review). Risk:
  decision 16 says the Wrapper's own sounds are off, but the Wrapper makes none;
  decision 52 reads it as hiding the menu's Sound switch for a granted game.
  Proposed: decision 52. Recommended. **Needs the human's confirmation.**
- **Section G's reading of decision 19 (D), through decision 78 (D), the reveal
  hold** (pull request review). Risk: as section G first read it, a hostile game
  decides when the menu's balance and the receipt's result appear, up to 10 s
  per round and back to back while the player keeps betting, exactly while it
  draws its own numbers. Proposed: decision 78 (the hold does not govern the
  menu or the receipt for a granted game, as ADR-019 limits it to the bar).
  Recommended.
- **Decision 25, the package name** (pull request review; low). Risk:
  `@intraverse/se-game-sdk-ts` departs from ADR-001's naming rule
  (`@intraverse/se-client-<name>`), which the release tooling builds in
  (`tools/package-tarball.ts`'s `PUBLISHED_PACKAGES` and `packageNameOf`, and
  the type-only build-output check in `tools/build-output-type-only.ts`, which
  looks only for `@intraverse/se-client-`), and from the packages spec's install
  line; ADR-024 records the departure as an amendment. Proposed: keep the name
  and amend the rule (ADR-024), or follow the rule with
  `@intraverse/se-client-game-sdk`. Recommended: the human's name, with the
  amendment recorded. **Needs the human's confirmation.**
- **Decision 20, the minimum gap** (finding 6). Risk: W-61's `minIntervalMs` has
  no floor above 0, so a policy of 0 removes the gap for game starts, and an
  autoplay setting governs manual starts. Proposed: the gap for game starts is
  `max(minIntervalMs, 500 ms)`. Recommended.
- **Decisions 4 and 9, the stake swap** (finding 7). Risk: the game can arm €100
  while drawing €1, and the player has no Wrapper-side check before the bet (the
  threat table says so). Proposed: a small Wrapper-owned armed-stake chip beside
  the receipt and the menu, uncoverable (fairness information, in line with
  decision 4's "everything fairness needs"; it is not the bar), or a Wrapper
  confirm when the armed stake rises above the last confirmed one. Recommended:
  the chip.
- **Decision 5, status toasts** (finding 8). Risk: with `toasts: "game"`, a
  hostile game can hide `unconfirmed` and `offline`, so the player believes a
  move or cash-out landed. Proposed: `unconfirmed` and `offline` are always the
  Wrapper's, whatever the mode. Recommended.
- **Decision 11, the balance** (finding 13). Risk: the balance goes to a
  third-party origin for the whole session, while the ladder is already capped
  to it and `insufficient` comes back as a reject. Proposed: no `balance` to the
  game (or only an "enough for the armed stake" flag); the menu shows it. If
  `balance` is dropped, the ladder is sent without the balance cap (every stake
  the session allows), and a start over the balance gets `insufficient`, since a
  capped ladder still bounds the balance to one step. This keeps decision 10:
  W-31's stepper draws its options from the Snapshot's `suggestedBets` within
  `minBet` and `maxBet`, above the balance included, and only stops plus and Max
  at the highest affordable one
  ([rendering from the Snapshot](../../specs/wrapper/rendering-from-the-snapshot.md),
  "The bet stepper"), so an uncapped ladder is its source, not a departure from
  it. Recommended: no `balance`.
- **Decision 13, free bets** (finding 14). Risk: a game's `start` spends an
  armed free bet on any press (meanwhile `armed` holds the grant's stake,
  decision 74). Proposed: a free-bet start only from the Wrapper's own control.
  Recommended.
- **Decision 15, autoplay for steps games** (second review, O8; low). Risk:
  decision 64 makes HUD autoplay book-only, which narrows decision 15 for steps
  games; it is consistent with W-61 today. Proposed: keep decision 64 until
  RFC-010's steps autoplay lands. **Needs the human's confirmation.**
- **Decision 36, the onboarding measure** (second review, C4). Risk: decision 36
  says the 30 minutes are measured by a walkthrough CI runs; decision 68 moves
  that check to a person before each SDK minor release and gives CI a 5-minute
  budget, since a CI run cannot measure a person's time. Proposed: decision 68.
  **Needs the human's confirmation**; decision 36 stands until then.
- **Decisions 42 and 57 (both D), picks by script** (second review, O1). Risk:
  `action` (a pick) needs no activation, so in Cash or Crash a script can keep
  picking until the round crashes and take the cash-out away; the same holds for
  every game under W-38 today (the threat table lists it as a residual risk).
  Proposed: require decision 57's (a) to (c) for `action` from a granted game,
  not counted by decision 71 (as `cashout`, decision 77), so a real player's
  quick picks pass while a script with no press is refused. Recommended.
- **Decision 14, frame input** (finding 28). Risk: a live frame while a start is
  in flight gives a hostile game more presses to turn into commands. Proposed:
  the frame inert while a start is in flight. Recommended.
- **Decision 17, `navigate`** (finding 5). Risk: an attack surface for no new
  ability, since the menu already offers lobby and deposit; decision 61 bounds
  it meanwhile. Proposed: drop `navigate`. Recommended.
- **Decision 30, the examples** (finding 26). Risk: four engines are four
  dependency trees to audit and four smokes. Proposed: vanilla plus one engine
  (PixiJS) in v1. Recommended.
- **Decision 34, the update notice** (finding 29). Risk: the outdated-SDK
  console warning shows in players' consoles in production. **Resolved by the
  human on 2026-12-17** (decisions 83 and 86): nothing ever says that a later
  SDK version exists; only a deprecation warning (one per page, production
  included) and a block.
- **Decision 31, the playground and the test-only entry** (finding 10). Risk:
  the playground needs `contracts`' test-only entry, which AGENTS.md allows only
  for `apps/wrapper/dev/`. Proposed: allow `pnpm dev:playground`, serve-only
  inside `apps/wrapper`, the same exception (decision 46). Recommended; the
  human decides.
- **Decisions 79 to 81, through decision 90 (D), the gate per SDK name** (pull
  request review). Risk: decision 79 names one protocol floor; decision 90 keys
  every floor and list by `controls.sdk.name`, and a name with no entry gets
  `ok`, so any SDK the Wrapper has no entry for (one in another language, or a
  renamed fork) skips decisions 80 and 81's gate. Proposed: decision 90, since
  the Wrapper cannot judge the version of an SDK it does not know, and the gate
  is hygiene, not security (decision 67). The alternative, blocking an unknown
  name, would refuse every SDK in another language until the Wrapper lists it.
  Recommended: decision 90. **Needs the human's confirmation.**
- **Decision 27, through decision 91 (D), an ungranted game's `pick` and
  `revealed`** (pull request review). Risk: decision 27 says commands settle on
  the Wrapper's answer, but W-38 answers a pick from a game that is not granted
  only with a `reject`, and `revealed` not at all, so a promise that waits for
  an answer would time out on every good pick. Proposed: decision 91 (`pick`
  resolves on the `snapshot` that shows it, `revealed` once posted).
  Recommended. **Needs the human's confirmation.**
- **Decision 80's cover with a round open, through decision 94 (D)** (pull
  request review). This RFC left to the human whether the "This game needs an
  update" cover offers a cash-out for a round left open by an earlier load.
  Risk: the player's open round sits behind a cover with no way out. Proposed:
  decision 94 (the menu's "Cash out" stays, as decision 62 rules for a closed
  bridge, and the cover says so). Recommended. **Needs the human's
  confirmation.**
- **Decisions 4, 23, 34, and 35, through decision 96 (D), the grant in two
  phases** (pull request review). Risk: decision 4 hides the bar for a granted
  game; decision 96 hides it only once the game acknowledges the grant with
  `controlsAck`, and keeps it for the session when no acknowledgement reaches
  the Wrapper in time. Decision 34's timeout no longer decides the fallback; the
  Wrapper's first message does. Decision 23's one `controls` message gains a
  second, withdrawing `controls`. Decision 35 grows: a granted game must also
  drop its HUD during the session, on `grantWithdrawn`. Proposed: decision 96,
  so a late or lost `controls` never leaves the player with neither HUD.
  Recommended. **Needs the human's confirmation.**
- **Decisions 80 and 81, through decision 95 (D), a version that is not semver**
  (pull request review). Risk: a `controls.sdk.version` that is not semver fails
  the `hello`, so the game lands on its fallback under the bar and never reaches
  the gate; a careless game skips the gate this way. Proposed: decision 95,
  acceptable for a hygiene control (decision 67), since a hostile game can skip
  the gate anyway (decision 81). Recommended. **Needs the human's
  confirmation.**
