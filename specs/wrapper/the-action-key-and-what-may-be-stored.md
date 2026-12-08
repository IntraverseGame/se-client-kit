# The action key and what may be stored

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

- **W-9.** The shell MUST generate the action key itself, from the browser's
  cryptographic random source (`crypto.getRandomValues`, 32 bytes, rejected and
  redrawn when zero or not below the curve order). Its address is the Ethereum
  address of its public key (Keccak-256 of the uncompressed public key without
  the prefix byte, the last 20 bytes).
  - **When**
    ([RFC-006](../../rfcs/archived/RFC-006-wallet-delegated-action-key.md),
    accepted 2026-11-20; slice S5): at session open, once the shell holds the
    signer lock (W-14), and so before the first `start` and before a delegation
    is signed (W-66 to W-68): the delegation names the key's address. A page
    that does not get the lock draws no key (W-14).
  - Importing a key (a player-supplied key) is out of scope. A wallet MAY
    delegate to this key ([The wallet delegation](./the-wallet-delegation.md)):
    the wallet signs a `KeyDelegation` that names the key's address. The key is
    still generated and held by the shell under W-9 to W-13, and the wallet
    never receives it.
- **W-10.** The private key MUST exist only inside the shell's closure, as a
  value of the redacting key type (W-4). It MUST NOT be exported, returned,
  serialized, sent in a `postMessage`, attached to `window` or any global, or
  handed to the UI layer or the game. The signing function takes a digest and
  returns a signature; nothing returns the key.
- **W-11.** **Storage rule (decided, OQ-1,
  [Decided questions](../wrapper.md#decided-questions)).** In the first release
  the shell MUST keep the key and the token **in memory only**, and nothing in
  the Wrapper writes to persistent or tab-scoped browser storage. A reload, a
  closed tab, or the session's end destroys the key, and the shell zeroes the
  key bytes when the session ends (best effort: JavaScript cannot guarantee the
  memory is wiped). The Wrapper MUST NOT register a service worker and MUST NOT
  set cookies.
  - Why not storage that lives "for the session". `sessionStorage` survives a
    reload and is **copied into a duplicated tab**, so it would put one key in
    two live tabs. `localStorage` and IndexedDB survive the browser closing,
    outliving the session, and are readable by any script on the SE origin. A
    reload cannot be continued in any case: the token is memory-only and the
    launch code is single-use, so a reload needs a new launch and therefore a
    new session. The backend does not hand an open round to another session, so
    a key kept across a reload would not let the player move in that round. What
    a lost key costs is already the backend's rule: the round runs to its time
    limit and ends by its game's expiry rule, with no recovery path.
  - **A wallet's delegation is memory-only too** (W-68, W-73). The shell holds
    the delegation, the wallet's address, and the signature in memory for the
    session, and nothing stores them; the player signs again in each session.
    The Wrapper's origin never holds a wallet connection: the signing page, on
    its own origin, connects and then tries to revoke the connection, best
    effort; where the wallet refuses or does not support
    `wallet_revokePermissions`, the grant to the signing page's origin can
    remain
    ([ADR-012](../../decisions/ADR-012-the-signing-page-on-its-own-origin.md);
    [Signing page](../signing-page.md), SP-9).
  - **A signed start** (W-79, RFC-008). The signed request, its verified
    issuance, its receipt, and the player's next client seed are memory-only
    too, under this rule (RFC-008 question 2, decided by the TPO on 2026-12-02:
    memory only for now; a durable store is a later decision). A reload loses
    them, and the shell signs no start for a round it held before the reload.
    The action key and the play token are never persisted.
  - **Amended 2026-12-08 (RFC-009,
    [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md)):
    the evidence exception.** The rule above stands for **the key, the token,
    the launch code, and the delegation: memory only, never written to any
    storage.** A closed list of **evidence** may live in the tab's
    `sessionStorage`, and nowhere else (W-85,
    [The signed start](./the-signed-start.md)): both seed parts, the engine's
    commitment, the player's signed start, the engine's receipt, the round id,
    the game kind (`book` or `config`), and `s` once the engine has revealed it.
    The seed parts are the player's own and stay secret until the start reveals
    them, and no item is key material or token-derived; the commitment is
    signed, so a changed copy fails its check. It is held under named keys only,
    so a scan can allow exactly them and still fail on a token or a key.
    `localStorage`, IndexedDB, cookies, and the Cache API stay forbidden, and a
    duplicated tab's copy of the evidence holds no key. A reload keeps the
    evidence and still ends the session. The "signed start" bullet above is the
    `block` rule set's (old rounds only); under `player-seed` its signed request
    and receipt are evidence and are stored.
- **W-12.** What the Wrapper MAY keep after a page is gone: nothing. In
  particular no key, token, launch code, `CreateRoundAuth`, or signed action (a
  signed start included, W-79), no wallet address or delegation (W-73), and no
  identifier derived from them. The one exception is a download the **player
  starts** (the evidence export of W-27): the file goes to the player, and the
  page holds no copy of it afterwards. A persistent evidence store is deferred
  with the post-round evidence check ([OQ-1](../wrapper.md#decided-questions)).
  - **Amended 2026-12-08 (RFC-009, ADR-015).** What the Wrapper MAY keep after a
    page is gone is **the evidence of W-11's amendment, while the tab is open,
    and nothing else**: it is gone when the tab closes. A new launch in the same
    tab first resends any kept book start that has no receipt, then deletes all
    kept evidence and shows none of it (W-90). The evidence download and the
    verify link carry the same content (W-98, W-27); the persistent store the
    paragraph above defers stays unbuilt.
- **W-13.** The shell MUST serialize the key's use behind its Web Lock (W-14)
  and MUST sign only on a player action or on the `PlayerCancel` that W-26
  requires. It MUST NOT sign in response to a message from the game that is not
  a validated action request (W-37, W-38).
