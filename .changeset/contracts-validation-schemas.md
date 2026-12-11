---
"@intraverse/se-client-contracts": minor
"@intraverse/se-client-snapshot": patch
---

Export each Snapshot schema without its annotations, for validation:
`snapshotValidationSchema` (`se.snapshot/1`) and `snapshotValidationSchemaV2`
(`se.snapshot/2`), generated from the vendored documents with every `title`,
`description`, `$comment`, and `examples` removed, which never change a result.
`snapshotSchema` and `snapshotSchemaV2` still export the documents as vendored.
The `snapshot` validators read `snapshotValidationSchemaV2`, so a bundle carries
the schema's rules without its prose (about 5 KB less after gzip); every value
gets the same result and the same issues as before.
