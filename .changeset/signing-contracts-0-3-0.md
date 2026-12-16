---
"@intraverse/se-client-signing": patch
---

No code change. The package is published again because its manifest names
`@intraverse/se-client-contracts` 0.3.0 as a development dependency (packing
writes the workspace version into it), so its bytes were no longer those of
0.1.3 on the registry, and the release of 15 Dec 2026 refused to publish over
them.
