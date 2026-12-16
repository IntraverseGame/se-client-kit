---
"@intraverse/se-client-contracts": minor
---

Synced from the backend's `main` after Fun Mode: the Play API document gains
`closeSession` (`POST /play/v1/sessions:close`, `200` `{"status":"closed"}`,
`CloseSessionResponse`; `401`, `404`, `500`, `501`, `503`) and the wording of an
expired token (a token past its `tokenExpiresAt` answers `SESSION_EXPIRED`
although its session may be live). No vector changed.
