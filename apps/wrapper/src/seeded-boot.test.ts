// W-89 and W-90 at boot: a new launch finishes the kept book starts, then
// deletes the old evidence, then redeems; a reload keeps the evidence and
// resends. The store is the shell's, over memory.

import {
  createEvidenceStore,
  createLogger,
  createMemoryStorage,
  type SessionOpening,
} from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import { boot } from "./boot.ts";
import { environmentDocument } from "./fixtures/environment.ts";
import { manualTimers } from "./fixtures/manual-timers.ts";

const FRESH = `0x${"ab".repeat(32)}` as const;

const bootWith = (options: {
  readonly newLaunch: boolean;
  readonly events: string[];
  readonly opening: SessionOpening["kind"];
}) => {
  const evidence = createEvidenceStore(createMemoryStorage());
  const id = evidence.reserve({ fresh: FRESH, typed: "" });
  if (id === "full") throw new Error("full");
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const { events } = options;
  const result = boot({
    doc: document,
    host,
    timers: manualTimers(),
    fetch: () =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(environmentDocument()),
      }),
    configUrl: "https://se.example/environment-config.json",
    logger: createLogger(() => {}),
    window: {
      addEventListener: () => {},
      removeEventListener: () => {},
      origin: "https://se.example",
    },
    embedding: { framed: false, nested: false, ancestorOrigins: [] },
    evidence,
    newLaunch: options.newLaunch,
    resendKept: () => {
      events.push(`resend:${evidence.list().length}`);
      return Promise.resolve();
    },
    openSession: () => {
      events.push(`open:${evidence.list().length}`);
      return Promise.resolve({ kind: options.opening } as SessionOpening);
    },
  });
  return { result, evidence };
};

describe("a new launch in a tab holding evidence (W-90)", () => {
  it("resends first, deletes the old evidence, and only then opens", async () => {
    const events: string[] = [];
    const { result, evidence } = bootWith({
      newLaunch: true,
      events,
      opening: "redeem-failed",
    });
    await result;
    expect(events.slice(0, 2)).toEqual(["resend:1", "open:0"]);
    expect(evidence.list()).toEqual([]);
  });

  it("a reload keeps the evidence and resends it without a session (W-89)", async () => {
    const events: string[] = [];
    const { result, evidence } = bootWith({
      newLaunch: false,
      events,
      opening: "no-launch-code",
    });
    await result;
    expect(events[0]).toBe("open:1");
    expect(events).toContain("resend:1");
    expect(evidence.list()).toHaveLength(1);
  });
});
