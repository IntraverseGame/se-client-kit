// VT-25's demo variant (ADR-076, ADR-021) of verify-player-seed-round.ts.
import { readFileSync } from "node:fs";

import {
  type Json,
  list,
  playerEvidence,
  playerSeedBody,
  rec,
} from "./verify-player-seed-round.ts";

/**
 * The demo variant (ADR-076, ADR-021): the same round signed by the same key
 * under the demo domain (demo-round.json, whose signatures the shell's
 * demo-round-fixture.test.ts holds to it), served with `demo: true`.
 */
const demoFile = (): Json =>
  rec(
    JSON.parse(readFileSync(`${import.meta.dirname}/demo-round.json`, "utf8")),
  );

export const demoSeedBody = (): Json =>
  playerSeedBody(body => {
    const file = demoFile();
    const { digest, signature } = rec(file["commitment"]);
    const player = rec(body["playerSeed"]);
    const commitment = rec(player["commitment"]);
    commitment["digest"] = digest;
    commitment["signature"] = signature;
    const [entry] = list(player["starts"]);
    if (entry === undefined) throw new Error("the round has no start");
    const start = rec(entry["start"]);
    // The start names the demo commitment, not the vendored one.
    start["commitment"] = file["commitmentDigest"];
    start["digest"] = file["startDigest"];
    start["signature"] = file["startSignature"];
    const receipt = rec(entry["receipt"]);
    const accepted = rec(rec(file["receipts"])["accepted"]);
    receipt["start"] = accepted["start"];
    receipt["standing"] = accepted["standing"];
    receipt["signature"] = accepted["signature"];
    body["demo"] = true;
  });

/** The player's evidence of the demo round (W-85), as the link spells it. */
export const demoEvidence = (): Json => {
  const evidence = playerEvidence();
  const file = demoFile();
  const commitment = rec(evidence["commitment"]);
  const start = rec(evidence["start"]);
  const receipt = rec(evidence["receipt"]);
  const accepted = rec(rec(file["receipts"])["accepted"]);
  const message = rec(receipt["message"]);
  return {
    ...evidence,
    commitment: {
      ...commitment,
      signature: rec(file["commitment"])["signature"],
    },
    start: {
      message: {
        ...rec(start["message"]),
        commitment: file["commitmentDigest"],
      },
      signature: file["startSignature"],
    },
    receipt: {
      message: {
        ...message,
        start: accepted["start"],
        standing: accepted["standing"],
      },
      signature: accepted["signature"],
    },
  };
};
