import { defineConfig } from "tsdown";

import { base } from "../../tsdown.base.ts";

// The game SDK is a devDependency, imported as types only (RFC-013 decision
// 93): the declarations inline its types, so the published `.d.ts` imports
// nothing from it and the shell gains no published dependency. That is the one
// exception to `base`'s rule that a kit package is never bundled, and it
// reaches the declarations alone: the JavaScript keeps `base`'s `deps`, under
// which a runtime import of the SDK would stay an import of a package the
// shell does not depend on, which tools/build-output-type-only.ts refuses.
const SDK = "@intraverse/se-client-game-sdk-ts";

export default defineConfig({
  ...base,
  entry: { index: "src/index.ts" },
  deps: {
    ...base.deps,
    dts: {
      neverBundle: [/^@intraverse\/(?!se-client-game-sdk-ts$)/u],
      alwaysBundle: [SDK],
    },
  },
});
