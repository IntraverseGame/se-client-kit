// Test-only: book rounds that say something was not established
// (V-30).

import { MESSAGES as M } from "../messages.ts";
import type { Case } from "./not-established.ts";
import { startBody } from "./signed-start-round.ts";
import { runStart } from "./signed-start-run.ts";
import { asRecord } from "./verify-body.ts";

const startWithout = async (change: (body: Record<string, unknown>) => void) =>
  runStart((await startBody({}, change)).body);

const RESULT_HASH = `book.resultHash: ${M["check.notChecked"]}`;

export const BOOK_CASES: readonly Case[] = [
  [
    "a signed start without book.resultHash",
    () =>
      startWithout(body => {
        Reflect.deleteProperty(asRecord(body["book"]), "resultHash");
      }),
    [RESULT_HASH],
  ],
  [
    "a signed start whose result hash cannot be recomputed",
    () =>
      startWithout(body => {
        Reflect.deleteProperty(body, "payout");
      }),
    [RESULT_HASH],
  ],
];
