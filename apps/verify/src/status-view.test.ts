// @vitest-environment jsdom
// VT-27: the status page's view (V-43 to V-45).
import { describe, expect, it, vi } from "vitest";

import { ORIGIN, ROUND_ID } from "./fixtures/page.ts";
import {
  type Body,
  coverageOf,
  mismatchBody,
  mismatchOf,
  OTHER_ROUND_ID,
  statusBody,
} from "./fixtures/status.ts";
import { parseStatus } from "./status-body.ts";
import type { StatusState } from "./status-page.ts";
import { mountStatusPage } from "./status-view.ts";

const answered = (body: Body): StatusState => {
  const status = parseStatus(body);
  if (status === undefined) throw new TypeError("not a valid status body");
  return { kind: "answered", status, verifyBaseUrl: `${ORIGIN}/verify` };
};

const mount = () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const retry = vi.fn<() => void>();
  const view = mountStatusPage(document, host, {
    retry,
    copy: () => Promise.resolve(),
  });
  const textOf = (selector: string): string =>
    host.querySelector(selector)?.textContent ?? "";
  return {
    host,
    view,
    retry,
    show: (state: StatusState, ageMs?: number, focus = false) => {
      view.show(state, focus);
      view.age(ageMs);
    },
    heading: () => textOf("h1"),
    alert: () => textOf('[role="alert"]'),
    polite: () => textOf('[aria-live="polite"]'),
    icon: () =>
      host.querySelector('.vp-mark [role="img"]')?.getAttribute("aria-label"),
    text: () => host.textContent,
    links: () => [...host.querySelectorAll("a")],
    fact: (label: string) =>
      [...host.querySelectorAll("dt")].find(dt => dt.textContent === label)
        ?.nextElementSibling?.textContent,
  };
};

const CLEAN = /Open mismatches: 0|No mismatch is open/u;

describe("the result (V-43)", () => {
  it("shows a zero as a clean result when the state is ok", () => {
    const ui = mount();
    ui.show(answered(statusBody()), 5_000);
    expect(ui.heading()).toBe("No mismatch is open");
    expect(ui.icon()).toBe("No open mismatch");
    expect(ui.text()).toContain("Open mismatches: 0.");
    expect(ui.text()).toContain("Last answer: 5 seconds ago.");
    expect(ui.alert()).toBe("");
    expect(ui.polite()).toBe("No mismatch is open");
  });

  it.each(["starting", "stale", "degraded"])(
    "says %s is not complete, and shows no zero as clean",
    state => {
      const ui = mount();
      ui.show(answered(statusBody({ state })));
      expect(ui.text()).toContain("The result is not complete");
      expect(ui.text()).not.toMatch(CLEAN);
      expect(ui.icon()).toBe("Information");
    },
  );

  it("is not clean when no round was checked", () => {
    const ui = mount();
    ui.show(
      answered(statusBody({ coverage: coverageOf({ roundsChecked: 0 }) })),
    );
    expect(ui.heading()).toBe("No round has been checked yet");
    expect(ui.text()).not.toMatch(CLEAN);
    expect(ui.icon()).toBe("Information");
  });

  it("shows no number when the status is unavailable, before any answer", () => {
    const ui = mount();
    ui.show({ kind: "unavailable" });
    expect(ui.heading()).toBe("Status unavailable");
    expect(ui.alert()).toContain("nothing is claimed about any round");
    expect(ui.text()).toContain("No answer has been read yet.");
    expect(ui.text()).not.toMatch(/\d/u);
  });

  it("takes the numbers down when the status becomes unavailable", () => {
    const ui = mount();
    ui.show(answered(mismatchBody()));
    ui.show({ kind: "unavailable" }, 60_000);
    expect(ui.host.querySelectorAll("dl, ol, a")).toHaveLength(0);
    expect(ui.text()).toContain("Last answer: 1 minute ago. It is not shown");
  });

  it("offers a retry only where it can help", () => {
    const ui = mount();
    ui.show({ kind: "unavailable" });
    ui.host.querySelector("button")?.click();
    expect(ui.retry).toHaveBeenCalledOnce();
    ui.show({ kind: "config-error", retryable: false });
    expect(ui.heading()).toBe("This page is not configured correctly");
    expect(ui.host.querySelector("button")).toBeNull();
  });
});

describe("the mismatches (V-44)", () => {
  it("links each round, names its check, and claims no cause", () => {
    const ui = mount();
    ui.show(
      answered(
        mismatchBody(2, [
          mismatchOf(),
          mismatchOf(OTHER_ROUND_ID, "a_new_check"),
        ]),
      ),
    );
    expect(ui.alert()).toBe(
      "Open mismatches: 2. There can be more: this counts the rounds checked so far.",
    );
    expect(ui.icon()).toBe("Does not match");
    expect(ui.links().map(link => link.href)).toEqual([
      `${ORIGIN}/verify/rounds/${ROUND_ID}`,
      `${ORIGIN}/verify/rounds/${OTHER_ROUND_ID}`,
    ]);
    expect(ui.text()).toContain(
      "this round's public evidence does not recompute. The report does not say why.",
    );
    expect(ui.text()).toContain("Check: a_new_check");
    expect(ui.host.querySelectorAll("li")[0]?.textContent).toMatch(
      /First seen: .*202[56]/u,
    );
    expect(ui.text()).not.toContain("This list is cut");
  });

  it("says when the list is cut", () => {
    const ui = mount();
    ui.show(answered(mismatchBody(1_200)));
    expect(ui.text()).toContain(
      "This list is cut. Shown, oldest first: 1 of 1,200.",
    );
  });

  it.each([
    "not-a-round",
    "../../evil",
    "javascript:alert(1)",
    ROUND_ID.toUpperCase(),
    ` ${ROUND_ID}`,
  ])("does not link %j", roundId => {
    const ui = mount();
    ui.show(answered(mismatchBody(1, [mismatchOf(roundId)])));
    expect(ui.links()).toHaveLength(0);
    expect(ui.host.querySelector("li")?.textContent).toContain(roundId);
  });

  it("shows hostile text as text", () => {
    const markup = "<img src=x onerror=alert(1)>";
    const ui = mount();
    ui.show(
      answered({
        ...mismatchBody(1, [mismatchOf(markup, `${markup}\u202E`)]),
        coverage: coverageOf({ scope: `${markup}\u200B` }),
      }),
    );
    expect(ui.host.querySelector("img")).toBeNull();
    expect(ui.text()).toContain(`Check: ${markup}[U+202E]`);
    expect(ui.text()).toContain(`${markup}[U+200B]`);
  });
});

describe("the coverage (V-44)", () => {
  it("shows what was checked, what waits, and the scope", () => {
    const ui = mount();
    ui.show(answered(statusBody()));
    expect(ui.text()).toContain("book rounds are not covered.");
    expect(ui.fact("Report made")).toContain("2026");
    expect(ui.fact("Rounds covered")).toMatch(
      /^from .*202[56].* to .*2026.*, the newest round it knows$/u,
    );
    expect(ui.fact("Rounds in scope")).toBe("12,345");
    expect(ui.fact("Rounds checked")).toBe("12,340");
    expect(ui.fact("Rounds not checked")).toBe("5");
    expect(ui.fact("Longest unexpected wait")).toBe("1 hour 30 minutes");
    expect(ui.fact("Last full check")).toContain("2026");
    expect(ui.fact("Last full check took")).toBe("1 minute 1 second");
    expect(ui.fact("Behind the newest rounds by")).toBe("12 seconds");
    expect(ui.fact("Kernel version")).toBe("1");
  });

  it("leaves out the report's time when the answer has none", () => {
    const ui = mount();
    ui.show(answered(statusBody({ asOf: undefined })));
    expect(ui.fact("Report made")).toBeUndefined();
    expect(ui.fact("Rounds checked")).toBe("12,340");
  });

  it("says what has not happened yet", () => {
    const ui = mount();
    ui.show(
      answered(
        statusBody({
          state: "starting",
          lastSweep: {},
          coverage: coverageOf({
            scopeFrom: undefined,
            scopeTo: undefined,
            roundsUnchecked: 5,
            oldestUncheckedSeconds: 0,
          }),
        }),
      ),
    );
    expect(ui.fact("Rounds covered")).toBe("none yet");
    expect(ui.fact("Last full check")).toBe("none yet");
    expect(ui.fact("Last full check took")).toBeUndefined();
    expect(ui.fact("Longest unexpected wait")).toBe("none");
  });
});

describe("a refresh (V-45)", () => {
  it("keeps the focus and rebuilds nothing when the answer is the same", () => {
    const ui = mount();
    ui.show(answered(mismatchBody()));
    const [link] = ui.links();
    const heading = ui.host.querySelector("h1");
    link?.focus();
    ui.show(answered(mismatchBody()), 5_000);
    expect(ui.links()[0]).toBe(link);
    expect(ui.host.querySelector("h1")).toBe(heading);
    expect(document.activeElement).toBe(link);
  });

  it("keeps the focus on the same round when the list changes", () => {
    const ui = mount();
    ui.show(answered(mismatchBody()));
    ui.links()[0]?.focus();
    ui.show(
      answered(mismatchBody(2, [mismatchOf(OTHER_ROUND_ID), mismatchOf()])),
    );
    expect(document.activeElement).toBe(ui.links()[1]);
  });

  it("keeps the focus on the second link of a round that fails two checks", () => {
    const ui = mount();
    const both = [mismatchOf(), mismatchOf(ROUND_ID, "seed_commitment")];
    ui.show(answered(mismatchBody(2, both)));
    ui.links()[1]?.focus();
    ui.show(answered(mismatchBody(3, both)));
    expect(document.activeElement).toBe(ui.links()[1]);
  });

  it("moves the focus to the heading when what held it is gone", () => {
    const ui = mount();
    ui.show({ kind: "unavailable" });
    ui.host.querySelector("button")?.focus();
    ui.show(answered(statusBody()));
    expect(document.activeElement).toBe(ui.host.querySelector("h1"));
  });

  it("moves no focus on its own", () => {
    const ui = mount();
    ui.show({ kind: "unavailable" });
    ui.show(answered(statusBody()));
    expect(document.activeElement).toBe(document.body);
  });
});
