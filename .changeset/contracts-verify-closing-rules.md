---
"@intraverse/se-client-contracts": minor
---

Sync the verify API document (`/verify/v1`) to the version that states what a
signed action's `path` means and carries a closing-rules sentence in a round's `status`, and
that carries the optional `closeAuthorization` (the engine's signed statement of
a round's close) and the optional fields of a signed-start book round
(`signedStart`, `receivedStarts`, `startRefusal`, the `startHash` request
parameter, `book.actionKey`, `book.resultHash`, `book.createdHash`,
`book.registry`, and the `received_starts` check name). The check names are now
an extensible enumeration, so the generated `Check.name` is a `string`. The
test-only entry adds `verifyBodies` (five recorded steps rounds, `verify/v1/<case>`)
and the kernel set `kernel/public/v1/steps-payout` (as `kernelVectors.v1`).
