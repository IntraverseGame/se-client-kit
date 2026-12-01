// Lock entries, manifests, and a fake `fetch` for the tests of the
// `contracts-drift` job: no network, no clock.

import type { Fetch } from "../contracts-drift-run.ts";
import { BACKEND } from "../contracts-drift.ts";
import type { LockEntry } from "../contracts-lock.ts";

export const hex = (digit: string): string => digit.repeat(64);

export const entry = (
  path: string,
  sourceName: string,
  sha256: string,
): LockEntry => ({
  path,
  source: BACKEND,
  sourceName,
  sourceCommit: "c".repeat(40),
  sha256,
});

export const DOCUMENT = entry(
  "src/schemas/play.v1.openapi.yaml",
  "play/v1 OpenAPI document",
  hex("1"),
);
export const VECTOR = entry(
  "src/vectors/kernel/v1/seed.json",
  "kernel/public/v1/seed",
  hex("2"),
);
export const SIGNING: LockEntry = {
  ...entry("src/vectors/signing.json", "test/vectors/signing.json", hex("3")),
  source: "se-contracts",
};

export const manifestOf = (files: Readonly<Record<string, string>>): string =>
  JSON.stringify({
    manifestVersion: 1,
    files: Object.entries(files).map(([name, sha256]) => ({
      name,
      path: `/swagger/${name.replaceAll(" ", "-")}`,
      sha256,
    })),
  });

export const text = (body: string, status = 200): Response =>
  new Response(body, { status });

export const noSleep = (): Promise<void> => Promise.resolve();

/** A `fetch` that answers by origin: a body, an error, or a 404 for the rest. */
export const fetchOf =
  (answers: Readonly<Record<string, string | Error>>): Fetch =>
  url => {
    const answer = answers[new URL(url).origin];
    if (answer === undefined) return Promise.resolve(text("", 404));
    return answer instanceof Error
      ? Promise.reject(answer)
      : Promise.resolve(text(answer));
  };
