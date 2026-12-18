# The game-owned HUD

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **accepted by the human, 2026-12-17**
([RFC-013](../../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md), with
[ADR-022](../../decisions/ADR-022-amounts-to-a-granted-game.md) to
[ADR-026](../../decisions/ADR-026-the-game-sdk-version-gate.md)). Built in
RFC-013's slices 0 to 7. The game's side is the SDK,
`@intraverse/se-client-game-sdk-ts` ([the packages](../client-kit/packages.md)).

A game the backend approves may draw its own HUD: its stake control, bet button,
cash-out, and autoplay settings, in its own art, with the Wrapper's control bar
reduced to a band. The game sends **intents** over `se.controller/1`
([W-38](./the-game-iframe-and-the-controller-boundary.md)); the Wrapper checks
each one and calls the shell's own use cases, which re-check it as they do for
the bar. The Wrapper keeps every part that fairness, evidence, and errors need.
Studios are treated as hostile code (RFC-013 decision 1): every rule below holds
whatever the game does, and whatever SDK version it claims. The key and the play
token never cross the boundary; only the shell builds and signs.

A game that is not granted (no grant in the session, a refused grant, an older
Wrapper, or an engine with no per-click signal) plays under W-38, W-57, and
W-58. **The blast radius** (RFC-013 decisions 131 and 133, D, 2026-12-18): a
session without the grant runs none of the HUD's code, which stays in the
Wrapper's one SRI-checked script (a chunk loaded by `import()` would load
without SRI). The accepted changes it does see are: `allow="autoplay"` on the
game's frame (W-37); `payment=(self)` and `web-share=()` in the Wrapper's
headers, and the verify page's embedded policy
([client-kit.md](../client-kit.md#how-the-wrapper-reaches-the-superengine-origin));
the parse of `gameSdkDenyOrigins`
([Configuration](../wrapper.md#configuration)); "Stop on any win" in the book
autoplay popover (W-61); the menu's "Cash out" on the "game not compatible"
cover (W-105); `reject` with `not_granted` to its commands instead of silence
(W-105); and steps autoplay (W-61), behind the `stepsAutoplay` configuration
switch.

- **W-104. The grant.**
  - **Where it comes from** (ADR-023). Only from the `sessions:redeem` answer,
    as an optional object `controls` beside `gameOrigin`, set by the backend
    from its approval of each game; absent means not granted; today it has no
    members. The operator cannot set it: nothing of `se.operator/1` or the
    launch carries it. `play-client`'s redeem reader reads it as present or
    absent and gives the shell a boolean, kept for the session's life. A grant
    trusts the studio's origin, not reviewed code: the backend binds each
    approval to the game's version, code, origin, and path (S2), and two levers
    withdraw it (decision 122, S1): the backend's revocation, read at redeem
    (backend-owned, by name only), and the Wrapper's emergency switch, the
    configuration's top-level `gameSdkDenyOrigins`
    ([Configuration](../wrapper.md#configuration)), changed only by a
    configuration redeploy: when the session's `gameOrigin` is on that list the
    game is mounted ungranted, its `controls` answered `granted: false` as in
    any ungranted session (the SDK gate still runs), and it plays under the bar
    with no cover.
    <!-- TODO(play-api): the redeem answer's `controls` is the backend's proposal, not yet in the vendored Play API document. Built against the in-repo fake Play API from a hand-written type (the `previousRound` precedent, W-40a); replace it with the generated type once the document carries the member. -->
  - **Where the engine allows it** (RFC-013 decisions 41, 97, 123). The Wrapper
    grants nothing where `navigator.userActivation` is missing, or where its
    document has no W-106 silent consumer that its permissions policy allows
    (`PaymentRequest` with `payment`, `navigator.share` with `web-share`, read
    through `document.permissionsPolicy` or `document.featurePolicy` where one
    exists; desktop Firefox has neither consumer today). No engine is named:
    everywhere else W-106's self-check decides, start by start, and an engine
    where it fails loses the grant at its first start.
  - **The request.** A game asks in its `hello` with the `controls` capability
    and the `controls` field (W-38): exactly `{ toasts, sdk? }`, `toasts`
    `"game"` or `"wrapper"`, and `sdk`, when present, exactly
    `{ name, version }` (`name` 1 to 64 characters, `version` a semver version
    of at most 32 characters). `sdk` is optional: a game that speaks the
    protocol without the SDK leaves it out and skips the gate (W-110). A `hello`
    that declares `controls` but not `reveal` is answered `controls` with
    `granted: false` (decision 65); the SDK adds `reveal` to its `hello` with
    `controls` (decision 126). The SDK version gate (W-110) runs first, then the
    grant.
  - **The answer.** The Wrapper answers once, and only once, right after the
    accepted `hello` and before any other message, with `controls`, exactly
    these fields:
    - `granted`, a boolean: true only when the session holds the grant, the
      engine allows it, and the gate did not block;
    - when `granted` is true, and only then: `toasts`, the `hello`'s value;
      `mode`, `"real"` or `"demo"` (W-102); `unit`, the session's currency, the
      Snapshot schema's `Unit` (`^[A-Z0-9]{2,10}(-[A-Z0-9]{2,10})?$`); and
      `decimals`, an integer from 0 to 77, the Snapshot `Amount`'s;
    - always `sdk`, exactly `{ status, requiredFrom?, advisory? }`: `status`
      `"ok"`, `"deprecated"`, or `"blocked"`; `requiredFrom`, a date
      `YYYY-MM-DD` in UTC, present exactly when `status` is `"deprecated"`;
      `advisory`, optional and never with `"ok"`, a GitHub advisory id
      (`^GHSA(-[23456789cfghjmpqrvwx]{4}){3}$`) or a docs path
      (`^/docs/game-sdk/[a-z0-9/-]{1,120}$`), never free text (W-110). A `hello`
      without `sdk` gets `{ status: "ok" }`.
  - **In two phases** (decision 96). After a granted `controls` the Wrapper
    keeps its bar and sends nothing more until it accepts the game's
    `controlsAck`; only then does the grant take effect: the bar becomes the
    band (W-108) and the order of W-107 follows. Before the ack, a command of
    W-105 gets `not_granted`. With no ack within 5 s on the injected clock, the
    Wrapper keeps its bar for the session and plays the game as not granted,
    W-38's messages starting from that deadline. A `controlsAck` that arrives
    after that deadline with none accepted withdraws the grant (below).
  - **The withdrawal** (RFC-013 decision 125, amending 35). The Wrapper
    withdraws a grant on a late `controlsAck`, or when W-106's self-check fails.
    It sends nothing to the game: the bridge closes (nothing more sent or
    accepted), and the Wrapper reloads the game's frame and mounts it ungranted,
    with its bar, for the rest of the session; the session grants no later mount
    once a withdrawal happened. The SDK has no withdrawal event; it ignores a
    second `controls`.
  - **When the grant ends or is never taken** (a `hello` without `controls`, a
    refused or blocked grant, the ack's deadline, a withdrawal), the bridge
    disposes W-106's activation port: the Wrapper's presses are no longer marked
    or consumed, and no later grant is offered.
  - **The bridge's close** (decision 133). When the bridge closes for any reason
    (not compatible, a flood's included; blocked; the session changed; a
    remount), the grant ends: nothing more is sent to the game, the activation
    port is released, and no reload is asked for (unlike a withdrawal). A start
    whose dialog was open when the grant ended starts nothing.

- **W-105. The commands and their checks.**
  - `stake`, `start`, `cashout`, and `autoplay` are accepted only from a game
    whose grant took effect (W-104); from any other game, a well-formed one with
    a valid `id` is answered `reject` with `not_granted`, anything else is
    ignored (decisions 59, 60). `action` stays W-38's for every game.
  - `id` is 1 to 64 characters from `[A-Za-z0-9_-]` for every command; an `id`
    already pending fails the schema. At most 8 commands are pending; a ninth is
    ignored. Every command gets exactly one `ok` or `reject`, unless the bridge
    closes first; one ignored by the schema, the rate bound, or the pending
    bound gets nothing.
  - **The rate bound** (decisions 43, 62; decision 133, D, 2026-12-18: a granted
    session only). In a session whose game is granted, at most 20 game messages
    a second, counted by the bridge before parsing, on every message from the
    frame's source; the excess is ignored. A game not granted is not rate-bound,
    as before RFC-013. After 5 s of sustained flooding over the bound, the
    bridge closes as "game not compatible". After any close, an open round stays
    cash-out-able from the menu's "Cash out" (W-108), and the cover says the
    game was closed.
  - **`stake`** arms a stake: its `amount` is one of the ladder's `value`s last
    sent in `money` (W-107), else `not_on_ladder`; `not_now` while the frame is
    inert (W-109), a free bet is armed (W-112), or a Wrapper autoplay run goes.
    It needs no activation. The Wrapper sends the `money` carrying the new
    `armed` before it answers, so the game sees it before `ok`; when no such
    `money` went (it failed its own check), the answer is `failed`. Arming a
    stake never ends a Cancel's hold (W-106).
  - **`start`** (from a game whose grant took effect, the bullet above) is
    checked in this order, the first failure answering:
    1. the frame live (W-109) and the bar's own controls not held (no start,
       cash-out, or "Check again" in flight, and, for an `overlap` game, a place
       free, W-100), no free bet armed in the menu (W-112), and no Wrapper
       autoplay run, else `not_now` (the same for `stake` and `cashout`);
    2. `amount` equals the armed stake, else `stale`;
    3. `amount` on the current ladder, else `not_on_ladder`;
    4. no Cancel's hold while `amount` is above the baseline (W-106), else
       `cancelled`;
    5. no start in flight: one at a time for every granted game, `overlap`
       included (decision 124, amending 45); a start waiting on W-106's confirm
       or on the "Keep playing" check counts; and, since the last accepted
       start, a gap of at least `max(minIntervalMs, 500 ms)` on the injected
       clock, where `minIntervalMs` is the Snapshot policy's (W-61) and 0
       without one, else `too_soon` (decisions 20, 100);
    6. W-106's check then consume, else `no_activation`;
    7. W-106's "Keep playing" check, after 25 starts since the player's last
       press in the Wrapper's document, else `cancelled`; it opens only when
       step 8's confirm is not due (a start opens at most one dialog, decision
       133);
    8. W-106's confirm of a raised stake, else `cancelled`;
    9. `amount` at most the balance, else `insufficient`. It comes after the
       consumption and the confirm, so that no answer tells the game anything
       about the balance without costing the player a press (decision 103: no
       balance to the game; decision 122, S4).

    Only then does the Wrapper call the shell's start, which re-checks the stake
    against the Snapshot as it does for the bar. `ok` means the shell's call
    returned; the round's state follows in `snapshot` and `money`. A call that
    fails is answered `failed`, and the Wrapper shows the status as it does for
    the bar, for an `overlap` game through the same overlap wiring (a
    `ROUND_ACTIVE` while the page's rounds are in flight shows "every place is
    taken", W-100).

  - **`cashout`** (steps): `not_now` under the conditions of `start`'s step 1 (a
    free bet or a Wrapper run aside, W-111) or with no cash-out open; then
    W-106's activation read (`isActive` true), not consumed, else
    `no_activation`. Then the shell's cash-out, as for the bar.
  - **`action`** (a pick) from a granted game: W-38's checks (W-23), then
    W-106's check then consume, as for `start`, else `no_activation`: one pick
    per press (decision 122, S6, reversing decision 107). It is answered `ok`
    once the shell's pick use case accepted it. From an ungranted game it stays
    W-38's, needing no activation.
  - **`revealed`** with an `id`, from a granted game, is answered `ok`; it needs
    no activation.
  - **`autoplay`** is W-111's.
  - No message carries text from the game to the Wrapper, and no message names a
    URL: the menu's lobby and deposit stay the Wrapper's own (W-49f); the game
    has no command for them (decision 109).

- **W-106. Check then consume** (RFC-013 decision 97; measured by T-95).
  - **The signal.** A press inside the game's cross-origin frame makes the
    Wrapper's own `navigator.userActivation.isActive` true within a millisecond,
    in Chromium and WebKit, by mouse and by touch; it stays true for the
    engine's activation window (about 5 s) unless consumed. This is the only
    signal the Wrapper reads. Focus and blur are never a signal: a game can
    raise them with no press (`parent.focus(); self.focus()`), and a stolen
    focus leaves `isActive` unchanged. No focus condition is checked.
  - **The check, then the consumption.** The Wrapper accepts a game's `start`
    only while its own `isActive` is true. It then consumes the activation,
    synchronously, through a **silent consumer**: an API that consumes transient
    activation in every frame of the tab, shows nothing, and rejects. It tries,
    in this order, each only where it exists, and stops at the first that
    consumes:
    1. `new PaymentRequest([{ supportedMethods: "basic-card" }], ...)`, a method
       named by a plain name, not a URL, so nothing is fetched, then `.show()`,
       which rejects `NotSupportedError` or `UnknownError` with no UI (consumes
       in Chromium; needs `payment` allowed to the Wrapper's document, W-49h);
    2. `navigator.share({})`, invalid data (rejects `TypeError` at once, before
       any sheet; consumes in WebKit, and the same way in a full Chromium that
       has it, the headless shell having none; needs `web-share` allowed to the
       Wrapper's document, W-49h).

    After each call it reads `isActive` again: the activation counts as consumed
    only when it now reads `false`. The API's presence proves nothing; only this
    **self-check** does. Every synchronous throw (for example a `SecurityError`
    from `new PaymentRequest` where `payment` is not allowed) and every
    rejection of a consumer is caught and dropped.

  - **The outcome.** `isActive` false before the consumer: `no_activation`.
    `isActive` true and the self-check passing: the check passes (step 5 of
    W-105). `isActive` true and no consumer clearing it: `no_activation`, and
    the Wrapper withdraws the grant once (W-104), since this engine has no
    per-click signal; the game falls back to the bar.
  - **One start per press.** Consumed, the activation is gone in every frame, so
    the next `start` needs a new press. With the gap of W-105, five presses 300
    ms apart give five starts, each accepted within about 11 ms of its press
    (T-95).
  - **Keys** (measured by T-95). In the game's frame Enter, Space, a letter, and
    Tab each activate, and check then consume gives exactly one start per press;
    Enter activates on `keydown`, Space on `keyup`. Escape never activates. A
    modifier key alone activates in WebKit only. A held key's auto-repeat
    `keydown` activates again each time, so a held key gives one start per
    repeat, bounded by the gap of W-105 (at least 500 ms, decision 100) and by
    the confirm of a raised stake (below). It is the player's own held key: a
    measured, accepted bound (D).
  - **Back to back** (measured by T-95). Eight presses about 1 ms apart gave
    eight consumptions and eight starts: a pending `show()` never blocks the
    next consumption (each rejects at once, `NotSupportedError` or
    `UnknownError`; `share` rejects `TypeError` at once), so the self-check
    never fails falsely after the Wrapper's own consumption. Activation is a
    flag, not a count: presses the Wrapper has not yet acted on merge into one
    activation, so they give at most one start.
  - **The Wrapper's own presses.** Any trusted activation-triggering event in
    the Wrapper's own document (`keydown`, `keyup`, `pointerdown` or
    `mousedown`, and `touchend`; Space activates on `keyup`), on any target, a
    control or not (the check scrim, an empty part of the page, a cover, the
    menu, the receipt, a dialog), marks the current activation as the Wrapper's:
    the Wrapper listens for them in the capture phase on its document. While the
    mark stands, a game's `start` gets `no_activation` at step 5 and nothing is
    consumed for it, and so does every other command that needs activation
    (`cashout`, a granted `action`, `autoplay`). The Wrapper consumes the
    activation the same way (the silent consumers and the self-check) after its
    own handling of `click`, `keydown`, `keyup`, `pointerup`, `pointercancel`,
    and `touchend`, on every target, so a Wrapper control that needs the
    activation on its `click` (a link, the clipboard, the signing window) still
    has it. A press held as the pointer leaves the Wrapper's document onto the
    game's frame, or off the page (a trusted `pointerout` or `mouseout` with a
    button down, its `relatedTarget` the frame or `null`), is consumed at once,
    since its release and `click` will never reach the Wrapper. The mark clears
    once `isActive` reads `false` (consumed, or the window expired), or 6 s
    after the Wrapper's last activation-triggering event (the engines' 5 s
    transient activation plus a 1 s margin), after which a live activation can
    only come from a later press; so a press that ends where the Wrapper never
    sees it delays the game's commands by at most 6 s (D, 2026-12-17). On a
    touch release (`touchend`, or `pointerup` with `pointerType` `"touch"`) the
    Wrapper consumes at the `click` that follows, or `TOUCH_CLICK_WAIT_MS` (1 s)
    later, the mark holding the game off meanwhile (decision 122, S8). When that
    consumption fails the self-check, the Wrapper withdraws the grant (W-104),
    as for a game's `start`. So a held press, a touch, a press off any control,
    and a key press in the Wrapper never lend a start to the game.
  - **"Keep playing"** (decision 122, S3). After `KEEP_PLAYING_STARTS` (25) game
    starts since the player's last trusted press in the Wrapper's document, the
    Wrapper asks before the next one, in the confirm's dialog and before the
    raise confirm: "Keep playing at" and the stake's `formatted`, and "The game
    has placed bets since your last press here.", with "Stop" (focus starts
    here) and "Keep playing". The shell counts; the count restarts only at a
    trusted pointer press (`pointerdown`, a touch's included) in the Wrapper's
    document, never a key press, and never a press inside the Wrapper's own
    dialogs: once a dialog closes, its presses are not counted. A Stop, Escape,
    or timeout keeps the count, so the game's next start asks again; a Yes in
    either dialog restarts it (decision 133). So a keyboard-only player is asked
    every 25 game starts. That is a fair trade against stolen focus: a key press
    lands wherever the focus is, and a game can move the focus to the Wrapper's
    document so the player's keys meant for the game would reset the count; a
    pointer press lands only where the player points. Stop, Escape, the
    backdrop, or 30 s with no answer answer the start `cancelled`; the 1 s guard
    and the covered check below apply. A start opens at most one dialog: the
    raise confirm when its stake is above the baseline, else the "Keep playing"
    check when due; either's Yes counts the starts again from 0 (decision 133,
    D).
  - **A raised stake needs the player's confirm** (RFC-013 decision 120, the
    human's): when a game `start`'s stake is higher than the last stake the
    player bet with in this session, the Wrapper asks the player to confirm it.
    That last stake, the **baseline**, is the session's `bet.defaultBet`
    (server-set) at first; then the stake of the last accepted start, confirmed
    or not, or of a Wrapper autoplay run; a free bet never changes it. When a
    game `start`'s `amount` is higher than the baseline (a `bigint` comparison
    of base units in the session's unit, W-34), the Wrapper, after step 6 of
    W-105, opens a small confirm of its own over the frame: "Bet" and the
    stake's `formatted` text as the bar shows it, with "Confirm" and "Cancel",
    and, once the player has had an accepted bet, "Your last bet:" and the
    baseline's `formatted` (S5); never a JavaScript `number`. It opens before
    the balance check (S4). The frame is inert while it is open (W-109). Focus
    starts on Cancel, and Confirm ignores any press whose `pointerdown` began
    less than 1 s after the confirm opened or after the last press inside it, as
    the autoplay dialog's Start does (W-111). A lone `click` with no press
    before it (a screen reader's) is accepted, timed from the confirm's opening;
    a `click` after a press is timed from that press (D, 2026-12-18). Its
    Confirm press is the Wrapper's own press (the rule above): consumed, never
    lent to the game. On Confirm the start goes on (the shell's start), and once
    accepted its stake becomes the baseline. Cancel, Escape, a press outside it,
    30 s with no answer on the injected clock, or any state that makes the frame
    inert for another reason close it and answer the start `cancelled`. After
    the raise confirm closes so, for `CANCEL_HOLD_MS` (30 s), or until a start
    at or below the baseline goes ahead, every `start` above the baseline is
    answered `cancelled` with no dialog (S5; decision 133); arming a stake never
    ends the hold, since `stake` needs no press. A stake at or below the
    baseline goes straight through, and once accepted becomes the baseline. The
    SDK waits at least 35 s for the answer to a `start`, so a confirm never ends
    as its `"timeout"`.
  - **Covered buttons** (decision 122, S9). Where the browser has
    IntersectionObserver v2 (Chromium, `isVisible` on its entries), each open
    dialog's going-on button (Confirm, "Keep playing", the autoplay dialog's
    Start) is watched with `{ trackVisibility: true, delay: 100 }`: a press on
    it does nothing until the observer has reported it visible, nor while it is
    reported covered or transformed; the dialog stays open and shows "This
    button is covered by the page. Make sure nothing covers the game, then try
    again." (`hud.covered`). Elsewhere the 1 s guard alone holds. So the
    operator's page must not scale, fade, filter, or overlap the Wrapper's
    iframe (W-49h; decision 133).
  - **Two windows or tabs.** Activation is per page: a press in another tab or
    window never activates this Wrapper's document, and one tab's consumption
    never reaches another, so W-14's other-tab rule needs nothing more here.
  - **Read, not consumed.** A granted game's `cashout` and `autoplay` (W-111)
    need `isActive` true when the Wrapper accepts them, and do not consume it; a
    granted `action` consumes it, as `start` does (W-105). `stake`, `revealed`,
    and `controlsAck` need none.
  - **What it proves.** A recent real press in the game's frame, not what was
    pressed nor that it was meant as a bet: a game can turn any press in its
    frame into one start at the armed stake. Bounded to one start per press, the
    gap, one start in flight, and the "Keep playing" check every 25 starts; a
    stake above the baseline also needs the player's confirm (above), so a game
    that arms a higher stake and starts in the same handler cannot bet it
    unseen. A held key counts as one press per auto-repeat (Keys, above): a
    player holding a key in the game's frame can place one start per gap at a
    stake no higher than the baseline, a measured bound accepted (D).

- **W-107. What a granted game is sent** (ADR-022).
  - **`money`**, exactly `stakes`, `armed`, `payout`, and `banked`, each an
    amount or `null`, `stakes` a non-empty array of amounts, ascending. No
    balance (decision 103): the menu shows the balance (W-108).
    - `stakes` is the ladder W-31's stepper draws from, uncapped by the balance:
      the Snapshot's `bet.suggestedBets` within `minBet` and `maxBet`; a start
      above the balance is answered `insufficient` (W-105).
    - `armed` is the stake the game armed (the session's `bet.defaultBet` until
      it arms one); `payout` the round's payout once the Snapshot carries one;
      `banked` the Snapshot's `bankedAmount`.
    - **An amount** is `{ value, formatted }`, exactly these fields: `value` a
      string of base units matching `^(0|[1-9][0-9]{0,29})$`, in the `unit` and
      `decimals` of the `controls` answer; `formatted` the Wrapper's own text, 1
      to 64 characters (the Snapshot `Amount`'s bound). Never a JavaScript
      `number`.
    - Sent when the grant takes effect and on every change, never twice with the
      same values.
  - **`autoplayPolicy`**, exactly `counts` and `requireLossLimit`: `counts` the
    session policy's round counts (whole numbers, ascending, never money), or
    `null` when autoplay is off in this session (the policy off, or a free bet
    armed in the menu); for a book game and a steps game alike (W-61);
    `requireLossLimit` the policy's, `false` with `null`. Sent right after the
    first `money` from the latest validated Snapshot (or after the first one),
    then only on a change, with the values the shell enforces (W-61).
  - **`status`**, only with `toasts: "game"`: a closed list, `none`,
    `preparing`, `settling`, `autoplay` (a run in progress), and `confirming`
    (W-106's confirm of a raised stake or its "Keep playing" check is open; the
    previous status follows it; decision 127, D5). Never text; never a blocking
    state; never `unconfirmed` or `offline`, which the Wrapper always shows
    itself (W-108; decision 102). A code added later goes only to a game whose
    `controls.sdk` name and version the Wrapper's compiled table lists as
    knowing it; every other game gets this list (decisions 51, 90). With
    `toasts: "game"`, `status` follows the `snapshot` and `layout` of the
    grant's effect, even when the Wrapper sets it as the grant takes effect.
  - **The order** after a granted `controls` and the accepted `controlsAck`:
    `money`, `autoplayPolicy` (when a Snapshot is validated), `snapshot` (if
    due), `layout`, `status` (if `toasts: "game"`), then `rounds` by its own
    rule. While granted, `layout` is sent whether or not the game declared
    `inset`, and its `insetBottom` (CSS pixels) is the height of the Wrapper's
    band (W-108; decision 122, S7, amending 44); no `settings` and no `sound` is
    sent: `turbo` and `sound` take effect only for an ungranted game.
  - **Nothing else.** No balance, key, token, signature, commitment, header,
    player id, grant id, free-bet detail, or strategy of a run.

- **W-108. What the Wrapper shows for a granted game.**
  - **The bar becomes a band** (W-57; decision 122, S7) once the grant takes
    effect: one row along the stage's bottom, opaque, on the bar's own
    background (`--se-bar`) with a hairline top border, drawn over the frame's
    bottom edge and never floating (57 px at 320 to 1280 px wide in the design
    scenes). It holds the menu, the armed-stake chip, the balance chip, the demo
    badge (W-102), the Wrapper's toast, and the receipt button with its check
    state (W-59). Under 30rem each chip stacks its label over the amount; under
    40rem the toast takes a second row, as on the bar. `layout`'s `insetBottom`
    is the band's height in CSS pixels, rounded up (W-107).
  - **Always the Wrapper's, over the frame, never covered**: the band, every
    blocking cover and the check scrim, the toasts of `unconfirmed` and
    `offline`, the autoplay dialog (W-111), the confirm of a raised stake, and
    the "Keep playing" check (W-106). The game cannot paint over the Wrapper's
    document; it can fake a copy inside its own frame, a residual risk.
  - **The armed-stake chip** (decision 101). A small Wrapper-owned label beside
    the receipt and the menu, showing the armed stake's `formatted` (the value
    `money.armed` carries), or "Free bet" with the grant's stake while one is
    armed (W-112). It is fairness information, not a control: it takes no press.
    It is a display only: a game can arm a stake and start in the same handler,
    faster than anyone reads the chip, so the guard against a raised stake is
    W-106's confirm, not the chip. Text, never colour alone (W-47); its
    accessible name is "Stake" and the amount; a change is not announced (the
    menu and the receipt carry the outcome). Its look uses the bar's existing
    tokens ([the design tokens](../client-kit/the-design-tokens.md)); its place
    and look are design work ([Design work](../../AGENTS.md#design-work)).
  - **The balance chip** (decision 132, D4), beside the stake chip: "Balance"
    and the balance's `formatted`, or "Updating…" while W-101's reveal hold
    holds the result, as the bar's balance does; the menu's balance line does
    the same. The balance is never sent to the game.
  - **The menu** gains, for a granted game: the balance (decision 7); "Cash out"
    while a cash-out is open, and under a closed bridge or W-110's cover while a
    round is open (decisions 8, 62, 94); the free-bet picker (W-112); "Stop
    autoplay" during a run; lobby and deposit as today (W-49f). The menu's Sound
    switch is hidden: the game owns sound (decisions 52, 99).
  - **Toasts.** With `toasts: "wrapper"`, the Wrapper's non-blocking statuses
    show over the frame as they do over the bar. With `"game"`, they go to the
    game as `status` (W-107), except `unconfirmed` and `offline`, which the
    Wrapper shows in either mode.
  - **The reveal hold** (decision 78, as amended by decision 132's D4). For a
    granted game the hold of W-101 applies to the balance chip and the menu's
    balance, which read "Updating…" while it holds; it does not apply to the
    receipt's result, which opens only on the player's press; it still paces
    autoplay and the game's reveal.
  - **Debug counters** (decision 132, D14, F3). Per session, the page's logger
    gets `hud.granted` (code `grant:<n>`), `hud.withdrawn` (code
    `<self-check|late-ack>:<n>`), and `hud.refused` (code `<reason>:<n>`), at
    `warn`, as the Wrapper's other events: never an amount, a key, or a token,
    and nothing leaves the page.

- **W-109. When a granted game's frame takes input** (W-58's rule turned around;
  decisions 14, 55, 108). The frame is live in every state except these, where
  it is `inert`:
  - a blocking state of the UI (W-58's list) and "game not compatible";
  - the check scrim (a round being checked, W-84);
  - the round's verdict `failed` (W-88), or the round out of sync (W-19);
  - a move or cash-out not confirmed (`RoundState.unconfirmed`, W-16);
  - a start or a cash-out in flight;
  - the Wrapper's autoplay dialog open, its confirm of a raised stake, or its
    "Keep playing" check (W-106);
  - W-110's cover.

  So a granted game takes input in `idle`, between rounds, during a book round's
  playback, and in an `active` round.

  The game's `stake`, `start`, and `cashout` are also answered `not_now` while
  "Check again" is in flight or, for an `overlap` game, while every place is
  taken (W-100); the frame itself stays live then.

- **W-110. The SDK version gate** (ADR-026).
  - **Scope.** Only a `hello` whose `controls` carries `sdk`; a `hello` without
    it skips the gate. A `controls.sdk.version` that is not semver fails the
    `hello`'s schema (decision 95). The answer's `sdk` has W-104's shape. The
    gate is a compatibility and hygiene control, not security: the game declares
    its version.
  - **The floors.** Keyed by `controls.sdk.name`. A **protocol floor** compiled
    into each Wrapper release, and the configuration's `gameSdk` entry for the
    name ([Configuration](../wrapper.md#configuration)): a `minimum`, and
    `blocked` and `deprecated` lists. A version must satisfy both the compiled
    floor and the configured `minimum`. A name with no entry, compiled or
    configured, gets `ok`. Versions compare by plain semver precedence,
    pre-releases included, build metadata ignored.
  - **The status.** `blocked` when the version is below a floor, inside a
    `blocked` range, or inside a `deprecated` range whose `requiredFrom` date
    has been reached; `deprecated` when inside a `deprecated` range whose date
    has not; else `ok`. The date is compared on the injected clock corrected by
    W-6's server offset, as a UTC date.
  - **Blocked by the compiled floor** (`PROTOCOL_FLOORS`; decision 128, D7,
    amending ADR-026). The answer is `controls` with `granted: false` and
    `sdk.status: "blocked"`, and the game plays ungranted under the bar, with no
    cover: a too-old SDK still speaks the base protocol.
  - **Blocked by the configuration** (the `gameSdk` entry's `minimum`, a
    `blocked` range, or a `deprecated` range whose date was reached). This wins
    over the compiled floor: a version the configuration blocks is covered
    (`onBlocked`) whatever `PROTOCOL_FLOORS` says. The same answer (with the
    entry's `advisory`, if any); then nothing else is sent and every later
    message from the frame is ignored. The frame stays inert behind the
    Wrapper's cover: "This game needs an update." and "Its provider has to
    update it before it can be played here.", the cover pattern of W-57's other
    covers, one alert (W-46), no round line. While a round is open the cover
    adds one line (decision 94): "Your round is still open. Cash out from the
    menu." only while a cash-out is offered (the menu's "Cash out" stays);
    otherwise, as for a round at step 0, where the Snapshot carries no
    `cashOutValue` and none is offered (a game blocked at `hello` cannot have
    picked), "Your round is still open. It ends by its rules, and its result
    reaches your balance."
  - **Deprecated** is granted, or not, as `ok` is; the SDK prints its warning.
  - **When a floor may rise or a version be blocked**: only for a security fix
    in the SDK or a protocol change the Wrapper can no longer support, after 60
    days as `deprecated`, unless a flaw actively exploited is blocked at once. A
    security fix shipped in a patch may be forced (decision 112). Nothing ever
    says that a later SDK version exists.

- **W-111. Autoplay asked by a granted game** (decisions 15, 58, 64, 73, 119;
  W-61; [ADR-027](../../decisions/ADR-027-autoplay-of-config-rounds.md)).
  - **The request**, `autoplay` with `id`, `rounds`, and optional `lossLimit`,
    `winLimit` (amounts' `value` strings), and `stopOnWin` (a boolean), exactly
    these fields. It never names a strategy: for a steps game the player chooses
    it in the Wrapper's dialog (ADR-027), and the game neither sees nor chooses
    it.
  - **Checked in this order:** autoplay off in this session (the policy off, or
    a free bet armed in the menu) gets `not_now`; then `rounds` is one of the
    policy's `counts` and the limits match an amount's `value`, else a schema
    failure; `not_now` while a dialog or a run is open; `too_soon` within 10 s
    of the last request; W-106's activation read, not consumed, else
    `no_activation`.
  - **The dialog.** It opens the Wrapper's own autoplay dialog (W-61) over the
    frame, prefilled with the request as suggestions the player confirms: the
    rounds, the stake, the stops (`stopOnWin: true` ticks W-61's "Stop on any
    win", which stops the run after a round whose payout is above its bet, a
    `bigint` comparison; a round that only pays its bet back goes on), and the
    loss limit (required when the policy's `requireLossLimit` is); a loss limit
    is never preselected above the dialog's own default. The game's `winLimit`,
    and its `lossLimit` while a loss limit is optional, prefill the dialog's
    fields as given: the dialog's default is no limit, so a suggested limit is
    always stricter than it, and the rule above holds. When the session requires
    a loss limit (`requireLossLimit`), the loss-limit field starts empty,
    whatever the game suggests, and the player types it (D, 2026-12-18). Focus
    starts on Cancel. Its Start ignores any press whose `pointerdown` began less
    than 1 s after the dialog opened or after the last press inside it, so only
    a press after a 1 s pause counts; a lone `click` with no press before it (a
    screen reader's) is accepted, timed from the dialog's opening, and a `click`
    after a press is timed from that press (D, 2026-12-18). The run starts only
    from that button: `ok` then; `cancelled` when the player closes the dialog.
  - **The run** is the Wrapper's (W-61): every round is the Wrapper's own start,
    under the server's policy, and for a steps game every move and cash-out
    comes from the strategy the player chose in the dialog (W-61's config
    rounds, ADR-027); "Stop autoplay" stays in the menu; during the run the
    game's `start`, `stake`, `autoplay`, and a granted `action` get `not_now`.
    The game's `cashout` stays allowed during a run, under W-105's rule: it is
    the player's own press, with W-106's activation read, not consumed, so a
    player can still take a steps round's cash-out the run has not taken yet.
    The bridge treats a run as going when either knows it: the Wrapper's own
    state of the run, or the shell's (`autoplayState()` is `running`), so a run
    the shell started is never missed by the bridge. The run's stake becomes
    W-106's baseline.

- **W-112. Free bets for a granted game** (decisions 13, 53, 104). The free-bet
  picker of W-74 moves into the menu for a granted game only, and a free-bet
  round starts only from the Wrapper's own control there ("Place free bet",
  beside the picker): while a free bet is armed, the game's `start` and
  `autoplay` get `not_now`, `autoplayPolicy.counts` is `null`, and the chip
  shows the free bet (W-108). `money.armed` keeps the game's own armed stake,
  and a free bet never changes W-106's baseline. The free bet's grant id and
  details never reach the game.

## Tests

T-95 (the activation signal, slice 0, built) and T-96 (the HUD) of the
[test plan](../wrapper.md#test-plan).
