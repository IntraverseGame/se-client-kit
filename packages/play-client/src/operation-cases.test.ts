// The error tests' case table follows the vendored document: each operation's
// problem statuses are exactly the ones the document lists for it, and every
// operation has its case.

import { describe, expect, expectTypeOf, it } from "vitest";

import type { ListedStatus } from "./fixtures/fake-play-server.ts";
import { CASES, PROBLEMS } from "./fixtures/operation-cases.ts";
import { PLAY_ROUTES, type PlayOperationId } from "./play-api.ts";

// `submitPlayerStart` is sessionless and repeated without a limit, and
// `closeSession` answers a typed result and never rejects: each has its own
// tests (operations-submit-player-start.test.ts, operations-close.test.ts).
const OWN_TESTS: ReadonlySet<string> = new Set([
  "submitPlayerStart",
  "closeSession",
]);
type TabledId = Exclude<PlayOperationId, "submitPlayerStart" | "closeSession">;

type TableStatuses = {
  [Id in TabledId]: (typeof PROBLEMS)[Id][number][0];
};

type DocumentStatuses = {
  [Id in TabledId]: Exclude<ListedStatus<Id>, 200>;
};

describe("the operations' error cases", () => {
  it("list exactly the problem statuses the document lists, per operation", () => {
    expectTypeOf<TableStatuses>().toEqualTypeOf<DocumentStatuses>();
  });

  it("cover every operation of the document, with its own problems", () => {
    expect(CASES.map(c => c.id).toSorted()).toEqual(
      Object.keys(PLAY_ROUTES)
        .filter(id => !OWN_TESTS.has(id))
        .toSorted(),
    );
    expect(CASES.map(c => c.problems)).toEqual(
      CASES.map(c => PROBLEMS[c.id as TabledId]),
    );
  });
});
