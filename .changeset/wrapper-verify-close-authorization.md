---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact reads the verify API's new optional
fields: a round's `closeAuthorization` (validated and kept; check 10 checks it,
see the close authorization entry of the same release), the fields of a
signed-start book round, and the `received_starts` check name. A body that
carries them is no longer refused as malformed.
