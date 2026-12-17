// The pages of the slice 0 activation-signal spikes (t95-*.spec.ts): three fake
// https origins on different sites, each a page that drives itself from its
// query string. Playwright's own `evaluate` and locator calls grant a frame user
// activation, so the specs send real input only and read the pages' records
// at the end.

import type { BrowserContext } from "@playwright/test";

export const OPERATOR = "https://operator.spike-c.test";
export const WRAPPER = "https://wrapper.spike-a.test";
export const GAME = "https://game.spike-b.test";

/** What a framed Wrapper needs on its own frame for the consumers. */
export const ALL_ALLOW = "payment; web-share; autoplay";

// ---------------------------------------------------------------- pages ----

/** Every page: activation snapshot and a 5 ms sampler of its transitions. */
const COMMON = `
const ua = () => ({ active: navigator.userActivation.isActive, been: navigator.userActivation.hasBeenActive });
const Q = new URLSearchParams(location.search);
window.__trans = [];
{
  let last = "";
  const sample = () => { const u = ua(); const k = u.active + "/" + u.been; if (k !== last) { last = k; window.__trans.push([Date.now(), u.active, u.been]); } };
  sample(); setInterval(sample, 5);
}
`;

/** The candidate consumers; \`call\` runs in the Wrapper's frame. */
const CONSUMERS = `
const C = {
  none: { ex: () => true, call: () => "none" },
  share: { ex: () => "share" in navigator, call: () => navigator.share({}) },
  payment: { ex: () => "PaymentRequest" in window, call: () => new PaymentRequest([{ supportedMethods: "basic-card" }], { total: { label: "x", amount: { currency: "EUR", value: "0" } } }).show() },
  // The Wrapper's own way (W-106): each candidate where it exists, in order,
  // until one clears the activation; a throw or a rejection is dropped.
  product: { ex: () => true, call: () => {
    for (const n of ["payment", "share"]) {
      if (!C[n].ex()) continue;
      try { C[n].call().catch(() => {}); } catch (e) {}
      if (!ua().active) return n;
    }
    return "none";
  } },
};
const settle = p => Promise.race([
  Promise.resolve(p).then(v => "resolved " + (v?.constructor?.name ?? String(v)), e => "rejected " + e.name),
  new Promise(r => setTimeout(() => r("pending>1.5s"), 1500)),
]);
const consume = async name => {
  const c = C[name];
  const out = { exists: false };
  try { out.exists = !!c.ex(); } catch (e) { out.exists = false; }
  out.activeBefore = ua().active;
  out.at = Date.now();
  let p;
  try { p = c.call(); out.sync = "ok"; } catch (e) { out.sync = "threw " + e.name; }
  out.activeAfterSync = ua().active;
  if (p !== undefined) out.settled = await settle(p);
  return out;
};
window.__consumes = [];
const quiet = name => {
  const r = { at: Date.now() };
  window.__consumes.push(r);
  try { const p = C[name].call(); r.sync = "ok"; if (p?.then) p.then(() => { r.settled = "resolved"; }, e => { r.settled = "rejected " + e.name; r.settledAt = Date.now(); }); } catch (e) { r.sync = "threw " + e.name; }
};
`;

/** The Wrapper: a press button, the game frame, and a page-driven protocol. */
const wrapperHtml = (
  gameAllow: string,
  gameQuery: string,
): string => `<!doctype html>
<html><head><title>Wrapper</title><style>
body { margin: 0 } #pb { position: absolute; left: 10px; top: 10px; width: 100px; height: 40px }
#g { position: absolute; left: 10px; top: 80px; width: 320px; height: 120px; border: 0 }
</style></head><body>
<!-- Out of the Tab order: the first Tab reaches the game's button in every
     WebKit (macOS skips a button by default, Linux does not). -->
<button id="pb" type="button" tabindex="-1">switch</button>
<iframe id="g" title="game" src="${GAME}/?${gameQuery}" allow="${gameAllow}"></iframe>
<script>
${COMMON}
${CONSUMERS}
const game = () => document.getElementById("g").contentWindow;
const tell = (t, extra) => game().postMessage({ type: t, ...extra }, "*");
window.__msgs = [];
window.__sim = { accepted: {}, rejected: {}, latency: {}, selfCheck: [] };
let blur = 0, focus = 0;
addEventListener("blur", () => blur++);
addEventListener("focus", () => focus++);
const focusState = () => ({ activeTag: document.activeElement?.tagName, hasFocus: document.hasFocus(), blur, focus, ...ua() });
const whenActive = (cb, max = 1500) => {
  const t0 = Date.now();
  const id = setInterval(() => {
    if (ua().active) { clearInterval(id); cb(Date.now() - t0); }
    else if (Date.now() - t0 > max) { clearInterval(id); cb(null); }
  }, 2);
};
addEventListener("message", ev => {
  const d = ev.data;
  if (d.type === "start") {
    const s = window.__sim, k = d.click;
    if (!ua().active) { s.rejected[k] = (s.rejected[k] ?? 0) + 1; return; }
    s.accepted[k] = (s.accepted[k] ?? 0) + 1;
    s.latency[k] ??= Date.now() - d.clickAt;
    quiet(Q.get("sim"));
    s.selfCheck.push(ua().active);
    return;
  }
  window.__msgs.push({ ...d, activeAtHandler: ua().active });
  if (d.type === "click") {
    if (Q.has("consume")) whenActive(async () => { window.__report = await consume(Q.get("consume")); });
    if (Q.has("focus")) {
      window.__focus = {};
      const step = label => { window.__focus[label] = focusState(); };
      setTimeout(() => step("afterClick"), 50);
      setTimeout(() => tell("attack"), 100);
      setTimeout(() => step("afterAttack"), 250);
      setTimeout(() => step("expiredBefore"), 6000);
      setTimeout(() => tell("attack"), 6050);
      setTimeout(() => step("expiredAfter"), 6300);
    }
  }
  if (d.type === "delegated") window.__msgs.push({ n: d.n, activeAtHandler: ua().active });
  if (d.type === "audio-result") window.__audio = d;
});
const pb = document.getElementById("pb");
const ownConsume = () => { if (Q.has("own")) quiet(Q.get("sim")); };
if (Q.get("on") === "pointerup") pb.addEventListener("pointerup", ownConsume);
pb.addEventListener("click", () => {
  if (Q.get("on") !== "pointerup") ownConsume();
  if (Q.has("own") || Q.has("ownControl")) setTimeout(() => tell("sendStart"), 100);
  if (Q.has("stolen")) {
    setTimeout(() => { window.__stolen = { before: ua() }; tell("takeFocus"); }, 100);
    setTimeout(() => { window.__stolen.after = ua(); window.__stolen.state = focusState(); }, 300);
  }
  if (Q.get("audio") === "click") setTimeout(() => tell("audio"), 300);
});
if (Q.has("focusgame")) setTimeout(() => tell("takeFocus"), 500);
if (Q.get("audio") === "auto") setTimeout(() => tell("audio"), 1000);
</script></body></html>`;

/** The game: one button; reports its clicks and can send `start` loops. */
const GAME_HTML = `<!doctype html>
<html><head><title>Game</title><style>
body { margin: 0 } #b { position: absolute; left: 10px; top: 10px; width: 200px; height: 60px }
</style></head><body>
<button id="b" type="button" tabindex="0">bet</button>
<script>
${COMMON}
window.__ = { clicks: [], events: [], keys: [] };
const loop = Number(Q.get("loop") ?? 0);
const b = document.getElementById("b");
for (const t of ["pointerdown", "pointerup", "mousedown", "touchend", "click"]) {
  b.addEventListener(t, e => window.__.events.push([t, Date.now(), e.isTrusted]));
}
const startLoop = (click, at) => {
  let n = 0;
  const send = () => parent.postMessage({ type: "start", click, clickAt: at, n: n++ }, "*");
  send();
  const id = setInterval(() => { send(); if (Date.now() - at > loop) clearInterval(id); }, 50);
};
// keystart: every keydown (repeats too) asks for a start, whatever the key.
addEventListener("keydown", e => {
  window.__.keys.push([e.key, e.repeat, Date.now(), e.isTrusted, document.activeElement?.id ?? ""]);
  if (Q.has("keystart") && loop) startLoop("k" + window.__.keys.length, Date.now());
});
b.addEventListener("click", () => {
  const at = Date.now();
  window.__.clicks.push(at);
  const click = window.__.clicks.length;
  parent.postMessage({ type: "click", at, ...ua() }, "*");
  if (Q.has("delegate")) {
    const send = n => { try { parent.postMessage({ type: "delegated", n }, { targetOrigin: ${JSON.stringify(WRAPPER)}, delegate: Q.get("delegate") }); return "sent"; } catch (e) { return e.name; } };
    window.__.delegation = { first: send(1) };
    setTimeout(() => { window.__.delegation.second = send(2); }, 150);
  }
  if (!loop || Q.has("keystart")) return;
  startLoop(click, at);
});
if (Q.has("delegate-noclick")) {
  setTimeout(() => {
    try { parent.postMessage({ type: "delegated", n: 3 }, { targetOrigin: ${JSON.stringify(WRAPPER)}, delegate: Q.get("delegate-noclick") }); window.__.noClick = "sent"; } catch (e) { window.__.noClick = e.name; }
  }, 300);
}
addEventListener("message", async ev => {
  const d = ev.data;
  if (d.type === "attack") { parent.focus(); self.focus(); }
  if (d.type === "takeFocus") { window.focus(); b.focus(); }
  if (d.type === "sendStart") parent.postMessage({ type: "start", click: 0, clickAt: Date.now(), n: 0 }, "*");
  if (d.type === "audio") parent.postMessage({ type: "audio-result", ...(await audio()) }, "*");
});
const WAV = "data:audio/wav;base64," + btoa(String.fromCharCode(...new Uint8Array((() => {
  const n = 800, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  return buf;
})())));
const to = p => Promise.race([p, new Promise(r => setTimeout(() => r("timeout"), 1500))]);
const audio = async () => {
  const out = {};
  try {
    const ctx = new AudioContext();
    await to(ctx.resume().catch(e => e.name));
    out.ctx = ctx.state;
  } catch (e) { out.ctx = "threw " + e.name; }
  try { const a = new Audio(WAV); out.play = await to(a.play().then(() => "played", e => "rejected " + e.name)); } catch (e) { out.play = "threw " + e.name; }
  return out;
};
</script></body></html>`;

/**
 * Two frames deep: the operator page frames the Wrapper (at 0,0, so page
 * coordinates hold).
 */
const operatorHtml = (wrapperAllow: string, wrapperSearch: string): string =>
  `<!doctype html><html><head><title>Operator</title><style>
body { margin: 0 } #w { position: absolute; left: 0; top: 0; width: 500px; height: 260px; border: 0 }
</style></head><body>
<iframe id="w" title="wrapper" src="${WRAPPER}/${wrapperSearch}" allow="${wrapperAllow}"></iframe>
<script>${COMMON}</script></body></html>`;

export const serve = async (context: BrowserContext): Promise<void> => {
  await context.route(/^(?!data:)/u, route => route.abort());
  await context.route(`${WRAPPER}/**`, route => {
    const q = new URL(route.request().url()).searchParams;
    return route.fulfill({
      contentType: "text/html",
      body: wrapperHtml(q.get("ga") ?? "", q.get("gq") ?? ""),
    });
  });
  await context.route(`${GAME}/**`, route =>
    route.fulfill({ contentType: "text/html", body: GAME_HTML }),
  );
  await context.route(`${OPERATOR}/**`, route => {
    const q = new URL(route.request().url()).searchParams;
    return route.fulfill({
      contentType: "text/html",
      body: operatorHtml(q.get("wa") ?? "", q.get("ws") ?? ""),
    });
  });
};
