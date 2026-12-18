// The hosted playground's import-side key guard (RFC-013 D3, ADR-028): its
// build fails, naming the module id only, when a private key property reaches
// the bundle. Two places are checked, before any minifier can split or escape
// a key:
// - an imported JSON module's source;
// - every module's code as rendered into a chunk (after tree-shaking). The
//   vectors reach the playground through `contracts`' built test-only entry,
//   as JavaScript, not JSON, and only the parts the playground uses stay in.
// tools/check-playground-keys.ts scans the written site as the second layer.

import type { Plugin } from "vite";

/** A `privateKey` or `private_key` property, quoted (JSON) or not (JS). */
const KEY_PROPERTY = /(?:["']|\b)private_?key["']?\s*:/iu;

const refusal = (id: string): string =>
  `The hosted playground must hold no private key: ${id} has a private key property.`;

export const playgroundKeyGuard = (): Plugin => ({
  name: "playground-key-guard",
  apply: "build",
  transform: {
    order: "pre",
    handler(code, id) {
      if (/\.json(?:$|\?)/u.test(id) && KEY_PROPERTY.test(code)) {
        this.error(refusal(id));
      }
    },
  },
  renderChunk(_code, chunk) {
    for (const [id, module] of Object.entries(chunk.modules)) {
      if (module.code !== null && KEY_PROPERTY.test(module.code)) {
        this.error(refusal(id));
      }
    }
  },
});
