// The browser entry: the one place that reads globals. The game is framed only
// when `window.parent` is another window (a top-level page is its own parent),
// and it connects through the SDK only when its URL names the parent's origin
// as the SDK requires (parent-origin.ts). The stylesheet is linked from
// index.html.

import { connect } from "@intraverse/se-client-game-sdk-ts";

import { mountGame } from "./mount.ts";
import { parentOriginOf } from "./parent-origin.ts";

const host = document.querySelector<HTMLElement>("#game");
if (host !== null) {
  const framed = window.parent !== window;
  void mountGame({
    doc: document,
    host,
    connect: framed ? connect : undefined,
    parentOrigin: framed
      ? parentOriginOf(location.search, [...(location.ancestorOrigins ?? [])])
      : undefined,
    timers: {
      setTimeout: (callback, ms) => window.setTimeout(callback, ms),
      clearTimeout: handle => {
        if (typeof handle === "number") window.clearTimeout(handle);
      },
    },
  });
}
