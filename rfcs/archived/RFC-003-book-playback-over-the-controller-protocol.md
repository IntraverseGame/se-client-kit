# RFC-003 — Book playback over the controller protocol

- Status: archived (accepted). The outcome is in
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  and [Book playback](../../specs/wrapper/book-playback.md), which are
  canonical.

## Problem

`se.controller/1` today carries only the `steps` presentation. The game's
`hello` must declare `steps` (W-38), the Wrapper forwards no `playback`
Snapshot, and the `snapshot` message's copy is built from the `steps` allow-list
only. A book game (`presentation: "playback"`, `model: "book"`) needs its drawn
book's events to play the round back, and it cannot get them. The protocol is
the security boundary toward an untrusted game (W-38), so what crosses it is
decided here, not slipped into the allow-list
([Book playback](../../specs/wrapper/book-playback.md), W-50 to W-56).

## Proposed solution

The protocol stays `se.controller/1`. The message set is unchanged (`hello`,
`action`, `snapshot`, `reject`); one message gets a second shape, and two rules
change.

1. **`hello`.** A game must declare all seven statuses and at least one
   presentation (`steps`, `playback`). `steps` is no longer required.
2. **Which Snapshots are sent.** The Wrapper sends a Snapshot only in a
   presentation the game declared. When the Snapshot it is about to send (the
   latest it holds when the `hello` arrives, or any later one) has a
   presentation the game did not declare, it shows "game not compatible" and
   sends and accepts nothing more, as today for a `hello` without `steps`. A
   session has one presentation (W-53), so this decides once per session in
   practice.
3. **The `playback` copy of the `snapshot` message.** Built field by field from
   the validated Snapshot, never by removing fields:
   - `version`, `presentation` (`playback`), `status`, `closeReason`, `roundId`;
   - `context.language`, `context.device`, `context.theme.appearance`;
   - `config.kind` (`book`), `config.model`;
   - `config.draw` when present (`won`, `lost`): `index`, `payoutMultiplier`,
     and `events[]` with `index`, `type`, and `data` when present. `data` is the
     one member the schema leaves open; it is copied as a deep copy of its JSON
     value from own data properties only.

   Left out, as from the `steps` copy: all of `proofs`, `context.sessionId`,
   `links`, `country`, `view`, `colorPalette`, `tileStyles`, `bet`, `payout`,
   `bankedAmount`, `schema`, and `model`; and also `config.packageHash` and
   `config.rtp` (the Wrapper shows the RTP, W-56).

4. **Picks on a book round.** Once `playback` Snapshots are forwarded they
   update the bridge's pre-check, and a pick while the latest Snapshot sent is
   `playback` gets `reject: not_legal`, whatever its status. The shell refuses
   it too (W-51), so nothing is signed.
5. **The controller types** (`@intraverse/se-client-shell/controller`) gain the
   copy's type (`GamePlaybackSnapshot` beside `GameSnapshot`, its draw and event
   types), still type-only.

## Outcome

The backend's answers the protocol takes as they are: a book round shows only
`idle`, `starting`, `won`, and `lost`, so the `playback` copy is sent in those
four statuses (W-54); an event's `type` is always present and its `data` is
absent or an object, so the copy of `data` stays a plain deep copy and the
reference game refuses any other shape; and `presentation`, `config.kind`, and
`config.model` never change within a session, which the `hello` rule relies on
(W-53). The Wrapper shows the RTP (W-56), the frame stays shown at `won` and
`lost` until the next start (W-55), the controller types are in
[the reference game](../../specs/client-kit/the-reference-game.md), and the
reference game renders the draw as generic text.
