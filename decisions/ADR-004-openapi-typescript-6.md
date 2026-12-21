# ADR-004 — `openapi-typescript` 6.7.6 for the Play API document's types

- Status: accepted
- Date: 2026-10-17

## Context

The `contracts` package holds a copy of the Play API `/play/v1` OpenAPI document
and the types generated from it. `tools/generate-contracts.ts` generates them
with `openapi-typescript` into the committed file
`packages/contracts/src/generated/play.ts`, and CI regenerates and fails on a
diff. `openapi-typescript` is a development dependency on the ADR-001
allow-list. The kit's TypeScript is 7.

The 7.x line of `openapi-typescript` builds its output with the TypeScript 5
compiler API (`ts.factory`) and declares `typescript` as a peer dependency.
TypeScript 7 has no such API, so 7.x, given the kit's TypeScript as its peer,
cannot run. The 6.x line prints its output as text and has no TypeScript
dependency or peer at all.

Relates to: [ADR-001](./ADR-001-toolchain-and-signing.md) (decision 7, the
supply-chain minimum; decision 8 and the dependency table, the allow-list)

## Decision

1. **Pin `openapi-typescript` 6.7.6**, the last release of the last major
   without a TypeScript compiler-API dependency, as an exact development
   dependency. No install hook and no second TypeScript (7.x would need a second
   TypeScript 5 that pnpm can only supply through a `.pnpmfile.cjs` hook:
   install-time code in a public repository for one development tool).
2. **The generator stays hermetic.** `tools/generate-contracts.ts` passes the
   document as a `file:` URL and replaces the generator's `fetch` with one that
   throws, so a reference outside the document fails the generation instead of
   reaching the network; `tools/contracts-local-refs.test.ts` checks that every
   `$ref` in the vendored document and schema is local (`#/...`).
3. **What it must produce.** The generated module keeps the roots `paths`,
   `operations` (keyed by `operationId`), and `components`, every object as a
   `type` alias (`exportType`), and an object schema without properties as a
   record of `unknown` values (`emptyObjectsUnknown`); a leftover
   `export interface` fails the generation.
4. **The generator's `undici` is overridden to 6.29.1.** `openapi-typescript`
   6.7.6 declares `undici` `^5.28.4`, and every 5.x release has published
   advisories. `pnpm-workspace.yaml` overrides it to exactly 6.29.1, **outside
   the declared range**, with the scoped selector
   `"openapi-typescript>undici": "6.29.1"`: it applies to `openapi-typescript`'s
   own `undici` only, and every other package keeps the `undici` it declares
   (`jsdom` keeps its 8.x). `undici` is on the ADR-001 allow-list for that
   override only. A later bump of the override goes through the normal
   `minimumReleaseAge` rule, never through an exclusion. The generator makes no
   request, so none of the advisories is reachable in the kit; the override
   clears them from `pnpm audit` all the same. `tools/openapi-generator.test.ts`
   checks the scoped override, that `openapi-typescript` resolves `undici`
   6.29.1 and regenerates the types under it, and that `jsdom` still resolves
   its own 8.x. The override and `undici`'s allow-list entry go when
   `openapi-typescript` or the generator no longer pulls `undici`, or declares a
   range whose releases have no advisory.

## Consequences

- **An older major.** 6.x receives no new features. It covers what the document
  uses (OpenAPI 3.0, local `$ref`s, `oneOf`, `additionalProperties: false`,
  `format: byte` and `date-time` as strings); a document change that 6.x cannot
  type fails `check:contracts` on the committed diff.
- **Its own dependencies** (among them `undici` and `js-yaml`) are development
  dependencies only, under the same supply-chain rules (ADR-001 decision 7);
  nothing it brings reaches a bundle, and the generator makes no request (its
  `fetch` is replaced, and every reference is local).
- **Dependency updates.** Dependabot proposes the 7.x line; such an update fails
  `check:contracts` (the generator cannot run) and is declined until a later
  major works with the kit's TypeScript.
- **Exit.** When a later major of `openapi-typescript` works with the kit's
  TypeScript (no TypeScript 5 compiler API), move to it, regenerate, and replace
  this ADR with the one that records the move.

## References

- [ADR-001](./ADR-001-toolchain-and-signing.md) (decisions 3, 7, and 8; the
  dependency table).
- [specs/client-kit/supply-chain.md](../specs/client-kit/supply-chain.md),
  [specs/client-kit/the-contracts-package.md](../specs/client-kit/the-contracts-package.md).
- `tools/generate-contracts.ts`, `tools/contracts-local-refs.test.ts`.
- [.ai/memories/development-workflow.md](../.ai/memories/development-workflow.md).
