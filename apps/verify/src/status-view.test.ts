// @vitest-environment jsdom
// VT-27: the status page's view (V-43, V-44).
import { describe, expect, it } from "vitest";

import { ORIGIN, ROUND_ID } from "./fixtures/page.ts";
import { answered, mountStatusView as mount } from "./fixtures/status-view.ts";
import {
  coverageOf,
  mismatchBody,
  mismatchOf,
  OTHER_ROUND_ID,
  statusBody,
} from "./fixtures/status.ts";

const CLEAN = /Open mismatches: 0|no open mismatch/u;

describe("the result (V-43)", () => {
  it("shows the zero when the state is ok, as a report and not as a proof", () => {
    const ui = mount();
    ui.show(answered(statusBody()), 5_000);
    expect(ui.heading()).toBe("The verifier reports no open mismatch");
    expect(ui.icon()).toBe("Information");
    expect(ui.host.querySelector(".vp-verdict--ok")).toBeNull();
    expect(ui.host.querySelector(".vp-verdict--info")).not.toBeNull();
    expect(ui.text()).toContain(
      "Open mismatches: 0. This is the process's own count: the report does not say how a mismatch is closed.",
    );
    expect(ui.text()).not.toContain("recomputes");
    expect(ui.text()).toContain("Last answer: 5 seconds ago.");
    expect(ui.alert()).toBe("");
    expect(ui.polite()).toBe("The verifier reports no open mismatch");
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

  it("is out of date, and not clean, when the last full check is too old for ok", () => {
    const ui = mount();
    ui.show(answered(statusBody(), true));
    expect(ui.heading()).toBe("The result is out of date");
    expect(ui.text()).not.toMatch(CLEAN);
    expect(ui.icon()).toBe("Information");
  });

  it.each([
    ["ok", statusBody()],
    ["stale", statusBody({ state: "stale" })],
    ["mismatch", mismatchBody()],
  ])(
    "shows when the last full check ended next to the verdict of %s",
    (_, body) => {
      const ui = mount();
      ui.show(answered(body));
      expect(ui.host.querySelector(".vp-verdict")?.textContent).toMatch(
        /Last full check: Jan [12], 2026, .*\./u,
      );
    },
  );

  it("says next to the verdict that no full check has ended yet", () => {
    const ui = mount();
    ui.show(answered(statusBody({ state: "starting", lastSweep: {} })));
    expect(ui.host.querySelector(".vp-verdict")?.textContent).toContain(
      "Last full check: none yet.",
    );
  });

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
    expect(ui.text()).toContain(
      "The round's page runs its own checks, so it can come to another result",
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
    expect(ui.text()).toContain("This list is cut. Shown: 1 of 1,200.");
  });

  it("shows the count alone when no round is listed", () => {
    const ui = mount();
    ui.show(answered(mismatchBody(3, [])));
    expect(ui.alert()).toContain("Open mismatches: 3.");
    expect(ui.host.querySelector("ol")).toBeNull();
    expect(ui.text()).not.toContain("For each round below");
    expect(ui.text()).not.toContain("This list is cut");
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
    expect(ui.fact("Rounds in neither count")).toBeUndefined();
    expect(ui.fact("Longest wait for a check, expected waits aside")).toBe(
      "1 hour 30 minutes",
    );
    expect(ui.fact("Last full check")).toContain("2026");
    expect(ui.fact("Last full check took")).toBe("1 minute 1 second");
    expect(ui.fact("Newest rounds last checked")).toContain("2026");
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
          tail: { lagSeconds: 0 },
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
    expect(ui.fact("Newest rounds last checked")).toBe("none yet");
    expect(ui.fact("Longest wait for a check, expected waits aside")).toBe(
      "none",
    );
  });

  it("shows the rounds in scope that are in neither count", () => {
    const ui = mount();
    ui.show(
      answered(
        statusBody({
          coverage: coverageOf({ roundsChecked: 1, roundsUnchecked: 0 }),
        }),
      ),
    );
    expect(ui.fact("Rounds checked")).toBe("1");
    expect(ui.fact("Rounds not checked")).toBe("0");
    expect(ui.fact("Rounds in neither count")).toBe("12,344");
  });

  it("labels the scope as the process's own words", () => {
    const ui = mount();
    ui.show(answered(statusBody()));
    expect(ui.text()).toContain(
      "In the process's own words: Settled config rounds; book rounds are not covered.",
    );
  });
});
