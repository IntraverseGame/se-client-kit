import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

// The runtime entry of `contracts` lists its public types by name. This keeps
// that list and the generated types in step: a new definition must be exported
// or deliberately left out here.

const source = join(import.meta.dirname, "..", "packages", "contracts", "src");

type GeneratedModule = {
  readonly file: string;
  /** Generated names that are deliberately not public. */
  readonly notPublic: readonly string[];
};

const MODULES: readonly GeneratedModule[] = [
  // `Snapshot1` is the generator's structural copy of `Snapshot`, `Amount1`
  // and `Amount2` its copies of `Amount` for `payout` and `cashOutValue`, and
  // `StartReceipt1` and `StartReceipt2` its copies of `StartReceipt` for
  // `Snapshot1.startReceipt` and `PlayProblem.startReceipt` (each a `$ref`
  // with its own description).
  {
    file: "snapshot.ts",
    notPublic: [
      "Amount1",
      "Amount2",
      "Snapshot1",
      "StartReceipt1",
      "StartReceipt2",
    ],
  },
  // `se.snapshot/2`: `Snapshot1`, `Amount1` and `Amount2`, `FairnessContext1`
  // and `StartState1` are the generator's structural copies; the rest are
  // definitions identical to `se.snapshot/1`'s, public through its module.
  {
    file: "snapshot-v2.ts",
    notPublic: [
      "Address",
      "Amount",
      "Amount1",
      "Amount2",
      "AmountRequest",
      "BaseUnits",
      "BetContext",
      "BookConfig",
      "BookDraw",
      "BookEvent",
      "BookRtp",
      "ErrorCode",
      "FairnessContext1",
      "GameConfig",
      "Hash32",
      "HttpsUrl",
      "KeyDelegation",
      "KeyDelegationDomain",
      "Multiplier",
      "RegistryDomain",
      "RoundId",
      "RoundIdBytes32",
      "RoundStatus",
      "SessionContext",
      "Signature65",
      "Snapshot1",
      "StartState1",
      "Step",
      "StepConfig",
      "Theme",
      "Uint128",
      "Unit",
      "ZKProofRef",
    ],
  },
  // The Play API document has no webhooks, no `$defs`, and no external
  // documents: all three are empty.
  { file: "play.ts", notPublic: ["$defs", "external", "webhooks"] },
  // Likewise the verify API document.
  { file: "verify.ts", notPublic: ["$defs", "external", "webhooks"] },
];

const generatedNames = (file: string): string[] =>
  [
    ...readFileSync(join(source, "generated", file), "utf8").matchAll(
      /^export (?:interface|type) ([A-Za-z0-9$]+)/gmu,
    ),
  ]
    .map(match => match[1] ?? "")
    .toSorted();

/** The generated names the entry re-exports, before any `as` rename. */
const exportedNames = (file: string): string[] => {
  const text = readFileSync(join(source, "index.ts"), "utf8");
  const list = new RegExp(
    `^export type \\{([^}]*)\\} from "\\./generated/${file.replace(".", "\\.")}";$`,
    "mu",
  ).exec(text)?.[1];
  return (list ?? "")
    .split(",")
    .map(entry => entry.trim().split(/\s+as\s+/u)[0] ?? "")
    .filter(name => name !== "")
    .toSorted();
};

describe.each(MODULES)("the public types of generated/$file", module => {
  it("exports every generated type except the ones left out on purpose", () => {
    expect(exportedNames(module.file)).toEqual(
      generatedNames(module.file).filter(
        name => !module.notPublic.includes(name),
      ),
    );
  });

  it("leaves out only names the generator still emits", () => {
    expect(
      module.notPublic.filter(
        name => !generatedNames(module.file).includes(name),
      ),
    ).toEqual([]);
  });
});
