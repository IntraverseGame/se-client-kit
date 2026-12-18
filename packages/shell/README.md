# `@intraverse/se-client-shell`

The headless part of the SuperEngine Wrapper: session and play-token lifecycle,
custody of the player's action key, the transcript, and the boundary to the
game.

**Status:** pre-release. Today the public entry holds the redacting logger, the
package's error type, the validation of the session part of the environment
configuration, the game bridge with the `se.controller/1` message types, the
operator channel with the `se.operator/1` message types, the Snapshot reader,
and the session: `takeLaunchCode`, `discardLaunchCode`, and `openPlaySession`,
whose use cases (`read`, `checkAgain`, `start`, `grants`, `cashOut`,
`setPlayerSeed`, a run of autoplay of book rounds, the game's pick through
`mountGame`) and read-only round state are what a UI gets. Every round runs
under the player-seed rule set (`se.snapshot/2`): the engine's commitment is
checked, one `PlayerSeedStart` is signed and kept as evidence, its receipt is
verified, and the revealed secret is checked at the end. Key custody, the signer
lock, the transcript state, the play token and its refresh are built and tested
inside the package and are not exposed. A bet the engine answers under the old
rule set (`se.snapshot/1`) is refused (`old-rule-refused`) and its seed dropped.

## Install

```sh
pnpm add @intraverse/se-client-shell
```

## When to use it

You are building a Wrapper or another front end for SuperEngine and want the
logic that holds the player's key and signs every action, without a UI. Most
integrators use the Wrapper itself rather than this package.

Do not use it for: writing a game (games talk to the Wrapper through the
controller protocol `se.controller/1`; a game uses the game SDK,
`@intraverse/se-client-game-sdk-ts`) or any code that should not hold a key.

## Example

```ts
import { createLogger } from "@intraverse/se-client-shell";

const logger = createLogger(record => {
  globalThis.console.warn(record);
});

try {
  run();
} catch (error) {
  // Only the error's name and its `code` reach the line.
  logger.error("wrapper.failed", { cause: error });
}
```

Opening the session from the launch URL (the code is the whole fragment, taken
out of the URL before any request):

```ts
import { openPlaySession, takeLaunchCode } from "@intraverse/se-client-shell";

const launchCode = takeLaunchCode(globalThis.location, globalThis.history);
const opening = await openPlaySession({
  launchCode,
  playApiBaseUrl: config.playApiBaseUrl,
  fetch: (url, init) => globalThis.fetch(url, init),
  clock,
  config: config.session,
  locks: navigator.locks,
  randomUuid: () => crypto.randomUUID(),
  // The game allow-list and the page's own origin, fixed for the session. D,
  // the game's origin, is the redeem answer's `gameOrigin`: no option gives it.
  gameOrigins: config.gameOrigins,
  ownOrigin: globalThis.location.origin,
});
if (opening.kind === "open") {
  // Use cases and read-only state only: no key, no token.
  render(await opening.session.read());
  // One start at a time: a second while one is in flight is refused `busy`,
  // and one while the held round is not over `round-exists`; nothing is sent.
  render(await opening.session.start(bet));
  // A free bet: `grants()` reads the player's usable grants (the Play API's
  // `GET /play/v1/grants`, up to ten pages of 100, validated; `[]` when the
  // first page fails or the session ended, the pages already read when a later
  // page fails). Start with a grant's `stake` as the bet and its `grantId` as the second
  // argument: the start sends `grantId`; without it the round is paid from the
  // balance.
  const [grant] = await opening.session.grants();
  // if (grant) render(await opening.session.start(grant.stake, grant.grantId));
}
```

A code that will not be redeemed, because the configuration or the framing was
refused and no session opens, is forgotten with `discardLaunchCode(launchCode)`.

Validating the session part of the environment configuration at boot:

```ts
import { validateSessionConfig } from "@intraverse/se-client-shell";

const result = validateSessionConfig(JSON.parse(documentText));
if (!result.ok) {
  // Each issue is a code and a field name, never a value.
  showConfigurationError(result.issues);
}
```

Mounting the game bridge:

```ts
import { createControllerBridge } from "@intraverse/se-client-shell";

const frame = iframe.contentWindow;
if (frame === null) throw new Error("the game frame is not attached");

const result = createControllerBridge({
  gameOrigin, // D: the redeem answer's `gameOrigin` (the game's catalog entry)
  gameOrigins: config.gameOrigins,
  ownOrigin: globalThis.location.origin,
  environment: config.session.environment, // only `local` exempts loopback hosts
  frame,
  listen: handler => {
    globalThis.addEventListener("message", handler);
    return () => globalThis.removeEventListener("message", handler);
  },
  pick: pickUseCase, // resolves { accepted: true } or { accepted: false, reason }
  clock, // the injected clock: now, setTimeout, clearTimeout
  onIncompatible: () => showError("game not compatible"),
});
if (!result.ok) {
  showError("the game cannot be mounted"); // result.refusal says why
} else {
  // A game mounted by `PlaySession.mountGame` gets this hold from the session.
  // A direct caller applies it before each `sendSnapshot`, after its own round
  // saw the Snapshot, and sends the round's latest once the round is `ready`.
  // `ownRound` is the caller's: the round it holds and what its checks found.
  const given =
    validatedSnapshot.status !== "active" ||
    (ownRound !== undefined &&
      validatedSnapshot.roundId === ownRound.roundId &&
      ownRound.verdict === "ready" &&
      !ownRound.outOfSync);
  if (given) result.bridge.sendSnapshot(validatedSnapshot);
}
```

Reading the session's Snapshot for the UI. The composition root that owns the
session builds the reader and hands the UI only the reader object, never the
transport or the `Authorization`:

```ts
// The Wrapper's composition root: it owns the session and its play token.
import {
  createSnapshotReader,
  type SnapshotReader,
} from "@intraverse/se-client-shell";

const reader: SnapshotReader = createSnapshotReader({
  transport, // the Play API transport the root created
  authorization, // reads the sealed play token, per attempt
});
mountUi({ snapshots: reader }); // the UI gets `read` and `latest`, nothing else

// In the UI:
const read = await snapshots.read();
if (read.kind === "snapshot") render(read.snapshot); // validated, within bounds
else if (read.kind === "problem") showProblem(read.problem); // validated
else if (read.kind === "network") showConnectionProblem();
else showGenericError(); // rejected: not rendered
```

## Entry points

- `@intraverse/se-client-shell`: the main entry.
  - `createLogger(sink)` returns a logger with `warn` and `error` only. A line
    is a fixed event name and the request fields `method`, `path`, `status`,
    `requestId`, and `code`, plus a `cause` reduced to its `name` and `code`.
    Any other field is dropped. A sealed secret, or a value that is not of its
    field's shape (free text, a path with a query string), is printed as
    `[redacted]`. The logger cannot recognize a secret given as plain text in a
    well-formed field: the protection is that only the shell supplies the
    fields, and it never passes secret text. The sink gets a frozen plain
    record; a sink that throws is ignored.
  - `REDACTED` is the text every redacting value prints: `[redacted]`.
  - `validateSessionConfig(document)` reads the session part of the parsed
    environment configuration: `environment`, `runtimeSigner`, `registryDomain`
    (`chainId`, `verifyingContract`), the optional `drawRegistryDomain` (the
    draw registry's domain, when it is not the registry domain's), and the
    optional `demoSigner` (the signer of demo rounds, which are checked, and
    whose actions are signed, under the demo domain: chain id `0x44454D4F`, the
    demo signer as verifying contract; a demo session without it is refused). It
    returns the configuration typed and frozen, or every issue found
    (`invalid-environment`, `invalid-signer`, `invalid-domain`). The pinned
    signer and domains are the trust anchor of the round's checks.
  - `createControllerBridge(options)` mounts the boundary to the game iframe
    (`se.controller/1`). It refuses a game origin that is not on the
    configuration's allow-list, is the Wrapper's own origin, may share the
    Wrapper's registrable domain (`same-site`: its host's last two labels are
    the Wrapper's; with `environment` `local`, two loopback hosts are exempt),
    or is not a serialized origin (`ControllerMountRefusal`). It accepts a
    message only from the frame's window and the game origin, parses it against
    the closed message set (`hello`, with an optional `capabilities` list from a
    closed list, `inset`, `turbo`, and `reveal`; `action` with the `pick` verb;
    and, from a game that declared `reveal`, `revealed` with a round id), and
    ignores anything else. It sends the game nothing before its `hello`, then
    the allow-listed copy of each validated Snapshot (no proofs, session id,
    links, or amounts), `reject` messages (`not_legal`, `not_active`, `busy`,
    `invalid`), and, to a game that declared `inset`, `layout` with the band the
    Wrapper's bar covers (right after the `hello`, then on each change, via
    `bridge.layout`; `onCapabilities` and `insetBottom` are its options), and,
    to a game that declared `turbo`, `settings` with the player's turbo setting
    (`{ turbo }`, a boolean; right after the `hello` and any `layout`, then on
    each change, via `bridge.settings`; `playSettings` is its option, and
    `DEFAULT_PLAY_SETTINGS`, turbo off, is what it sends without one), always
    with the game origin as `targetOrigin`. To a game that declared `reveal`, a
    result it is sent (`won`, `lost`, `canceled`) begins a reveal, once per
    round, which its `revealed` for that round ends (`onRevealing` and
    `onRevealed` are its options); the session holds that result meanwhile, up
    to `REVEAL_HOLD_CAP_MS` (10 s). A pick that passes its early pre-check goes
    to the pick use case you pass, which is the gate: it must re-check the pick
    against the shell's own latest Snapshot and refuse a step it already signed.
    A book round's copy is a `GamePlaybackSnapshot`. `onIncompatible` is called
    once when the game's first valid `hello` does not declare all seven
    statuses, or when a Snapshot has a presentation the game did not declare;
    the bridge then sends and accepts nothing more. The optional
    `onCopy(copied)` is called with each Snapshot given that is not stale:
    `false` when its `playback` copy failed closed and it is not forwarded,
    `true` when its copy was built. The bridge never holds a key, a token, or a
    signed action. `CONTROLLER_SCHEMA`, `ROUND_STATUSES`, and the message types
    (`HelloMessage`, `ActionMessage`, `SnapshotMessage`, `RejectMessage`,
    `GameSnapshot`, `GamePlaybackSnapshot`, `GameBookDraw`, `GameBookEvent`,
    `GameEventData`, `GameJsonValue`, `GameStep`, `Pick`, `RejectReason`, and
    the unions) describe the protocol. Every message from the frame counts
    against a rate bound of 20 a second; 5 s of flooding closes the bridge as
    not compatible.
  - The bridge's `sound` capability: `audible` gives the first `sound` (on
    without it), `bridge.sound(on)` sends a change, and `onSound(on)` takes the
    game's own sound button, returning the resulting state to send back or
    `undefined` to ignore it.
  - The game-owned HUD: with `hud` (`HudOptions`: the session's mode, unit, and
    decimals, read-only state (`HudState`), the use cases, and an
    `ActivationPort`, `createDomActivation` in a browser), a game that asks for
    `controls` is granted in two phases, its acknowledgement due within
    `CONTROLS_ACK_DEADLINE_MS`; the bridge checks each command it sends in the
    specification's order and answers it, and sends `money`, `autoplayPolicy`,
    and `status` through `bridge.money`, `bridge.autoplayPolicy`, and
    `bridge.status`; `bridge.withdrawGrant` withdraws a grant in effect. A
    withdrawal closes the bridge and calls `onGrant("withdrawn", toasts, why)`:
    mount the frame again without `hud`. With `gameSdk` (`SdkGateOptions`: a
    `GameSdkPolicy` and a corrected clock), the SDK version a game names is
    gated against `PROTOCOL_FLOORS` and the policy; below the compiled floor the
    game plays ungranted, and one the policy blocks calls `onBlocked`, and the
    bridge sends and accepts nothing more.
  - `createOperatorChannel({ parent })` gates the session on the `se.operator/1`
    handshake with the page that embeds the Wrapper. Route the `message` events
    whose `source` is the parent to `receive`; until `check` it records the
    first well-formed `hello` and answers nothing.
    `check({ operatorOrigins, ancestorOrigins, clock, timeoutMs? })`, called
    once the configuration is validated, resolves with `{ ok: true }` or
    `{ ok: false, reason }`: `operator-not-allowed`, or `handshake-timeout`
    after `timeoutMs` (`HANDSHAKE_TIMEOUT_MS`, 10 s), both final. Where
    `ancestorOrigins` holds exactly one entry on `operatorOrigins`, it is
    accepted at once with no `hello` (refuse a nested page before calling
    `check`). Accepting fixes the operator origin and posts `welcome` to it;
    `resize(measured)` then tells it the least height the content needs, a
    minimum for the iframe's box, as an integer from 1 to `MAX_RESIZE_HEIGHT`.
    Nothing is posted except to that origin, never to `*`, and the channel holds
    no key, no token, and no launch code. `OPERATOR_SCHEMA`, the message types
    (`OperatorHello`, `WelcomeMessage`, `ResizeMessage`,
    `OperatorBoundMessage`), and `OperatorChannel`, `OperatorChannelState`,
    `OperatorCheck`, `OperatorMessageEvent`, `OperatorWindow`,
    `HandshakeOutcome`, and `HandshakeRefusal` describe it.
  - `takeLaunchCode(location, history)` takes the launch code out of the URL and
    `discardLaunchCode(code)` forgets one. `openPlaySession(options)` resolves
    with a `SessionOpening`: `open` with a `PlaySession`, or `no-launch-code`,
    `redeem-failed`, `other-tab`, `unsupported`, or `key-generation` (the action
    key, drawn at the open, could not be drawn). A `PlaySession` is what a UI
    plays through: `read`, `checkAgain`, `setPlayerSeed`, `onRoundFailed`,
    `start`, `previousRound` (the earlier round the redeem answer named, as
    play-client read it, or none; fixed at the open, never refreshed), `grants`
    (the usable free-bet grants as `FreeBetGrant[]`, validated, page after page
    by `nextPageToken`, at most 10 pages of 100; none when the first page fails
    or the session ended; a later page that fails while the session stands keeps
    the pages already read; a failure that is not the Play API's rejects, and
    the Wrapper treats a rejection as none), `cashOut`, `round`, `gameOrigin`,
    `mountGame`, `autoplay`, `stopAutoplay`, `autoplayState`, `onAutoplay`, the
    wallet delegation's `delegation`, `delegationOffer`, `beginDelegation`,
    `receiveDelegation`, `dropDelegation`, and `onDelegation`, `onChange`,
    `onEnd`, `ended`, and `end`.
    - `autoplay({ count, bet, minIntervalMs, lossLimit?, winLimit? })` begins a
      run of book rounds: `count` starts of the bet, each copied from the latest
      Snapshot's own amount, the next only `minIntervalMs` after the previous
      result. It answers `{ ok: true }` or `{ ok: false, refusal }` with nothing
      sent (`AutoplayRefusal`), `policy` among the refusals: the latest
      Snapshot's autoplay policy (`autoplayPolicyOf`, below) is none, does not
      offer the count, asks a longer interval, or requires a loss limit the
      request lacks. The run stops on its own on any error, a connection
      problem, a rejected Snapshot, a round that ended otherwise or changed, a
      balance below the bet, a bet no longer offered, the game's copy failing,
      the session's end or change, the player's loss or win limit, or a later
      Snapshot whose policy no longer allows it, `policy` (the round in flight
      finishes; restoring the policy resumes nothing) (`AutoplayStop`);
      `stopAutoplay` takes the player's stop and the page hidden.
      `autoplayState` and `onAutoplay` give its state; its starts' answers reach
      `onChange`, and `start` is refused `busy` while it runs. Nothing of it is
      stored or logged.
    - `autoplayPolicyOf(snapshot?, stepsAutoplay?)` answers the operator's
      policy (`counts`, `minIntervalMs`, `requireLossLimit`; `AutoplayPolicy`,
      frozen) from a validated `se.snapshot/2` Snapshot's `context.autoplay`, or
      `undefined` (autoplay off) for no Snapshot, another schema, config
      (`steps`) rounds unless `stepsAutoplay` is `true`, no field, or counts
      that are not strictly ascending. It is the only source of the policy; the
      session's own runs read it with the `stepsAutoplay` option it was opened
      with (default `false`).
    - The wallet delegation (opt-in): `delegationOffer()` says whether a "Link a
      wallet" entry may be offered and with which notice (`DelegationOffer`,
      `DelegationNotice`); `beginDelegation(handle)` takes the handle
      `window.open` returned for the signing page (or `null`) and speaks
      `se.delegation/1` with it (`DELEGATION_SCHEMA`, `DelegationReady`,
      `DelegationRequest`, `DelegationResult`, `DelegationFailed`): it waits
      `DELEGATION_READY_TIMEOUT_MS` for `ready`, reads the window's `closed`
      every `DELEGATION_CLOSED_POLL_MS`, posts one request to the signing page's
      origin only, and registers the wallet's answer only once it has recovered
      the signer itself. The UI routes the window's messages to
      `receiveDelegation`; `delegation()` and `onDelegation` give its
      `DelegationState` (`DelegationFailureReason`, `DelegationRefusalCode`),
      and `dropDelegation()` forgets it. While it is registered, every `start`
      carries it; while a delegated start stands refused, `start` is refused
      `delegation-refused`. The delegation lives in memory for the session only
      and is never logged.
    - A use case answers a `SessionRead`: a `SnapshotRead`, `session-ended`,
      `refused` (the shell did not act: nothing was signed or sent), or
      `session-changed` (a Snapshot changed the session's presentation, model,
      `config.kind`, or `config.model`: it was not read in, and until the page
      is reloaded the session reads, signs, starts, and forwards nothing).
    - `round()` gives the read-only `RoundState`, when there is a round:
      `roundId`, `bet` (the bet the round's start sent: `value` in base units
      and `unit`, for a config and a book round), `grantId` (the grant the start
      carried, when it was a free bet), `verdict`, `outOfSync`,
      `cashOutOffered`, `seeded` (the player-seed round's stage, receipt, and
      both seed parts once it is over: `SeededState`), and, when set,
      `seededFailure` (which check refused the round, as data: `SeededFailure`),
      `unconfirmed` (a lost resend, settled only by a read) and `pending` (the
      move or cash-out signed and not yet seen applied, with no signature, key,
      or bytes in it).
    - `mountGame({ frame, listen, onIncompatible, onCopy?, onCapabilities?, insetBottom?, playSettings?, onReveal? })`
      mounts the bridge with the session's own game origin, allow-list,
      environment, and pick use case. It answers
      `{ ok: true, gameOrigin, gamePath, layout, settings }` or
      `{ ok: false, refusal }`, a `ControllerMountRefusal` or `session-ended`;
      `layout(insetBottom)` sends a new band to a game that declared the `inset`
      capability, and `settings(playSettings)` the turbo setting to a game that
      declared `turbo`. `onReveal` hears the round whose result a `reveal` game
      is revealing, before the read that carries it, and `undefined` when the
      hold ends (the game's `revealed`, the cap, another round, or the close); a
      run of autoplay waits for the reveal of its own round, even one not begun
      yet. Frame `gameOrigin` followed by `gamePath`, with the page's own origin
      as the query parameter `parentOrigin`, built with the `URL` API.
    - `isRoundOver` tells whether a Snapshot's round is over.
      `PlaySessionOptions`, `SessionParts`, `GameMount`, `GameMountOptions`, and
      `Bet` type the rest.
  - `createSnapshotReader({ transport, authorization, stop? })` gives the UI
    read-only Snapshot reads: `read()` calls the Play API's `getSnapshot` and
    resolves with `snapshot` (it passed the Snapshot validator), `problem` (a
    typed Play API error that passed validation), `rejected` (anything that did
    not), or `network` (no response); `latest()` is the last validated Snapshot;
    `grants()` reads the free-bet grants page by page, and a `stop` that answers
    `true` before a page ends it with `[]`. `SnapshotRead`, `SnapshotReader`,
    and `SnapshotReaderOptions` type it, and `ValidSnapshotV2` and
    `ValidPlayProblemV2` are re-exported from `@intraverse/se-client-snapshot`.
    It returns data only: no key, no token, no signing capability. Only the
    shell or the Wrapper's composition root, which owns the session, builds one;
    the UI receives the reader object, never its options.
  - The evidence store of the player-seeded start: `createEvidenceStore` over an
    `EvidenceStorage` the host passes (`createMemoryStorage` is the in-memory
    one), bounded by `MAX_EVIDENCE_BYTES`, `MAX_EVIDENCE_ROUNDS`, and
    `RESERVED_ROUND_BYTES`, under `EVIDENCE_KEY_PREFIX` and
    `EVIDENCE_INDEX_KEY`; `evidenceOf`, `evidenceFragmentOf`,
    `resendKeptStarts`, and `resendKeptStartsAt`; and the types `EvidenceStore`,
    `StoredEvidence`, `SeededState`, `SeededStage`, `SeededFailure`,
    `SeededRefusal`, `CommitmentFailure`, `RevealFailure`, `StartProblem`, and
    `RoundFailedEvent`.
  - `ShellError` is the error the package throws, with a stable `code`
    (`ShellErrorCode`) and a fixed message per code that never carries an input
    value.
- The `se.controller/1` message types (`HelloMessage`, `WrapperMessage`,
  `GameSnapshot`, `Money`, `Amount`, and the rest) are the game SDK's,
  `@intraverse/se-client-game-sdk-ts`; this package's declarations carry them
  inlined, so it needs nothing of the SDK installed. A game takes them from the
  SDK.

## Guarantees and constraints

- This is the only code in the kit that holds the player's action key and play
  token. The UI receives use cases and read-only state, never a secret.
- The action key is generated inside the package when the session opens, once
  the page holds the session's Web Lock, from the platform's cryptographic
  random source, and stays in a closure: nothing returns, prints, or stores it.
  Every value that holds a secret prints `[redacted]` under `String()`,
  `JSON.stringify`, template literals, and the Node inspect hook.
- The key is used only while the page holds the session's Web Lock; without the
  Web Locks API it signs nothing. A round never gets two different signed
  actions at one sequence, a signed action is kept with its idempotency key
  before it is sent, and a resend sends the same bytes. A move is checked
  against the shell's own latest validated Snapshot and a step is signed at most
  once; after a refused move the shell reads the Snapshot and continues only
  when it shows its own move applied.
- Nothing is written to `localStorage`, IndexedDB, cookies, or a URL. The one
  exception is the player-seeded start's evidence (both seed parts, the
  commitment, the signed start, the receipt, the round id), which only an
  injected `EvidenceStore` writes, through a port the host supplies
  (`sessionStorage` in the Wrapper, memory when it is blocked), under the keys
  `se.evidence.v1.*` and `se.evidence.index.v1`; the key and the token never
  enter it.
- The game is untrusted: it gets only the allow-listed fields of a validated
  Snapshot and the closed `reject` reasons, never a key, a token, a signature,
  or a proof, and every message to it names its origin, never `*`.
- It depends on `@intraverse/se-client-signing`,
  `@intraverse/se-client-snapshot`, `@intraverse/se-client-play-client`, and the
  runtime entry of `@intraverse/se-client-contracts` (for the wallet
  delegation's notices only).
- Amounts are strings or `bigint`, never `number`.
- A round is checked before anything is signed: the engine's commitment
  (signature, round, stake, currency, game, version, key, seed hash, a deadline
  still ahead) must hold, or the round fails (the operator's `roundFailed`
  message) and no start is signed. The one signed start is kept as evidence
  before it is first sent and resent with the same bytes until a receipt is
  held; the secret is checked against the committed hash once it is revealed.
  `resendKeptStarts` resends a kept start with no receipt on a new launch, and
  `evidenceFragmentOf` builds the verify link's fragment.

## More

- [The `shell` package](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/client-kit/the-shell-package.md)
  in the kit specification, including what is provisional
- [The game iframe and the controller boundary](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  in the Wrapper specification
- [The action key and what may be stored](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-action-key-and-what-may-be-stored.md)
  and
  [The Wrapper specification](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper.md)
- [Packages](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/client-kit/packages.md)
  in the kit specification

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
