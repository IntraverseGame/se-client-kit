// VT-27: the verifier status body (V-43), every refusal included.

import { describe, expect, it } from "vitest";

import {
  type Body,
  coverageOf,
  FIRST_SEEN_AT,
  mismatchBody,
  mismatchOf,
  statusBody,
  SWEPT_AT,
} from "./fixtures/status.ts";
import {
  isOutdated,
  parseStatus,
  REPORT_MAX_AGE_MS,
  SWEEP_MAX_AGE_MS,
  type VerifierStatus,
} from "./status-body.ts";

const read = (body: Body): VerifierStatus => {
  const status = parseStatus(body);
  if (status === undefined) throw new TypeError("not a valid status body");
  return status;
};

const without = (body: Body, key: string): Body =>
  Object.fromEntries(Object.entries(body).filter(([name]) => name !== key));

describe("the age of the last full check (V-43)", () => {
  const sweptAt = Date.parse(SWEPT_AT);

  it.each([
    ["before the check ended", -1, false],
    ["at 48 hours", SWEEP_MAX_AGE_MS, false],
    ["past 48 hours", SWEEP_MAX_AGE_MS + 1, true],
  ])("judges a clock %s", (_name, age, outdated) => {
    const asOf = new Date(sweptAt + age).toISOString();
    const status = read(statusBody({ asOf }));
    expect(isOutdated(status, sweptAt + age)).toBe(outdated);
  });

  it("judges no age where no full check has ended", () => {
    const status = read(statusBody({ state: "starting", lastSweep: {} }));
    expect(isOutdated(status, status.asOf.getTime())).toBe(false);
  });
});

describe("the age of the report (V-43)", () => {
  it.each([
    ["behind the report", -REPORT_MAX_AGE_MS * 2, false],
    ["15 minutes after it", REPORT_MAX_AGE_MS, false],
    ["later than that", REPORT_MAX_AGE_MS + 1, true],
  ])("judges a clock %s", (_name, age, outdated) => {
    const status = read(statusBody());
    expect(isOutdated(status, status.asOf.getTime() + age)).toBe(outdated);
  });
});

describe("the verifier status body (V-43)", () => {
  it.each(["ok", "starting", "stale", "degraded"])("reads %s", state => {
    expect(parseStatus(statusBody({ state }))?.state).toBe(state);
  });

  it("reads a mismatch with its rounds and an unknown check's name", () => {
    const status = parseStatus(
      mismatchBody(1, [mismatchOf("not-a-round", "a_new_check")]),
    );
    expect(status?.mismatches).toEqual({
      count: 1,
      rounds: [
        {
          roundId: "not-a-round",
          check: "a_new_check",
          firstSeenAt: new Date(FIRST_SEEN_AT),
        },
      ],
    });
  });

  it("reads a body with every optional field absent", () => {
    const status = parseStatus(
      statusBody({
        state: "starting",
        coverage: without(without(coverageOf(), "scopeFrom"), "scopeTo"),
        lastSweep: {},
        tail: { lagSeconds: 0 },
      }),
    );
    expect(status?.lastSweep.completedAt).toBeUndefined();
    expect(status?.coverage.scopeFrom).toBeUndefined();
    expect(status?.coverage.scopeTo).toBeUndefined();
  });

  it.each([
    ["ok", 900],
    ["stale", 901],
  ])("reads %s at %i seconds behind", (state, lagSeconds) => {
    const status = parseStatus(statusBody({ state, tail: { lagSeconds } }));
    expect(status?.tail.lagSeconds).toBe(lagSeconds);
  });

  it("reads a scope of one round, which starts where it ends", () => {
    const at = "2026-01-02T03:00:00Z";
    const status = parseStatus(
      statusBody({ coverage: coverageOf({ scopeFrom: at, scopeTo: at }) }),
    );
    expect(status?.coverage.scopeTo).toEqual(new Date(at));
  });

  it("reads a time with a fraction and an offset", () => {
    const status = parseStatus(
      statusBody({
        lastSweep: { completedAt: "2026-01-02T05:04:05.123456789+02:00" },
      }),
    );
    expect(status?.lastSweep.completedAt).toEqual(
      new Date("2026-01-02T03:04:05.123Z"),
    );
  });

  it.each(["state", "mismatches", "coverage", "lastSweep", "tail", "kernel"])(
    "refuses a body without %s",
    key => {
      expect(parseStatus(without(statusBody(), key))).toBeUndefined();
    },
  );

  it.each<readonly [string, unknown]>([
    ["null", null],
    ["a list", []],
    ["a text", "ok"],
    ["an unknown state", statusBody({ state: "fine" })],
    ["an inherited name as state", statusBody({ state: "toString" })],
    ["an unknown field", { ...statusBody(), extra: 1 }],
    [
      "an unknown nested field",
      statusBody({ kernel: { version: 1, name: "x" } }),
    ],
    [
      "a negative count",
      statusBody({ coverage: coverageOf({ roundsChecked: -1 }) }),
    ],
    [
      "a fractional count",
      statusBody({ coverage: coverageOf({ roundsChecked: 1.5 }) }),
    ],
    [
      "a count as text",
      statusBody({ coverage: coverageOf({ roundsChecked: "1" }) }),
    ],
    [
      "a count past the safe integers",
      statusBody({ coverage: coverageOf({ roundsChecked: 2 ** 60 }) }),
    ],
    ["a date alone", statusBody({ lastSweep: { completedAt: "2026-01-02" } })],
    [
      "a time that is no time",
      statusBody({ lastSweep: { completedAt: "2026-13-02T00:00:00Z" } }),
    ],
    [
      "a day that does not exist",
      statusBody({ lastSweep: { completedAt: "2026-02-30T00:00:00Z" } }),
    ],
    [
      "a scope that is no text",
      statusBody({ coverage: coverageOf({ scope: 1 }) }),
    ],
    [
      "more than 50 listed rounds",
      mismatchBody(
        60,
        Array.from({ length: 51 }, () => mismatchOf()),
      ),
    ],
  ])("refuses %s", (_name, body) => {
    expect(parseStatus(body)).toBeUndefined();
  });

  it.each<readonly [string, Body]>([
    ["ok with an open mismatch", { ...mismatchBody(), state: "ok" }],
    ["stale with an open mismatch", { ...mismatchBody(), state: "stale" }],
    ["mismatch with a count of zero", statusBody({ state: "mismatch" })],
    [
      "ok more than 15 minutes behind",
      statusBody({ tail: { completedAt: SWEPT_AT, lagSeconds: 901 } }),
    ],
    [
      "more rounds checked and not checked than in scope",
      statusBody({ coverage: coverageOf({ roundsUnchecked: 6 }) }),
    ],
    [
      "more listed rounds than counted",
      mismatchBody(1, [mismatchOf(), mismatchOf()]),
    ],
    [
      "a scope with no end",
      statusBody({ coverage: without(coverageOf(), "scopeTo") }),
    ],
    [
      "a scope with no start",
      statusBody({ coverage: without(coverageOf(), "scopeFrom") }),
    ],
    [
      "a scope that ends before it starts, within one second",
      statusBody({
        coverage: coverageOf({
          scopeFrom: "2026-12-01T00:00:00.9Z",
          scopeTo: "2026-12-01T00:00:00.1Z",
        }),
      }),
    ],
    [
      "a scope that ends before it starts",
      statusBody({ coverage: coverageOf({ scopeTo: "2025-11-30T23:59:59Z" }) }),
    ],
    ["ok before any full check", statusBody({ lastSweep: {} })],
    [
      "more rounds checked than in scope",
      statusBody({ coverage: coverageOf({ roundsInScope: 0 }) }),
    ],
    [
      "ok with checked rounds and no scope",
      statusBody({
        coverage: without(without(coverageOf(), "scopeFrom"), "scopeTo"),
      }),
    ],
  ])("refuses a body that contradicts itself: %s", (_name, body) => {
    expect(parseStatus(body)).toBeUndefined();
  });
});

describe("when the report was made (V-43)", () => {
  it("is read", () => {
    const { asOf } = statusBody();
    expect(parseStatus(statusBody())?.asOf).toEqual(new Date(String(asOf)));
  });

  it("refuses the body without it", () => {
    expect(parseStatus(without(statusBody(), "asOf"))).toBeUndefined();
  });

  it("refuses the body when it is no time", () => {
    expect(parseStatus(statusBody({ asOf: "now" }))).toBeUndefined();
  });
});

describe("the declared incidents (V-49)", () => {
  const incident = {
    kind: "chain",
    declaredAt: "2026-01-02T03:00:00Z",
    endsAt: "2026-01-02T05:00:00Z",
  };

  it("are optional and read with their times", () => {
    const { incidents, ...before } = statusBody();
    expect(incidents).toEqual([]);
    expect(parseStatus(before)?.incidents).toBeUndefined();
    expect(parseStatus(statusBody())?.incidents).toEqual([]);
    expect(
      parseStatus(statusBody({ incidents: [incident] }))?.incidents,
    ).toEqual([
      {
        kind: "chain",
        declaredAt: new Date(incident.declaredAt),
        endsAt: new Date(incident.endsAt),
      },
    ]);
  });

  it("are read to the document's limit, several of one kind too", () => {
    const incidents = Array.from({ length: 50 }, () => incident);
    expect(parseStatus(statusBody({ incidents }))?.incidents).toHaveLength(50);
  });

  it.each([
    ["an unknown kind", [{ ...incident, kind: "other" }]],
    [
      "an end before its start",
      [{ ...incident, endsAt: "2026-01-01T00:00:00Z" }],
    ],
    ["more than 50", Array.from({ length: 51 }, () => incident)],
    ["no list", incident],
  ])("refuse the body for %s", (_, incidents) => {
    expect(parseStatus(statusBody({ incidents }))).toBeUndefined();
  });
});
