// W-103: the lobby control sends the session's close and navigates after it
// answers or after 500 ms; a page leave sends it with `keepalive`; a restore
// from the back/forward cache shows the ended session; modified clicks and an
// ended session send nothing.

import { beforeEach, describe, expect, it } from "vitest";

import {
  closeOnLeave,
  LOBBY_CLOSE_WAIT_MS,
  type LeaveTarget,
} from "./close-on-leave.ts";
import {
  createFakeSession,
  type FakeSession,
} from "./fixtures/fake-session.ts";
import { manualTimers, type ManualTimers } from "./fixtures/manual-timers.ts";

type Page = Parameters<LeaveTarget["addEventListener"]>[1];

let fake: FakeSession;
let timers: ManualTimers;
let link: HTMLAnchorElement;
let leaves: Page[];
let shows: Page[];
let blocked: string[];
/** The clicks that reached the document: whether each was already prevented. */
let clicks: boolean[];

const settle = async (): Promise<void> => {
  for (let turn = 0; turn < 5; turn += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each turn is one more microtask
    await Promise.resolve();
  }
};

beforeEach(() => {
  fake = createFakeSession();
  timers = manualTimers();
  leaves = [];
  shows = [];
  blocked = [];
  clicks = [];
  const fresh = document.implementation.createHTMLDocument("wrapper");
  link = fresh.createElement("a");
  link.dataset["focusKey"] = "lobby";
  link.setAttribute("href", "https://operator.example/lobby");
  fresh.body.append(link);
  closeOnLeave(
    {
      doc: fresh,
      page: {
        addEventListener: (type, listener) => {
          (type === "pagehide" ? leaves : shows).push(listener);
        },
      },
      timers,
      app: { block: state => void blocked.push(state) },
    },
    fake.session,
  );
  // After the Wrapper's listener: records the click and keeps the test page
  // from navigating.
  fresh.addEventListener("click", event => {
    clicks.push(event.defaultPrevented);
    event.preventDefault();
  });
});

describe("the lobby control", () => {
  it("sends one close, then navigates with the anchor's own click", async () => {
    link.click();
    expect(fake.closes).toEqual([false]);
    // Only the player's click so far, and it was held back.
    expect(clicks).toEqual([true]);
    await settle();
    expect(clicks).toEqual([true, false]);
    expect(fake.closes).toEqual([false]);
  });

  it("does not wait on a slow close beyond 500 ms", async () => {
    fake.answerClose(new Promise(() => {}));
    link.click();
    timers.advance(LOBBY_CLOSE_WAIT_MS - 1);
    await settle();
    expect(clicks).toEqual([true]);
    timers.advance(1);
    // The session is not shown ended yet, and the released click goes through.
    expect(fake.session.ended()).toBe(false);
    expect(clicks).toEqual([true, false]);
    expect(fake.closes).toEqual([false]);
  });

  it("navigates when the close failed, once", async () => {
    fake.answerClose(Promise.resolve("failed"));
    link.click();
    await settle();
    timers.advance(LOBBY_CLOSE_WAIT_MS);
    expect(clicks).toEqual([true, false]);
  });

  it("is left alone by a modified click, which opens another tab", () => {
    link.dispatchEvent(
      new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        ctrlKey: true,
      }),
    );
    expect(fake.closes).toEqual([]);
    expect(clicks).toEqual([false]);
  });

  it("sends nothing when the session already ended", () => {
    fake.endNow();
    link.click();
    expect(fake.closes).toEqual([]);
    expect(clicks).toEqual([false]);
  });
});

describe("a page leave", () => {
  it("sends one close with keepalive, and a lobby click after it sends none", () => {
    for (const leave of leaves) leave({ persisted: false });
    expect(fake.closes).toEqual([true]);
    link.click();
    expect(fake.closes).toEqual([true]);
    expect(clicks).toEqual([false]);
  });

  it("shows the session-ended state when the page is restored from the cache, without a call", () => {
    for (const leave of leaves) leave({ persisted: true });
    for (const show of shows) show({ persisted: true });
    expect(blocked).toEqual(["session-lapsed"]);
    expect(fake.closes).toEqual([true]);
  });

  it("leaves a restored page whose session is open alone", () => {
    for (const show of shows) show({ persisted: true });
    expect(blocked).toEqual([]);
  });
});
