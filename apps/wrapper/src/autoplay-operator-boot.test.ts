// W-61's operator rule at boot: the gate establishes the session's operator
// (ADR-011's proven parent, or the accepted `se.operator` hello's origin)
// before the session opens, and the autoplay segment offers that operator's
// rule. Nothing is offered while the handshake is awaited.

import { describe, expect, it } from "vitest";

import { environmentDocument } from "./fixtures/environment.ts";
import { snapshotRead } from "./fixtures/fake-session.ts";
import { flush } from "./fixtures/flush.ts";
import {
  bootFramed,
  DIRECT,
  type FramedBoot,
  HELLO,
  OPERATOR,
  UNPROVEN,
} from "./fixtures/framed-boot.ts";

const LOBBY = "https://lobby.operator.example";

const DOCUMENT = environmentDocument({
  operatorOrigins: [OPERATOR, LOBBY],
  autoplay: {
    counts: [10, 25],
    minIntervalMs: 2500,
    operators: { [OPERATOR]: { counts: [5], minIntervalMs: 4000 } },
  },
});

const booted = async (embedding: typeof DIRECT): Promise<FramedBoot> => {
  const framed = bootFramed({ embedding, document: DOCUMENT });
  framed.session.reads.push(snapshotRead("book-lifecycle-idle"));
  await framed.releaseConfig();
  return framed;
};

const offered = (framed: FramedBoot): string[] | undefined => {
  const segment = framed.host.querySelector<HTMLButtonElement>(".se-autoplay");
  if (segment === null) return undefined;
  segment.click();
  return [...framed.host.querySelectorAll(".se-count")].map(
    count => count.textContent ?? "",
  );
};

describe("the operator's autoplay rule at boot (W-61)", () => {
  it("offers the proven parent's rule", async () => {
    const framed = await booted(DIRECT);
    expect((await framed.result).kind).toBe("configured");
    await flush(20);
    expect(offered(framed)).toEqual(["5"]);
  });

  it("offers nothing while the hello is awaited, then the hello origin's rule", async () => {
    const framed = await booted(UNPROVEN);
    expect(framed.opened()).toBe(0);
    expect(offered(framed)).toBeUndefined();
    framed.send(HELLO, { origin: LOBBY });
    expect((await framed.result).kind).toBe("configured");
    await flush(20);
    // The lobby is listed but has no rule of its own: the top-level rule.
    expect(offered(framed)).toEqual(["10", "25"]);
  });

  it("offers the hello's operator its own rule", async () => {
    const framed = await booted(UNPROVEN);
    framed.send(HELLO);
    await framed.result;
    await flush(20);
    expect(offered(framed)).toEqual(["5"]);
  });
});
