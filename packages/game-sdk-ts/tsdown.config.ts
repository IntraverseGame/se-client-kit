import { defineConfig } from "tsdown";

import { base } from "../../tsdown.base.ts";

// Two entries: the client and the protocol's types, and `testing`, the fake
// parent Wrapper for a studio's unit tests, which no production bundle takes.
export default defineConfig({
  ...base,
  entry: { index: "src/index.ts", testing: "src/testing.ts" },
});
