# Operator embedding

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

The operator page (origin A) embeds the Wrapper (the SE origin) in an iframe,
and the Wrapper hosts the game (origin D) in a second iframe. This file is the
operator side: how the Wrapper checks who frames it, the `se.operator/1`
handshake, `resize`, the lobby and deposit controls, and the embedding page's
opener policy (W-49g). It follows
[RFC-001](../../rfcs/active/RFC-001-operator-launch-contract.md) and
[ADR-006](../../decisions/ADR-006-the-operator-protocol-se-operator-1.md) (with
[ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md),
proposed, for `roundFailed`). The launch URL, the launch code's form, and the
operator's side of the backend's launch are the backend's launch URL contract
and are only named here (W-1).

**Where the code is.** The shell's operator channel (`operator-channel.ts`,
`operator-protocol.ts`) holds the handshake and `resize`; the Wrapper app holds
the framing decision (`embedding.ts`), the one `message` listener
(`message-dispatch.ts`), the gate that opens to a proven parent origin or awaits
the handshake before the session opens (`operator-gate.ts`), the height observer
(`height-observer.ts`), and the lobby and deposit anchors (`operator-links.ts`).
Where `location.ancestorOrigins` proves a single listed parent, the session
opens without `hello`
([ADR-011](../../decisions/ADR-011-no-hello-where-the-parent-is-proven.md));
where the list is missing, the handshake is required.

## The rule

- **W-49.** `frame-ancestors`, a response header set by the host
  ([client-kit.md](../client-kit.md#how-the-wrapper-reaches-the-superengine-origin)),
  is the primary control; the requirements of this file are defense in depth.
  The Wrapper MUST accept a message from the operator page only if
  `event.source === window.parent` **and** `event.origin` is in
  `operatorOrigins` (exact match), MUST post to it only with `targetOrigin` set
  to that one origin (never `"*"` and never `"/"`), and MUST parse every message
  against the closed `se.operator/1` schema (W-49b). Together with W-49a and
  W-49c, this keeps another page from framing the Wrapper and leading the player
  to start a round or cash out (clickjacking).

## Framing

- **W-49a.** Once the environment configuration document is validated, the
  Wrapper MUST decide its framing before it opens a session:
  - **Not framed** (`window.parent === window`): a standalone launch. There is
    no handshake and no operator channel, and the Wrapper continues.
  - **Framed and nested** (`window.parent !== window.top`): the
    configuration-error state; nothing is redeemed or signed. Only direct
    embedding is supported: where `location.ancestorOrigins` is missing, only
    the parent can be checked in code.
  - **Framed, and `location.ancestorOrigins` exists:** unless it holds exactly
    one entry and that entry is on `operatorOrigins` (exact match), the
    configuration-error state; nothing is redeemed or signed. A masked entry
    (`"null"`) refuses, and so does an empty list.
  - **Framed, not nested, and `location.ancestorOrigins` holds exactly one entry
    on `operatorOrigins`** (the **proven** path, ADR-011): the parent's origin
    is proven by the browser, so the session opens **without waiting for
    `hello`**. The operator origin is fixed to that entry for the life of the
    document, and the Wrapper posts `welcome` to it once, unsolicited, then
    `resize` (W-49c, W-49d). A `hello` recorded before the configuration was
    validated is still checked at once (W-49c, step 2): from that entry it is
    accepted, from any other origin it is `operator-not-allowed`, final.
  - **Framed, and `location.ancestorOrigins` is missing** (a browser that lacks
    it): the handshake is required (W-49c).

  **`ancestorOrigins` masking.** The HTML standard masks an ancestor's origin
  when the embedding iframe's referrer policy is `no-referrer`, or `same-origin`
  for a cross-origin parent: the entry reads `"null"`. An operator page that
  sets either value on the Wrapper's iframe is refused on that path (the
  operator guidance below). T-9a's e2e case records what each engine does. An
  operator page must not rely on masking either way.

## The `se.operator/1` protocol

- **W-49b.** The operator channel is a protocol of its own, `se.operator/1`,
  separate from the game's `se.controller/1` (ADR-006). Every message is a JSON
  object with a `schema` and a `type`; every version 1 message carries
  `schema: "se.operator/1"`, and `roundFailed` carries `"se.operator/2"`
  (ADR-016):

  | Direction           | `type`        | Fields                     | Meaning                                                                       |
  | ------------------- | ------------- | -------------------------- | ----------------------------------------------------------------------------- |
  | operator to Wrapper | `hello`       | `schema`, `type`           | the handshake: "I am the page that embeds you"                                |
  | Wrapper to operator | `welcome`     | `schema`, `type`           | the gate is open; the operator stops repeating `hello`                        |
  | Wrapper to operator | `resize`      | `schema`, `type`, `height` | the least height the Wrapper's content needs (W-49d)                          |
  | Wrapper to operator | `roundFailed` | `schema`, `type`           | a round failed its check (W-88); sent as `se.operator/2` only, names no round |

  The operator page sends one kind of message, `hello`. Nothing it sends can
  start a round, sign, choose a URL, or change what the Wrapper shows beyond
  unlocking it. Within `/1` the message set and every message's fields are
  frozen: a change is `se.operator/2`, and a Wrapper MAY accept both versions
  during a transition.

  The message rules, as for `se.controller/1`
  ([the message rules](./the-game-iframe-and-the-controller-boundary.md)):
  - A message is a plain object with exactly its fields. A string (a JSON text
    included), an array, a non-plain object, an accessor property, a symbol key,
    a missing field, or an extra field fails the schema and is ignored.
  - A message whose `schema` is not `se.operator/1`, or whose `type` is not one
    this direction allows, is ignored. The Wrapper never answers a message it
    ignores, so a sender learns nothing from a refusal.
  - **Dispatch by source first.** The Wrapper has one `message` listener. It
    routes by `event.source` before it parses: `window.parent` to the operator
    channel, the game frame's `contentWindow` to the controller bridge (W-38),
    anything else dropped. Each channel then checks `event.origin` (A on
    `operatorOrigins`, or D) and its own schema. When the Wrapper is not framed,
    `window.parent === window`, so there is no operator route: a message whose
    source is the Wrapper's own window is dropped. It is dropped when the
    Wrapper is framed too: wallet extensions inject into the Wrapper's document
    and post their own messages to that window (RFC-006's spike), and none of
    them is read. While a signing window is open, its handle is a third route,
    to the shell's side of `se.delegation/1`
    ([The wallet delegation](./the-wallet-delegation.md), W-67). The channels
    share no state and no schema; no operator message is forwarded to the game
    or the signing window, and no game or signing-window message to the
    operator.
  - **No secret in any message, in either direction:** no action key, play
    token, launch code, signature, proof, commitment, header, session id, round
    id, or amount. No `se.operator/1` message carries money; a later version
    that adds one carries a base-unit string, never a JS `number` (W-34).

  The operator channel is the shell's, beside the controller bridge, because it
  gates the session; the Wrapper app holds the dispatch, the `ResizeObserver`,
  and the lobby and deposit anchors.

  `se.operator/1` is frozen at `hello`, `welcome`, and `resize`
  ([ADR-006](../../decisions/ADR-006-the-operator-protocol-se-operator-1.md)).
  The channel also carries `se.operator/2`: everything in version 1, plus one
  Wrapper-to-operator message, `roundFailed`, saying that a round failed its
  check (the failed-round state, W-88). It is sent with
  `schema: "se.operator/2"` only, once for each failed round, and **names no
  round**: no round id, session id, token, key, seed, amount, or evidence, so
  the rule above holds for it too. The Wrapper parses the parent's messages as
  version 1 only.

## The handshake

- **W-49c.** A framed Wrapper (W-49a) whose parent's origin is not proven, that
  is, where `location.ancestorOrigins` is missing, MUST complete this handshake
  before the gate opens. On the proven path of W-49a (not nested, exactly one
  entry, on `operatorOrigins`) the handshake is optional: the gate opens once
  the framing is decided, with the operator origin fixed to that entry, and the
  Wrapper posts `welcome` to it once, unsolicited (ADR-011), so an operator that
  runs the handshake sees the same messages in the same order on either path.
  Steps 1, 2, and 4 still apply there: a recorded `hello` is checked, and a
  later one is answered. The operator page sends first where the handshake is
  required: the Wrapper never posts to a window whose origin it has not
  verified, and where `location.ancestorOrigins` is missing it cannot learn the
  parent's origin until the parent writes to it.
  1. **Record, then check.** The Wrapper installs its `message` listener at
     boot, before it reads the environment configuration document. Until the
     document is validated it cannot check an origin, so it records the first
     well-formed `hello` whose `event.source === window.parent`, with its
     `event.origin` (set by the browser), and answers nothing. It keeps no other
     message. This is safe because the parent is fixed for the life of the
     Wrapper's document: a parent that navigates discards the Wrapper's document
     with it. It is needed because the configuration read can take up to 15 s
     (W-43) and is retried while the document is unreachable
     ([Configuration](../wrapper.md#configuration)), so dropping an early
     `hello` would let a healthy operator time out.
  2. **After validation**, the Wrapper decides its framing (W-49a). If a `hello`
     was recorded, it is checked at once as in step 3: an origin that passes
     step 3's check completes the handshake, and any other (unlisted, or not
     equal to `location.ancestorOrigins[0]` where that exists) is the
     configuration-error state with the reason `operator-not-allowed` (the
     parent's origin cannot change, so waiting would not help). Otherwise, on
     the proven path the gate opens at once (no timer), and where
     `location.ancestorOrigins` is missing the handshake timer starts.
  3. **Accept the first valid `hello`** (the recorded one, or the first after
     validation) with `event.source === window.parent`, an `event.origin` on
     `operatorOrigins` (exact match, and equal to `location.ancestorOrigins[0]`
     where that exists), and a valid schema. From then on, for the life of the
     Wrapper's document, the **operator origin** is fixed to that
     `event.origin`: every later post uses it as `targetOrigin`, and every later
     message must come from it and from `window.parent`. The Wrapper posts
     `welcome`.
  4. **A later valid `hello`** from the fixed origin and `window.parent` does
     not reopen the handshake (the first counts), but the Wrapper answers it
     with `welcome` again, to the fixed origin, so an operator that missed the
     first one stops repeating. A `hello` from any other origin or source is
     ignored and not answered.

  **The gate.** Until the framing is decided and, where the handshake is
  required, the handshake is accepted, the Wrapper redeems nothing, starts no
  round, signs nothing, mounts no game iframe, and offers no control (the lobby
  and deposit included); it shows the loading state. The start call carries no
  signature (W-22) but commits the bet, so it waits too. The launch code is
  still read and stripped from the URL first (W-1) and waits in the shell's
  closure, not in the URL.

  **The timeout.** The timer starts only once the configuration document is
  validated, no `hello` was recorded, and the parent's origin is not proven
  (`location.ancestorOrigins` is missing). If no valid `hello` is accepted
  within **10 s** of its start (SHOULD: 10 s, Wrapper configuration), the
  Wrapper shows the configuration-error state. That is final for the page: a
  late `hello` is ignored, nothing is redeemed, and the operator reloads the
  iframe to retry. The launch code is never sent and expires on the backend's
  schedule.

  **The launch code's lifetime.** A launch code lives 60 s from the operator's
  Launch call, not from the page's load (the backend's launch contract). The
  kit's worst case before the redeem, with a reachable configuration document,
  is about 25 s (the 15 s configuration timeout, W-43, plus the 10 s handshake
  timer, which runs only where the handshake is required), which leaves a margin
  of about 35 s. Both are the Wrapper's default, configurable timeouts, and the
  60 s holds only while they stay at or below those defaults: the backend MUST
  be told first whenever either is raised, whether by a change of the Wrapper's
  default or by an environment's configuration. A configuration document that
  stays unreachable can still outlast the code; the redeem is then refused and
  the Wrapper shows the session-ended state with the relaunch instruction (W-2).

  **A missing or invalid handshake.** Every message that fails a check (source,
  origin, schema) is ignored and the timer keeps running; nothing is ever posted
  to a sender that failed the checks.

## `resize`

- **W-49d.** After `welcome` (the answer to an accepted `hello`, or the
  unsolicited one of the proven path, W-49c), the Wrapper SHOULD tell the
  operator page the least height its content needs
  ([ADR-010](../../decisions/ADR-010-resize-height-is-a-minimum.md)):

  | Field    | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
  | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `schema` | `"se.operator/1"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
  | `type`   | `"resize"`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
  | `height` | the least height the Wrapper's content needs at its current width and text size, `H_min = ceil(B') + S`: the band the bar takes under the game's view, measured and rounded up (the docked bar; where the bar floats, RFC-005, the bar and its gaps, which depend on the game's `inset` capability, [W-57](./the-single-screen.md#the-height)), plus the stage's minimum (270 CSS pixels); never the viewport's height or the `<body>`'s box; an integer from 1 to 16384; a larger value is sent as 16384 |
  - The Wrapper fills its iframe's viewport
    ([W-57](./the-single-screen.md#the-height)), so the `<body>`'s box would
    only echo the iframe's height, and could loop with a page that sets the
    iframe's height from it: `height` is the minimum instead. An operator page
    uses it as a **minimum** (`min-height`), never as a size.
  - Sent only after `welcome`, only to the fixed operator origin, with no reply;
    the operator page MAY ignore it.
  - Sent once right after `welcome`, then whenever that minimum changes (a width
    or text-size change, observed with `ResizeObserver` on the bar, the stage,
    and the game frame's host; and once after the game's `hello`, since `H_min`
    depends on its `inset` capability, RFC-005), at most once per animation
    frame, and never with the same value twice in a row; never when only the
    iframe's height changes. It may be sent in every state after `welcome`,
    error states included, and in no state before it; it does not change with
    the state, but for a game that names a controller (W-104): the default bar's
    minimum holds before the first Snapshot and in a final state, and the side
    column's is lower on a cover, where the column holds fewer controls.
  - No width: the operator page lays out the width, and the Wrapper's layout
    follows it (W-47's 200 % zoom rule).
  - It is the only message the Wrapper sends on its own. No game message and no
    Snapshot field changes it except through the Wrapper's own layout.
  - The message, its fields, and the meaning are W-49b's table's. An operator
    page sets the iframe's `min-height` from `height`, never its `height`.

## Lobby and deposit

- **W-49e.** The lobby and the deposit are **navigations, not messages**
  (ADR-006). The backend supplies them only as the operator's URLs in the
  Snapshot, `context.links.lobby` and `context.links.deposit` (each an `https:`
  URL that `se.snapshot/2` validates), and has no message mechanism for them.
  The Wrapper MUST use those links and never a URL from a message, a URL
  parameter, or the game:

  | Control | When framed (after `welcome`)                                                                                                                           | When standalone                                    |
  | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
  | Lobby   | `<a href="{lobby}" target="_top" rel="noreferrer" referrerpolicy="no-referrer">`: the player's click navigates the top-level window (the operator page) | the same link, navigating the Wrapper's own window |
  | Deposit | `<a href="{deposit}" target="_blank" rel="noopener noreferrer">`: a new browsing context; the session stays open                                        | the same                                           |
  - **Only the player's click.** The navigation is an anchor the player
    activates, never script on a timer, a poll, a Snapshot, an error by itself,
    or a game message, so the game cannot make the operator page navigate. A
    click is the user activation browsers require before a cross-origin frame
    may navigate the top-level window. The lobby's plain click first sends the
    session's close (W-103) and then clicks the same anchor again, once the
    close has answered or after 500 ms; the navigation is still the anchor's,
    and still the player's click.
  - **The URL rule.** The schema's `HttpsUrl` is only a pattern, so the Wrapper
    parses each link with `new URL(link)` before it shows a control. A link that
    fails to parse, whose `protocol` is not `https:`, or that carries a
    non-empty `username` or `password` shows no control. The anchor's `href` is
    the parsed URL's `href`.
  - **The link's origin**. The lobby replaces the operator's page, so its
    `new URL(link).origin` MUST be on `operatorOrigins` (exact match); otherwise
    no lobby control is shown. An operator whose lobby lives on another origin
    lists it, which also lets that origin frame the Wrapper. The deposit opens
    apart from the operator's page and may be a payment provider's, so it needs
    only the URL rule.
  - **Present or not.** A control is shown only when its link is present in the
    latest validated Snapshot and passes the rules above. With no link there is
    no control; the Wrapper never builds or guesses a URL.
  - **No referrer, no opener.** The deposit anchor gives the new page no
    `window.opener` and no referrer, as the verify link does (W-39). The lobby
    anchor sends no referrer even where the release bundle's
    `Referrer-Policy: no-referrer` header is missing; its navigation discards
    the Wrapper's document, so there is no opener to keep.
  - **The CSP needs no change.** The release policy limits fetches, frames,
    forms, and `base-uri` and has no navigation directive; the links are not
    fetched, framed, or posted to.
  - **Leaving ends the session.** A lobby navigation discards the key and the
    token with the page, hence W-49f; the Wrapper closes the session on the
    backend before it navigates (W-103).

- **W-49f.** Which Wrapper states offer the controls. The state names are those
  of W-44 and the status table of W-31.

  | Wrapper state                                                                                                                                                   | Lobby                                   | Deposit |
  | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ------- |
  | before `welcome` (framed), loading, the configuration-error state                                                                                               | no                                      | no      |
  | a start or cash-out call in flight, in any state, and a run of autoplay from its start to its stop (W-61)                                                       | no                                      | no      |
  | `idle`, and a typed error or the generic error shown at `idle`, `INSUFFICIENT_FUNDS` included (W-42)                                                            | yes                                     | yes     |
  | `starting`, `active`, `resolving`, or any state with a signed action not yet seen applied (W-15)                                                                | no                                      | no      |
  | `won`, `lost`, `canceled` (the round id and verify link shown, W-39), and a typed error shown beside them (`INSUFFICIENT_FUNDS` on the next start, for example) | yes                                     | yes     |
  | session ended (the relaunch instruction of W-1a and W-2; `session-lapsed` is the same cover with W-40a's notice)                                                | yes, labelled as the way to relaunch    | no      |
  | open in another tab, round failed verification, out of sync, Snapshot rejected, a changed session (W-44, W-53)                                                  | yes, from the latest validated Snapshot | no      |
  | connection problem (W-43), "game not compatible" (W-38), the generic error (W-42) outside `idle`                                                                | no                                      | no      |
  | "this browser cannot keep your session safe" (W-14), and any other state, including one a later spec adds                                                       | no                                      | no      |

  In a demo session (`context.mode` is `"demo"`, W-102) the Deposit column is
  "no" in every row, whatever link the Snapshot carries; the Lobby column is
  unchanged.

  **The generic error** is the shell's `refused` answer (it did not act on the
  player's request, or the use case failed), shown as "Something went wrong"; a
  typed error is a Play API problem with its `code`. **A call in flight**: from
  the player's start or cash-out until its answer is shown, neither control is
  offered, since leaving would end the session before the answer; "check again",
  a read only, hides nothing. **A run of autoplay** (W-61) counts as a call in
  flight as a whole, between its rounds too: no lobby and no deposit until it
  stops.

  **Where they show** (RFC-005 section 8): in the bar's menu, each exactly when
  this table offers it, beside the session summary; in the session-ended state
  the lobby, labelled as the way to relaunch, is a visible control on the
  stage's cover, after its lines, not in the bar and not an item of the menu.

  During a round the controls are hidden because leaving ends the session and
  the round then runs to its expiry rule; the operator's own page may still
  offer its lobby. In the session-ended state the lobby is the "ask the
  operator's page for a new launch" step the Play API document describes for
  `SESSION_EXPIRED` and `SESSION_REVOKED`. A state reached before any Snapshot
  was validated (a refused redeem, for example) has no `context.links` and so no
  control: it shows the relaunch instruction as text.

  **The balance after a deposit in another tab**. At `idle` and on a round's
  result the Wrapper does not poll (W-35), so the balance can be out of date
  after a deposit made in another tab. When the page becomes visible again
  (`visibilitychange` to `visible`), the Wrapper reads the Snapshot once, after
  a 1 s debounce that merges events that come together (a constant, as W-35's
  rates). `focus` is not a trigger: it also fires when the focus moves from the
  game's frame back to the Wrapper's page after every move (W-46), which is not
  a return. It is never a poll: one read per return, none while a read of this
  kind is in flight, none while a start or cash-out call is in flight, and none
  in a state that polls or has its own reads (`starting`, `active`,
  `resolving`), while a typed error or a blocking state shows, with a connection
  problem, offline, or in a final state. It is applied only as a Snapshot or the
  session's end; a failed read (no response, a typed error, a rejected answer)
  is dropped with no error state. It reads only: it never sends or signs. Every
  read carries a new `version` (W-32), so the new balance is shown, not dropped
  as an equal one (W-29). T-21 covers it in component tests; no e2e row is
  added, since the fake Play API answers a fixed Snapshot and cannot change a
  balance between reads.

## The embedding page's opener policy

- **W-49g.**
  ([RFC-006](../../rfcs/archived/RFC-006-wallet-delegated-action-key.md).) The
  operator page that embeds the Wrapper MUST NOT send
  `Cross-Origin-Opener-Policy: same-origin`; `same-origin-allow-popups`, or no
  such header, is allowed. Under `same-origin`, a window the Wrapper opens is
  cut off from it: `window.open` returns `null`, yet the window may still open,
  with no `window.opener` (RFC-006's spike). The Wrapper cannot read the
  operator page's headers, so it does not check this in advance; it handles the
  result. It treats a `null` from `window.open` as a blocked window, tells the
  player the signing window could not connect (and to close it if it opened),
  and plays on without a delegation, on the shell's key; the signing page does
  nothing in a window that has no opener (W-66;
  [Signing page](../signing-page.md), SP-4). The rule matters to the wallet
  delegation only: the signing window is the one window the Wrapper opens and
  talks to (the verify and deposit links open with no opener). A `sandbox`
  attribute on the Wrapper's iframe without `allow-popups` blocks the window
  too; the operator guidance already asks for no `sandbox`. The Wrapper's own
  site sends `Cross-Origin-Opener-Policy: same-origin-allow-popups`: on a
  standalone launch it is the top page, so the policy isolates it and still
  keeps the signing window; embedded, the browser ignores it. Its release build
  refuses `same-origin` there
  ([client-kit.md](../client-kit.md#how-the-wrapper-reaches-the-superengine-origin)).

## What is logged

Through the shell's redacting logger, at `warn`, once per page: one event,
`embedding.refused`, with a reason code only, never an origin or a message's
content. The reasons:

| Reason                 | When                                                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ancestor-not-allowed` | `location.ancestorOrigins` names an origin that is not on `operatorOrigins`                                                                                                      |
| `ancestor-masked`      | an entry of `location.ancestorOrigins` is `"null"`                                                                                                                               |
| `ancestors-unknown`    | framed, with an empty `location.ancestorOrigins`; or the framing is unknown (none was read from the platform, or a page held framed has no operator channel or no parent window) |
| `nested`               | framed, with `window.parent !== window.top` or more than one `location.ancestorOrigins` entry                                                                                    |
| `operator-not-allowed` | a recorded `hello` (W-49c, step 1) came from an origin that is not on `operatorOrigins`, or is not `location.ancestorOrigins[0]` where that list exists                          |
| `handshake-timeout`    | no valid `hello` within the handshake timeout, where `location.ancestorOrigins` is missing (never on the proven path, W-49a)                                                     |

Nothing is logged for an ignored message, so a hostile page cannot flood the
console. This follows the [Observability](../wrapper.md#observability) section:
console only, no backend telemetry. A framed page without
`location.ancestorOrigins` logs nothing for its framing: it waits for the
handshake (W-49c).

## Security

- **Origin and source, both.** An origin alone would accept a sibling iframe, a
  popup, or another tab of a listed operator origin; a source alone would accept
  a parent that is not listed.
- **Disjoint origins.** `operatorOrigins` and `gameOrigins` share no entry, and
  neither holds the SE origin ([Configuration](../wrapper.md#configuration)), so
  no origin is both an embedder and a game.
- **Clickjacking.** `frame-ancestors` covers every ancestor, before the
  Wrapper's code runs, but only as a header (ignored in a `<meta>` policy) and
  with one list per environment; it stays the primary control. The
  `location.ancestorOrigins` check covers every ancestor, at boot, in every
  browser that has the list (every one the suite runs). The handshake covers the
  parent where the list is missing, hence the direct-embedding rule. The Wrapper
  adds no `X-Frame-Options` (it cannot express a list). The JavaScript checks do
  not stop an overlay from being drawn; they stop it from leading to a start or
  a signature, because nothing interactive is shown and nothing is redeemed
  before they pass.
- **Why the proven path needs no `hello`** (ADR-011). Where the page is not
  nested and `location.ancestorOrigins` holds one entry, the browser sets that
  entry, the parent cannot write it, and it names the parent's origin. The
  handshake's check there was that the `hello`'s `event.origin` equals that
  entry and is listed: the same fact, so the message adds nothing but proof that
  the parent runs a script, which is not a security property. The defence is
  which origin frames the Wrapper. `welcome` and `resize` go only to the listed
  entry as `targetOrigin`, so the browser drops them if the parent has since
  navigated elsewhere; masking, an empty list, several entries, an unlisted
  entry, and nesting stay refused, and the handshake stays required where the
  list is missing. The one assumption it drops: the framer no longer has to run
  script on the listed origin. Any document there that can hold an `<iframe>`
  (HTML injection under a CSP that blocks script, user content that allows
  iframes) is enough; `frame-ancestors` already admits it, and a valid
  single-use launch code is still needed. So `operatorOrigins` MUST list only
  origins whose every page the operator fully controls (the operator guidance
  below).
- **A listed operator page** is trusted to embed, not with secrets. It can send
  `hello` (required only where its origin is not proven, W-49a) and nothing else
  the Wrapper reads; it receives `welcome` and heights; it can reload or
  re-point the iframe, which ends the session; and, as an ancestor, it can
  navigate or post to the game frame, which reaches no secret and no signature:
  the Wrapper accepts game messages only from the game frame and D (W-38) and
  re-checks every pick against its own validated Snapshot (W-23).
- **Residual risk: a listed operator that disguises the Wrapper** (overlays or
  restyles it). `frame-ancestors` cannot help, and no cross-browser API detects
  it today, so there is no technical control, only the operator's contractual
  obligations. Recorded as a residual risk.
- **Any listed origin may frame any launch.** The Wrapper does not bind a
  session to the operator origin that launched it: there is no operator-origin
  binding. The single-use launch code, which only the launching operator
  receives, is the guard.
- **Spoofing from the game.** A game message has the game frame as its source
  and D as its origin: dispatch routes it to the controller bridge only, and D
  is never on `operatorOrigins`. The game can post to the operator page
  pretending to be the Wrapper; the operator page's own checks (below) refuse
  it. The game's sandbox has no `allow-top-navigation`, and the game never
  receives `context.links`.

## Operator guidance

The public integration note for an operator page that embeds the Wrapper. It
uses only what the page observes: the launch URL it was given (the SE origin is
that URL's origin), the iframe it creates, and the messages it receives.

**Embed.** Put the launch URL in an iframe on your own page, directly: the
Wrapper refuses to start when another page sits between yours and it (W-49a),
and when your page's origin is not on the environment's `operatorOrigins` list
(ask SuperEngine to list every origin that embeds the Wrapper, and the origin of
your lobby). List only origins whose every page you fully control: on a listed
origin, any page that can hold an `<iframe>` can embed the Wrapper, with no
script of its own, so an origin that serves user content or could take injected
HTML must not be listed. On that iframe set no `sandbox` attribute, no
`referrerpolicy` of `no-referrer` or `same-origin` (some browsers then hide your
origin from the Wrapper, which refuses), and no `allow` feature the Wrapper's
`Permissions-Policy` turns off.

**Game sound.** Set `allow="autoplay"` on your iframe so a game that declares
the `sound` capability can play its audio after a press on the Wrapper's
controls: `autoplay`'s default allowlist is `'self'`, and the Wrapper can
delegate to the game only what your iframe gives it. Without it the game is
silent, not broken.

**Linking a wallet.** A player may link a browser wallet to the session: the
Wrapper opens a window on a separate SuperEngine page, where the player's wallet
signs one statement for the session. For it to work, your page must not send
`Cross-Origin-Opener-Policy: same-origin`; `same-origin-allow-popups`, or no
such header, is fine. With `same-origin`, that window is cut off from the
Wrapper, and the player plays on without linking one (W-49g). The feature is
offered only on a desktop browser, and only where SuperEngine has turned it on
for the environment; where it is off, nothing changes for your page.

**Say hello (recommended; required where the browser cannot tell the Wrapper
your origin).** When your page embeds the Wrapper directly, from a listed
origin, and the browser reports your origin to the Wrapper
(`location.ancestorOrigins`, which every current major browser has), the Wrapper
starts without any message from you: it sends you `welcome` and then `resize`,
which you may ignore. A browser without `location.ancestorOrigins` cannot tell
the Wrapper who embeds it, and there the Wrapper waits for your `hello`. So send
it everywhere: on the iframe's `load` event, post
`{ "schema": "se.operator/1", "type": "hello" }` to the iframe's `contentWindow`
with `targetOrigin` set to the SE origin, never `"*"`, and repeat it every 250
ms until `welcome` arrives (SHOULD). Keep no timer of your own: where it waits,
the Wrapper waits up to 10 s after it has read its configuration, then shows
"The game cannot start", and only reloading the iframe (with a new launch)
retries. Until it starts, the Wrapper redeems nothing and shows only its loading
state. A `hello` it no longer needs is answered with `welcome` and changes
nothing.

```js
const frame = document.querySelector("#se-wrapper"); // your iframe
const seOrigin = new URL(launchUrl).origin;
let welcomed = false;
let timer;
const hello = () =>
  frame.contentWindow?.postMessage(
    { schema: "se.operator/1", type: "hello" },
    seOrigin,
  );
window.addEventListener("message", event => {
  if (event.source !== frame.contentWindow || event.origin !== seOrigin) return;
  if (event.data?.type === "welcome") welcomed = true;
  if (event.data?.type === "resize" && Number.isInteger(event.data.height)) {
    // A minimum, never a size: the box is yours, and the Wrapper fills it.
    frame.style.minHeight = `${event.data.height}px`;
  }
});
frame.addEventListener("load", () => {
  // Each load (a reload, a new launch) is a new Wrapper that needs a hello.
  welcomed = false;
  clearInterval(timer);
  hello();
  timer = setInterval(() => (welcomed ? clearInterval(timer) : hello()), 250);
});
frame.src = launchUrl;
```

**Check what you receive.** Act on a message only when `event.source` is the
iframe's `contentWindow` and `event.origin` is the SE origin. The Wrapper sends
`welcome` and `resize` (both `se.operator/1`) and, when a round fails its check,
one `roundFailed` (`se.operator/2`); a game inside it can post to your page too,
from another origin, and must be ignored.

**A round failed its check.** When the Wrapper's own check of a round fails (the
failed-round state, W-88), it posts
`{ "schema": "se.operator/2", "type": "roundFailed" }` to you once for that
round, whether or not you said hello. It names no round, session, key, seed, or
amount: you learn that a check failed, not which round, and the player can
report it from the verify link the Wrapper shows. Handle it however you like
(log it, alert support); ignoring it changes nothing. Ignore any message whose
`schema` or `type` you do not know, so a later version never breaks your page:
match `event.data?.type` as the example does, and do not reject a `schema` other
than `se.operator/1`.

**Size the iframe.** Give the iframe its box: the width you lay out and the
height you want (16:9 is recommended; theater and fullscreen work too). `resize`
carries `height`, the CSS pixels the Wrapper's content needs, an integer from 1
to 16384: keep your box at least that tall with `min-height`, and never set the
iframe's `height` from it. The Wrapper fills your box, and `height` is the least
height it needs (W-49d).

**Lobby and deposit.** Supply both links when you launch the session; the
Wrapper shows them to the player as its own links, never as messages. The
lobby's origin must be on `operatorOrigins`: the player's click navigates your
top-level page there, and ends the Wrapper's session. The deposit, any `https:`
URL, opens in a new tab with no opener and no referrer, and the session stays
open. The Wrapper hides both while a round is in play.

## The test plan for T-9a

Unit and e2e, hermetic: an injected clock, the in-repo fake Play API, a fake
operator page (`e2e/tests/operator`) on a third origin and an unlisted fourth.
The e2e cases run in Chromium, Firefox, and WebKit
([testing-and-ci.md](../client-kit/testing-and-ci.md)).

**Unit** (the operator channel in `shell`; dispatch and controls in the
Wrapper):

1. **Source and origin.** A `hello` is accepted only with
   `source === window.parent` and a listed origin; a listed origin from another
   source, an unlisted origin, `"null"`, and an origin differing from
   `location.ancestorOrigins[0]` are ignored.
2. **Schema.** A non-object, array, non-plain object, accessor, symbol key,
   missing or extra field, a `schema` other than `se.operator/1`, and a `type`
   the operator may not send are ignored and never answered.
3. **First one counts.** Only the first valid `hello` opens the handshake;
   `welcome` goes to that origin, never `"*"`. A later valid `hello` from the
   fixed origin and parent is answered with `welcome` and changes nothing else.
4. **The gate.** Before the framing is decided: no redeem, start, signature,
   game iframe, or control. Proven path: the session opens with no `hello`,
   `welcome` is posted once, no timer. Missing list: nothing opens before a
   `hello`; with none after 10 s on the injected clock, the configuration-error
   state, which a later `hello` does not change.
5. **Record, then check.** A well-formed `hello` before the configuration is
   validated is recorded, not answered; once validated, a listed recorded origin
   completes the handshake, an unlisted one or one other than the proven entry
   is the configuration-error state. A configuration read longer than the repeat
   window still completes; with no `hello`, the timeout counts from validation.
6. **Framing.** One listed `ancestorOrigins` entry is the proven path; an
   unlisted entry, `"null"`, an empty list, or more than one entry refuses
   before any handshake; nested framing is refused on every path; a standalone
   launch never posts to `window.parent`; a proven framing with no parent window
   is `ancestors-unknown`.
7. **Configuration.** An `operatorOrigins` holding the SE origin or a
   `gameOrigins` entry, or a `gameOrigins` holding the SE origin, is refused.
8. **`resize`.** Only after `welcome`, only to the fixed origin, an integer
   within the bound, coalesced, never the same value twice in a row; the value
   is `H_min`, the same in every state (but for a named controller, W-49d) and
   for every iframe height at one width; an iframe height or scroll bar change
   alone sends nothing; a width or text-size change sends the new minimum.
9. **Lobby and deposit.** Each control only in the states W-49f allows and only
   with its link in the latest validated Snapshot; the lobby only on a listed
   origin; none for a link failing `new URL`, not `https:`, or with credentials;
   anchors carry the attributes of W-49e; no navigation follows a game message,
   poll, or timer; the game never receives `context.links`.
10. **No secret.** Over recorded sessions, no operator message holds a key,
    token, launch code, signature, proof, session id, round id, or amount.
11. **Channel separation.** An `se.operator/1` `hello` from the game frame and
    an `se.controller/1` message from the parent are dropped; neither channel's
    state changes.
12. **Logging.** Each refusal logs `embedding.refused` once with its reason
    only; an ignored message logs nothing.

**E2E** (the release bundle and the fake operator page):

13. With the `frame-ancestors` header, an unlisted framer gets no Wrapper
    document.
14. Without it (served so to prove the JavaScript layer alone): an unlisted
    framer gets the configuration-error state and the fake Play API sees no
    redeem; a listed framer with `referrerpolicy="no-referrer"` is refused where
    the engine masks the entry. Where the list is missing, an unlisted framer's
    perfect `hello` unlocks nothing (a component test).
15. A listed operator that sends `hello` gets `welcome`, a round, and `resize`
    with exactly its fields; a silent one still gets the session, `welcome`
    once, then `resize`, and answers a later `hello` with `welcome`; a page that
    nests the Wrapper is refused.
16. Navigations: the lobby control navigates the top-level window to the lobby
    URL; the deposit control opens a page with no `window.opener` and no
    `Referer`; the session stays open.
17. T-13's secret scan also covers every message the operator page received and
    every navigation URL.
