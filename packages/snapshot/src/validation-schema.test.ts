// The validators read `contracts`' `snapshotValidationSchemaV2`: the vendored
// `se.snapshot/2` without its annotations. Over every vendored vector, and
// seeded one-change mutations of each, it gives what the vendored document
// gives: the same issues, keywords, pointers, and order alike.

import {
  snapshotSchemaV2,
  snapshotValidationSchemaV2,
} from "@intraverse/se-client-contracts";
import { snapshotV2Vectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { createEvaluator } from "./evaluator/evaluator.ts";
import { mutateJson, seededRandom } from "./test/arbitrary.ts";

type VectorFile = { readonly definition: string; readonly input: unknown };

const MUTATIONS_PER_VECTOR = 4;

// About a second alone; CI runs every package's tests at once (fuzz.test.ts).
const TIMEOUT_MS = 120_000;

const asVendored = createEvaluator(snapshotSchemaV2);
const asValidated = createEvaluator(snapshotValidationSchemaV2);

/** Each vector of `files` as [name, the evaluated reference, input]. */
const casesOf = (
  files: Readonly<Record<string, unknown>>,
): [string, string, unknown][] =>
  Object.entries(files).map(([name, file]) => {
    const { definition, input } = file as VectorFile;
    const ref = definition === "Snapshot" ? "#" : `#/$defs/${definition}`;
    return [name, ref, input];
  });

const valid = casesOf(snapshotV2Vectors.valid);
const invalid = casesOf(snapshotV2Vectors.invalid);

describe("se.snapshot/2 without its annotations", () => {
  it.each(valid)("accepts valid/%s, as the document does", (_, ref, input) => {
    expect(asVendored(ref, input)).toEqual([]);
    expect(asValidated(ref, input)).toEqual([]);
  });

  it.each(invalid)(
    "refuses invalid/%s with the document's issues",
    (_, ref, input) => {
      const issues = asVendored(ref, input);
      expect(issues).not.toEqual([]);
      expect(asValidated(ref, input)).toEqual(issues);
    },
  );

  it(
    "judges seeded mutations of every vector as the document does",
    { timeout: TIMEOUT_MS },
    () => {
      const random = seededRandom(0x5e_ed_00_10);
      let refused = 0;
      let judged = 0;
      for (const [, ref, input] of [...valid, ...invalid]) {
        for (let step = 0; step < MUTATIONS_PER_VECTOR; step += 1) {
          const mutated = mutateJson(random, input);
          const issues = asVendored(ref, mutated);
          expect(asValidated(ref, mutated)).toEqual(issues);
          refused += Number(issues.length > 0);
          judged += 1;
        }
      }
      // Both outcomes are reached, so the deep rules are compared too.
      expect(refused).toBeGreaterThan(0);
      expect(refused).toBeLessThan(judged);
    },
  );
});
