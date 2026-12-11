// What each check does, in a player's words (V-30): the first line of its
// panel, above the raw field names it compared.

import type { CheckId } from "./check-result.ts";

export const PLAIN: Readonly<Record<CheckId, string>> = {
  1: "The round id was rebuilt from the round's own data.",
  2: "The round was tied to a future block before that block existed.",
  3: "The engine's signature on the round was verified.",
  4: "The ready proof was recomputed from the commitments.",
  5: "The revealed secrets were hashed and matched to the commitments.",
  6: "The block that supplied the randomness, as stored with the round.",
  7: "The seed and the outcome were recomputed from the secrets and the block.",
  8: "The prize was drawn again from the revealed seed.",
  9: "The wallet link that authorized this key was checked.",
  10: "The signed actions were checked for order and a proper ending.",
  11: "The player's signed start was checked against the commitment.",
  12: "The engine's commitment to the round was checked.",
  13: "The start was signed by the key the commitment names.",
  14: "Your seed parts were hashed and matched to the commitment.",
  15: "The engine's receipt was checked against this start.",
  16: "The secret was hashed and matched to the commitment.",
  17: "The seed and the result were recomputed from the secret.",
  18: "What a refused round would have paid was computed from the secret.",
  19: "Your copy of the evidence was compared with the engine's data.",
  20: "The round's record was compared with what the engine published.",
};
