---
"@intraverse/se-client-wrapper": patch
---

The release's `headers.json` now recommends `X-Content-Type-Options: nosniff`
for the Wrapper (`/*`) and the verify page (`/verify/*`), as it already did for
the signing page, and the Pages deploy sends it, so a browser never guesses the
type of a script or stylesheet the host serves.
