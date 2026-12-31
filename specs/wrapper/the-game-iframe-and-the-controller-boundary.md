# The game iframe and the controller boundary

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

- **W-37.** The game runs in
  `<iframe sandbox="allow-scripts allow-same-origin" allow="autoplay">` (the
  `allow` for a game's sound: W-38's `sound`, ADR-020) served from game origin
  D, which MUST differ from the SE origin and MUST be on a different registrable
  domain, so a script in the game can never reach the Wrapper's storage or code.
  The Wrapper MUST refuse to mount a game whose origin equals its own, MUST take
  D only from the `sessions:redeem` response's `gameOrigin`
  (`RedeemResponse.gameOrigin` in the vendored Play API document: the origin to
  frame the game at, and the only origin to exchange messages with, the same for
  the whole session), and MUST mount it only when D is on the Wrapper's own
  allow-list, the environment configuration's `gameOrigins`. It never takes D
  from the operator's launch URL or launch response or anything else the
  operator supplies, a game message, a URL parameter, or the Snapshot.
  - **At mount** the `shell`'s bridge refuses (and does not listen) when D or
    the Wrapper's origin is not a serialized origin as `event.origin` gives it
    (`https://host[:port]`, or `http:` on a loopback host only; lowercase, no
    path or credentials; a host of dot-separated labels of 1 to 63 letters,
    digits, or hyphens, none empty and none starting or ending with a hyphen,
    with no trailing dot; a port from 1 to 65535 with no leading zero, and never
    the scheme's default `:443` or `:80`, which a serialized origin omits;
    `null` and `*` are not origins), when D equals the Wrapper's origin, or when
    D is not on `gameOrigins` (exact match). The allow-list and the Wrapper's
    origin are the session's, given when it opens from the accepted
    configuration and the page's own origin: the UI's mount passes only the
    frame, its message listener, and the incompatible-game notice, so it cannot
    point the check at another list.
  - **The "different registrable domain" rule, without a public suffix list**
    ([ADR-007](../../decisions/ADR-007-no-public-suffix-list.md)). A host's
    comparison key is its last two dot-separated labels; an IP literal, or a
    host of fewer than two labels (`localhost`), is its own key. The bridge MUST
    refuse D at mount, in the same check as the rules above and with its own
    refusal code, when D's key equals the key of the Wrapper's origin. When the
    configuration's `environment` is `local` and both hosts are loopback hosts
    (`localhost`, `127.0.0.1`, `[::1]`), only an equal origin is refused, for
    local development; in `preview` and `production` loopback hosts follow the
    rule like any other. The bridge is given the environment with the allow-list
    and the Wrapper's origin, as the session's, when it opens from the accepted
    configuration (above). Two hosts on one registrable domain always share
    their last two labels, so the rule never accepts such a pair; it can refuse
    a legitimate pair on a shared multi-label public suffix (`a.co.uk` and
    `b.co.uk`), which fails closed. Built: the refusal code is `same-site`
    (ADR-007's open question 1, confirmed on its acceptance). An IP literal is
    recognised in its canonical serialized form (four decimal parts of 0 to 255
    with no leading zero, or `[::1]`) before any label split.
  - **Where D comes from:** the `sessions:redeem` response's `gameOrigin`, a
    serialized origin with no path (`https:`, or a loopback `http:` origin in a
    local environment), the same for the whole session (the vendored Play API
    document). The operator cannot set D, and the launch URL never carries it.
    `play-client` refuses a redeem answer whose `gameOrigin` is missing, empty,
    or longer than 267 characters (the document's bounds), so no session opens
    without D; the shell takes D from that answer only, and the bridge checks it
    at mount (above). No `se.operator/1` message carries D, a game id, or any
    input to the game's mount ([Operator embedding](./operator-embedding.md)).
  - **The frame's URL** is the game's page on D, at the `sessions:redeem`
    response's `gamePath` (D's root, `/`, when the answer has none), with the
    Wrapper's own serialized origin as the query parameter `parentOrigin`, built
    with the `URL` API (`RedeemResponse.gamePath` in the vendored Play API
    document,
    [how the kit gets its contracts](../client-kit/how-the-kit-gets-its-contracts.md)):
    for example
    `https://games.example/?parentOrigin=https%3A%2F%2Fplay.example`, or
    `https://games.example/coin-flip/?parentOrigin=...` for a game whose page is
    at `/coin-flip/`. It is not a secret. The game checks it against
    `location.ancestorOrigins[0]` where that exists and talks to nobody when
    they disagree. The Wrapper sets the frame's `src` only after the bridge
    accepted D, so a refused D is never loaded. The frame is kept for the
    session's life at one place and size, and shown from its mount until the
    session ends (RFC-004), except in the final states (the session ended,
    another tab, a changed session), where the stage's cover replaces it
    ([W-57](./the-single-screen.md)); it is `inert` from its mount, and when it
    takes input is [W-58](./the-single-screen.md#when-the-frame-takes-input)'s.
  - **The game's page path** (`RedeemResponse.gamePath`, optional) lets several
    games share one origin under different paths. `play-client` refuses a redeem
    answer whose `gamePath` breaks the vendored document's rule (its `pattern`,
    `minLength`, and `maxLength`: 1 to 255 characters, starting and ending with
    `/`, segments of 1 to 63 letters, digits, `-`, `.`, `_`, or `~`, never `.`
    or `..`), so the URL it builds stays on D; an answer without one is D's
    root. The path is not a trust boundary: every check of this section and W-38
    is on D, the allow-list stays a list of origins, and games that share D
    share its storage with each other, never with the Wrapper. Like D, it comes
    from the redeem answer only.
  - **Where games share an origin**. One game origin shared by many games, each
    under its own path, is accepted for staging; in production one origin per
    game is recommended and the path stays optional. The reference game stays at
    `/` on the kit's own game site
    ([The game's site](../client-kit.md#the-games-site)). Other staging games
    are deployed from their own source to their own site and origin, never to
    the kit's, so the two deploys never overwrite each other; that origin is
    added to the staging Wrapper's `gameOrigins`.
- **W-38.** A message from the game is accepted only if `event.source` is the
  game frame's `contentWindow` **and** `event.origin` is D. The Wrapper posts to
  the game only with `targetOrigin = D`. Every accepted message MUST be parsed
  against a closed, versioned schema (`se.controller/1`, below) and ignored if
  it does not match. The game never receives the key, the token, a signature, a
  commitment, or a header: the Wrapper sends it the allow-listed copy of
  Snapshots that passed W-28 (below) and that the hold (below) does not keep,
  and nothing else of the session but, to a game that declared the `inset`
  capability, one value the Wrapper derives: the band its bar covers (`layout`,
  below; RFC-005), and, to a game that declared the `turbo` capability, the
  player's turbo setting (`settings`, below; RFC-010): one value the player
  chose with the Wrapper's Turbo button. A game that declared the `reveal`
  capability may also tell the Wrapper that its reveal of a result is done
  (`revealed`, below); that message carries at most a round id the game was
  sent, and nothing else. A game that declared `sound` gets whether it may sound
  now, the player's Sound switch and the page's visibility combined (`sound`,
  below; ADR-020), and may ask to change the switch with the same message.
- **`se.controller/1`.** Messages are JSON objects with
  `schema: "se.controller/1"` and a `type`.

  | Direction       | `type`     | Fields                                                                                                 | Meaning                                                                                                                                                                                                                                                                                                                                       |
  | --------------- | ---------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | game to Wrapper | `hello`    | `presentations`, `statuses`, `capabilities` (optional), `controller` (optional), `multiBet` (optional) | The game's capabilities. The Wrapper sends no variant the game did not declare. `capabilities` (RFC-005, RFC-010, RFC-011, ADR-019, ADR-020): `inset`, `turbo`, `overlap`, `reveal`, and `sound`. `controller` (ADR-022): the name of the controller the game is drawn for. `multiBet` (ADR-023): its offer of several rounds from one press. |
  | game to Wrapper | `sound`    | `on`                                                                                                   | Only from a game whose accepted `hello` declared `sound` (ADR-020): the player pressed the game's own sound button.                                                                                                                                                                                                                           |
  | game to Wrapper | `action`   | `id`, `verb` (`pick`), `args` (`step`, `option`)                                                       | A pick request. It is not an action: the Wrapper validates it (W-23) and builds the signed action.                                                                                                                                                                                                                                            |
  | game to Wrapper | `revealed` | `roundId` (optional)                                                                                   | Only from a game whose accepted `hello` declared `reveal` (ADR-019): its reveal of that round's result is done, so the Wrapper's bar may show it; with no `roundId`, every result the Wrapper holds is released.                                                                                                                              |
  | Wrapper to game | `snapshot` | `snapshot`                                                                                             | A Snapshot that passed W-28, sent on every accepted change the hold does not keep: its `steps` copy, or its `playback` copy.                                                                                                                                                                                                                  |
  | Wrapper to game | `reject`   | `id`, `reason`                                                                                         | An `action` request that was not accepted. `reason` is a closed list (`not_legal`, `not_active`, `busy`, `invalid`), never a server message.                                                                                                                                                                                                  |
  | Wrapper to game | `layout`   | `insetBottom`                                                                                          | Only to a game whose accepted `hello` declared `inset` (RFC-005): the band the Wrapper's bar covers from the frame's bottom, in whole CSS pixels.                                                                                                                                                                                             |
  | Wrapper to game | `settings` | `turbo`                                                                                                | Only to a game whose accepted `hello` declared `turbo` (RFC-010): the player's Turbo toggle (a boolean).                                                                                                                                                                                                                                      |
  | Wrapper to game | `sound`    | `on`                                                                                                   | Only to a game whose accepted `hello` declared `sound` (ADR-020): whether the game may sound now (a boolean), and the answer to an accepted request.                                                                                                                                                                                          |
  | Wrapper to game | `rounds`   | `depth`                                                                                                | Only to a game whose accepted `hello` declared `overlap` (RFC-011, ADR-018), once, when the session has its first validated Snapshot: the most book rounds the page keeps in flight (8 in a book session, 1 otherwise; W-100).                                                                                                                |

  **The hold** (RFC-004; built in the shell: `game-hold.ts`'s `givenToGame`).
  The game is never sent an `active` Snapshot whose round the shell has not
  found `ready` (W-84, W-86). The game is not sent a held steps round's
  `starting` copy: its first playable board can have that same `version` (W-86),
  and games can ignore repeated versions.

  **Copies that only repeat.** The bridge does not send a later copy of a round
  with the same `status` and `step` as the last one sent when it adds nothing:
  after a result from the start's answer, or in a round whose board was opened
  from it, a later read at the same `status` and `step` is such a copy (W-86),
  and a game without `overlap` could play the round twice. To a game without
  `overlap` it also does not send a copy at the `version` of the last one sent
  that has the same `status` and `step`, or that follows a `starting` copy at
  its `version` (a game may drop it; a later read carries it at a higher one).
  `sendSnapshot`'s optional `unlessRepeated` marks the first kind. A newly
  mounted game is still sent its copy.

  - **Who applies it: the session, not the bridge.** The bridge's one input is
    `sendSnapshot(snapshot)` (`controller-bridge.ts`), and it knows no round,
    verdict, or transcript; that is by design (W-38's boundary). Every Snapshot
    the bridge gets is handed to it by the session, at two points:
    `session-reads.ts`'s `show` (every read and action answer, through `see` and
    `settle`) and `session-play.ts`'s `mountGame` (the latest at mount). The
    session applies one rule at both points before it calls `sendSnapshot`, and
    holds the round's flow there (`current()`, its `verdict()` and `phase()`),
    so the hold needs no new bridge input.
  - **The rule.** At a hand-off, a Snapshot whose `status` is not `active` is
    given to the bridge, except a `starting` copy of a held steps round. An
    `active` Snapshot is given only when the session's current round is that
    Snapshot's round, its verdict is `ready`, and its signer is not out of sync
    (W-19). Otherwise it is held: it is not given to the bridge at all, so the
    bridge neither keeps nor forwards it. This holds a round being checked, a
    round whose verdict left `ready` (failed or out of sync), and a round the
    shell does not hold, which has no verdict (a `ROUND_ACTIVE` resume, W-42, or
    a round an earlier page left open, W-11).
  - **The ordering: the verdict is evaluated before the hand-off, never after.**
    The session hands a Snapshot of its round to the bridge only after the round
    has observed it: `see` awaits the round's `observe` before `show`, and an
    action's answer is observed before `settle` shows the Snapshot it answers
    with. So an `active` Snapshot whose round has not passed the commitment
    check (W-84) is held (the verdict is `checking`, or `failed` and never
    `ready` again), and when two reads overlap each hand-off evaluates the rule
    then and hands the round's latest accepted Snapshot when it is newer than
    the read's own (`see`'s rule); the bridge ignores a lower `version` (W-29).
  - **The transition to `ready`.** The verdict becomes `ready` after the
    commitment and receipt checks pass and, for steps, the action chain opens
    using a `seedHash` from the answer or the Snapshot (W-86). A read through
    `see` or a start through `settle` ends in `show` of the round's latest board
    (for a late answer, the shell hands it on as a read). That hand-off is the
    release: the round's latest accepted Snapshot is given at that hand-off; the
    bridge ignores a lower `version` (W-29). When no newer Snapshot arrived (the
    `active` Snapshot whose observation made the verdict `ready` is still the
    latest), that same Snapshot is the one given; it was held, never given
    before, so the bridge does not drop it. Overlapping reads may give the same
    latest Snapshot twice, which is harmless. The session sends no separate
    release. The paths that end with no hand-off of the round's latest cannot
    carry a change to `ready`:
    - **`settle`'s early returns**: on an ended session, a changed session
      (W-53), or a new `lastError` (`readOfError`), it shows nothing. Nothing
      more is forwarded on an ended or changed session, and an error answer
      carries no Snapshot of the round that could make it `ready`;
    - **a refused `admit`** (W-53): `see` returns before it observes the
      Snapshot, so the verdict does not change;
    - **an action's own stale answer**: `settle` shows that answer, not
      `latest()`, when the action's answer was a Snapshot of the round with a
      lower `version` (W-29). One that is behind the round with a higher
      `version` is not shown: the latest is. A stale Snapshot never reaches the
      round's tracking (`seeded-round.ts` drops it before `observe`), so it
      cannot change the verdict; such an answer comes from a move or a cash-out,
      sent only once the verdict is already `ready`.
  - **The transition out of `ready`** (failed or out of sync) also happens only
    inside an observation or an action's answer. Nothing is sent for it: the
    hand-off that follows gives the bridge only a Snapshot that is not `active`,
    and every later `active` Snapshot of that round is held. Its Snapshots that
    are not `active` (its result) are given as usual. The game keeps the last
    copy it was sent, which may be an `active` one from before the transition;
    the frame is inert and covered then (W-58).
  - **`hello` and mount use the same rule.** The bridge answers the game's first
    valid `hello` with the latest copy it was given (`onHello`, then `forward`);
    a held Snapshot was never given, so the answer is never a held one. At
    mount, the session evaluates the rule on the latest Snapshot it holds
    (`current().latest()`, or the reader's latest with no round) against the
    flow's verdict at that moment, before it calls `sendSnapshot`; a held one is
    not given, and the next hand-off decides.

  The `version` rule (W-29) is unchanged: a held Snapshot is skipped, never sent
  out of order. No message, field, or reason changes. A steps game's first copy
  of a round can be `active`. A book game's first copy of a round can be its
  result (W-55), unless it declared `reveal` without `overlap`.

  The message set is closed: a `type` outside it is ignored. The operator page
  has its own protocol, `se.operator/1`, with `hello`, `welcome`, and `resize`
  only; the lobby and the deposit are navigations, not messages
  ([Operator embedding](./operator-embedding.md), W-49b to W-49e). No operator
  message reaches the game, and no game message reaches the operator page.

- **The message rules.**
  - A message is a plain object with exactly its fields. A string (a JSON text
    included), an array, a non-plain object, an accessor property, a symbol key,
    a missing field, or an extra field fails the schema and is ignored.
  - `hello`: `presentations` is a non-empty array, with no repeats, of the
    Snapshot schema's presentations (`steps`, `playback`); `statuses` is a
    non-empty array, with no repeats, of its seven `RoundStatus` values;
    `capabilities` (optional; RFC-005, ADR-014: `se.controller/1` with an
    optional field) is a non-empty array, with no repeats, of capabilities from
    a closed list, `inset`, `turbo` (RFC-010, ADR-017), `overlap` (RFC-011,
    ADR-018), `reveal` (ADR-019), and `sound`, in any order; a game writes them
    in the order `inset`, `turbo`, `overlap`, `reveal`, `sound`. An unknown
    capability fails the `hello` as any extra field does, so the list grows only
    with the spec.
  - **The `hello`'s `controller` (ADR-022).** Optional: the name of the
    controller the game is drawn for, a string of 1 to 32 characters from
    `[a-z0-9-]`. Unlike `capabilities`, it is an **open name**: a well-formed
    name this Wrapper does not know is accepted and means its default
    controller, the bar of W-57, so a later Wrapper can add a name without
    breaking a game on this one. A value that is not a well-formed name (not a
    string, empty, longer, another character) fails the `hello`. The Wrapper
    knows `vertical`, `vertical-overlay` (for a game that declared `inset`;
    without it the name means `vertical`), and `split`
    ([W-104](./the-single-screen.md#the-vertical-controller);
    [ADR-025](../../decisions/ADR-025-the-vertical-overlay-controller.md)), and
    hides its bar until the `hello` is answered. It sends the game no message
    for the name. The bridge passes it to the Wrapper with the capabilities
    (`onCapabilities`' second argument), once. A Wrapper older than the field
    ignores a `hello` that carries it, so the fallback below applies: the plain
    `hello` drops `controller` too, and a game that names a controller SHOULD
    declare `inset` with it, to have a message (`layout`) to wait for. Under
    `vertical` and `vertical-overlay` the Wrapper's alert and notes stand over
    the middle of the frame's bottom edge and no band is sent for them, so such
    a game SHOULD keep its controls clear of it. Where the operator's window
    does not show the frame's bottom, they stand at the bottom of the part it
    shows, over the game; the game is not told, so it cannot keep clear of them
    there.
  - **The `hello`'s `multiBet` (ADR-023).** Optional: the game's offer of
    several rounds from one press, an object with exactly `unit`, a name as
    `controller` is (what a round is in the game: the Wrapper shows its own word
    for `rounds`, `balls`, `spins`, `drops`, `cards`, and `bets`, and "Rounds"
    for any other name, never the game's text), and `counts`, 2 to 6 whole
    numbers from 1 to 100, strictly ascending. Anything else fails the `hello`.
    It is offered only with the `overlap` capability, only for the counts the
    session's depth holds (W-100), and only in the vertical controller
    ([W-104](./the-single-screen.md#the-vertical-controller)). The Wrapper sends
    the game no message for it: the game sees its rounds as any overlapping
    rounds. The bridge passes the `hello`'s asks, `controller` and `multiBet`,
    to the Wrapper as one object with the capabilities (`onCapabilities`' second
    argument, `HelloAsks`), once. The fallback's plain `hello` drops `multiBet`
    too.
  - **The `inset` capability and `layout` (RFC-005 section 1).** A game that
    declares `inset` draws its scene under the Wrapper's bar and keeps its
    framing and every piece of its own interface above the band the bar covers.
    The Wrapper then sizes the frame to the whole stage, bar included
    ([W-57](./the-single-screen.md#the-height)), and sends
    `{ schema: "se.controller/1", type: "layout", insetBottom }` **right after
    it accepts the `hello`**, whether or not a `snapshot` goes with it (none
    goes while the bridge has no Snapshot or holds an `active` one); when a
    `snapshot` is due at that moment it goes first. That first `layout` is the
    acknowledgement of the capability. It sends `layout` again whenever the
    value changes, never twice with one value. `insetBottom` is an integer of
    CSS pixels, rounded up, at least 0: 0 when the bar docks below; at most the
    frame's height less 200 CSS pixels, since the bar docks below rather than
    cover more. It is always the full-width band at the frame's bottom: under
    the `vertical-overlay` column, which covers no such band, it is 0, no
    lateral inset is sent, and the game keeps its interactive content clear of
    the column
    ([ADR-025](../../decisions/ADR-025-the-vertical-overlay-controller.md)). It
    is derived by the Wrapper, sent only to D after a valid `hello` (never
    before it, never to an incompatible or closed bridge), and says nothing of
    the session; it does reveal the bar's height, which follows the width and
    the player's text size, a minor fingerprinting signal like the frame's own
    size. The bridge takes the first value from the Wrapper (`insetBottom` of
    its options) and later ones through `layout(insetBottom)`, and tells the
    Wrapper the declared capabilities right after the `hello` is accepted
    (`onCapabilities`).
  - **The `turbo` capability and `settings` (RFC-010, ADR-017; it reverses
    RFC-005 section 10, "Turbo: the controller protocol does not change").** A
    game that declares `turbo` honours the player's turbo setting in its own
    animations and screens. The Wrapper then offers a Turbo toggle button in the
    control bar ([W-57](./the-single-screen.md)) and sends
    `{ schema: "se.controller/1", type: "settings", turbo }` (exactly these
    fields, `turbo` a boolean) **right after it accepts the `hello`**: after the
    `snapshot` due then, if any, and after the `layout` when the game also
    declared `inset`, so the order is `snapshot`, `layout`, `settings`. It sends
    `settings` again only on a change, never twice with one value. The default,
    sent until the player toggles it, is `false`. The setting is kept in the
    Wrapper's memory only, for the page (W-11, W-12: nothing is stored), and is
    sent only to D after a valid `hello` (never before it, never to a game
    without the capability, never to an incompatible or closed bridge). It is a
    hint the game honours: it never shortens autoplay's `minIntervalMs` (W-61),
    skips or shortens a check of the shell, or releases the hold (above) sooner;
    a game that plays a round faster still receives each Snapshot when the
    Wrapper gives it. The bridge takes the first setting from the Wrapper (an
    option) and later ones through a method of the bridge.
  - **The `sound` capability and `sound` (ADR-020, RFC-012).** A game that
    declares `sound` plays its own audio and honours the Wrapper's value. The
    message is `{ schema: "se.controller/1", type: "sound", on }` (exactly these
    fields, `on` a boolean), in both directions.
    - **Wrapper to game:** whether the game may sound now: the player's Sound
      switch ([W-57](./the-single-screen.md)) and the page being visible. Sent
      right after the accepted `hello`, after the `snapshot`, `layout`, and
      `settings` due then and before `rounds`, and on every change, never twice
      in a row with one value except as an answer. A cover over the stage does
      not change it. The switch starts on at every page load and lives in memory
      only (W-11, W-12). A bridge given no `soundEnabled` sends `false`.
    - **Game to Wrapper:** the player pressed the game's own sound button. The
      bridge checks it against the schema and the declared capability and hands
      it to the Wrapper (`onSoundRequest`); the bridge knows no round. The
      Wrapper accepts it only while W-58 leaves the frame without `inert`; an
      accepted request sets the switch to its `on` and is always answered with a
      `sound` carrying the result (`answerSound`). A refused request gets no
      answer, so a game changes its own button only on a `sound` it receives.
    - The frame gets `allow="autoplay"` at mount, for every game: the browser
      reads `allow` when the frame navigates, before the `hello` says whether
      the game declared `sound`. The sandbox is unchanged. An operator that
      embeds the Wrapper from another origin sets `allow="autoplay"` on its own
      iframe too ([operator embedding](./operator-embedding.md)).
    - Sound is a request to a cooperating game: the Wrapper cannot enforce
      silence, and no shell check, signature, or Play API call depends on it. A
      game never lets its audio delay a pick, a reveal, or `revealed`.
  - **The `reveal` capability and `revealed` (the optional `roundId` and rounds
    in flight together, ADR-019).** A game that declares `reveal` plays a reveal
    of each result it is shown and tells the Wrapper when it is done, so the
    Wrapper's bar does not give the outcome away before the game shows it. The
    bridge **begins a reveal** when it sends such a game a Snapshot whose
    `status` is `won`, `lost`, or `canceled` and that carries a `roundId`, once
    per round: never for the Snapshot that answers the `hello` (the game did not
    see that round play), nor for a later Snapshot of that round. The game ends
    it with `{ schema: "se.controller/1", type: "revealed", roundId }`, where
    `roundId` is optional: with it (the Snapshot schema's `RoundId`, a lowercase
    UUIDv7, the id of a round being revealed), that round's reveal ends; without
    it (`{ schema: "se.controller/1", type: "revealed" }`), every reveal the
    Wrapper holds ends. No other field is allowed. Several rounds may be
    revealed at once: a game that declared `overlap` is given results of rounds
    in flight together (ADR-018), and each is held to its own release. For a
    game that did not declare `overlap`, a reveal also **ends** on a Snapshot of
    another round sent to it (it plays one round at a time). Every reveal ends
    when the bridge closes or finds the game not compatible, and each ends at
    its own **deadline**: 10 s (`REVEAL_HOLD_CAP_MS`) on the session's clock
    after it began, so a game that never says `revealed` stalls nothing for
    longer. A `revealed` naming a round not being revealed, one said twice, one
    from a game without the capability, and one whose fields do not match are
    ignored; one from another source or origin is never read (above). While a
    reveal holds a result, the Wrapper's bar holds it
    ([W-101](./the-single-screen.md)): it reads "Revealing", with no result, no
    payout, and no balance, its next bet in place (busy, unless the game
    declared `overlap`). For such a game the Wrapper does not show a book
    round's result from its start's answer ([W-86](./the-signed-start.md)): the
    bar waits for the Snapshot the game is sent, so it never shows a result the
    game has not yet been given. A run of autoplay sends its next start only
    once the reveal of its own round ended (W-61), even when that reveal has not
    begun yet: the read that sends the game the result may land after the
    interval; a reveal that never begins stops the wait at the deadline, counted
    from the wait. The hold is the shell's (`reveal-hold.ts`, in memory only);
    the UI hears the held rounds through the mount's `onReveal`, before the read
    that carries the result reaches it. It is a courtesy to the game and never a
    gate: the round's checks (W-84, W-87), its money, the evidence (W-85), a
    place of the depth (W-100), and the hold of an `active` Snapshot (above)
    neither wait on it nor change for it, and a blocking state shows over a held
    result. `reveal` has no acknowledgement message of its own, so a game that
    declares it falls back with `inset`, `turbo`, or `overlap` (below); a game
    that declared only `reveal` on an older Wrapper would get no answer, and
    SHOULD declare one of those beside it (ADR-014's decision 3 holds for
    those).
  - **Compatibility runs one way.** A game without a capability on this Wrapper
    gets no matching optional message or control. A game that declares a
    capability on an older Wrapper has its `hello` ignored (that Wrapper's
    closed schema), so it gets no answer; Wrapper releases that accept a
    capability ship before any game sends it. A game falls back only when a
    message it expects (`layout` for `inset`, `settings` for `turbo`, `rounds`
    for `overlap`, `sound` for `sound`) has **not arrived** within its own
    timeout (never on a missing `snapshot`, which this Wrapper may rightly
    withhold): it then sends a plain `hello`, once (an ignored `hello` is not
    the first one), and defaults only what did not arrive: no inset, turbo off,
    depth 1, and its own sound control and default. A late message is still
    taken. The [reference game](../client-kit/the-reference-game.md) waits up to
    2 s.
  - **The `overlap` capability and `rounds` (RFC-011, ADR-018; W-100).** A game
    that declares `overlap` can play several book rounds back to back. The
    Wrapper sends `{ schema: "se.controller/1", type: "rounds", depth }`
    (exactly these fields, `depth` a whole number from 1) once, as soon as both
    the game's `hello` was accepted and the shell has its first validated
    Snapshot, whether or not a `snapshot` message goes to the game for it (the
    hold below may withhold one): the depth comes from the session's
    presentation, which that Snapshot sets (W-53). With a Snapshot at the
    `hello` the order is `snapshot` (if one is due), `layout`, `settings`,
    `sound`, `rounds`; when the `hello` is answered with no Snapshot, `layout`,
    `settings`, and `sound` go at once if declared, and `rounds` goes when the
    first Snapshot is validated, after its `snapshot` message when a read gives
    the game one. `depth` is 8 in a book session and 1 in any other; it never
    changes for the page. For a game that declared `overlap` the bridge compares
    `version` only within one round, and gives the game each round's copies one
    round after another, in bet order (W-100); for a game without the capability
    nothing changes. The Wrapper counts only the first valid `hello`, so a game
    that falls back (a plain `hello` when `rounds` does not come in time) still
    gets per-round copies, and a late `rounds` is still the game's to take, as a
    late `settings` is. The capability list's rules are unchanged: no repeats,
    from the closed list, in any order. The reference game declares `overlap`.
  - `action`: `id` is a string of 1 to 64 characters from `[A-Za-z0-9_-]`;
    `verb` is `pick`, the only verb; `args` is exactly `step` and `option`, each
    a non-negative safe integer, `step` a `Step.index` and `option` less than
    that step's `optionCount`.
  - The Wrapper sends nothing before the game's `hello`, `reject` included. The
    first `hello` that matches the schema counts, and later ones are ignored. A
    game must declare `steps` and all seven statuses (W-30); otherwise the
    Wrapper shows a generic "game not compatible" error, and sends and accepts
    nothing more. When the `hello` arrives, the latest Snapshot the bridge was
    given is sent (never one the hold kept, above).
  - The Wrapper does not send a Snapshot whose `version` is lower than the
    latest it was given (W-29).
  - **Presentations (RFC-003).** A game must declare all seven statuses and at
    least one presentation. The Wrapper sends a Snapshot only in a presentation
    the game declared: when the Snapshot it is about to send (the latest it
    holds when the `hello` arrives, or any later one) has a presentation the
    game did not declare, it shows the generic "game not compatible" error, and
    sends and accepts nothing more. A `steps` Snapshot is sent as its `steps`
    copy and a `playback` Snapshot as its `playback` copy (below). The `version`
    rule (W-29) is unchanged. A game that declares `steps` only and plays a
    `steps` game is unaffected.
- **The Snapshot allow-list.** The `snapshot` message carries a copy of the
  validated Snapshot built only from these fields, never by removing fields, so
  a field the schema adds reaches the game only once this list names it. The
  copy is not an `se.snapshot/2` document.

  | Field                                                                                                  | Why the game needs it                                      |
  | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
  | `version`                                                                                              | ordering                                                   |
  | `presentation` (always `steps`)                                                                        | the contract it renders                                    |
  | `status`, `closeReason`                                                                                | the state it shows (W-31, W-33)                            |
  | `roundId`                                                                                              | which round it renders                                     |
  | `step`, `currentMultiplier`                                                                            | the progress and the multiplier                            |
  | `context.language`, `context.device`, `context.theme.appearance`                                       | the language, layout, and light or dark                    |
  | `config.kind`, `config.steps[]` (`index`, `optionCount`, `multiplier`, `selectedIndex`, `losingIndex`) | the steps, the options to pick from, and what was revealed |

  Left out: all of `proofs` (so no commitment, signature, signer, or action key
  address), `context.sessionId`, `context.links`, `context.mode` (a demo session
  is the Wrapper's to show, W-102), `context.country`, `context.view`
  (personalization), `context.theme.colorPalette` and `tileStyles`, `bet`,
  `bankedAmount`, `schema`, and `model`. The game gets no amount: the Wrapper
  shows money (W-32, W-34). A step's `losingIndices` (every loser of a played
  step) is not on the list yet: a game sees a step's loser through `losingIndex`
  alone, which a step with several losers does not have.

  **The `playback` copy (RFC-003).** Built the same way, field by field, from a
  validated `playback` Snapshot (a book round, W-50 to W-56):

  | Field                                                                                                 | Why the game needs it                       |
  | ----------------------------------------------------------------------------------------------------- | ------------------------------------------- |
  | `version`                                                                                             | ordering                                    |
  | `presentation` (always `playback`)                                                                    | the contract it renders                     |
  | `status`, `closeReason`                                                                               | the state it shows                          |
  | `roundId`                                                                                             | which round it renders                      |
  | `context.language`, `context.device`, `context.theme.appearance`                                      | the language, layout, and light or dark     |
  | `config.kind` (always `book`), `config.model`                                                         | the contract, and the mode it plays         |
  | `config.draw` (`index`, `payoutMultiplier`, `events[]` with `index`, `type`, and `data` when present) | the drawn book to play back (`won`, `lost`) |

  `config.draw` is copied only when the Snapshot has it (on `won` and `lost`;
  the schema forbids it before and on `canceled`). An event's `data` is a member
  the schema leaves open (its shape is the math package's; the contract says it
  is absent or an object). It is copied as a deep copy of its JSON value
  (objects, arrays, strings, numbers, `true`, `false`, `null`), read from own
  data properties only, so the game gets data and no object of the Wrapper's:
  - every object of the copy is created with a null prototype and each member is
    set with `Object.defineProperty` (a data property, enumerable, writable,
    configurable), so an own `__proto__` key in the data is copied as a member
    and can never change a prototype; a JSON array is copied as an array of
    copied items ("object" is a JSON object);
  - the copy is bounded: nesting at most **32** levels deep (an event's `data`
    is level 1; an object or array inside a level-n container is level n + 1,
    and a string, number, `true`, `false`, or `null` adds no level; clarified
    with the implementation), and at most **10 000** values (objects, arrays,
    and primitives, counted over every event's `data` of the Snapshot);
  - a `data` that breaks a bound, or that cannot be read as JSON data (an
    accessor, a symbol key, a cycle, a value of another type), fails the copy,
    and the copy fails closed: that Snapshot is **not forwarded** to the game
    (the game keeps the last copy it was sent), and the Wrapper shows its own
    view of the Snapshot as usual (the result, the payout, the round id, and the
    verify link, W-54) with the frame hidden and the notice "The game can't show
    this round." in its place. A later Snapshot whose copy succeeds is forwarded
    as usual (its `version` is higher), and the notice goes. The copy is built
    when the bridge is given the Snapshot, before the game's `hello` too: a copy
    that failed is never held, so the `hello` is answered with the last copy
    that was built. Left out: everything the `steps` copy leaves out, and
    `config.packageHash`, `config.rtp` (the Wrapper shows it, W-56), and
    `payout`. `payoutMultiplier` is the drawn row's display multiplier, never
    money; the game shows no amount. The allow-list leaves out `packageHash` and
    `rtp`, and a book round's result needs no controller-protocol change: the
    copy carries neither stake nor payout. The reference game shows the drawn
    multiplier, not a monetary amount or a visible win/loss verdict.

- **A pick (W-23).** In this order:
  - a well-formed `action` envelope (its fields, the schema, and a valid `id`)
    whose `verb` or `args` are bad gets `reject: invalid`; any other schema
    failure is ignored;
  - while an earlier pick has not settled, every `action` gets `reject: busy`,
    one with the same `id` included; after it settles, a repeated `id` is a new
    request that the checks below decide;
  - the Wrapper's pre-check is an early filter, not the security gate. It reads
    only the latest Snapshot it sent the game, and the in-flight slot is freed
    when the use case settles, so a second pick for the same step can pass it
    before the Snapshot that answers the first arrives. The pre-check, in this
    order:
    1. a pick while the latest Snapshot sent is `playback` gets
       `reject: not_legal`, whatever its status, since a book round takes no
       pick; this runs **before** the status check, so a book round never
       answers `not_active` (RFC-003). The shell's pick use case refuses it too,
       and nothing is signed (W-51);
    2. a status other than `active` (or no Snapshot yet) gets
       `reject: not_active`;
    3. a `step` that is not the Snapshot's current `step`, a step the config
       does not have, or an `option` not below its `optionCount` gets
       `reject: not_legal`;
  - otherwise the pick goes to the shell's pick use case, the security gate. It
    MUST re-check W-23's legality against the shell's own latest validated
    Snapshot, MUST refuse a step it has already signed (W-15), checks what the
    bridge cannot (W-84 passed), builds, signs, and sends the move with one
    `idempotencyKey` for the intent (W-36), and answers. A pick while the round
    is not playable (W-84 not passed, or a failed check) gets
    `reject: not_active`; a use case that fails also answers `not_active`.
    Nothing is sent to the game when a pick is accepted: the next Snapshot shows
    it.

  The closed list of capabilities holds `overlap` too (W-100): the bridge
  answers it with one `rounds` message once the accepted `hello` came and the
  session has its first validated Snapshot, and for an `overlap` game compares
  `version` only within one round, from that `hello` for the life of the page.

- **W-39.** After a round ends (`won`, `lost`, or `canceled`; for a book round
  after W-86's early unlock, once a read of the round shows it over, also when
  the shell already holds the next round) the Wrapper MUST offer the **round
  id** (the Snapshot's `roundId`, UUIDv7 text) with a control to copy it, and a
  link to the verify page. The receipt button shows the check state, not the
  round id ([W-59](./the-single-screen.md#the-round-receipt)). Its accessible
  name includes the full id. The full id, the copy control, and the verify link
  sit one click away in its popover, offered whenever they were before. The copy
  control copies the full id (a cover state's round line shows it shortened,
  with the full id as its title and its text for assistive technology;
  [W-57](./the-single-screen.md#the-screen)) and then says what happened in its
  own label, a glyph and words, never colour alone: "Round ID copied" (a check),
  or "Round ID not copied" (a warning) when the clipboard refused, the full id
  still shown to copy by hand; the polite region says it too, and the label
  stays until the view is rebuilt. The receipt's actions are rows, each led by
  its glyph, none underlined; the verify link ends in an arrow that says it
  leaves the page. The **link to the verify page** is for that round. The verify
  page is the kit's ([verify-page.md](../verify-page.md)), and the link is
  `<verifyBaseUrl>/rounds/{roundId}`: the environment configuration's
  `verifyBaseUrl` with one trailing `/` removed if present, then `/rounds/`,
  then the round id in its canonical text form (it is validated, so it needs no
  escaping). The link opens in a new browsing context with
  `rel="noopener noreferrer"`; `verifyUrlFor` in `apps/wrapper` builds it. The
  page's content, and what it shows from the verify API's response, are the
  verify page spec's.
  - **Evidence (RFC-009, ADR-015).** The link carries the round's evidence in
    its URL fragment (W-98), so the verify page can check the engine's data
    against the player's own copy. The fragment is built from the evidence
    store, holds no token or key, and is never sent to a server.
  - **Demo rounds (W-102).** A demo round's link is built the same way; the
    verify page labels the round as a demo and runs no registry check for it.

  With overlapping book rounds (W-100), each released result shows its own
  round's id and verify link, and the menu lists the page's ended rounds with
  theirs.

- **W-40.** The round id and the link MUST stay offered until the player starts
  another round, and a new round MUST NOT replace them before the player acts:
  the round receipt and its popover keep the ended round's. The next bet is
  offered beside them (W-31). They go once the Snapshot of the round the player
  started from them is shown; a start that is refused (a typed error) or not
  answered yet keeps them, and so does a Snapshot of another round that the
  player did not start from them. Under autoplay (W-61) the player's start of
  the run is that act for every round of the run: each round's id and link
  replace the last one's without a new act (RFC-005 section 7).

  With overlapping book rounds (W-100), each released result brings its own
  round id and link, in bet order, with no act of the player: a result shown
  replaces the last one's id and link as under autoplay. The menu's list of
  recent rounds keeps the earlier ones' ids and links (W-100, part 7).

- **W-40a.** An earlier session's round after a relaunch. **Built, as interim
  wording:** a session that was open and ended (a refresh or a call answered
  `SESSION_EXPIRED`, `SESSION_REVOKED`, or `UNAUTHENTICATED`, a token that
  reached its deadline, or a read that finds the session ended: W-7, W-42) shows
  the session-ended state with a detail that says, after the relaunch
  instruction, that a round still in play ends by its rules and that its result
  reaches the player's balance. It is its own state (`session-lapsed`) with its
  own message. A launch that never opened a session (no launch code, a rejected
  code, a key that could not be drawn: W-1a, W-2, W-9) shows the session-ended
  state with the relaunch instruction alone. The notice does not cover the
  reload case: a reload is a launch with no code and shows the relaunch line
  without it; the earlier round's view covers that. The notice names no round,
  shows no round id and no verify link, and gives no verdict about the round. It
  is plain text in the cover, which is already the one alert (W-46); it starts
  no timer, writes no storage (W-11, W-12), and makes no call.

  **The earlier round (the vendored Play API document):** the launch-code redeem
  answer, and only it (never the Snapshot), may carry an optional
  `previousRound`, advice about the player's latest round in this game from
  _another_ session. It is a closed object: `roundId`, `status` (a Snapshot
  round status, never `idle`), and `verifyPath` (a path on the Play API's
  origin, `/verify/v1/rounds/{roundId}`) are required; `closeReason` (only
  `expired`) and `payout` (an `Amount` in that earlier round's own currency, on
  `won` and `lost` only) are optional. It names the latest such round in
  creation order, while it is `starting`, `active`, or `resolving` at any age
  and for 24 hours after it closed (`won`, `lost`, `canceled`). It is absent
  when there is nothing to show, for a demo session, and when the backend could
  not read it: the redeem never fails because of it. A voided or rejected round
  is not shown (the Snapshot shows it `idle`), and no older round is put in its
  place. Its `status` is as of the launch and is not refreshed in that session;
  `verifyPath` is live (the kit does not follow it). It carries no time field.
  The Wrapper shows what the member says and nothing it does not say: no age, no
  verdict beyond W-31's words, no claim about the bet.
  - **Where the Wrapper reads it.** The play-client's redeem reader
    ([the request layer](../client-kit/the-play-client-request-layer.md)) reads
    the named fields only and gives the shell a `previousRound` or none; the
    shell keeps it for the session's life and gives it as
    `PlaySession.previousRound()`
    ([the shell package](../client-kit/the-shell-package.md)). It is advice, so
    a member that is not understood is dropped (the Wrapper then behaves as for
    an absent one) and never fails the redeem, while a corrupt remainder of the
    body still does (a deliberate departure from the strict rule, since the
    member is advice). An older kit must ignore the unknown member and still
    redeem; the reader reads named fields, and T-56a proves it.
  - **The view**. A note on the **new session's start screen**: in the `idle`
    state, in the status area beneath "Place your bet", before the player has
    started a round in this session. It is not on the session-ended cover, which
    belongs to the earlier page and has no new session to read it from. It
    disables nothing, and it goes, as W-40's round id does, once the Snapshot of
    a round the player started in this session is shown. It offers the earlier
    round id shortened, with its copy control for the full id (W-39), and a
    verify link, which is the verify page's link of W-39 built from the round id
    as for the Wrapper's own rounds (`verifyUrlFor`). `verifyPath` is validated
    for shape only (its round id equals the member's `roundId`) and no URL is
    built from it. In the status slot they compact as the single screen's round
    line does, so they never scroll inside it. Words, English, led by "As of
    launch":
    - `starting`, `active`, `resolving`: "A round of yours was in progress when
      you left. As of launch: starting (in play, resolving). Verify it here.";
    - `won`, `lost`: “As of launch: a round of yours ended while you were away.”
      Follow it with “Payout: ” and the served `formatted` amount if present,
      including zero. With no payout, omit the amount. Do not add a verdict;
    - `canceled`: "A round of yours was canceled." and no claim about the bet:
      the member carries no stake and no payout for a canceled round, so W-31's
      "your bet was returned" would say what it does not;
    - `closeReason: "expired"` adds "The time limit ended this round." (W-33). A
      payout is shown as its own `formatted`, in the earlier round's currency:
      never converted, added to or compared with the session's balance or bet,
      and no currency is inferred.
  - **Accessibility**. The note is plain text in the bar's status area: no
    `role="alert"` (the cover keeps the one alert, W-46) and no live region,
    because it is there at launch, not a change the player is waiting on; it
    takes no focus and moves none; its link and copy control are in the tab
    order after the status line. The note sits in the status area, in reading
    order after the status line, so its link and copy control tab after the bet
    stepper; its placement is revisited in the controller's redesign. Its icon,
    if any, has a text alternative (W-47).
  - **Nothing is persisted.** The Wrapper keeps nothing for this: the member
    lives in memory in the session and is gone with the page (W-11, W-12). The
    view starts no timer and makes no call (a link is followed by the player).
  - **The interim notice**. It shows wherever no round is named: the
    session-ended cover of a session that was open, which never shows the view,
    and a reload (no code). It is a page of the earlier session; the view shows
    on the page of the relaunch, which is a new session, so the two never meet
    in one page. A relaunch whose redeem names a round shows the view in place
    of any interim wording; one that names none shows nothing.

  - **Evidence (RFC-009, ADR-015).** After a reload, or when the session ends,
    the page also shows the **session-ended page** of W-89: the verify link of
    each round kept in the evidence store, and a resend of a book start with no
    receipt. The interim notice above (which names no round) is what a page with
    nothing in the store keeps showing.
