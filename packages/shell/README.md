# `@intraverse/se-client-shell`

The headless part of the SuperEngine Wrapper: session and play-token lifecycle,
custody of the player's action key, the transcript, and the boundary to the
game.

**Status:** pre-release. Today the public entry holds the redacting logger, the
package's error type, the validation of the chain part of the environment
configuration, the game bridge with the `se.controller/1` message types, the
operator channel with the `se.operator/1` message types, the Snapshot reader,
and the session: `takeLaunchCode`, `discardLaunchCode`, and `openPlaySession`,
whose use cases (`read`, `checkAgain`, `start`, `grants`, `cashOut`,
`setClientSeed`, a run of autoplay of book rounds, the game's pick through
`mountGame`) and read-only round state (with the required cancel's state and a
book round's signed start) are what a UI gets. Key custody, the signer lock, the
transcript state, the play token and its refresh, the chain tip check, the
round's `CreateRoundAuth` and `T_0` checks, the one cancel a round that failed
only its tip check requires, and a book round's signed start (the engine's
`StartIssued` checked, the client seed, a finalized Solana slot read from the
configured endpoints, one `PlayerStart` per round sent to `rounds:submitStart`,
and its receipt verified; kept in memory only) are built and tested inside the
package and are not exposed. The bind mode is a provisional input until the
contract that carries it is published.

## Install

```sh
pnpm add @intraverse/se-client-shell
```

## When to use it

You are building a Wrapper or another front end for SuperEngine and want the
logic that holds the player's key and signs every action, without a UI. Most
integrators use the Wrapper itself rather than this package.

Do not use it for: writing a game (games talk to the Wrapper through the
controller protocol `se.controller/1`; a game may take that protocol's types
from the type-only entry below) or any code that should not hold a key.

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
  config: config.chain,
  locks: navigator.locks,
  randomUuid: () => crypto.randomUUID(),
  rpc,
  bindMode: "tip",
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

Validating the environment configuration at boot:

```ts
import { validateChainConfig } from "@intraverse/se-client-shell";

const result = validateChainConfig(JSON.parse(documentText));
if (!result.ok) {
  // Each issue is a code and a field name, never a value.
  showConfigurationError(result.issues);
} else if (result.config.degraded) {
  showIndicator("chain check not independent (development)");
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
  environment: config.chain.environment, // only `local` exempts loopback hosts
  frame,
  listen: handler => {
    globalThis.addEventListener("message", handler);
    return () => globalThis.removeEventListener("message", handler);
  },
  pick: pickUseCase, // resolves { accepted: true } or { accepted: false, reason }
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
  - `validateChainConfig(document)` reads the chain part of the parsed
    environment configuration: `environment`, `runtimeSigner`, `registryDomain`
    (`chainId`, `verifyingContract`), `rpcEndpoints` (per entropy source,
    `{ provider, url }` entries), `entropyChainKind` (per source, required:
    `"evm"` or `"solana"`), `entropyChainId` (per source, required: the chain
    the source's blocks are on, or a Solana source's cluster number),
    `minRpcQuorum` (default 2, `DEFAULT_MIN_RPC_QUORUM`), and `tipLagMargin`
    (per source, required). It returns the configuration typed and frozen, or
    every issue found. It refuses `production` with `minRpcQuorum` below 2, two
    endpoints of one source that share a provider or a URL, a source with fewer
    endpoints than `minRpcQuorum`, and a source whose kind disagrees with its
    key or its chain: a `solana` source is keyed `solana` on cluster 101, 102,
    or 103, and an `evm` source never uses those numbers; and a `production`
    document whose `solana` source is not on cluster 101, mainnet-beta
    (`production-cluster`). Each `SourceConfig` is a union on `kind`; a `solana`
    source carries its cluster's `genesisHash`, which the package pins, never
    read from the configuration. The tip check reads each round's source by its
    kind: Ethereum JSON-RPC for `evm`, Solana JSON-RPC for `solana` (its genesis
    hash compared with the pinned one, and its final slot). `local` and
    `preview` may set `minRpcQuorum` to 1; the configuration is then `degraded`.
    The pinned signer, registry domain, and entropy sources' kinds and chain ids
    are the only trust anchor of the chain checks.
  - `RpcTransport`, `RpcCall`, and `BlockTag` type the RPC transport the Wrapper
    supplies: one JSON-RPC 2.0 call (`eth_chainId` or `eth_getBlockByNumber` for
    an `evm` source, `getGenesisHash` or `getSlot` at `finalized` for a `solana`
    source), its `method` and `params` sent as given, to one endpoint, resolving
    with the response's `result`. The optional third argument is an abort signal
    (`play-client`'s `CancelSignal`, which the platform `AbortSignal` satisfies)
    that the shell aborts when the call times out; a transport may ignore it,
    and a late answer is ignored.
  - `createControllerBridge(options)` mounts the boundary to the game iframe
    (`se.controller/1`). It refuses a game origin that is not on the
    configuration's allow-list, is the Wrapper's own origin, may share the
    Wrapper's registrable domain (`same-site`: its host's last two labels are
    the Wrapper's; with `environment` `local`, two loopback hosts are exempt),
    or is not a serialized origin (`ControllerMountRefusal`). It accepts a
    message only from the frame's window and the game origin, parses it against
    the closed message set (`hello`, with an optional `capabilities` list from a
    closed list, today `inset`; `action` with the `pick` verb), and ignores
    anything else. It sends the game nothing before its `hello`, then the
    allow-listed copy of each validated Snapshot (no proofs, session id, links,
    or amounts), `reject` messages (`not_legal`, `not_active`, `busy`,
    `invalid`), and, to a game that declared `inset`, `layout` with the band the
    Wrapper's bar covers (right after the `hello`, then on each change, via
    `bridge.layout`; `onCapabilities` and `insetBottom` are its options), always
    with the game origin as `targetOrigin`. A pick that passes its early
    pre-check goes to the pick use case you pass, which is the gate: it must
    re-check the pick against the shell's own latest Snapshot and refuse a step
    it already signed. A book round's copy is a `GamePlaybackSnapshot`.
    `onIncompatible` is called once when the game's first valid `hello` does not
    declare all seven statuses, or when a Snapshot has a presentation the game
    did not declare; the bridge then sends and accepts nothing more. The
    optional `onCopy(copied)` is called with each Snapshot given that is not
    stale: `false` when its `playback` copy failed closed and it is not
    forwarded, `true` when its copy was built. The bridge never holds a key, a
    token, or a signed action. `CONTROLLER_SCHEMA`, `ROUND_STATUSES`, and the
    message types (`HelloMessage`, `ActionMessage`, `SnapshotMessage`,
    `RejectMessage`, `GameSnapshot`, `GamePlaybackSnapshot`, `GameBookDraw`,
    `GameBookEvent`, `GameEventData`, `GameJsonValue`, `GameStep`, `Pick`,
    `RejectReason`, and the unions) describe the protocol.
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
    plays through: `read`, `checkAgain`, `start`, `previousRound` (the earlier
    round the redeem answer named, as play-client read it, or none; fixed at the
    open, never refreshed), `grants` (the usable free-bet grants as
    `FreeBetGrant[]`, validated, page after page by `nextPageToken`, at most 10
    pages of 100; none when the first page fails or the session ended; a later
    page that fails while the session stands keeps the pages already read; a
    failure that is not the Play API's rejects, and the Wrapper treats a
    rejection as none), `cashOut`, `round`, `gameOrigin`, `mountGame`,
    `autoplay`, `stopAutoplay`, `autoplayState`, `onAutoplay`, the wallet
    delegation's `delegation`, `delegationOffer`, `beginDelegation`,
    `receiveDelegation`, `dropDelegation`, and `onDelegation`, `onChange`,
    `onEnd`, `ended`, and `end`.
    - `autoplay({ count, bet, minIntervalMs })` begins a run of book rounds:
      `count` starts of the bet, each copied from the latest Snapshot's own
      amount, the next only `minIntervalMs` after the previous result. It
      answers `{ ok: true }` or `{ ok: false, refusal }` with nothing sent
      (`AutoplayRefusal`). The run stops on its own on any error, a connection
      problem, a rejected Snapshot, a round that ended otherwise or changed, a
      balance below the bet, a bet no longer offered, the game's copy failing,
      or the session's end or change (`AutoplayStop`); `stopAutoplay` takes the
      player's stop and the page hidden. `autoplayState` and `onAutoplay` give
      its state; its starts' answers reach `onChange`, and `start` is refused
      `busy` while it runs. Nothing of it is stored or logged.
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
      `cashOutOffered`, `cancel`, and, when set, `shown` (what a `failed`
      verdict tells the player), `failure`, `tipFailure`, and
      `delegationFailure` (which check refused the round, as a machine code a UI
      labels: `RoundFailure`, `RoundTipFailure`, `DelegationFailure`),
      `unconfirmed` (a lost resend, settled only by a read) and `pending` (the
      move or cash-out signed and not yet seen applied, with no signature, key,
      or bytes in it).
    - `mountGame({ frame, listen, onIncompatible, onCopy?, onCapabilities?, insetBottom? })`
      mounts the bridge with the session's own game origin, allow-list,
      environment, and pick use case. It answers
      `{ ok: true, gameOrigin, gamePath, layout }` or `{ ok: false, refusal }`,
      a `ControllerMountRefusal` or `session-ended`; `layout(insetBottom)` sends
      a new band to a game that declared the `inset` capability. Frame
      `gameOrigin` followed by `gamePath`, with the page's own origin as the
      query parameter `parentOrigin`, built with the `URL` API.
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
    and `SnapshotReaderOptions` type it, and `ValidSnapshot` and
    `ValidPlayProblem` are re-exported from `@intraverse/se-client-snapshot`. It
    returns data only: no key, no token, no signing capability. Only the shell
    or the Wrapper's composition root, which owns the session, builds one; the
    UI receives the reader object, never its options.
  - The evidence store of the player-seeded start: `createEvidenceStore` over an
    `EvidenceStorage` the host passes (`createMemoryStorage` is the in-memory
    one), bounded by `MAX_EVIDENCE_BYTES`, `MAX_EVIDENCE_ROUNDS`, and
    `RESERVED_ROUND_BYTES`, under `EVIDENCE_KEY_PREFIX` and
    `EVIDENCE_INDEX_KEY`; `evidenceOf`, `evidenceFragmentOf`,
    `resendKeptStarts`, and `resendKeptStartsAt`; and the types `EvidenceStore`,
    `StoredEvidence`, `SeededState`, `SeededStage`, `SeededFailure`,
    `SeededRefusal`, `CommitmentFailure`, `RevealFailure`, `StartProblem`,
    `RoundFailedEvent`, and `AnySnapshot`.
  - `ShellError` is the error the package throws, with a stable `code`
    (`ShellErrorCode`) and a fixed message per code that never carries an input
    value.
- `@intraverse/se-client-shell/controller`: types only, for a game. It
  re-exports the `se.controller/1` types (`HelloMessage`, `ActionMessage`,
  `SnapshotMessage`, `RejectMessage`, `GameMessage`, `WrapperMessage`,
  `GameSnapshot`, `GamePlaybackSnapshot`, `GameBookDraw`, `GameBookEvent`,
  `GameEventData`, `GameJsonValue`, `GameStep`, `Pick`, `Presentation`,
  `RoundStatus`, and `RejectReason`) and no value: import it with `import type`.
  Its `exports` entry has a `types` condition only, so a runtime import of it
  does not resolve, and none of its types describes a key, a token, or a
  signature.

  ```ts
  import type {
    HelloMessage,
    WrapperMessage,
  } from "@intraverse/se-client-shell/controller";
  ```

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
  when it shows its own move applied. A round signs at most one cancel.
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
- A round started with a wallet's delegation is checked beside the chain check:
  the round's evidence must carry exactly the delegation the start sent,
  compared by value, and a round started without one must carry none. A failure
  with the round's ready evidence settled requires the one cancel; a later read
  that carries another delegation stops all signing for the round.
- Amounts and block numbers are strings or `bigint`, never `number`.
- The chain check asks every configured endpoint, needs `minRpcQuorum` of them
  to answer, all of them to report the source's pinned chain id, and all of them
  to agree, and never drops an outlier.
- A round's `CreateRoundAuth` is trusted only when its domain, signer, and
  entropy chain id equal the pinned configuration, its fields match the round
  and what the shell sent, and its signature recovers to the pinned signer;
  `T_0` is recomputed and must equal the Snapshot's `readyHash`. Until every
  check passes, nothing is signed for the round.
- A book round (the `playback` presentation) starts like any round, with the bet
  and the action key's address, and nothing is ever signed for it: a pick or a
  cash-out is refused `not_legal` with no request sent. The checks above do not
  run on it. Once a Snapshot of the round carries `randomnessProof`, a later one
  with another `source`, `blockNumber`, or `roundSecretHash`, with another
  `config.packageHash`, or with no `randomnessProof`, fails the round's
  verification for good.

- A round under the player-seed rule set is checked before anything is signed:
  the engine's commitment (signature, round, stake, currency, game, version,
  key, seed hash, a deadline still ahead) must hold, or the round fails (the
  operator's `roundFailed` message) and no start is signed. The one signed start
  is kept as evidence before it is first sent and resent with the same bytes
  until a receipt is held; the secret is checked against the committed hash once
  it is revealed. `resendKeptStarts` resends a kept start with no receipt on a
  new launch, and `evidenceFragmentOf` builds the verify link's fragment.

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
