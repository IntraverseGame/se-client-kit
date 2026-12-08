# The `snapshot` package

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

- **Validators.** `validateSnapshot`, `validatePlayProblem`, and
  `validateAmountRequest` take an `unknown` value and evaluate it against the
  vendored `se.snapshot/1` schema (`#`, `#/$defs/PlayProblem`,
  `#/$defs/AmountRequest`). Each returns `{ ok: true, value }`, with the input
  itself as the typed value (no copy), or `{ ok: false, issues }`, with every
  failed keyword in evaluation order. They never throw: an exception on a value
  that is not JSON (a throwing getter, a proxy) becomes one issue with the
  keyword `evaluation`.
- **Issues.** An issue is `{ instancePath, schemaPath, keyword }`: a JSON
  Pointer into the document, a JSON Pointer to the failing keyword in the schema
  document (after `$ref` resolution, for example `/$defs/BaseUnits/pattern`),
  and the keyword. It never holds a value from the document, so `issues[0]` is
  what W-28 logs. `anyOf`, `oneOf`, `not`, `additionalProperties: false`, and
  `required` report one issue at the object or keyword location; within one
  schema object the keywords are evaluated in schema order, except that `not`
  comes last, so a sibling that rejects a member where it sits (such as
  `properties` with `not: {}` for a field the status forbids) reports first;
  `additionalProperties` reports at the object in both forms (with `false`, and
  with a schema, whose issues for an extra member are at the object, since the
  member's name is document content); `allOf` and the `then`/`else` of an `if`
  report their subschemas' own issues; so the first issue of every `invalid/`
  vector is at its `failsAt` pointer, and every issue it reports for one is at
  that pointer or below it, since each `invalid/` vector breaks only its own
  rule (T-5).
- **The keyword profile.** The evaluator interprets the schema as data (no
  generated code, no `eval`, no `new Function`; ADR-001 decision 6) and supports
  exactly the keywords the vendored schema uses: the annotations `$schema`,
  `$id`, `$comment`, `$defs`, `title`, `description`; `$ref` to `#` or a `#/...`
  pointer inside the document; `type`, `const`, `enum`, `minimum`, `maximum`,
  `minLength` and `maxLength` (in code points), `pattern` (ECMA-262 with the `u`
  flag, unanchored as JSON Schema says; the schema's own `^...$` anchors reject
  a trailing newline), `required`, `properties`, `additionalProperties`,
  `dependentRequired`, `items` (one schema), `minItems`, `maxItems`, `allOf`,
  `anyOf`, `oneOf`, `not`, `if`, `then`, `else`. It **fails closed**: any other
  keyword, a malformed keyword value, an invalid pattern, or a `$ref` that does
  not resolve inside the document is the issue `unsupported`, never a silent
  pass. A test keeps the vendored schema inside the profile, so a schema sync
  that adds a keyword fails the tests instead of weakening validation.
- **Strict, as the contract is.** The validator follows the schema exactly: the
  Snapshot's objects are closed (`additionalProperties: false`, the allow-list),
  so an unknown field, an unknown `status`, and an unknown error `code` are
  rejected, as the `invalid/` vectors require. Tolerance (W-29) applies only to
  what the schema allows: absent optional fields and the members of the objects
  the schema leaves open (decided by human review, 2026-10-16).
- **Narrowing.** The generated contract types are flat. The validator checks the
  schema's conditional rules, so an accepted Snapshot is typed `ValidSnapshot`,
  a union discriminated by `status` that carries what each status guarantees:
  `idle` has no round field (no `proofs`); `starting` has `roundId` and no play
  fields, and `proofs` only once bound (a bound config round's `proofs` carry
  `randomnessProof` and `createRoundAuth`; an unbound one has none, so `proofs`
  stays optional there); `active` and `resolving` have `proofs` and no
  `closeReason`, and `active` alone may carry `cashOutValue` (an optional
  `Amount`, what a cash-out credits now; `cashOutValue?: never` on every other
  status, as the schema allows it on an `active` steps round after its first
  step only, two rules the narrowing by `status` does not express); `won` and
  `lost` have `proofs.randomnessProof.roundSecret`; `canceled` has `proofs`.
  `isStepsPresentation` (a `StepConfig`) and `isPlaybackPresentation` (a book
  round with a `BookConfig`) narrow by `presentation`. An accepted Play API
  error is `ValidPlayProblem`, discriminated by `code`: `ROUND_ACTIVE` carries a
  `ValidSnapshot` and `retryable: false`; of the six retryable codes, five have
  `retryable: true` and `UNAVAILABLE` either value (retryable by default, but
  `false` on a call that is never repeated, the launch-code redeem); every other
  code has `retryable: false` and no `snapshot`. The `createRoundAuth` of a
  config round is typed optional, as the generated types are: the schema
  requires it from the bind on for `model: "config"`, which the narrowing by
  `status` does not express.
- **A book round's `BookConfig`** (issue #146). The validator enforces it
  through the schema alone, with no rule of its own (above): `kind` `book`, a
  `packageHash`, a `model` of 1 to 64 characters, and nothing else but `rtp` and
  `draw`; `rtp`, when present, is exactly `fraction` (`"n"` or `"n/d"`, at most
  201 characters) and `decimal` (`0.` and four digits, or `1.0000`, a string,
  never a number); `draw` (`index`, `payoutMultiplier`, `events` of `index`,
  `type` of 1 to 64 characters, and an open `data`) only on `won` and `lost`,
  never on `canceled`; the Snapshot of a book round has no `step`, no
  `proofs.fairnessProof`, and no `proofs.createRoundAuth`; and its `status` is
  never `active`, `resolving`, or `canceled` (W-54). That the fraction is
  reduced, at most 1, and agrees with `decimal` is not checked: the schema does
  not say it, and the kit computes nothing from either (the Wrapper shows
  `decimal` only, W-56). Decided by the human, 2026-10-28: no check on
  `rtp.fraction` beyond the schema. `PlaybackPresentation` (what
  `isPlaybackPresentation` narrows to) types `config` as `BookConfig` and
  `model` as `book`; the narrowing by `status` says the rest (no `draw` before
  `won` and `lost` is the schema's, not typed).
- **Money.** `parseBaseUnits` is the package's one reader of `Amount.value`: a
  base-10 string without sign or leading zero, at most 2^256 - 1, read as a
  `bigint` (`undefined` otherwise). `compareAmounts` compares two amounts of the
  same `unit` and `decimals` as `bigint` (`undefined` when they differ). No
  helper reads `normalized` or a multiplier.
- **Bounds** (consumer-side sanity checks; the validators stay the schema's
  verdict alone). The schema leaves some numbers and strings unbounded, and a
  consumer that renders or stores a validated value must not take them on trust.
  `checkSnapshotBounds(snapshot)` and `checkPlayProblemBounds(problem)` take a
  validated value and return `{ ok: true, value }` (the same value) or
  `{ ok: false, issues }`, each issue
  `{ instancePath, schemaPath: "", keyword: "bounds" }`, location only. They
  never replace the validators and a vendored `valid/` vector passes both
  (`bounds.test.ts`). The bounds: `version`, `step`, every step's `index`,
  `selectedIndex`, and `losingIndex`, `draw.index`, every event's `index`, and
  `blockNumber` are safe integers (at most 2^53 - 1); a step's `optionCount` is
  at most `MAX_OPTION_COUNT` (256, the schema's step limit); a URL
  (`context.links`, `blockExplorerUrl`, `explorerUrl`, `proofLink`) has a host
  and no userinfo (the part of the authority before an `@`); the events' `data`
  of a Snapshot nest at most `EVENT_DATA_MAX_DEPTH` (32, the `data` object being
  level 1) and hold at most `EVENT_DATA_MAX_VALUES` (10 000) values together, as
  W-38 bounds the Wrapper's copy; a Play API error's `type`, `title`, `detail`,
  `instance`, and `requestId` are at most `PROBLEM_LIMITS` code units (2048,
  256, 4096, 2048, 128), and the Snapshot a `ROUND_ACTIVE` error carries is
  checked at `/snapshot/...`.
- **What it emits.** Nothing: no logging, no telemetry, no storage. The issues
  are returned to the caller.
- **Tests.** The vector runner (T-5) replays every `valid/` and `invalid/`
  vector through the validator its `definition` names, and accepts every
  `signature/` vector as a Snapshot (their verdicts are the shell's W-26
  checks'); seeded property tests (a small mulberry32 generator in the package's
  test helpers, no new dependency) check that the validators never throw, never
  modify the input, are deterministic, and never reach the fail-closed paths on
  arbitrary JSON or on mutations of the vectors; T-6a's `snapshot` half covers
  amounts above 2^53 and at 2^256 - 1. The book vectors
  (`valid/book-playback-*`, `valid/book-lifecycle-*`, `invalid/book-rtp-*`,
  `invalid/book-status-*`, `invalid/create-round-auth-on-book-starting`,
  `invalid/allowlist-fairness-proof-on-book`) are among those T-5 replays; a
  narrowing test takes each valid book vector through `isPlaybackPresentation`.
  The vendored schema refuses a book round at `active`, `resolving`, or
  `canceled`, so the validator does, with its first issue at `/status`
  (`/snapshot/status` in a typed error), with no rule of its own (W-54; T-22,
  `book-status.test.ts`).
- **Not yet.** The render helpers named in [Packages](./packages.md) follow with
  the Wrapper's rendering work.

## Amended 2026-12-08: `se.snapshot/2` (RFC-009, ADR-015)

- **One evaluator per schema.** The validator is no longer v1-only: it builds
  one evaluator for each vendored schema and dispatches on the document's
  `schema` member (`se.snapshot/1` or `se.snapshot/2`). An unknown version is
  refused, as today. The result is a typed value whose version the caller reads
  ([the signed start](../wrapper/the-signed-start.md), W-82); a Snapshot is
  still untrusted until validated.
- **Version 2's types and helpers** (public names: `CommittedRound`, a round
  carrying the commitment and the start state; `contracts` exports the generated
  commitment type as `SnapshotRoundCommitment`, and `signing`'s is
  `RoundCommitment`): the commitment, the start state, the receipt, the config
  round's `seedHash`, and the record fields the verify page needs; narrowing
  helpers for each. A version 2 document has no chain fields and no
  `createRoundAuth`.
- **Bounds and generators**: the string and array bounds, and the fuzz or
  arbitrary generators, extend to version 2.
- **Tests**: every vendored version 2 vector passes or fails as labelled, and
  version 1's still do (T-5).
