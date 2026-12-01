---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact reads the verify API's new optional
fields: a round's `closeAuthorization` (validated and kept, used by no check yet:
the list of signed actions is still shown as not checked for completeness), the
fields of a signed-start book round, and the `received_starts` check name. A body
that carries them is no longer refused as malformed.
