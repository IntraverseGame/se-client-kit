# `@intraverse/se-client-snapshot`

The validator for the SuperEngine Snapshot (`se.snapshot/1` and
`se.snapshot/2`), the typed Play API error, and the request-side amount, with
types that narrow a validated Snapshot by `presentation` and `status`.

**Status:** pre-release.

## Install

```sh
pnpm add @intraverse/se-client-snapshot
```

## When to use it

You receive a Snapshot or a Play API error from the Play API and must turn it
into a typed value before using it. A Snapshot is untrusted until this validator
accepts it.

Do not use it for: fetching a Snapshot (use `@intraverse/se-client-play-client`,
which returns it as `unknown`) or holding the player's key.

## Entry points

- `@intraverse/se-client-snapshot`: the only entry.
  - `validateSnapshot(input)`, `validatePlayProblem(input)`, and
    `validateAmountRequest(input)` take an `unknown` value and return
    `{ ok: true, value }` or `{ ok: false, issues }`. They never throw.
  - Each issue names where validation failed (`instancePath` in the document,
    `schemaPath` in the schema) and the failing `keyword`; `issues[0]` is the
    first failure. An issue never contains a value from the document.
  - A validated Snapshot (`ValidSnapshot`) is a union discriminated by `status`
    (`idle`, `starting`, `active`, `resolving`, `won`, `lost`, `canceled`):
    switching on it narrows to the fields that status carries (for example
    `roundId` from `starting` on, the revealed round secret on `won` and
    `lost`). `isStepsPresentation` and `isPlaybackPresentation` narrow it by
    `presentation`.
  - A validated Play API error (`ValidPlayProblem`) is discriminated by `code`:
    `ROUND_ACTIVE` carries the open round's validated Snapshot, and `retryable`
    is typed from the code.
  - `validateSnapshotV2(input)` validates an `se.snapshot/2` Snapshot (the
    player-seeded start's: a round's commitment and the start's receipt), and
    `validateAnySnapshot` and `validateAnyPlayProblem` accept either version,
    returning a `ValidSnapshotV2` (narrowed by `status` like the first) or a
    `ValidPlayProblemV2`. The helpers `commitmentOf`, `hasCommitment`,
    `seedHashOf`, `openingRecordOf`, `acceptedReceipt`, `isAcceptedStart`,
    `isNewRound`, and `isNewDrawRound` read what a version-2 round carries.
  - `checkSnapshotBounds(snapshot)` and `checkPlayProblemBounds(problem)` take a
    validated value and refuse what the schema leaves unbounded: an integer
    beyond 2^53 - 1, an `optionCount` over 256, a URL with userinfo, event
    `data` nested over 32 levels or holding over 10 000 values, and a Play API
    error's text over its cap. They return the same value or location-only
    issues (`keyword: "bounds"`); run them before rendering or storing a value.
  - `parseBaseUnits(value)` reads an amount's base-units string as a `bigint`,
    and `compareAmounts(a, b)` compares two amounts of the same unit and scale.

## Guarantees and constraints

- The validator is the only way from an untrusted value to a typed Snapshot.
- It is hand-written over the schema's small keyword profile and does not
  compile code at run time (no `eval`, no `new Function`), so it works under a
  strict Content Security Policy. A keyword outside that profile fails the
  validation instead of being skipped.
- It follows the schema exactly: the Snapshot's objects are closed, so a field
  the schema does not list, an unknown `status`, or an unknown error `code` is
  rejected.
- An amount (`Amount.value`) is a string of base units, read as a `bigint`,
  exactly, up to 2^256 - 1; never as a `number`. `Amount.formatted` is for
  display and `Amount.normalized` is never used for a decision.
- No runtime dependency other than `@intraverse/se-client-contracts`, which
  supplies the schema and its types. Importing the package does no work.

## More

- [Packages](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/client-kit/packages.md)
  in the kit specification
- [Rendering from the Snapshot](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/rendering-from-the-snapshot.md)
  in the Wrapper specification

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
