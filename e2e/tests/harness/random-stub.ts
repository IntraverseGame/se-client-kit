// The seeded random source of the e2e suite (T-13): `crypto.getRandomValues` is
// replaced in every page and frame with Playwright's `addInitScript`, so the
// unmodified release bundle runs and the suite still knows every byte it drew,
// the action key's included. Every document starts the stream from the seed
// again, so a reload draws the same bytes as the first load.
//
// The page reports each draw by its document, origin, and length only, as a
// `console.debug` line with a marker (the precedent of csp-violations.ts); the
// test works the bytes out again from the same seed and script, and keeps them
// in memory only, so no byte of a draw reaches the console or any other
// channel. Not a binding: Playwright answers a binding call with an
// evaluation that carries a user gesture, which would activate the page after
// every draw and hide what W-106's `navigator.userActivation` checks see
// (T-96, measured).
//
// What the stub does not reach: workers (an init script runs only in pages and
// frames) and `crypto.randomUUID`, which the test plan leaves unstubbed.
//
// A test may script draws (`ScriptedDraw`): the first draw of its length in
// each document of its origin is its bytes instead of the seeded ones. The
// round tests give the Wrapper's key draw the signed-action vector's public
// test key this way (round-play.ts), read at run time and never written to a
// file. The scripted draw is reported like any other, so the secret scan
// treats it as the action key it is. A scripted draw may name the draws of the
// same length after it (`next`, in order): they are public values the page
// shows or stores by design (the seed made before each bet, W-83), so the scan
// does not count them secrets. This rests on the order of the draws: the first
// is the action key's, then the seed made before each bet; a new 32-byte draw
// between them would take the next one's bytes.

import type { BrowserContext, Frame } from "@playwright/test";

import type { SecretSource } from "./secret-needles.ts";

/** The marker of the console line that reports a draw. */
const MARKER = "se-e2e-random-draw";

/** The page's count of its draws, as `[document id, count]`. */
const COUNT = "__seE2eRandomDrawCount";

/** The length of a draw that may be the action key (T-3: 32 bytes). */
export const KEY_DRAW_BYTES = 32;

/** How many round trips a page's reports may take to arrive. */
const SETTLE_ROUNDS = 50;

export type RandomDraws = {
  /** Every draw so far, in order of arrival, as the page received it. */
  readonly draws: () => readonly Uint8Array[];
  /**
   * Waits until every draw that every live page and frame has made is reported.
   * Fails if one never arrives.
   */
  readonly settled: () => Promise<void>;
  /**
   * Whether `draw` is one of the scripted `next` draws: a seed (W-83), which is
   * public and shown or stored by design, so it is no secret of the scan.
   */
  readonly isPublic: (draw: Uint8Array) => boolean;
};

/** One draw a test scripts: the first of its length in a document of `origin`. */
export type ScriptedDraw = {
  readonly origin: string;
  readonly bytes: readonly number[];
  /** The draws of the same length after it, scripted too, in order. */
  readonly next?: readonly (readonly number[])[];
};

type StubArgs = {
  readonly seed: number;
  readonly marker: string;
  readonly count: string;
  readonly scripted: ScriptedDraw | null;
};

/** Mulberry32: a small seeded generator, never Math.random. */
const seeded = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
};

/**
 * The draws of one document of `origin`, in order: the script's first, else
 * seeded. The test's copy of what the page's stub does (`installStub`).
 */
const drawer = (
  seed: number,
  origin: string,
  scripted: ScriptedDraw | null,
): ((length: number) => readonly number[]) => {
  const next = seeded(seed);
  const queue =
    scripted !== null && origin === scripted.origin
      ? [scripted.bytes, ...(scripted.next ?? [])]
      : [];
  return length =>
    queue[0]?.length === length
      ? (queue.shift() ?? [])
      : Array.from({ length }, () => next() & 0xff);
};

// Runs in the page: no reference to anything outside its own body, so the
// generator and the script's order are written again here, as `drawer` has
// them (a page's CSP refuses `eval`).
const installStub = ({ seed, marker, count, scripted }: StubArgs): void => {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  const { origin } = globalThis.location;
  // The scripted draws still to come in this document, in order.
  const queue =
    scripted !== null && origin === scripted.origin
      ? [scripted.bytes, ...(scripted.next ?? [])]
      : [];
  // Unique per document: `randomUUID` is not stubbed (a secure context has
  // it; elsewhere the time origin, which no other frame of the test shares).
  const documentId =
    typeof globalThis.crypto.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : String(performance.timeOrigin);
  const debug = globalThis.console.debug.bind(globalThis.console);
  let drawn = 0;
  Object.defineProperty(globalThis, count, {
    value: (): readonly [string, number] => [documentId, drawn],
  });
  const original = Crypto.prototype.getRandomValues;
  const stub = <T extends ArrayBufferView | null>(array: T): T => {
    // The platform's own checks (null, type, quota) still apply and throw.
    original.call(globalThis.crypto, array as ArrayBufferView<ArrayBuffer>);
    if (array === null) return array;
    const bytes = new Uint8Array(
      array.buffer,
      array.byteOffset,
      array.byteLength,
    );
    if (queue[0]?.length === bytes.length) {
      bytes.set(queue.shift() ?? []);
    } else {
      for (let index = 0; index < bytes.length; index += 1) {
        bytes[index] = next() & 0xff;
      }
    }
    drawn += 1;
    // Never a byte: the test draws the same ones from the same seed.
    debug(marker, documentId, origin, bytes.length);
    return array;
  };
  Object.defineProperty(Crypto.prototype, "getRandomValues", {
    value: stub,
    configurable: true,
    writable: true,
  });
};

const countOf = (frame: Frame): Promise<readonly [string, number] | null> =>
  frame
    .evaluate(name => {
      const read: unknown = Reflect.get(globalThis, name);
      return typeof read === "function"
        ? (read as () => readonly [string, number])()
        : null;
    }, COUNT)
    // A frame that went away has no draws left to wait for.
    .catch(() => null);

/**
 * Installs the seeded `getRandomValues` in every page of `context`, with one
 * draw scripted when `scripted` is given.
 */
export const stubRandomValues = async (
  context: BrowserContext,
  seed: number,
  scripted?: ScriptedDraw,
): Promise<RandomDraws> => {
  const draws: Uint8Array[] = [];
  // Each document's drawer and how many of its draws were reported.
  const documents = new Map<
    string,
    { readonly draw: (length: number) => readonly number[]; count: number }
  >();

  context.on("console", message => {
    const [marker, documentId, origin, length] = message.text().split(" ");
    if (
      marker !== MARKER ||
      documentId === undefined ||
      origin === undefined ||
      length === undefined
    ) {
      return;
    }
    const known = documents.get(documentId) ?? {
      draw: drawer(seed, origin, scripted ?? null),
      count: 0,
    };
    documents.set(documentId, known);
    draws.push(Uint8Array.from(known.draw(Number(length))));
    known.count += 1;
  });
  await context.addInitScript(installStub, {
    seed,
    marker: MARKER,
    count: COUNT,
    scripted: scripted ?? null,
  });

  const settleFrame = async (frame: Frame): Promise<void> => {
    for (let round = 0; round < SETTLE_ROUNDS; round += 1) {
      // oxlint-disable-next-line no-await-in-loop -- each round trip lets more reports arrive
      const count = await countOf(frame);
      if (count === null || (documents.get(count[0])?.count ?? 0) >= count[1]) {
        return;
      }
    }
    throw new Error("a random draw of the page was never reported");
  };

  return {
    draws: () => [...draws],
    settled: async () => {
      const frames = context.pages().flatMap(page => page.frames());
      await Promise.all(frames.map(frame => settleFrame(frame)));
    },
    isPublic: draw =>
      (scripted?.next ?? []).some(bytes =>
        Buffer.from(draw).equals(Buffer.from(bytes)),
      ),
  };
};

/**
 * Every 32-byte draw so far, as a secret: each may be the action key, but for a
 * scripted public one (a client seed).
 */
export const keyDrawSecrets =
  (draws: RandomDraws): SecretSource =>
  () =>
    draws
      .draws()
      .filter(draw => draw.length === KEY_DRAW_BYTES && !draws.isPublic(draw))
      .map((value, index) => ({
        label: `32-byte random draw ${index}`,
        value,
      }));
