# RFC-006 — The wallet-delegated action key

- Status: archived (accepted). The outcome is in
  [The wallet delegation](../../specs/wrapper/the-wallet-delegation.md) (W-62 to
  W-73), [Signing page](../../specs/signing-page.md) (SP-1 to SP-15),
  [ADR-012](../../decisions/ADR-012-the-signing-page-on-its-own-origin.md),
  [The cryptography](../../specs/client-kit/the-cryptography.md), the verify
  page (V-22), and the Wrapper's configuration. The specs are canonical.

## Problem

The shell makes a fresh action key for every session (W-9), and nothing ties it
to the player. The backend accepts, on a start, an optional statement signed by
the player's wallet that the session's action key acts for it (the backend's
`key-delegation/v1`); the round's evidence then names the wallet and the verify
page can check it. The kit needs a way to get that signature without adding a
wallet to the Wrapper: the Wrapper's origin holds the player's key and token
(W-10, W-11), a wallet connection is a standing grant to an origin until
revoked, and the Wrapper runs in the operator's iframe, where opening a window
and keeping a link to it depend on the operator page's headers. A
player-supplied (imported) key stays out of scope.

## Proposal (as accepted)

A player who opts in signs, once per session and with their browser wallet, a
`KeyDelegation`: a statement that the shell's own action key acts for that
wallet in this session. The kit sends it with every start. A player without a
wallet, or who declines, plays exactly as before.

- **What the player signs** is the backend's published `key-delegation/v1`: the
  typed data (`expiry` as a decimal string) and the notices, each `approved`,
  `pending`, or `retired` (kept for old evidence, never offered). The most
  recent `approved` notice is used; a `pending` one only when none is approved
  and the environment's flag `acceptPendingNotices` allows it, which production
  refuses. The signing page and the shell take the notices from `contracts`'
  runtime entry.
- **The signing page** (ADR-012) is a separate app on its own origin on another
  registrable domain. It is opened synchronously in the confirm click, under
  transient activation, as the Wrapper's unnamed popup. It finds the wallet
  through EIP-6963 only, de-duplicated by `uuid`, asks it for one signature,
  revokes the connection (best effort, at most about 3 s), posts its answer,
  drops `window.opener`, and closes itself; the Wrapper closes the window when
  the answer arrives. A `null` from `window.open` is blocked: play goes on
  undelegated. A window the player closes before it answers is `declined`.
- **`se.delegation/1`**, a closed message set with source and origin checks on
  both sides: the page posts `ready` per allowed origin and takes its input only
  by `postMessage`; the Wrapper waits 10 s for `ready`.
- **The consent flow** in the Wrapper: a menu entry under stated conditions, a
  dialog, a pending mark, and the 422 `KEY_DELEGATION_*` path (state `refused`).
  The delegation lives in memory only (W-11).
- **At W-26,** a round whose `proofs.keyDelegation` is missing or differs from
  the delegation the shell sent fails the delegation check, beside the tip check
  under the `T_0` rule: `PlayerCancel` only once checks 1 to 5 have passed.
- **The verify page** checks the delegation, looks the notice up by its hash in
  the whole list (retired included), and requires the list's `id` to equal the
  evidence's `noticeId`. A notice not in the vendored list still has its hash
  and signature checked; only its publication is "not checked". The page accepts
  exactly `RoundVerification.keyDelegation` and the `key_delegation` check name
  and refuses any other unknown field or check name.
- **Hosting.** Cloudflare Pages, at its own Pages origin per environment, with
  no custom domain; the signing page ships inside the Wrapper's release artifact
  under `signer/`, as the verify page does, and the Wrapper's site never serves
  that directory.
- **Production** accepts no pending notice: a production build offers the wallet
  only once a release vendors an `approved` notice.

## Residual risk

The delegation is evidence that this wallet signed for this key, not that the
player controlled the browser. A compromised Wrapper could still ask the wallet
for a connection of its own, though the wallet's prompt would show the Wrapper's
origin; the design removes only the silent path (ADR-012, Security reasoning).
