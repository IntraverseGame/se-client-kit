---
"@intraverse/se-client-wrapper": patch
---

Released again with no code change. The release of 0.2.0 stopped before npm:
`@intraverse/se-client-signing` 0.1.2 packed with other bytes than the
registry's, since its manifest names the contracts' new version as a
development dependency. Signing is 0.1.3 now (#395), and this release
publishes it with contracts 0.2.0, snapshot 0.2.0, play-client 0.1.3 and shell
0.2.0, which 0.2.0's release did not publish.
